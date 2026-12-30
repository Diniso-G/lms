const {DataTypes} = require('sequelize');
const sequelize = require('../config/database');

const AuditLog = sequelize.define('AuditLog', {
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true
    },
    actorId: {
        type: DataTypes.INTEGER, allowNull: true}, 
    actorName: {
        type: DataTypes.STRING, allowNull:false},
    action: {
        type: DataTypes.STRING(50), allowNull:false},
    targetType: {
        type: DataTypes.STRING(30), allowNull:true},
    targetId: {
        type: DataTypes.INTEGER, allowNull:true},
    summary: {
        type: DataTypes.STRING(500), allowNull:false, defaultValue: false},
    details: {
        type: DataTypes.TEXT, allowNull:true},
    ip: {
        type: DataTypes.STRING(45), allowNull:true
    }
}, {updatedAt: false});

module.exports = AuditLog;