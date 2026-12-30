const {ValidationError} = require('sequelize');
const {sequelize, Course, Quiz, QuizQuestion, QuizOption, QuizAttempt, User, QuizAnswer, UserCourses } = require('../models');
const { notifyUsers } = require('./notification.controller');
const { text } = require('express');

const { logAction } = require('./audit.controller');

const MAX_QUESTIONS = 50;
const MAX_OPTIONS = 6;

const parseId = (v) => {const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
const parseDate = (v) => {
    if (v === undefined || v === null || v === '') return null;
    const d = new Date(v);
    return isNaN(d) ? undefined : d;
};

const handleError = (res, err, label) => {
    if (err instanceof ValidationError)
        return res.status(400).json({message: err.errors[0]?.message || 'Validation failed'});
    console.error(`${label}:`, err);
    return res.status(500).json({message: 'Server error'});
};

const getManagedCourse = async (req, res, courseId) => {
    const course = await Course.findByPk(courseId);
    if (!course) { res.status(404).json({message: 'Course not found'}); return null;}
    if (req.me.role !== 'admin' && course.lecturerId !== req.me.id) {
        res.status(403).json({message: 'Access denied'});
        return null;
    }
    return course;
};

const getManagedQuiz = async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({message: 'Invalid quiz id'}); return null;}
    
    const quiz = await Quiz.findByPk(id);
    if (!quiz) { res.status(404).json({message: 'Quiz not found'}); return null;}
    const course = await getManagedCourse(req, res, quiz.courseId);
    return course ? quiz : null;
};

const parseSettings = (b) => {
    const title = String(b.title ?? '').trim();
    if (!title) return {error: 'Title is required'};
    if (title.length > 255) return {error: 'Title is too long (max 255 characters)'};

    const description = b.description ? String(b.description).trim() : null;
    if (description && description.length > 2000) return {error: 'Description is too long (max 1000 characters)' };

    let timeLimitMinutes = null;
    if (b.timeLimitMinutes !== undefined && b.timeLimitMinutes !== null && b.timeLimitMinutes !== '') {
        timeLimitMinutes = Number(b.timeLimitMinutes);
        if (!Number.isInteger(timeLimitMinutes) || timeLimitMinutes < 1 || timeLimitMinutes > 600)
            return {error : 'Time limit must be a wholr number of minutes between 1 and 600'};
    }

    const opensAt = parseDate(b.opensAt);
    const closesAt = parseDate(b.closesAt);
    if (opensAt === undefined || closesAt === undefined) return {error: 'Invalid date'};
    if (opensAt && closesAt && closesAt <= opensAt)
        return {error: 'The closing date must be after the opening date'};

    const maxAttempts = b.maxAttempts === undefined || b.maxAttempts === '' ? 1 : Number(b.maxAttempts);
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5)
        return {error: 'Attempst must be a whole number between 1 and 5'};
    
    const showAnswers = b.showAnswers || 'after_submit';
    if (!['after_submit', 'after_close', 'never'].includes(showAnswers))
        return {error: 'Invalid answer visibility setting'};

    return {data: {title, description, timeLimitMinutes, opensAt, closesAt, maxAttempts, showAnswers}};
};

const parseQuestions = (questions) => {
    if (!Array.isArray(questions)) return {error: 'Questions must be a list'};
    if (questions.length > MAX_QUESTIONS) return {error: `Aquiz can have at most ${MAX_QUESTIONS} questions`};

    const out = [];
    for (let i = 0; i < questions.length; i++) {
        const q = questions[i] || {};
        const n = i + 1;
        const text = String(q.text ?? '').trim();
        if (!text) return {error: `Question ${n} has no text`};
        if (text.length > 1000) return {error: `Question ${n} is too long (max 1000 characters)`};

        if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > MAX_OPTIONS)
            return {error: `Question ${n} needs between 2 and ${MAX_OPTIONS} options`};

        const options = q.options.map((o) => ({
            text: String((o || {}).text ?? '').trim(),
            isCorrect: (o || {}).isCorrect === true
        }));
        if (options.some((o) => !o.text)) return {error: `Question ${n} has an empty option`}
        if (options.some((o) => o.text.length > 500)) return {error: `An option in question ${n} is too long (max 500 characters)`};
        if (options.filter((o) => o.isCorrect).length !== 1) return {error: `Question ${n} must have axactly one correct answer`};

        out.push({text, options});
    }
    return {data: out};
};

