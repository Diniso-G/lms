const {Course, Announcement, User} = require('../models');
const {notifyUsers} = require('./notification.controller');

exports.createAnnouncement = async (req, res) => {
    try{
        const { content} = req.body;
        const courseId = req.params.courseId;

        if (!content) return res.status(400).json({ message: 'Content is required'});

        const course = await Course.findByPk(courseId);
        if (!course) return res.status(404).json({ message: 'Course nor found'});

        if (course.lecturerId !== req.user.id) return res.status(403).json({ message: 'Not authorised for this course'});

        const announcement = await Announcement.create({ content, courseId});
        res.status(201).json({message: 'Announcement posted', announcement});
    
        const students = await course.getUsers({attributes: ['id'], through: {where: {status: 'approved' } }, joinTableAttributes: [] });
        await notifyUsers(students.map((s) => s.id), {type: 'announcement', message: `New announcement in ${course.title}`, link: `/student/course/${course.id}/announcements`});
    } catch (err){
        console.error('Error! Announcement creation error', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getAnnouncementsForCourse = async (req, res) => {
    try{
        const courseId = req.params.courseId;
        const course = await Course.findByPk(courseId);

        if(!course) {
            return res.status(404).json({message: 'Course not found'});
        }

        if(req.user.role === 'student') {
            const student = await User.findByPk(req.user.id);
            if (!student) {
                return res.status(404).json({message: 'Student not found'});
            }
            const isEnrolled = await course.hasUser(student);

            if(!isEnrolled) {
                return res.status(403).json({message: 'You are not enrolled in this course'});
            }
        }

        const announcement = await Announcement.findAll({ where: {courseId}, order: [['createdAt', 'DESC']]});
        
        res.status(200).json(announcement);

    } catch (err){
        console.error('Error! Announcement fetching error', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.deleteAnnouncement = async (req, res) => {
    try{
        const announcement = await Announcement.findByPk(req.params.id, {include: Course});
        if (!announcement) return res.status(404).json({ message: 'Announcement not found'});

        if (announcement.Course.lecturerId !== req.user.id) return res.status(403).json({ message: 'Not authorised'});

        await announcement.destroy();
        res.status(200).json('Announcement deleted');
    } catch (err){
        console.error('Error! Announcement deletion error', err);
        res.status(500).json({message: 'Server error'});
    }
};
