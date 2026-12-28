
const sequelize = require('../config/database');

const User = require('./User');
const Course = require('./Course');
const Assignment = require('./Assignment');
const Submission = require('./Submission');

const Announcement = require('./Announcement');

const Notification = require('./Notification');
const PasswordReset = require('./PasswordReset');

const {DataTypes} = require('sequelize');
const UserCourses = sequelize.define('UserCourses', {status: {type: DataTypes.ENUM('approved', 'pending'), allowNull: false, defaultValue: 'approved'}});

User.belongsToMany(Course, {through: UserCourses});
Course.belongsToMany(User, {through: UserCourses});

Course.hasMany(Assignment, {foreignKey: 'courseId'});
Assignment.belongsTo(Course, {foreignKey: 'courseId'});

Assignment.hasMany(Submission, {foreignKey: 'assignmentId'});
Submission.belongsTo(Assignment, {foreignKey: 'assignmentId'});

User.hasMany(Submission, {foreignKey: 'studentId'});
Submission.belongsTo(User, {foreignKey: 'studentId'});

Course.hasMany(Announcement, {foreignKey: 'courseId'});
Announcement.belongsTo(Course, {foreignKey: 'courseId'});

User.hasMany(Course, {foreignKey: 'lecturerId', as: 'coursesTaught'});
Course.belongsTo(User, {foreignKey: 'lecturerId', as: 'lecturer'});

User.hasMany(Notification, {foreignKey: 'userId'});
Notification.belongsTo(User, {foreignKey: 'userId'});

module.exports = {sequelize, User, Course, Assignment, Submission, Announcement, UserCourses, Notification, PasswordReset};