const saveQuestions = async (quizId, questions, t) => {
    for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const question = await QuizQuestion.create(
            { quizId, text: q.text, position: i, points: 1}, {transaction: t});

        await QuizOption.bulkCreate(
            q.options.map((o, j) => ({ questionId: question.id, text: o.text, isCorrect: o.isCorrect, position: j})),
            {transaction: t}
        );
    }
};

const loadFullQuiz = (id) => Quiz.findByPk(id, {
    include: [{ model: QuizQuestion, as: 'questions', include: [{ model: QuizOption, as: 'options'}] }],
    order: [
        [{ model: QuizQuestion, as: 'questions'}, 'position', 'ASC'],
        [{ model: QuizQuestion, as: 'questions'}, { model: QuizOption, as: 'options'}, 'position', 'ASC']
    ]
});



exports.listManaged = async (req, res) => {
    try {
        const courseId = parseId(req.params.courseId);
        if (!courseId) return res.status(400).json({message: 'Invalid course id'});
        if (!(await getManagedCourse(req, res, courseId))) return;

        const quizzes = await Quiz.findAll({where: {courseId}, order: [['createdAt', 'DESC']]});
        const ids = quizzes.map((q) => q.id);
        const qRows = ids.length? await QuizQuestion.count({where: {quizId: ids},group: ['quizId'] }) : [];
        const aRows = ids.length? await QuizAttempt.count({where: {quizId: ids},group: ['quizId'] }) : [];
        const toMap = (rows) => Object.fromEntries(rows.map((r) => [r.quizId, r.count]));
        const questionCounts = toMap(qRows);
        const attemptCounts = toMap(aRows);

        res.json(quizzes.map((q) => ({
            ...q.toJSON(), questionCount: questionCounts[q.id] || 0, attemptCount: attemptCounts[q.id] || 0
        })));
    } catch (e) {
        handleError(res, e, 'listManaged');
    }
};

exports.createQuiz = async (req, res) => {
    try {
        const courseId = parseId(req.params.courseId);
        if (!courseId) return res.status(400).json({message: 'Invalid course id'});
        if (!(await getManagedCourse(req, res, courseId))) return;

        const s = parseSettings(req.body);
        if (s.error) return res.status(400).json({message: s.error});
        const q = parseQuestions(req.body.questions ?? []);
        if (q.error) return res.status(400).json({message: q.error});

        const quiz = await sequelize.transaction(async (t) => {
            const created = await Quiz.create({...s.data, courseId}, {transaction: t});
            await saveQuestions(created.id, q.data, t);
            return created;
        });
        res.status(201).json(await loadFullQuiz(quiz.id));
    } catch (e) {
        handleError(res, e, 'createQuiz');
    }
};

exports.getManaged = async (req, res) => {
    try {
        const quiz = await getManagedQuiz(req, res);
        if (!quiz) return;

        const full = await loadFullQuiz(quiz.id);
        const hasAttempts = (await QuizAttempt.count({where: {quizId: quiz.id} })) > 0;
        res.json({ ...full.toJSON(), hasAttempts});
    } catch (e) {
        handleError(res, e, 'getManaged');
    }
};

exports.updateQuiz = async (req, res) => {
    try {
        const quiz = await getManagedQuiz(req, res);
        if (!quiz) return;

        const s = parseSettings(req.body);
        if (s.error) return res.status(400).json({message: s.error});
        
        const oldClose = quiz.closesAt ? quiz.closesAt.getTime() : null;
        const newClose = s.data.closesAt ? s.data.closesAt.getTime() : null;
        if (oldClose !== newClose) s.data.reminderSent = false;

        let questions = null;
        if (req.body.questions !== undefined) {
            const attempted = (await QuizAttempt.count({where: {quizId: quiz.id} })) > 0;
            if (attempted)
                return res.status(409).json({message: 'Questions are locked because students have already attempted this quiz. You can still change the title, dates, time limit and other settings.'});

            const q = parseQuestions(req.body.questions);
            if (q.error) return res.status(400).json({message: q.error});

            if (quiz.isPublished && q.data.length === 0)
                return res.status(400).json({message: 'A published quiz needs at least one question. Unpublish it first.'});
            questions = q.data;
        }

        await sequelize.transaction(async (t) => {
            await quiz.update(s.data, {transaction: t});
            if (questions) {
                const old = await QuizQuestion.findAll({where: {quizId: quiz.id}, attributes: ['id'], transaction: t});
                const oldIds = old.map((o) => o.id);
                if (oldIds.length) {
                    await QuizOption.destroy({where: {questionId: oldIds}, transaction: t});
                    await QuizQuestion.destroy({where: {id: oldIds}, transaction: t});
                }
                await saveQuestions(quiz.id, questions, t);
            }
        });
        res.json(await loadFullQuiz(quiz.id));
    } catch (e) {
        handleError(res, e, 'updateQuiz');
    }
};

