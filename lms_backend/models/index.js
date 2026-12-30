
const sequelize = require('../config/database');

const User = require('./User');
const Course = require('./Course');
const Assignment = require('./Assignment');
const Submission = require('./Submission');

const Announcement = require('./Announcement');

const Notification = require('./Notification');
const PasswordReset = require('./PasswordReset');
const {Quiz, QuizQuestion, QuizOption, QuizAttempt, QuizAnswer} = require('./Quiz');

const AuditLog = require('./AuditLog');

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

Course.hasMany(Quiz, {foreignKey: 'courseId'});
Quiz.belongsTo(Course, {foreignKey: 'courseId'});

Quiz.hasMany(QuizQuestion, {foreignKey: 'quizId', as: 'questions'});
QuizQuestion.belongsTo(Quiz, {foreignKey: 'quizId'});

QuizQuestion.hasMany(QuizOption, {foreignKey: 'questionId', as: 'options'});
QuizOption.belongsTo(QuizQuestion, {foreignKey: 'questionId'});

Quiz.hasMany(QuizAttempt, {foreignKey: 'quizId', as: 'attempts'});
QuizAttempt.belongsTo(Quiz, {foreignKey: 'quizId'});

User.hasMany(QuizAttempt, {foreignKey: 'studentId'});
QuizAttempt.belongsTo(User, {foreignKey: 'studentId', as: 'student'});

QuizAttempt.hasMany(QuizAnswer, {foreignKey: 'attemptId', as: 'answers'});
QuizAnswer.belongsTo(QuizAttempt, {foreignKey: 'attemptId'});
QuizAnswer.belongsTo(QuizQuestion, {foreignKey: 'questionId'});
QuizAnswer.belongsTo(QuizOption, {foreignKey: 'optionId'});

module.exports = {sequelize, User, Course, Assignment, Submission, Announcement, UserCourses, Notification, PasswordReset, Quiz, QuizQuestion, QuizOption, QuizAttempt, QuizAnswer, AuditLog};
