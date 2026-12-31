const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth.middleware');
const currentUser = require('../middleware/currentUser.middleware');
const calendar = require('../controllers/calender.controller');

router.use(auth, currentUser);

router.get('/', calendar.getEvents);


module.exports = router;