exports.setPublished = async (req, res) => {
    try {
        const quiz = await getManagedQuiz(req, res);
        if (!quiz) return;
        if (typeof req.body.publish !== 'boolean')
            return res.status(400).json({message: 'publish must be true or false'});
        
        if (req.body.publish) {
            const count = await QuizQuestion.count({where: {quizId: quiz.id }});
            if (count < 1) return res.status(400).json({message: 'Add at least one question before publishing'});
        }

        await quiz.update({isPublished: req.body.publish});

        if (req.body.publish && !quiz.publishNotified) {
            try {
                const course = await Course.findByPk(quiz.courseId);
                const students = await course.getUsers({
                    attributes: ['id'],
                    through: {where: {status: 'approved'}},
                    joinTableAttributes: []
                });
                const when = quiz.opensAt && quiz.opensAt > new Date()
                    ? ` (opens ${quiz.opensAt.toLocaleString()})`
                    : quiz.closesAt ? ` (closes ${quiz.closesAt.toLocaleString()})` : '';

                await notifyUsers(students.map((s) => s.id), {
                    type: 'quiz',
                    message: `New quiz "${quiz.title}" in ${course.title}${when}`,
                    link: `/student/course/${course.id}/quizzes`
                });
                const closeSoon = quiz.closesAt && quiz.closesAt.getTime() - Date.now() < 24 * 60 * 60 * 1000;
                await quiz.update({publishNotified: true, ...Course(closeSoon ? {reminderSent: true} : {}) });
            } catch (e) {
                console.error('Quiz publish notification failed:', e);
            }
        }
        res.json({isPublished: quiz.isPublished, message: quiz.isPublished ? 'Quiz published' : 'Quiz unpublished'});
    } catch (e) {
        handleError(res, e, 'setPublished');
    }
};

exports.deleteQuiz = async (req, res) => {
    try {
        const quiz = await getManagedQuiz(req, res);
        if (!quiz) return;

        const attemptCount = await QuizAttempt.count({where: {quizId: quiz.id}});
        const title = quiz.title;
        await quiz.destroy();
        await logAction(req, {
            action: 'quiz.delete', targetType: 'quiz', 
            targetId: Number(req.params.id), 
            summary: `Deleted quiz "${title}"`, details: {attemptsDeleted: attemptCount} });

        res.json({ message: 'Quiz deleted'});
    } catch (e) {
        handleError(res, e, 'deleteQuiz');
    }
};


const GRACE_MS = 30 * 1000;

const requireStudent = (req, res) => {
    if (req.me.role !== 'student') {
        res.status(403).json({message: 'Only students can take quizzes' });
        return false;
    }
    return true;
};

const isEnrolled = async (userId, courseId) => 
    !!(await UserCourses.findOne({where: { UserId: userId, CourseId: courseId, status: 'approved'}}));

const attemptDeadline = (attempt, quiz) => {
    const times = [];
    if (quiz.timeLimitMinutes) times.push(new Date(attempt.startedAt).getTime() + quiz.timeLimitMinutes * 60000);
    if (quiz.closesAt) times.push(new Date(quiz.closesAt).getTime());
    return times.length ? new Date(Math.min(...times)) : null;
};

const isExpired = (attempt, quiz) => {
    const d = attemptDeadline(attempt, quiz);
    return !!d && Date.now() > d.getTime() + GRACE_MS;
};

const loadQuestionsWithKey = (quizId, t) => QuizQuestion.findAll({
    where: {quizId},
    include: [{ model: QuizOption, as: 'options', attributes: ['id', 'text', 'isCorrect', 'position']}],
    order: [['position', 'ASC'], [{ model: QuizOption, as: 'options'}, 'position', 'ASC']],
    transaction: t
});

