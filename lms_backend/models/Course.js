const {DataTypes} = require('sequelize');
const sequelize = require('../config/database');

const Course = sequelize.define('Course', {
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true
    },
    title: {
        type: DataTypes.STRING, allowNull: false}, 
    description: {
        type: DataTypes.TEXT, allowNull:false},
    lecturerId: {
        type: DataTypes.INTEGER, allowNull:true},
    capacity: {
        type: DataTypes.INTEGER, allowNull:true, validate: {min: 1} },
    requiresApproval: {
        type: DataTypes.BOOLEAN, allowNull:false, defaultValue: false},
    documentPath: {
        type: DataTypes.STRING, allowNull:true
    }
});

module.exports = Course;