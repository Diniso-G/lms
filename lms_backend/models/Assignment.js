const {DataTypes} = require('sequelize');
const sequelize = require('../config/database');

const Assignment = sequelize.define('Assignment', {
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true
    },
    title: {
        type: DataTypes.STRING, allowNull: false}, 
    description: {
        type: DataTypes.TEXT, allowNull:false},
    dueDate: {
        type: DataTypes.DATE, allowNull:true},
    allowLate: {
        type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true},
    courseId: {
        type: DataTypes.INTEGER, allowNull:false
    },
    reminderSent: {
        type: DataTypes.BOOLEAN, allowNull:false, defaultValue: false
    }
});

module.exports = Assignment;