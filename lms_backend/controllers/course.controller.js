const { where, json } = require('sequelize');
const {Course, User, UserCourses} = require('../models');

const {notifyUsers} = require('./notification.controller');
const { logAction } = require('./audit.controller');
//CREATE COURSE
exports.createCourse = async (req, res) => {
    try{
        const { title, description, capacity, requiresApproval} = req.body;
        if (!title || !description){
            return res.status(400).json({message: 'Title and description are required'});
        }
        const cap = capacity === '' || capacity == null ? null : Number(capacity);
        if (cap !== null && (!Number.isInteger(cap) || cap < 1))
            return res.status(400).json({message: 'Capacity must be a whole number of 1 or more'});
        const course = await Course.create({ 
            title, 
            description, 
            lecturerId: req.user.id, 
            capacity: cap,
            requiresApproval: requiresApproval === true || requiresApproval === 'true'});
        res.status(201).json({message: 'Course Created', course});
    
    } catch (err){
        console.error('Error! Creation error:', err);
        res.status(500).json({message: 'Server error'});
    }

};

//GET ALL COURSES
exports.getCourses = async (req, res) => {
    try{
        let courses;
        if (req.user.role === 'lecturer') {
            courses = await Course.findAll({
                where: { lecturerId: req.user.id},
                attributes: ['id', 'title', 'description', 'capacity', 'documentPath']
            });
        } else {
            courses = await Course.findAll({
                attributes: ['id', 'title', 'description', 'capacity', 'documentPath']
            });
        }
        res.status(200).json(courses);
    } catch (err){
        console.error('Error! Fetching error:', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getCourseById = async (req, res) => {
    try {
        const courseId = req.params.id;
        const course = await Course.findByPk(courseId, { attributes: ['id', 'title', 'description', 'capacity', 'documentPath', 'lecturerId']});

        if (!course) {
            return res.status(404).json({message: "Course not found"});
        }

        if(req.user.role === 'student') {
            const student = await User.findByPk(req.user.id);
            const isEnrolled = await course.hasUser(student);

            if(!isEnrolled) {
                return res.status(403).json({message: 'You are not enrolled in this course'});
            }
        }
        
        res.status(200).json(course);
    } catch (err) {
        console.error("Error frtching curse error", err);
        res.status(500).json({ message: 'Server error'});
    }
};

//ENROL IN COURSE
exports.enrolCourse = async (req, res) => {
    try{
        const userId = req.user.id;
        const courseId = req.params.id;

        const course = await Course.findByPk(courseId);
        if (!course) return res.status(404).json({ error: 'Course not found'});

        const user = await User.findByPk(userId);
        if (!user) return res.status(404).json({ error: 'User not found'});

        //await course.addUser(user);
        //res.status(200).json({message: ` User enrolled in course: ${course.title}`});
    
        if (await course.hasUser(user)) return res.status(400).json({message: 'Already enrolled or waiting for approval'});

        if (course.capacity) {
            const taken = await UserCourses.count({where: {CourseId: course.id, status: 'approved'}});
            if (taken >= course.capacity) return res.status(400).json({message: 'This course is full'});
        }

        const status = course.requiresApproval ? 'pending' : 'approved';
        //await course.addUser(req.user.id, {through: {status} });
        console.log('requiresApproval =', course.requiresApproval, '-> status =', status);
        await course.addUser(user, {through: {status} });
        if (status === 'pending' && course.lecturerId) {
            await notifyUsers([course.lecturerId], {
                type: 'enrollment',
                message: `${user.name} asked to join ${course.title}`,
                link: `/lecturer/course/${course.id}`
            });
        }

        res.status(201).json({
            status, 
            message: status === 'pending' ? 'Request sent. Waiting for the lecturer to approve.' : 'Enrolled successfully'});
    
        //const student = await User.findByPk( req.user.id, {attributes: ['name'] });
        //await notifyUsers([course.lecturerId], {type: 'enrollment', message: `${student.name} asked to join ${course.title}`, link: `/lecturer/course/${course.id}`});

    } catch (err){
        console.error('Error! Enrolling in course', err);
        res.status(500).json({message: 'Server error'});
    }

};

const canManage = (req, course) => req.user.role === 'admin' || course.lecturerId === req.user.id;

exports.getPendingRequests = async (req, res) => {
    const course = await Course.findByPk(req.params.id);
    if (!course) return res.status(404).json({message: 'Course not found'});
    if (!canManage(req, course)) return res.status(403).json({message: 'Access denied'});
    const users = await course.getUsers({
        attributes: ['id', 'name', 'email'], 
        through: {where: {status: 'pending' } }, 
        joinTableAttributes: []});
    res.json(users);
};

exports.decideEnrollment = async (req, res) => {
    console.log('decideEnrollment called', req.params, req.body);
    try{
        const {id, userId} = req.params;
        const course = await Course.findByPk(id);
        if (!course) return res.status(404).json({message: 'Course not found'});
        if (!canManage(req, course)) return res.status(403).json({message: 'Access denied'});
        const where = {CourseId: id, UserId: userId, status: 'pending' };

        const approve = req.body.approve === true || req.body.approve === 'true';

        if (approve) {
            if (course.capacity) {
                const taken = await UserCourses.count({where: {CourseId: id, status: 'approved'}});
                if (taken >= course.capacity) return res.status(409).json({message: 'This course is full'});
            }
            const [changed] = await UserCourses.update({status: 'approved'}, {where });
        
            const student = await User.findByPk(userId, {attributes: ['name']});
            await logAction(req, {
                action: req.body.approve ? 'enrollment.approve' : 'enrollment.reject', 
                targetType: 'course', targetId: course.id, 
                summary: `${req.body.approve ? 'Approved' : 'Rejected'} ${student ? student.name : `user #${userId}`} for "${course.title}"` });

            if (!changed) return res.status(404).json({message: 'No pending request found this student'});
            
        } else {
            const removed = await UserCourses.destroy({where });
            if (!removed) return res.status(404).json({message: 'No pending request found for this student'})

        }
        await notifyUsers([Number(userId)], {
            type: 'enrollment', 
            message: approve 
                ? `Your request to join ${course.title} was approved` 
                : `Your request to join ${course.title} was declined`, 
            link: approve ? `/student/course/${course.id}` : null 
        });

        res.json({message: approve ? 'Approved': 'Rejected'});
    }catch (e) {
        console.error('decideEnrollment:', e);
        res.status(500).json({message: 'Server error'});
    }
};

exports.unenrolCourse = async (req, res) => {
    try{
        const userId = req.user.id;
        const courseId = req.params.id;

        const course = await Course.findByPk(courseId);
        if (!course) return res.status(404).json({ error: 'Course not found'});

        const user = await User.findByPk(userId);
        if (!user) return res.status(404).json({ error: 'User not found'});

        const enrolled = await course.hasUser(userId);
        if (!enrolled) return res.status(400).json({ message: 'You are not enrolled in this course'});

        await course.removeUser(user);
        res.status(200).json({message: ` Unenroll from course: ${course.title}`});
    } catch (err){
        console.error('Error! Uenrolling in course', err);
        res.status(500).json({message: 'Server error'});
    }

};

exports.updateCourse = async (req, res) => {
    try{
        const courseId = req.params.id;
        const { title, description, capacity, requiresApproval} = req.body;
        const cap = capacity === '' || capacity == null ? null : Number(capacity);
        if (cap !== null && (!Number.isInteger(cap) || cap < 1))
            return res.status(400).json({message: 'Capacity must ne a whole number of 1 or more'});

        const course = await Course.findByPk(courseId);
        if (!course) return res.status(404).json({ error: 'Course not found'});

        if (course.lecturerId !== req.user.id) return res.status(403).json({ message: 'Not authorised for this course'});

        if (capacity !== undefined && cap !== null) {
            const taken = await UserCourses.count({where: {CourseId: course.id, status: 'approved'}});
            if (cap < taken)
                return res.status(400).json({message: `${taken} students are already enrolled, so capacityy can't be lower than that`});
        }
        if (title) course.title = title;
        if (description) course.description = description;
        
        if (capacity !== undefined) course.capacity = cap;
        if (requiresApproval !== undefined) course.requiresApproval = requiresApproval === true || requiresApproval === 'true';
        await course.save();
        res.status(200).json({message: 'Course updated', course});
    } catch (err){
        console.error('Error! Updating error', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.deleteCourse = async (req, res) => {
    try{
        const courseId = req.params.id;

        const course = await Course.findByPk(courseId);
        if (!course) return res.status(404).json({ error: 'Course not found'});

        if (course.lecturerId !== req.user.id) return res.status(403).json({ message: 'Not authorised for this course'});

        await course.destroy();
        res.status(200).json({message: 'Course deleted'});
    } catch (err){
        console.error('Error! Deleting error', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getEnrolledStudents = async (req, res) => {
    try{
        const courseId = req.params.id;

        const course = await Course.findByPk(courseId, {include: {model: User, attributes: ['id', 'name', 'email'], through: { attributes: [], where: {status: 'approved'}}}
        });
        if (!course) return res.status(404).json({ error: 'Course not found'});

        if (course.lecturerId !== req.user.id) return res.status(403).json({ message: 'Not authorised for this course'});

        res.status(200).json(course.Users);
    } catch (err){
        console.error('Error! Fetching students error', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getMyCourses = async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findByPk(userId, {
            include: {
                model: Course, attributes: ['id', 'title', 'description', 'documentPath', 'capacity'],
                through: { attributes: [], where: {status: 'approved' } },
                include: [{model: User, as: 'lecturer', attributes: ['id', 'name']}]
            }
        });
        if (!user) return res.status(404).json({ message: 'User not found'});
        res.json(user.Courses);
    } catch (err) {
        console.error(err);
        res.status(500).json({message: 'Server error'});
    }
};

