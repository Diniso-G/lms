const { Op, where } = require('sequelize');
const {sequelize, User, Course, Assignment, Submission, Quiz, QuizAttempt, UserCourses } = require('../models');
const {computeProgress, getManagedCourse} = require('./progress.controller');
const {logAction} = require('./audit.controller');

const rate = (done, total) => (total ? Math.round((done / total) * 100) : null);
const average = (arr) => {
    const v = arr.filter((x) => x !== null && x !== undefined);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
};
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

const csvCell = (v) => {
    if (v === null || v === undefined) return '';
    let s = String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `${s}`;
    return `"${s.replace(/"/g, '""')}"`;
};

const sendCsv = (res, filename, header, rows) => {
    const lines = [header, ...rows].map((r) => r.map(csvCell).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send('\uFEFF' + lines.join('\r\n'));
};

const adminOnly = (req, res) => {
    if (req.me.role !== 'admin') { res.status(403).json({message: 'Access denied'}); return false;}
    return true;
};

const buildOverview = async () => {
    const [students, lecturers, admins, inactive] = await Promise.all([
        User.count({where: {role: 'student'}}),
        User.count({where: {role: 'lecturer'}}),
        User.count({where: {role: 'admin'}}),
        User.count({where: {isActive: false}}),
    ]);

    const courses = await Course.findAll({
        attributes: ['id', 'title', 'capacity'],
        include: [{model: User, as: 'lecturer', attributes: ['id', 'name']}],
        order: [['title', 'ASC']]
    });

    const courseIds = courses.map((c) => c.id);
    const enrollRows = courseIds.length ? await UserCourses.findAll({
        where: {CourseId: courseIds},
        attributes: ['CourseId', 'UserId', 'status'], raw: true
    }) : [];

    const approved = {};
    const pending = {};
    courseIds.forEach((id) => { approved[id] = []; pending[id] = 0;});
    enrollRows.forEach((r) => {if (r.status === 'approved') approved[r.CourseId].push(r.UserId); else pending[r.CourseId]++; });

    const progress = await computeProgress(approved);
    const rows = courses.map((c) => {
        const recs = Object.values(progress[c.id].students);
        const t = progress[c.id].totals;
        const n = recs.length;
        return {
            id: c.id,
            title: c.title,
            lecturer: c.lecturer ? c.lecturer.name : null,
            enrolled: n,
            pending: pending[c.id],
            capacity: c.capacity,
            assignments: t.assignments,
            quizzes: t.quizzes,
            submissionRate: rate(sum(recs.map((r) => r.assignmentsDone)), t.assignments * n),
            quizCompletionRate: rate(sum(recs.map((r) => r.quizzesDone)), t.quizzes * n),
            avgProgress: average(recs.map((r) => r.percent)),
            avgQuizPercent: average(recs.map((r) => r.avgQuizPercent))
        };
    });

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentSubs = await Submission.findAll({where: {createdAt: { [Op.gte]: since}}, attributes: ['studentId'], group: ['studentId'], raw: true});
    const recentAttempts = await QuizAttempt.findAll({where: {createdAt: { [Op.gte]: since}}, attributes: ['studentId'], group: ['studentId'], raw: true});
    const activeSet = new Set([...recentSubs, ...recentAttempts].map((r) => r.studentId));
    const enrolledSet = new Set(Object.values(approved).flat());
    const activeEnrolled = [...enrolledSet].filter((id) => activeSet.has(id)).length;

    const [registrations] = await sequelize.query(
        "SELECT DATE_FORMAT(createdAt, '%Y-%m') AS month, COUNT(*) AS count FROM Users " +
        "WHERE createdAt >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH) GROUP BY month ORDER BY month"
    );

    const [assignmentsCount, quizzesCount, submissionsCount, attemptsCount] = await Promise.all([
        Assignment.count(),
        Quiz.count({where: {isPublished: true}}),
        Submission.count(),
        QuizAttempt.count({where: {status: 'submitted'}})
    ]);

    return {
        generatedAt: new Date().toISOString(),
        users: {students, lecturers, admins, inactive},
        totals: {
            courses: courses.length,
            enrollments: sum(Object.values(approved).map((a) => a.length)),
            pendingEnrollements: sum(Object.values(pending)),
            assignments: assignmentsCount,
            publishedQuizzes: quizzesCount,
            submissions: submissionsCount,
            quizAttempts: attemptsCount
        },
        activity: { enrolledStudents: enrolledSet.size, activeStudents30d: activeEnrolled},
        registrations: registrations.map((r) => ({month: r.month, count: Number(r.count)})),
        courses: rows
    };
};

exports.getOverview = async (req, res) => {
    try {
        if (!adminOnly(req, res)) return;
        res.json(await buildOverview());
    } catch (e) {
        console.error('getOverview:', e);
        res.status(500).json({message: 'Server error'});
    }
};

exports.overviewCsv = async (req, res) => {
    try {
        if (!adminOnly(req, res)) return;
        const o = await buildOverview();
        await logAction(req, {
            action: 'report.export', targetType: 'report',
            summary: 'Exported the courses overview report (CSV)'
        });
        sendCsv(res, 'courses-overview.csv', 
            ['Course', 'Lecturer', 'Enrolled', 'Pending', 'Capacity', 'Assignments', 'Quizzes',
                'Submission rate %', 'Quiz completion %', 'Average progress %', 'Average quiz score %'],
                o.courses.map((c) => [c.title, c.lecturer, c.enrolled, c.pending, c.capacity, c.assignments, c.quizzes,
                    c.submissionRate, c.quizCompletionRate, c.avgProgress, c.avgQuizPercent]));
    } catch (e) {
        console.error('overviewCsv:', e);
        res.status(500).json({message: 'Server error'});
    }
};

exports.courseCsv = async (req, res) => {
    try {
        const courseId = Number(req.params.courseId);
        if (!Number.isInteger(courseId) || courseId < 1) return res.status(400).json({message: 'Invalid course id'});
        const course = await getManagedCourse(req, res, courseId);
        if (!course) return;

        const students = await course.getUsers({
            attributes: ['id', 'name', 'email', 'studentNumber'],
            through: {where: {status: 'approved'}},
            joinTableAttributes: []
        });

        const progress = await computeProgress({ [courseId]: students.map((s) => s.id)});
        const p = progress[courseId].students;

        await logAction(req, {
            action: 'report.export', targetType: 'course', targetId: courseId,
            summary: `Exported the progress report for "${course.title}" (CSV)`
        });

        sendCsv(res, `courses-${courseId}-progress.csv`, 
            ['Student', 'Email', 'Student number', 'Assignments done', 'Assignments total', 'Quizzes done', 'Quizzes total',
                'Progress %', 'Overdue', 'Late submissions', 'Average quiz score %'],
                students.map((s) => [s.name, s.email, s.studentNumber, p[s.id].assignmentsDone, p[s.id].assignmentsTotal, p[s.id].quizzesDone, p[s.id].quizzesTotal,
                    p[s.id].percent, p[s.id].overdue, p[s.id].late, p[s.id].avgQuizPercent]));
    } catch (e) {
        console.error('courseCsv:', e);
        res.status(500).json({message: 'Server error'});
    }
};

