require('dotenv').config();

const express = require('express');
const cors = require('cors');

const sequelize = require('./config/database');

const authRoutes = require('./routes/auth.routes');
const courseRoutes = require('./routes/course.routes');
const adminRoutes = require('./routes/admin.routes');

const assignmentRoutes = require('./routes/assignment.routes');
const announcementRoutes = require('./routes/announcement.routes');


const notr = require('./routes/notification.routes');
const qiz = require('./routes/quiz.routes');

const path = require('path');

const app = express();
console.log('Starting LMS Server');

app.use(cors());
//app.use(express.json()); 
app.use(express.json({limit: '1mb'}));  

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/admin', adminRoutes);
app.use('/uploads', express.static('uploads'));

app.use('/api/assignments', assignmentRoutes);
app.use('/api/announcements', announcementRoutes);

app.use('/api/notifications', notr);
app.use('/api/quizzes', qiz);

app.get('/', (req, res) => {
    res.send('LMS API running');
});

app.use('/uploads/avatars', express.static(path.join(__dirname, 'uploads', 'avatars')));
app.use('/api/profile', require('./routes/profile.routes'));

setInterval(() => {
  console.log('Server still alive...');
}, 1000000); // keep the server alive

sequelize.authenticate()
.then(() => {
    console.log('MySQL connected'); 
    //return sequelize.sync({ alter:true });
    return sequelize.sync();
})
.then(() => {
    console.log('Models synced');
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
})
.catch(err => console.log('DB error:', err));


const {Op} = require('sequelize');
const {Assignment, Course, Submission} = require('./models');
const {notifyUser} = require('./controllers/notification.controller');
const { type } = require('os');

setInterval(async () => {
    try {
        const now = new Date();
        const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const due = await Assignment.findAll({where: { reminderSent: false, dueDate: { [Op.between]: [now, in24h] }}});
        for (const a of due) {
            const course = await Course.findByPk(a.courseId);
            if (!course) continue;
            const students = await course.getUsers({
                attributes: ['id'], through: {where: {status: 'approved'}}, joinTableAttributes: []
            });
            const submitted = await Submission.findAll({where: {assignmentId: a.id}, attributes: ['studentId'] });
            const done = new Set(submitted.map((s) => s.studentId));
            await notifyUser(students.map((s) => s.id).filter((id) => !done.has(id)), {
                type: 'deadline', message: `"${a.title}" in${course.title} is due ${new Date(a.dueDate).toLocaleString()}`, link: `/student/course/${course.id}/assignments`
            });
            await a.update({reminderSent: true});
        }
    } catch (e) {
        console.error("Reminder job failed: ", e);
    }
}, 15 * 60 * 1000);


