const { Op} = require('sequelize');
const {Course, Assignment, Submission, Quiz, QuizAttempt, UserCourses } = require('../models');

const MAX_RANGE_DAYS = 100;

exports.getEvents = async (req, res) => {
    try {
        const from = new Date(req.query.from);
        const to = new Date(req.query.to);
        if (isNaN(from) || isNaN(to) || to <= from)
            return res.status(400).json({message: 'Invalid date range'});
        if (to - from > MAX_RANGE_DAYS * 24 * 60 * 60 * 1000)
            return res.status(400).json({message: `The date range can be at most ${MAX_RANGE_DAYS} days`});

        const me = req.me;
        const student = me.role === 'student';

        let courses;
        if (student) {
            const rows = await UserCourses.findAll({
                where: {UserId: me.id, status: 'approved'}, attributes: ['CourseId'], raw: true 
            });
            courses = rows.length ? await Course.findAll({where: {id: rows.map((r) => r.CourseId)}, attributes: ['id', 'title']}) : [];
        } else if (me.role === 'lecturer') {
            courses = await Course.findAll({where: {lecturerId: me.id}, attributes: ['id', 'title']});
        } else {
            courses = await Course.findAll({attributes: ['id', 'title']});
        }  
        
        if (!courses.length) return res.json([]);

        const titles = Object.fromEntries(courses.map((c) => [c.id, c.title]));
        const ids = courses.map((c) => c.id);
        const inRange = { [Op.gte]: from, [Op.lt]: to};

        const assignments = await Assignment.findAll({
            where: {courseId: ids, dueDate: inRange},
            attributes: ['id', 'title', 'courseId', 'dueDate']
        });
        const quizzes = await Quiz.findAll({
            where: { courseId: ids, isPublished: true, [Op.or]: [{opensAt: inRange}, {closesAt: inRange }] },
            attributes: ['id', 'title', 'courseId', 'opensAt', 'closesAt']
        });

        let submitted = new Set();
        let attempted = new Set();
        if (student) {
            if (assignments.length) {
                const subs = await Submission.findAll({
                    where: {assignmentId: assignments.map((a) => a.id), studentId: me.id},
                    attributes: ['assignmentId'], raw: true
                });
                submitted = new Set(subs.map((s) => s.assignmentId));
            }
            if (quizzes.length) {
                const att = await QuizAttempt.findAll({
                    where: {quizId: quizzes.map((q) => q.id), studentId: me.id, status: 'submitted'},
                    attributes: ['quizId'], raw: true
                });
                attempted = new Set(att.map((a) => a.quizId));
            }
        }

       const base = student ? '/student' : '/lecturer';
       const events = [];

       assignments.forEach((a) => events.push({
        id: `a${a.id}`, type: 'assignment_due', title: a.title,
        courseId: a.courseId, courseTitle: titles[a.courseId], date: a.dueDate,
        done: student ? submitted.has(a.id) : null,
        link: `${base}/course/${a.courseId}/assignments`
       }));

       quizzes.forEach((q) => {
        const link = `${base}/course/${q.courseId}/quizzes`;
        if (q.opensAt && q.opensAt >= from && q.opensAt < to) events.push({
            id: `qo${q.id}`, type: 'quiz_opens', title: q.title,
            courseId: q.courseId, courseTitle: titles[q.courseId], date: q.opensAt, done: null, link
        });
        if (q.closesAt && q.closesAt >= from && q.closesAt < to) events.push({
            id: `qc${q.id}`, type: 'quiz_closes', title: q.title,
            courseId: q.courseId, courseTitle: titles[q.courseId], date: q.closesAt, 
            done: student ? attempted.has(q.id) : null, link
        });
       });

       events.sort((a, b) => new Date(a.date) - new Date(b.date));
       res.json(events);
    } catch (e) {
        console.error('getEvents:', e);
        res.status(500).json({message: 'Server error'});
    }
};