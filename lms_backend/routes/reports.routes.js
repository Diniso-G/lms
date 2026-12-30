const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth.middleware');
const currentUser = require('../middleware/currentUser.middleware');
const reports = require('../controllers/reports.controller');

router.use(auth, currentUser);

router.get('/overview', reports.getOverview);
router.get('/overview/csv', reports.overviewCsv);
router.get('/course/:courseId/csv', reports.courseCsv);


module.exports = router;