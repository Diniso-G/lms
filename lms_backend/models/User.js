const { DataTypes} = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User',{ 
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, 
        primaryKey: true

    },
    name: {
        type: DataTypes.STRING, allowNull: false, 
        validate: { notEmpty: true}
    },
    email: {
        type: DataTypes.STRING, allowNull: false, unique: true,
        validate: {isEmail: true}
    },
    password: { 
        type: DataTypes.STRING, allowNull: false
    },
    role: {type: DataTypes.ENUM('student', 'lecturer', 'admin'), allowNull: false,
        defaultValue: 'student'
    },


    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true},

    avatar: { type: DataTypes.STRING, allowNull: true},
    bio: { type: DataTypes.TEXT, allowNull: true, validate: { len: [0, 500]}},
    phone: { type: DataTypes.STRING(30), allowNull: true},
    location: { type: DataTypes.STRING, allowNull: true},
    dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true},
    socialLinks: { type: DataTypes.JSON, allowNull: true},

    studentNumber: { type: DataTypes.STRING, allowNull: true},
    program: { type: DataTypes.STRING, allowNull: true},
    yearOfStudy: { type: DataTypes.INTEGER, allowNull: true, validate: {min: 1, max: 10}},

    department: { type: DataTypes.STRING, allowNull: true},
    title: { type: DataTypes.STRING, allowNull: true},
    officeHours: { type: DataTypes.STRING, allowNull: true},
    subjects: { type: DataTypes.JSON, allowNull: true},

});
//User.belongsToMany(Course, {through: 'UserCourses'});
//Course.belongsToMany(User, {through: 'UserCourses'});

module.exports = User;
