const {DataTypes} = require('sequelize');
const sequelize = require('../config/database');

const Notification = sequelize.define('Notification', {
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true
    },
    userId: {
        type: DataTypes.INTEGER, allowNull: false}, 
    type: {
        type: DataTypes.STRING(50), allowNull:false},
    message: {
        type: DataTypes.STRING, allowNull:false},
    link: {
        type: DataTypes.STRING, allowNull:true},
    isRead: {
        type: DataTypes.STRING, allowNull:false, defaultValue: false},
});

module.exports = Notification;