const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth.middleware');
const currentUser = require('../middleware/currentUser.middleware');
const progress = require('../controllers/progress.controller');

router.use(auth, currentUser);

router.get('/my', progress.getMyProgress);
router.get('/course/:courseId/me', progress.getMyCourseDetail);
router.get('/course/:courseId', progress.getCourseProgress);


module.exports = router;