const finalizeAttempt = async (attemptId, quiz, endedAt = new Date()) => {
    const attempt = await QuizAttempt.findByPk(attemptId);
    if (!attempt || attempt.status === 'submitted') return attempt;

    const questions = await loadQuestionsWithKey(quiz.id);
    const answers = await QuizAnswer.findAll({where: attemptId});
    const chosen = Object.fromEntries(answers.map((a) => [a.questionId, a.optionId]));

    let score = 0;
    let maxScore = 0;
    for (const q of questions) {
        maxScore += q.points;
        const correct = q.options.find((o) => o.isCorrect);
        if (correct && chosen[q.id] === correct.id) score += q.points;
    }
    await QuizAttempt.update({status: 'submitted', submittedAt: endedAt, score, maxScore}, {where: {id: attemptId, status: 'in_progress'}} );
    return QuizAttempt.findByPk(attemptId);    
};

const settleExpired = async (quiz, where = {}) => {
    const open = await QuizAttempt.findAll({where: {quizId: quiz.id, status: 'in_progress', ...where}});
    for (const a of open) {
        if (isExpired(a, quiz)) await finalizeAttempt(a.id, quiz, attemptDeadline(a.quiz));
    }
};

const applyAnswers = async (attemptId, questions, answers) => {
    const byQuestion = Object.fromEntries(questions.map((q) => [q.id, q]));
    for (const [qKey, oVal] of Object.entries(answers || {})) {
        const q = byQuestion[Number(qKey)];
        if (!q) return 'Unknown question in answers';

        if (oVal === null || oVal === undefined || oVal === '') {
            await QuizAnswer.destroy({where: {attemptId, questionId: q.id}});
            continue;
        }

        const optionId = Number(oVal);
        if (!q.options.some((o) => o.id === optionId)) return 'Invalid option in answers';


        const existing = await QuizAnswer.findOne({where: {attemptId}, questionId: q.id});
        if (existing) {
            await existing.update({optionId});
        } else {
            try {
                await QuizAnswer.create({attemptId, questionId: q.id, optionId });
            } catch (e) {
                if (e.name !== 'SequelizeUniqueConstraintError') throw e;
                await QuizAnswer.update({optionId}, {where: {attemptId, questionId: q.id}});
            }
        }
    }
    return null;    
};

const loadOwnAttempt = async (req, res) => {
    const id = parseId(req.params.attemptId);
    if (!id) { res.status(400).json({message: 'Invalid attempt id'}); return null;}
    const attempt = await QuizAttempt.findByPk(id);
    if (!attempt || attempt.studentId !== req.me.id) {
        res.status(404).json({message: 'Attempt not fount'});
        return null;
    }

    const quiz = await Quiz.findByPk(attempt.quizId);
    if (!quiz) {res.status(404).json({message: 'Quiz not found' }); return null; }
    return {attempt, quiz};
};

const buildTakePayload = async (attempt, quiz) => {
    const questions = await QuizQuestion.findAll({
        where: {quizId: quiz.id},
        attributes: ['id', 'text', 'position'],
        include: [{model: QuizOption, as: 'options', attributes: ['id', 'text', 'position']}],
        order: [['position', 'ASC'], [{model: QuizOption, as: 'options'}, 'position', 'ASC']]
    });

    const saved = await QuizAnswer.findAll({where: {attemptId: attempt.id}});
    const deadline = attemptDeadline(attempt, quiz);
    return {
        attemptId: attempt.id,
        quiz: {id: quiz.id, title: quiz.title, description: quiz.description, timeLimitMinutes: quiz.timeLimitMinutes, courseId: quiz.courseId},
        startedAt: attempt.startedAt,
        deadline: deadline ? deadline.toISOString() : null,
        serverNow: new Date().toISOString(),
        questions: questions.map((q) => ({
            id: q.id,
            text: q.text,
            options: q.options.map((o) => ({id: o.id, text: o.text }))
        })),
        answers: Object.fromEntries(saved.map((a) => [a.questionId, a.optionId]))
    };
};

