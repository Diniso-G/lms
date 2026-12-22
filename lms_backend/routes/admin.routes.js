const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');

const adminController = require('../controllers/admin.controller');
router.use(auth);
router.use(auth.requireAdmin);

router.get('/users', auth, adminController.getAllUsers);
router.get('/courses', auth, adminController.getAllCourses);
router.get('/lecturers', adminController.getLecturers);
router.get('/stats', adminController.getStats);

router.delete('/users/:id', adminController.deleteUser);
router.delete('/courses/:id', adminController.deleteCourse);
router.put('/users/:id/role', adminController.changeUserRole);

router.put('/users/:id/details', adminController.updateUserDetails);
router.put('/courses/:id/lecturer', adminController.assignLecturer);

module.exports = router;