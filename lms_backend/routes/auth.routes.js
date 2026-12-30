const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const auth = require('../middleware/auth.middleware');

const {rateLimit} = require('express-rate-limit');
const resetLimiter = rateLimit({windowMs: 15 * 60 * 1000, limit: 5, message: {error: 'Too many attempts. Please try again in a few minutes.'}});

router.post('/register', authController.register);
router.post('/login', authController.login);

router.post('/forgot-password', resetLimiter, authController.forgotPassword);
router.post('/reset-password', resetLimiter, authController.resetPassword);

module.exports = router;
