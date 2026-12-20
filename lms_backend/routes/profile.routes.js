const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');

const currentUser = require('../middleware/currentUser.middleware');
const avatarUpload = require('../middleware/avatar.middleware');
const profile = require('../controllers/profile.controller');

router.use(auth, currentUser);

router.get('/', profile.getMyProfile);
router.put('/', profile.updateMyProfile);
router.post('/avatar', avatarUpload, profile.uploadAvatar);
router.put('/password', profile.changePassword);
router.get('/:id', profile.getUserProfile);

module.exports = router;