exports.listForStudent = async (req, res) => {
    try {
        if (!requireStudent(req, res)) return;
        const courseId = parseId(req.params.courseId);
        if (!courseId) return res.status(400).json({message: 'Invalid course id'});
        if (!(await isEnrolled(req.me.id, courseId)))
            return res.status(403).json({message: 'You are not enrolled in this course'});

        const quizzes = await Quiz.findAll({where: {courseId, isPublished: true}, order: [['createdAt', 'DESC']] });
        for (const q of quizzes) await settleExpired(q, {studentId: req.me.id });

        const ids = quizzes.map((q) => q.id);
        const attempts = ids.length ? await QuizAttempt.findAll({where: {quizId: ids, studentId: req.me.id } }) : [];
        const qRows = ids.length ? await QuizQuestion.count({where: {quizId: ids}, group: ['quizId']}) : [];
        const questionCounts = Object.fromEntries(qRows.map((r) => [r.quizId, r.count]));
        const now = new Date();

        res.json(quizzes.map((q) => {
            const mine = attempts.filter((a) => a.quizId === q.id);
            const submitted = mine.filter((a) => a.status === 'submitted');
            const inProgress = mine.find((a) => a.status === 'in_progress');
            const best = submitted.reduce((b, a) => (!b || a.score > b.score ? a : b), null);
            const status = q.opensAt && q.opensAt > now ? 'upcoming' : q.closesAt && q.closesAt <= now ? 'closed' : 'open';

            const attemptsLeft = Math.max(q.maxAttempts - submitted.length, 0);
            return {
                id: q.id,
                title: q.title,
                description: q.description,
                timeLimitMinutes: q.timeLimitMinutes,
                opensAt: q.opensAt,
                closesAt: q.closesAt,
                maxAttempts: q.maxAttempts,
                questionCount: questionCounts[q.id] || 0,
                status,
                attemptedUsed: submitted.length,
                attemptsLeft,
                inProgressAttemptId: inProgress ? inProgress.id : null,
                best: best ? { attemptId: best.id, score: best.score, maxScore: best.maxScore} : null,
                canStart: status === 'open' && (!!inProgress || attemptsLeft > 0)
            };
        }));
    } catch (e) {
        handleError(res, e, 'listForStudent');
    }
};

exports.startAttempt = async (req, res) => {
    try {
        if (!requireStudent(req, res)) return;
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({message: 'Invalid quiz id'});

        const base = await Quiz.findByPk(id);
        if (!base || !base.isPublished) return res.status(404).json({message: 'Quiz not found'});
        if (!(await isEnrolled(req.me.id, base.courseId)))
            return res.status(403).json({message: 'You are not enrolled in this course'});

        const now = new Date();
        if (base.opensAt && base.opensAt > now) return res.status(403).json({message: 'This quiz has not opened yet'});
        if (base.closesAt && base.closesAt <= now) return res.status(403).json({message: 'This quiz has closed'});

        await settleExpired(base, {studentId: req.me.id});

        const result = await sequelize.transaction(async (t) => {
            const quiz = await Quiz.findByPk(id, {transaction: t, lock: t.LOCK.UPDATE});
            const existing = await QuizAttempt.findOne({where: {quizId: id, studentId: req.me.id, status: 'in_progress'}, transaction: t});

            if (existing) return {attempt: existing};
            const used = await QuizAttempt.count({
                where: {quizId: id, studentId: req.me.id, status: 'submitted'}, transaction: t
            });

            if (used >= quiz.maxAttempts) return {error: 'You have used all your attempsy for this quiz'};

            const attempt = await QuizAttempt.create({quizId: id, studentId: req.me.id, startedAt: new Date(), status: 'in_progress'},{transaction: t});

            return {attempt};
        });
        
        if (result.error) return res.status(403).json({message: result.error});
        res.json({attemptId: result.attempt.id});
    } catch (e) {
        handleError(res, e, 'startAttempt');
    }
};

exports.getAttempt = async (req, res) => {
    try {
        const found = await loadOwnAttempt(req, res);
        if (!found) return;
        let {attempt} = found;
        const { quiz} = found;

        if (!(await isEnrolled(req.me.id, quiz.courseId)))
            return res.status(403).json({message: 'You are no longer enrolled in this course'});

        if (attempt.status === 'in_progress' && isExpired(attempt, quiz))
            attempt = await finalizeAttempt(attempt.id, quiz, attemptDeadline(attempt, quiz));
        if (!attempt) return res.status(404).json({message: 'Attempt not found'});

        if (attempt.status === 'submitted') return res.json({status: 'submitted', attemptId: attempt.id});
        res.json({status: 'in_progress', ...(await buildTakePayload(attempt, quiz)) });
    } catch (e) {
        handleError(res, e, 'getAttempt');
    }
};

