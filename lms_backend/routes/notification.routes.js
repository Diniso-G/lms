const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');

const not = require('../controllers/notification.controller');
router.use(auth);

router.get('/', not.getMyNotifications);
router.get('/unread-count', not.getUnreadCount);
router.put('/read-all', not.markAllRead);
router.put('/:id/read', not.markRead);
router.delete('/:id', not.deleteNotification);

module.exports = router;