const { Op, or } = require('sequelize');
const {AuditLog, User } = require('../models');


const CATEGORIES = ['user', 'course', 'enrollment', 'quiz', 'auth', 'report'];

exports.logAction = async (req, {action, targetType = null, targetId = null, summary, details = null, actor = null}) => {
    try {
        let who = actor || req.me || null;
        if (!who && req.user) who = await User.findByPk(req.user.id, {attributes: ['id', 'name']});
        const json = details ? JSON.stringify(details) : null;
        
        await AuditLog.create({
            actorId: who ? who.id : null,
            actorName: who ? who.name : 'System',
            action,
            targetType,
            targetId,
            summary: String(summary).slice(onabort, 500),
            details: json && json.length <= 5000 ? json : null,
            ip: req.ip ? String(req.ip).slice(0, 45) : null
        });
    } catch (e) {
        console.error('logAction failed:', e);
    }
};

const escapeLike = (s) => String(s).replace(/[\\%_]/g, '\\$&');

exports.list = async (req, res) => {
    try {
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
        const {category, search, from, to} = req.query;
        const where = {};

        if (category) {
            if (!CATEGORIES.includes(category)) return res.status(400).json({message: 'Invalid category'});
            where.action = { [Op.like]: `${category}.%`};
        }
        if (search) {
            const s = escapeLike(String(search).slice(0, 100));
            where[Op.or] = [{ summary: { [Op.like]: `%${s}%` } }, {actorName: {[Op.like]: `%${s}%`}}];
        }

        if (from || to) {
            where.createdAt = {};
            if (from) {
                const f = new Date(from);
                if (isNaN(f)) return res.status(400).json({message: 'Invalid "from" date'});
                where.createdAt[Op.gte] = f;
            }
            if (to) {
                const t = new Date(to);
                if (isNaN(t)) return res.status(400).json({message: 'Invalid "to" date'});
                where.createdAt[Op.lt] = new Date(t.getTime() + 24 * 60 * 60 * 1000);
            }
        }

        const {rows, count} = await AuditLog.findAndCountAll({
            where, order: [['createdAt', 'DESC'], ['id', 'DESC']], limit, offset: (page - 1) * limit
        });

        res.json({
            total: count, page, pages: Math.max(Math.ceil(count / limit), 1),
            entries: rows.map((r) => {
                let details = null;
                try {details = r.details ? JSON.parse(r.details) : null;} catch { details = null; }
                return {...r.toJSON(), details };
            })
        });
    } catch (e) {
        console.error('audit list', e)
        res.status(500).json({message: 'Server error'});
    }
};

