const { where } = require('sequelize');
const {Course, Quiz, Assignment, Submission, QuizAttempt, UserCourses } = require('../models');


const AT_RISK_BELOW = 50;

const parseId = (v) => {const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
const pct = (done, total) => (total ? Math.round((done / total) * 100) : null);

const computeProgress =  async (courseStudents) => {
    const courseIds = Object.keys(courseStudents).map(Number).filter(Number.isInteger);
    const result = {};

    courseIds.forEach((c) => {result[c] = {totals: {assignments: 0, quizzes: 0}, students: {}}; });
    if (!courseIds.length) return result;
    
    const allStudents = [...new Set(Object.values(courseStudents).flat())];
    const now = new Date();

    const assignments = await Assignment.findAll({where: {courseId: courseIds}, attributes: ['id', 'courseId', 'dueDate']});
    const quizzes = await Quiz.findAll({where: {courseId: courseIds, isPublished: true}, attributes: ['id', 'courseId', 'closesAt']});
    
    const subs = assignments.length && allStudents.length ? await Submission.findAll({where: {assignmentId: assignments.map((a) => a.id), studentId: allStudents}, attributes: ['assignmentId', 'studentId', 'isLate']}) : [];
    const attempts = quizzes.length && allStudents.length ? await QuizAttempt.findAll({where: {quizId: quizzes.map((q) => q.id), studentId: allStudents, status: 'submitted'}, attributes: ['quizId', 'studentId', 'score', 'maxScore']}) : [];
    
    const submitted = new Map();
    subs.forEach((s) => {
        const k = `${s.assignmentId}:${s.studentId}`;
        submitted.set(k, !!(submitted.get(k) || s.isLate));
    });
    const bestQuiz = new Map();
    attempts.forEach((a) => {
        const p = a.maxScore ? (a.score / a.maxScore) * 100 : 0;
        const k = `${a.quizId}:${a.studentId}`;
        if (!bestQuiz.has(k) || p > bestQuiz.get(k)) bestQuiz.set(k, p);
    });

    for (const courseId of courseIds) {
        const cA = assignments.filter((a) => a.courseId === courseId);
        const cQ = quizzes.filter((q) => q.courseId === courseId);
        result[courseId].totals = {assignments: cA.length, quizzes: cQ.length};

        for (const sid of courseStudents[courseId]) {
            let aDone = 0, late = 0, overdue = 0, qDone = 0, pctSum = 0;
            for (const a of cA) {
                const k = `${a.id}:${sid}`;
                if (submitted.has(k)) { aDone++; if (submitted.get(k)) late++;}
                else if (a.dueDate && a.dueDate < now) overdue++;
            }

            for (const q of cQ) {
                const k = `${q.id}:${sid}`;
                if (bestQuiz.has(k)) { qDone++; pctSum += bestQuiz.get(k)}
                else if (q.closesAt && q.closesAt < now) overdue++;
            }

            const total = cA.length + cQ.length;
            const done = aDone + qDone;
            result[courseId].students[sid] = {
                assignmentsDone: aDone, assignmentsTotal: cA.length,
                quizzesDone: qDone, quizzesTotal: cQ.length,
                done, total, percent: pct(done, total),
                overdue, late,
                avgQuizPercent: qDone ? Math.round(pctSum / qDone) : null
            };
        }
    }
    return result;
};

exports.computeProgress = computeProgress;

const getManagedCourse = async (req, res, courseId) => {
    const course = await Course.findByPk(courseId);
    if (!course) { res.status(404).json({message: 'Course not found'}); return null;}
    if (req.me.role !== 'admin' && course.lecturerId !== req.me.id) {
        res.status(403).json({message: 'Access denied'});
        return null;
    }
    return course;
};

exports.getManagedCourse = getManagedCourse;

exports.getMyProgress = async (req, res) => {
    try {
        if (req.me.role !== 'student') return res.json([]);
        const courses = await req.me.getCourses({
            attributes: ['id'],
            through: {where: {status: 'approved'}},
            joinTableAttributes: []
        });
        const courseIds = courses.map((r) => r.id);
        const progress = await computeProgress(Object.fromEntries(courseIds.map((c) => [c, [req.me.id]])));
        res.json(courseIds.map((c) => ({ courseId: c, ...progress[c].students[req.me.id] })));
    } catch (e) {
        console.error('getMyProgress:', e);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getMyCourseDetail = async (req, res) => {
    try {
        if (req.me.role !== 'student') return res.status(403).json({message: 'Students only'});
        const courseId = parseId(req.params.courseId);
        if (!courseId) return res.status(400).json({message: 'Invalid course id'});
        
        const enrolled = await UserCourses.findOne({where: {UserId: req.me.id, CourseId: courseId, status: 'approved'}});
        if (!enrolled) return res.status(403).json({message: 'You are not enrolled in this course'});
        
        const progress = await computeProgress({[courseId]: [req.me.id]});
        const now = new Date();

        const assignments = await Assignment.findAll({
            where: {courseId}, attributes: ['id', 'title', 'dueDate'], order: [['dueDate', 'ASC'], ['id', 'ASC']]
        });

        const subs = assignments.length ? await Submission.findAll({
            where: {assignmentId: assignments.map((a) => a.id), studentId: req.me.id}, attributes: ['assignmentId', 'isLate']
        }) : [];

        const subMap = new Map();
        subs.forEach((s) => subMap.set(s.assignmentId, !!(subMap.get(s.assignmentId) || s.isLate)));

        const quizzes = await Quiz.findAll({
            where: {courseId, isPublished: true}, attributes: ['id', 'title', 'opensAt', 'closesAt'], order: [['id', 'ASC']]
        });
        
        const attempts = quizzes.length ? await QuizAttempt.findAll({
            where: {quizId: quizzes.map((q) => q.id), studentId: req.me.id, status: 'submitted'}, 
            attributes: ['quizId', 'score', 'maxScore']
        }) : [];
        const best = new Map();
        attempts.forEach((a) => {
            const p = a.maxScore ? Math.round((a.score / a.maxScore) * 100) : 0;
            if (!best.has(a.quizId) || p > best.get(a.quizId)) best.set(a.quizId, p);
        });

        res.json({
            progress: progress[courseId].students[req.me.id],
            assignments: assignments.map((a) => ({
                id: a.id, title: a.title, dueDate: a.dueDate,
                status: subMap.has(a.id) ? (subMap.get(a.id) ? 'late' : 'done') : a.dueDate && a.dueDate < now ? 'overdue' : 'pending'
            })),
            quizzes: quizzes.map((q) => ({
                id: q.id, title: q.title, closesAt: q.closesAt,
                bestPercent: best.has(q.id) ? best.get(q.id) : null,
                status: best.has(q.id) ? 'done' : q.closesAt && q.closesAt < now ? 'missed' : q.opensAt && q.opensAt > now ? 'upcoming' : 'pending'
            }))
        });
    } catch (e) {
        console.error('getMyCourseDeatil', e)
        res.status(500).json({message: 'Server error'});
    }
};

exports.getCourseProgress = async (req, res) => {
    try {
        const courseId = parseId(req.params.courseId);
        if (!courseId) return res.status(400).json({message: 'Invalid course id'});
        
        const course = await getManagedCourse(req, res, courseId);
        if (!course) return;

        const students = await course.getUsers({
            attributes: ['id', 'name', 'email'],
            through: {where: {status: 'approved'}},
            joinTableAttributes: []
        });
        
        const progress = await computeProgress({[courseId]: students.map((s) => s.id)});
        const p = progress[courseId];

        const rows = students.map((s) => ({ id: s.id, name: s.name, email: s.email, ...p.students[s.id] }));
        rows.sort((a, b) => (a.percent ?? 101) - (b.percent ?? 101));

        const percents = rows.map((r) => r.percent).filter((x) => x !== null);
        res.json({
            course: {id: course.id, title: course.title},
            summary: {
                students: rows.length,
                assignments: p.totals.assignments,
                quizzes: p.totals.quizzes,
                average: percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : null,
                atRisk: rows.filter((r) => r.percent !== null && r.percent < AT_RISK_BELOW).length,
                withOverdue: rows.filter((r) => r.overdue > 0).length,
                completed: rows.filter((r) => r.percent === 100).length,
                atRiskBelow: AT_RISK_BELOW
            },
            students: rows
        });
    } catch (e) {
        console.error('getCourseProgress', e)
        res.status(500).json({message: 'Server error'});
    }
};

