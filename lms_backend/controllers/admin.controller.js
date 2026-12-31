const { isPrimitive } = require('sequelize/lib/utils');
const {User, Course, Submission} = require('../models');

const {Op, ValidationError} = require('sequelize');
const { notifyUsers } = require('./notification.controller');
const { logAction } = require('./audit.controller');

exports.getAllUsers = async (req, res) => {
    try {
        const attributes = ['id', 'name', 'email', 'role', 'isActive', 'studentNumber'];

       // if (req.user.role !== 'admin'){
         //   return res.status(403).json({message: 'Access denied'});
        //}
        if (req.query.page === undefined)
            return res.status(200).json(await User.findAll({attributes}));

        //const users = await User.findAll({
          //  attributes: ['id', 'name', 'email', 'role']
        //});
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const where = {};

        if (['student', 'lecturer', 'admin'].includes(req.query.role)) where.role = req.query.role;
        if (req.query.search) {
            const s = String(req.query.search).slice(0, 100).replace(/[\\%_]/g, '\\$&');
            where[Op.or] = [{name: {[Op.like]: `%${s}%`}}, {email: {[Op.like]: `%${s}%`}}];
        }

        const {rows, count} = await User.findAndCountAll({
            where, attributes, order: [['name', 'ASC'], ['id', 'ASC']], limit, offset: (page - 1) * limit
        });
        res.status(200).json({users: rows, total: count, page, pages: Math.max(Math.ceil(count / limit), 1)});
    } catch (err){
        console.error('Error fetching error', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getAllCourses = async (req, res) => {
    try {
        if (req.user.role !== 'admin'){
            return res.status(403).json({message: 'Access denied'});
        }
        const courses = await Course.findAll({
            attributes: ['id', 'title', 'description', 'lecturerId'],
            include: { model: User, as: 'lecturer', attributes: ['id', 'name', 'email']}
        });
        res.status(200).json(courses);
    } catch (err){
        console.error('Error fetching error', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getLecturers = async (req, res) => {
    try {
        if (req.user.role !== 'admin'){
            return res.status(403).json({message: 'Access denied'});
        }
        const lecturers = await User.findAll({
            where: {role:'lecturer'},
            attributes: ['id', 'name', 'email']
        });
        res.status(200).json(lecturers);
    } catch (err){
        console.error('Error fetching lecturers', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.assignLecturer = async (req, res) => {
    try{
        if (req.user.role !== 'admin'){
            return res.status(403).json({message: 'Access denied'});
        }
        const {id} = req.params;
        const {lecturerId} = req.body;

        const course = await Course.findByPk(id);
        if (!course) return res.status(404).json({ message: 'Course not found'});

        if (!lecturerId){
            course.lecturerId = null;
            await course.save();
            await logAction(req, {action: 'course.unassign_lecturer', targetType: 'course', targetId: course.id, summary: `Removed the lecturer from "${course.title}"` });

            res.status(200).json({message: 'Lecturer unassigned', course});
        
            await notifyUsers([Number(lecturerId)], {
                type: 'course', message: `You were assigned to teach ${course.title}`, link: `/lecturer/course/${course.id}`
            });
        }

        const lecturer = await User.findByPk(lecturerId);
        if (!lecturer || lecturer.role !== 'lecturer') {
            return res.status(404).json({message: 'Provided user is not a lecturer'});
        }

        course.lecturerId = lecturerId;
        await course.save();
        await logAction(req, {action: 'course.assign_lecturer', targetType: 'course', targetId: course.id, summary: `Assigned ${lecturer.name} to "${course.title}"`, details: {lecturerId: lecturer.id} });
    
        res.status(200).json({message: 'Lecturer assigned', course});
    }
    catch (err){
        console.error('Error assigning lecturers', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getStats = async (req, res) => {
    try{
        if (req.user.role !== 'admin'){
            return res.status(403).json({message: 'Access denied'});
        }
        const totalUsers = await User.count();
        const totalStudents = await User.count({ where: {role: 'student'}});
        const totalLecturers = await User.count({ where: {role: 'lecturer'}});
        const totalAdmins = await User.count({ where: {role: 'admin'}});
        const totalCourses = await Course.count();
        const totalSubmissions = await Submission.count();

        const courses = await Course.findAll({include: {model: User, through: { attributes: [], where: { status: 'approved'}}}});
        const totalEnrollments = courses.reduce((sum, c) => sum + c.Users.length, 0);

        res.status(200).json({totalUsers, totalStudents, totalLecturers, totalAdmins, totalCourses, totalEnrollments, totalSubmissions});
    }
    catch (err){
        console.error('Error fetching stats', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.changeUserRole = async (req, res) => {
    const {id} = req.params;
    const {role} = req.body;

    if(!['student', 'lecturer', 'admin'].includes(role))
        return res.status(400).json({error: 'Invalid role'});
    try{
        const user = await User.findByPk(id);
        if (!user) return res.status(404).json({error: 'User not found'});
        
        const oldRole = user.role;
        user.role = role;
        await user.save();
        if (oldRole !== role) await logAction(req, {
            action: 'user.role_change', targetType: 'user', targetId: user.id,
            summary: `Changed ${user.name} from (${oldRole} to ${role})`, details: {from: oldRole, to: role}
        });
        res.status(201).json({message: `User role updated to ${role}`});
    } catch (err){
        console.error('Error updating role:', err);
        res.status(500).json({message: 'Failed to update role'});
    }
};

exports.deleteUser = async (req, res) => {
    const {id} = req.params;
    try {
        const user = await User.findByPk(id);
        if (!user) return res.status(404).json({error: 'User not found'});

        const info = {name: user.name, email: user.email, role: user.role};
        await user.destroy();
        await logAction(req, {
            action: 'user.delete', targetType: 'user', targetId: Number(id),
            summary: `Deleted user ${info.name} (${info.role})`, details: info
        });
        res.json({message: 'User deleted successfully'});
    } catch (err) {
        console.error('Error deleted user', err);
        res.status(500).json({error: 'Failed to delete user'});
    }
};

exports.deleteCourse = async (req, res) => {
    const {id} = req.params;
    try {
        const course = await Course.findByPk(id);
        if (!course) return res.status(404).json({error: 'Course not found'});

        const title = course.title;
        await course.destroy();
        await logAction(req, {action: 'course.delete', targetType: 'course', targetId: Number(id), summary: `Deleted course "${title}"` });
        res.json({message: 'Course deleted successfully'});
    } catch (err) {
        console.error('Error deleted course', err);
        res.status(500).json({error: 'Failed to delete course'});
    }
};


const ADMIN_EDITABLE = ['name', 'bio', 'phone', 'location', 'dateOfBirth', 'studentNumber', 'program', 'yearOfStudy', 'department', 'title', 'officeHours', 'subjects', 'isActive'];
//const isHttpUrl = (s) => s === '' || /^https?:\/\/\S+$/i.test(s);

exports.updateUserDetails = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({message: 'Invalid user id'});

        const user = await User.findByPk(id, {attributes: {exclude: ['password']}});
        if (!user) return res.status(404).json({message: 'User not found'});

        const updates = {};
        ADMIN_EDITABLE.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f];});

        if (updates.name !== undefined) updates.name = String(updates.name).trim();
        ['dateOfBirth', 'yearOfStudy'].forEach((f) => {if (updates[f] === '') updates[f] = null;});

        if (updates.studentNumber !== undefined) {
            const num = updates.studentNumber === null ? '' : String(updates.studentNumber).trim();
            if (num && user.role !== 'student')
                return res.status(400).json({message: 'Student numbers can only be assigned to students'});
            if (num) {
                const taken = await User.findOne({where: {studentNumber: num, id: { [Op.ne]: id}}});
                if (taken)
                    return res.status(400).json({message: 'That student number is already assigned to another user'});
            }
            updates.studentNumber = num || null;
        }

        if (updates.isActive !== undefined) {
            if (typeof updates.isActive !== 'boolean')
                return res.status(400).json({message: 'isActive must be true or false'});
            if (id === req.user.id && updates.isActive === false)
                return res.status(400).json({message: 'You cannot deactivate your own account'});
        }

        if (updates.subjects !== undefined) {
            if (!Array.isArray(updates.subjects))
                return res.status(400).json({message: 'Subject must be in list'});
            updates.subjects = updates.subjects.map((s) => String(s).trim()).filter(Boolean);
        }

        const before = user.toJSON();
        await user.update(updates);
        const after = user.toJSON();
        const changed = Object.keys(updates).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
        const profileFields = changed.filter((f) => f !== 'isActive');
        if (profileFields.length) {
            const details = {fields: profileFields};
            if (profileFields.includes('studentNumber')) details.studentNumber = {from: before.studentNumber, to: after.studentNumber};
            await logAction(req, {
                action: 'user.update', targetType: 'user', targetId: id,
                summary: `Edited ${after.name}: ${profileFields.join(', ')}`, details
            });
        }
        if (changed.includes('isActive')) await logAction(req, {
            action: after.isActive ? 'user.active' : 'user.deactive', targetType: 'user', targetId: id,
            summary: `${after.isActive ? 'Activated' : 'Deactivated'} ${after.name}`
        });
        res.json(user);
    } catch (e) {
        if (e instanceof ValidationError)
            return res.status(400).json({message: e.errors[0]?.message || 'Va;idation failed'});
        console.error('updateUserDetails:', e);
        res.status(500).json({message: 'Server error'});
    }
};