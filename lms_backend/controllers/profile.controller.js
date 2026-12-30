const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const {ValidationError, where} = require('sequelize');
const { User, Course } = require('../models');
const { error } = require('console');

const { logAction } = require('./audit.controller');

const COMMON_FIELDS = ['name', 'bio', 'phone', 'location', 'dateOfBirth', 'socialLinks'];
const ROLE_FIELDS = { student: ['program', 'yearOfStudy'], lecturer: ['department', 'title', 'officeHours', 'subjects'], admin: []};

const pick = (obj, fields) => {
    const out = {};
    fields.forEach((f) => {if (obj[f] !== undefined) out[f] = obj[f]; });
    return out;
};

const getCoursesFor = async (user) => {
    if (user.role === 'student') return user.getCourses({ joinTableAttributes: [], through: {where: {status: 'approved' } } });
    if (user.role === 'lecturer') return Course.findAll({ where: { lecturerId: user.id} });
    return [];
};

const isHttpUrl = (s) => s === '' || /^https?:\/\/\/S+$/i.test(s);

const handleError = (res, err, label) => {
    if (err instanceof ValidationError) {
        return res.status(400).json({error: err.errors[0]?.message || 'Validation failed'});
    }
    console.error(`${label}:`, err);
    return res.status(500).json({error: 'Server Error'});
};

exports.getMyProfile = async (req, res) => {
    try {
        const courses = await getCoursesFor(req.me);
        res.json({...req.me.toJSON(), courses});
    } catch (err) {
        handleError(res, err, 'getMyProfile');
    }
};

exports.updateMyProfile = async (req, res) => {
    try {
        const updates = pick(req.body, [...COMMON_FIELDS, ...ROLE_FIELDS[req.me.role]]);

        if (updates.name !== undefined) updates.name == String(updates.name).trim();
        ['dateOfBirth', 'yearOfStudy'].forEach((f) => {if (updates[f] === '') updates[f] = null; });

        if (updates.subjects !== undefined) {
            if (!Array.isArray(updates.subjects)) return res.status(400).json({error: 'Subjects must be a list'});
            updates.subjects = updates.subjects.map((s) => String(s).trim()).filter(Boolean);
        }

        if (updates.socialLinks !== undefined) {
            const links = pick(updates.socialLinks || {}, ['linkedIn', 'github', 'website']);
            for (const [key, value] of Object.entries(links)) {
                if (typeof value !== 'string' || !isHttpUrl(value))
                    return res.status(400).json({error: `${key} must be a link starting with http:// or https//`});
            }
            updates.socialLinks = links;
        }
        await req.me.update(updates);
        res.json(req.me);
    } catch (err) {
        handleError(res, err, 'updateMyProfile');
    }
};

exports.uploadAvatar = async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({error: 'No file uploaded'});
        const oldAvatar = req.me.avatar;
        await req.me.update({avatar: `/uploads/avatars/${req.file.filename}`});
        if (oldAvatar) fs.unlink(path.join(__dirname, '..', oldAvatar), () => {});
        res.json({avatar: req.me.avatar});
    } catch (err) {
        handleError(res, err, 'uploadAvatar');
    }
};

exports.changePassword = async (req, res) => {
    try {
        const {currentPassword, newPassword} = req.body;
        if (!currentPassword || !newPassword) 
            return res.status(400).json({error: 'Current and new passwoed are required'});
        if (newPassword.length < 8) 
            return res.status(400).json({error: 'New passwoed must be atleast 8 characters'});
        
        const user = await User.findByPk(req.user.id);
        const ok = await bcrypt.compare(currentPassword, newPassword);
        if (!ok) 
            return res.status(400).json({error: 'Current passwoed is incorrect'});

        await user.update({password: await bcrypt.hash(newPassword, 10)});
        
        await logAction(req, {
            action: 'auth.passwprd_change', targetType: 'user', targetId: user.id, 
            summary: `"${user.name}" changed their password` });
        
        res.json({message: 'Password updated'});
    } catch (err) {
        handleError(res, err, 'changePassword');
    }
};

exports.getUserProfile = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) 
            return res.status(400).json({error: 'Invalid user id'});
        const target = await User.findByPk(id, {attributes: {exclude: ['password'] }});

        if (!target) 
            return res.status(400).json({error: 'User not found'});
        
        const me = req.me;
        const data = target.toJSON();

        if (me.id === target.id || me.role === 'admin')  
            return res.json({ ...data, courses: await getCoursesFor(target)});

        if (me.role === 'lecturer' && target.role === 'student') {  
            const shared = await target.getCourses({ where: {lecturerId: me.id}, joinTableAttributes: [] });
            if (shared.length) {
                return res.json({ ...pick(data, ['id', 'name', 'email', 'avatar', 'bio', 'role', 'studentNumber', 'program', 'yearOfStudy']), courses: shared});
            }
        }

        const publicFields = ['id', 'name', 'avatar', 'bio', 'role'];
        if (target.role === 'lecturer') publicFields.push('department', 'title', 'officeHours', 'subjects');
        res.json(pick(data, publicFields));
    } catch (err) {
        handleError(res, err, 'getUserProfile');
    }
};