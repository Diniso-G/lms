const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth.middleware');
const currentUser = require('../middleware/currentUser.middleware');
const quiz = require('../controllers/quiz.controller');

router.use(auth, currentUser);

router.get('/course/:courseId/manage', quiz.listManaged);
router.post('/course/:courseId', quiz.createQuiz);
router.get('/:id/manage', quiz.getManaged);
router.put('/:id', quiz.updateQuiz);
router.put('/:id/publish', quiz.setPublished);
router.delete('/:id', quiz.deleteQuiz);

router.get('/course/:courseId', quiz.listForStudent);
router.post('/:id/start', quiz.startAttempt);
router.get('/attempts/:attemptsId', quiz.getAttempt);
router.put('/attempts/:attemptsId/answer', quiz.saveAttempt);
router.post('/attempts/:attemptsId/submit', quiz.submitAttempt);
router.get('/attempts/:attemptsId/result', quiz.getAttemptResult);


router.get('/:id/results', quiz.getResults);

module.exports = router;
