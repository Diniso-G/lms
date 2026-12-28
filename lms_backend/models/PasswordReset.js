const {DataTypes} = require('sequelize');
const sequelize = require('../config/database');

const PasswordReset= sequelize.define('PasswordReset', {
    id:{ 
        type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true
    },
    userId: {
        type: DataTypes.INTEGER, allowNull: false}, 
    tokenHash: {
        type: DataTypes.STRING(64), allowNull:false},
    expiresAt: {
        type: DataTypes.DATE, allowNull:false},
    usedAt: {
        type: DataTypes.DATE, allowNull: false
    }
});

module.exports = PasswordReset;