exports.saveAttempt = async (req, res) => {
    try {
        const found = await loadOwnAttempt(req, res);
        if (!found) return;
        
        const {attempt, quiz} = found;

        if (!(await isEnrolled(req.me.id, quiz.courseId)))
            return res.status(403).json({message: 'You are no longer enrolled in this course'});

        if (attempt.status !== 'in_progress') 
            return res.status(409).json({message: 'This attempt was already submitted', submitted: true});
        if (isExpired(attempt, quiz)){
            await finalizeAttempt(attempt.id, quiz, attemptDeadline(attempt, quiz));
            return res.status(409).json({message: 'Time is up. Your attempt was submitted.', submitted: true});
        }

        const questionId = parseId(req.body.questionId);
        if (!questionId) return res.status(400).json({message: 'Invalid question'});
        
        const q = await QuizQuestion.findOne({
            where: {id: questionId, quizId: quiz.id},
            include: [{model: QuizOption, as: 'options', attributes: ['id']}]
        });

        if (!q) return res.status(400).json({message: 'Unknown question'});

        const problem = await applyAnswers(attempt.id, [q], { [q.id]: req.body.optionId ?? null});
        if (problem) return res.status(400).json({message: problem});
        res.json({saved: true});
    } catch (e) {
        handleError(res, e, 'saveAttempt');
    }
};

exports.submitAttempt = async (req, res) => {
    try {
        const found = await loadOwnAttempt(req, res);
        if (!found) return;

        const {attempt, quiz} = found;

        if (!(await isEnrolled(req.me.id, quiz.courseId)))
            return res.status(403).json({message: 'You are no longer enrolled in this course'});

        if (attempt.status === 'submitted') 
            return res.json({attemptId: attempt.id, alreadySubmitted: true});
        if (isExpired(attempt, quiz)){
            await finalizeAttempt(attempt.id, quiz, attemptDeadline(attempt, quiz));
            return res.json({attemptId: attempt.id, expired: true, message: 'Time ran out. Th answers you had saved were submitted.'});
        }

        if (req.body.answers && typeof req.body.answers === 'object') {
            const questions = await loadQuestionsWithKey(quiz.id);
            const problem = await applyAnswers(attempt.id, questions, req.body.answers);
            if (problem) return res.status(400).json({message: problem});
        }

        await finalizeAttempt(attempt.id, quiz);
        res.json({attemptId: attempt.id});
    } catch (e) {
        handleError(res, e, 'submitAttempt');
    }
};

exports.getAttemptResult = async (req, res) => {
    try {
        const id = parseId(req.params.attemptId);
        if (!id) return res.status(400).json({message: 'Invalid attempt id'});

        let attempt = await QuizAttempt.findByPk(id);
        if (!attempt) return res.status(404).json({message: 'Attempt not found'});

        const quiz = await Quiz.findByPk(attempt.quizId);
        if (!quiz) return res.status(404).json({message: 'Quiz not found'});

        const isOwner = attempt.studentId === req.me.id;
        let isManager = false;
        if (!isOwner) {
            const course = await Course.findByPk(quiz.courseId);
            isManager = req.me.role === 'admin' || (req.me.role === 'lecturer' && !!course && course.lecturerId === req.me.id);
            if (!isManager) return res.status(404).json({message: 'Attempt not found'});
        }

        if (attempt.status === 'in_progress' && isExpired(attempt, quiz)) 
            attempt = await finalizeAttempt(attempt.id, quiz, attemptDeadline(attempt, quiz));

        if (!attempt || attempt.status !== 'submitted')
            return res.status(409).json({message: 'This attempt is still in progress'});

        const now = new Date();
        let answersVisible = isManager;
        if (!isManager) {
            if (quiz.showAnswers === 'after_submit') answersVisible = true;
            else if (quiz.showAnswers === 'after_close') answersVisible = !!quiz.closesAt && quiz.closesAt <= now;
        }

        const questions = await loadQuestionsWithKey(quiz.id);
        const answers = await QuizAnswer.findAll({where: {attemptId: attempt.id}});
        const chosen = Object.fromEntries(answers.map((a) => [a.questionId, a.optionId]));

        const review = questions.map((q) => {
            const correct = q.options.find((o) => o.isCorrect);
            const out = { id: q.id, text: q.text, chosenOptionId: chosen[q.id] ?? null, options: q.options.map((o) => ({id: o.id, text: o.text, ...(answersVisible ?  {isCorrect: o.isCorrect} : {}) }))};

            if (answersVisible) out.isCorrect = !!correct && chosen[q.id] === correct.id;
            return out;
        });

        let attemptsLeft = 0;
        let canRetry = false;
        
        if (isOwner && req.me.role === 'student' && quiz.isPublished) {
            const used = await QuizAttempt.count({where: {quizId: quiz.id, studentId: req.me.id, status: 'submitted'}});
            attemptsLeft = Math.max(quiz.maxAttempts - used, 0);
            const open = (!quiz.opensAt || quiz.opensAt <= now) && (!quiz.closesAt || quiz.closesAt > now);
            canRetry = open && attemptsLeft > 0;
        }

        const student = isManager ? await User.findByPk(attempt.studentId, {attributes: ['id', 'name']}) : null;
        res.json({
            attempt: {
                id: attempt.id,
                score: attempt.score,
                maxScore: attempt.maxScore,
                percent: attempt.maxScore ? Math.round((attempt.score / attempt.maxScore) * 100) : 0,
                startedAt: attempt.startedAt,
                submittedAt: attempt.submittedAt
            },
            student, 
            quiz: {id: quiz.id, title: quiz.title, courseId: quiz.courseId, showAnswers: quiz.showAnswers, closesAt: quiz.closesAt, maxAttempts: quiz.maxAttempts },
            answersVisible,
            attemptsLeft,
            canRetry,
            questions: review
        });
    } catch (e) {
        handleError(res, e, 'getAttemptResult');
    }
};

