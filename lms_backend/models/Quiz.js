const { DataTypes} = require('sequelize');
const sequelize = require('../config/database');

const Quiz = sequelize.define('Quiz',{ 
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, 
        primaryKey: true

    },
    courseId:{ 
        type: DataTypes.INTEGER, allowNull: false
    },
    title: {
        type: DataTypes.STRING, allowNull: false,
    },
    description: {
        type: DataTypes.TEXT, allowNull: true
    },
    timeLimitMinutes:{ 
        type: DataTypes.INTEGER, allowNull: true
    },
    opensAt:{ 
        type: DataTypes.DATE, allowNull: true
    },
    closesAt:{ 
        type: DataTypes.DATE, allowNull: true
    },
    maxAttempts: { 
        type: DataTypes.INTEGER, allowNull: false, defaultValue: 1
    },
    showAnswers: { 
        type: DataTypes.ENUM('after_submit', 'after_close', 'never'), allowNull: false, defaultValue: 'after_submit'
    },
    isPublished: {type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false
    },
    publishNotified: {
        type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false
    },
    reminderSent: {
        type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false
    }
}, {tableName: 'Quizzes' });

const QuizQuestion = sequelize.define('QuizQuestion',{ 
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, 
        primaryKey: true
    },
    quizId:{ 
        type: DataTypes.INTEGER, allowNull: false
    },
    text: {
        type: DataTypes.TEXT, allowNull: false
    },
    position:{ 
        type: DataTypes.INTEGER, allowNull: false, defaultValue: 0
    },
    points: { 
        type: DataTypes.INTEGER, allowNull: false, defaultValue: 1
    }
}, {tableName: 'QuizQuestions' });

const QuizOption = sequelize.define('QuizOption',{ 
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, 
        primaryKey: true
    },
    questionId:{ 
        type: DataTypes.INTEGER, allowNull: false
    },
    text: {
        type: DataTypes.STRING(500), allowNull: false
    },
    isCorrect: {type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false
    },
    position: { 
        type: DataTypes.INTEGER, allowNull: false, defaultValue: 0
    }
}, {tableName: 'QuizOptions' });

const QuizAttempt = sequelize.define('QuizAttempt',{ 
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, 
        primaryKey: true
    },
    quizId:{ 
        type: DataTypes.INTEGER, allowNull: false
    },
    studentId:{ 
        type: DataTypes.INTEGER, allowNull: false
    },
    startedAt:{ 
        type: DataTypes.DATE, allowNull: false
    },
    submittedAt:{ 
        type: DataTypes.DATE, allowNull: true
    },
    score: {
        type: DataTypes.INTEGER, allowNull: true
    },
    maxScore: {type: DataTypes.INTEGER, allowNull: true
    },
    status: { 
        type: DataTypes.ENUM('in_progress', 'submitted'), allowNull: false, defaultValue: 'in_progress'
    }
}, {tableName: 'QuizAttempts' });

const QuizAnswer = sequelize.define('QuizAnswer',{ 
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, 
        primaryKey: true
    },
    attemptId:{ 
        type: DataTypes.INTEGER, allowNull: false
    },
    questionId:{ 
        type: DataTypes.INTEGER, allowNull: false
    },
    optionId:{ 
        type: DataTypes.INTEGER, allowNull: true
    }
}, {tableName: 'QuizAnswers' });

module.exports = { Quiz, QuizQuestion, QuizOption, QuizAttempt, QuizAnswer };
