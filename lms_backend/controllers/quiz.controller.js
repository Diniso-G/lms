const {ValidationError, STRING} = require('sequelize');
const {sequelize, Course, Quiz, QuizQuestion, QuizOption, QuizAttempt } = require('../models');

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
        
        let question = null;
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
        res.json({isPublished: quiz.isPublished, message: quiz.isPublished ? 'Quiz published' : 'Quiz unpublished'});
    } catch (e) {
        handleError(res, e, 'setPublished');
    }
};

exports.deleteQuiz = async (req, res) => {
    try {
        const quiz = await getManagedQuiz(req, res);
        if (!quiz) return;

        await quiz.destroy();
        res.json({ message: 'Quiz deleted'});
    } catch (e) {
        handleError(res, e, 'deleteQuiz');
    }
};
