const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');

const { logAction } = require('./audit.controller');

const { User, Course, PasswordReset } = require('../models');
const { error } = require('console');

exports.register = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        if (!name || !email || !password) return res.status(400).json({error: 'Name, email and password are required'});

        const hashedPassword = await bcrypt.hash(password, 10 );

        const user = await User.create({name, email, password: hashedPassword, role});

        res.status(201).json({ message: 'User registered successfully', user: {id: user.id, name: user.name, email: user.email, role: user.role}});

    } catch (err){
        console.error('Registration error:', err)
        res.status(400). json({ error: err.message || 'Registration Failed'});
    }
};

exports.login = async (req, res) => {
    try{
    const { name, password } = req.body;

    const user = await User.findOne({ where:{name}});
    if (!user) return res.status(401).json({ error:'Invalid Credentials'});

    const isMatch = await bcrypt.compare(password, user.password);
    if(!isMatch) return res.status(401).json({error: 'Invalid Credentials'});
    if(!user.isActive) return res.status(402).json({error: 'Account disabled'});

    const token = jwt.sign(
        { id: user.id, name: user.name, role: user.role}, process.env.JWT_SECRET,
        {expiresIn: '7d'}
    );

    res.status(200).json({token,
        role: user.role, user:{id: user.id, name:user.name}
    });
} catch (err){
    console.error('Login Error:', err);
    res.status(500).json({error: 'Server Error'});
}
};

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

const sendResetEmail = async (to, name, link) => {
    if (!process.env.SMTP_HOST) {
        console.log(`\n[DEV] Password reset link for ${to}:\n${link}\n`);
        return;
    }

    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {user: process.env.SMTP_USER, pass: process.env.SMTP_PASS}
    });

    await transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to,
        subject: 'Reset your LMS password',
        text: `Hi ${name}, \n\nUse this link to set a new password. It works onc and expires in 1 hour:\n${link}\n\nIf you didn't ask for this, you can ignore this email.`
    });
};

exports.forgotPassword = async (req, res) => {
    const reply = {message: 'If an account with that email exists, a reset link has been sent.'};
    try {
        const email = String(req.body.email || '').trim().toLocaleLowerCase();
        if (!email) return res.status(400).json({error: 'Email is required'});

        const user = await User.findOne({where: {email}});
        if (user && user.isActive) {
            await PasswordReset.destroy({where: {userId: user.id, usedAt: null }} );
            const token = crypto.randomBytes(32).toString('hex');
            await PasswordReset.create({
                userId: user.id,
                tokenHash: sha256(token),
                expiresAt: new Date(Date.now() + 60 * 60 * 1000)
            });
            const link = `${process.env.FRONTEND_URL || 'http://localhost:3001'}/reset-password/${token}`;
            try {
                await sendResetEmail(user.email, user.name, link);
            } catch (mailErr) {
                console.error('Reset email failed:', mailErr);
            }
        }
        res.json(reply);
    } catch (e) {
        console.error('forgotPassword:', e);
        res.status(500).json({error: 'Sever Error'});
    }
};

exports.resetPassword = async (req, res) => {
    try {
        const {token, newPassword} = req.body;
        if (!token || !newPassword) return res.status(400).json({error: 'Token and new password are required'});
        if (newPassword.length < 8) return res.status(400).json({error: 'Password must be atleast 8 characters'});

        const reset = await PasswordReset.findOne({where: {tokenHash: sha256(String(token)), usedAt: null, expiresAt: {[Op.gt]: new Date()}} 
        });

        const user = reset ? await User.findByPk(reset.userId) : null;

        if (!reset || !user || !user.isActive) {
            return res.status(400).json({error: 'This reset link is invalid or has expired'});
        }
        await user.update({password: await bcrypt.hash(newPassword, 10)});
        await reset.update({usedAt: new Date() });

        await logAction(req, {
            action: 'auth.password_reset', targetType: 'user', targetId: user.id, 
            summary: `"${user.name} reset their password by email"`, actor: user });
        
        await PasswordReset.destroy({where: {userId: user.id, usedAt: null }});

        res.json({message: 'Password updated. You can now log in.'});
    } catch (e) {
        console.error('resetPassword:', e);
        res.status(500).json({error: 'Sever Error'});
    }
};