exports.getResults = async (req, res) => {
    try {
        const quiz = await getManagedQuiz(req, res);
        if (!quiz) return;
        await settleExpired(quiz);

        const course = await Course.findByPk(quiz.courseId);
        const students = await course.getUsers({
            attributes: ['id', 'name', 'email'],
            through: {where: { status: 'approved'}},
            joinTableAttributes: []
        });

        const studentIds = students.map((s) => s.id);

        const attempts = studentIds.length ? await QuizAttempt.findAll({where: {quizId: quiz.id, studentId: studentIds}, order: [['startedAt', 'ASC']]}) : [];

        const submitted = attempts.filter((a) => a.status === 'submitted');
        const percentOf = (a) => (a.maxScore ? Math.round((a.score / a.maxScore) * 100) : 0);

        const rows = students.map((s) => {
            const mine = attempts.filter((a) => a.studentId === s.id);
            const done = mine.filter((a) => a.status === 'submitted');
            const best = done.reduce((b, a) => (!b || a.score > b.score ? a : b), null);
            return {
                id: s.id,
                name: s.name,
                email: s.email,
                status: done.length ? 'completed' : mine.length ? 'in_progress' : 'not_started',
                attempts: done.map((a) => ({ id: a.id, score: a.score, maxScore: a.maxScore, submittedAt: a.submittedAt})),
                best: best ? {attemptId: best.id, score: best.score, maxScore: best.maxScore, percent: percentOf(best)} : null
            };
        });

        const percents = rows.filter((r) => r.best).map((r) => r.best.percent);
        const summary = {
            enrolled: rows.length,
            completed: percents.length,
            average: percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : null,
            highest: percents.length ? Math.max(...percents) : null,
            lowest: percents.length ? Math.min(...percents) : null
        };

        const questions = await loadQuestionsWithKey(quiz.id);
        const submittedIds = submitted.map((a) => a.id);
        const answers = submittedIds.length ? await QuizAnswer.findAll({where: {attemptId: submittedIds}}) : [];

        const counts = {};
        answers.forEach((a) => { if (a.optionId) counts[a.optionId] = (counts[a.optionId] || 0) + 1; });

        const questionStats = questions.map((q) => {
            const correct = q.options.find((o) => o.isCorrect);
            const answered = q.options.reduce((sum, o) => sum + (counts[o.id] || 0), 0);
            return {
                id: q.id,
                text: q.text,
                percentCorrect: submitted.length && correct ? Math.round(((counts[correct.id] || 0) / submitted.length) * 100) : null,
                unanswered: submitted.length - answered,
                options: q.options.map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect, count: counts[o.id] || 0}))
            };
        });

        res.json({
            quiz: {id: quiz.id, title: quiz.title, courseId: quiz.courseId},
            summary,
            students: rows,
            questions: questionStats,
            attemptsCounted: submitted.length
        });
    } catch (e) {
        handleError(res, e, 'getResults');
    }
};