# University/College Learning Management System (LMS)
A full-stack learning management system built as a portfolio project. The system allows students, lecturers and administrators to interact with courses through role-based access control.

This project demonstrates full-stack development, REST APIs, authentication, database relationships, and file uploads. This is an ongoing project currently at its Version 1.

## Features

### Student
- View all available courses in the system
- Enroll in courses (instantly, or by request if the course needs approval), uneroll and see available course details
- View enrolled courses
- Access course documents uploaded by lecturer
- Secure access through JWT authentication
- View announcements posted by the lecturer
- View assignments for enrolled courses, submit/resubmit work and view grades and feedback once graded
- Get assignments and upload submission and view grading
- View assignments with deadlines, submit work, and see whether a submission was marked late
- Take timed mutiple choice quizzes and see instant results
- Track progress per course with a progress bar, and in-app notifications
- Profile page with photo, personal details, and password change

### Lecturer
- Create, edit and delete their own courses
- Upload and view course documents
- Create Assignments, view student submissions and assign grades with feedback and quizzes
- View the list of documents enrolled in their courses
- Post and delete anooucnements per course
- Approve or reject enrollment requests, set course capacity
- See class progress and quiz results with per-question statistics download reports
- Profile with title, department, office Hours and subjects

### Administrator
- View all system users
- Promote, demote or change user's role user roles
- View all courses including which lecturers is assigned to each
- Assign or reassign a lecturer to a course
- Delete courses
- Delete/remove users
- View system-wide stats such as total users, total courses, total enrollments and total submissions
- Manage users details: add/edit student number, activate/deactivate
- Audit log of admin actions
- System-wide reports with CSV export

### Everyone
- Forgot-password by email, dark mode, mobile friendly layout

## How the features Work

### User Profiles
Every user (student, lecturer, admin) has a profile page at `/profile` where they can view and edit their details, upload a profile photo, and see their courses.

- View and edit personal details: name, bio, phone, location, date of birth, social links
- Profile photo upload (JPG, PNG, WebP, max 2 MB)
- Role-specific fields:
    - **Students:** student number (assigned by an admin, read-only for student), program, year of study, enrolled courses
    - **Lecturers:** title, department, office hours, subjects, courses taught
    - **Admins:** common fields only
- Change password (requires the current password; minimum 8 characters)
- Viewing other user's profiles, depending on role:
    - Admins see everything
    - Lecturers see academic details of students enrolled in their own courses
    - Everyone else sees public info only (name, photo, bio, role)

### Deadlines and late submissions
Assignments can have a deadline and an 'accept late submissions' settings. Lateness is decided by the server clock, not browser. 

### Enrollment controls
Courses can have a capacity and requires approval setting. when a course is full, enrolling is refused. when approval is required, the student is saved as pending until the lecturer or an approves or rejects the requests.

### Notifications
A bell in the navbar shows the unread count and `/notifications` list them. Users get notified about:
- new annoucements and new assignments in their courses
- new quizzes being published
- enrollment requests (lecturer) and approvals or rejects (students)
- being assigned to teach a course (lecturer)
- reminders 24 hours before an assignments is due or quiz closes, only for students who have not handed it in yet

### Forgot password
"Forgot password?" on the login page asks for an email and sends a reset link. Links work once and expire after 1 hour, and requesting a new link cancels older ones. The reply is the same whether or not email exists, and the endpoints are rate limited (5 requests per 15 minutes per IP). Only a hash of the token is stored. Without SMTP settings, the link is printed in the backend terminal for testing.

### Quizzes
- Multiple choice, once correct answer per question, 2 to 6 options, up to 50 questions
- Optional time limit (1 to 600 minutes), opening and closing dates, and 1 to 5 attempts per students (best score counts)
- Lecturers choose when correct answers are shown:right after submitting, after the quiz closes, or never
- Quizzes are drafts until published. Questions are locked once any student has attempted the quiz
- Marking and the timer run on the server. Correct answers are never sent to the student during the quiz
- Answers autosave. Refreshing resumes the same attempt, and the quiz submits itself when time runs out. Attemps abandoned by closing the tab are submitted automatically with the answers saved so far
- Lecturers see every student's attempts and the percentage who got each question right

### Progress tracking

Each assignment and each published quiz in a course counts as one task. A task is done once the student has submitted the assignment or finished the quiz at least once. A task past its deadline with nothing handed in is counted as overdue. Progress is done divided by total. Students see a progress bar on their dashboard and checklist on each course page. Lecturers see the whole class, sorted with the least progress first.

### Calendar
`/calendar` shows assignment deadlines and quiz opening and closing dates for the user's own courses. Finished items are crossed for students. On a phone, events appear as dots, and tapping a day lists them.

### Admin tools
- Users: search, filter by rool, and paginate. Change roles, delete users, and use **Edit details** to correct profile data, assign student numbers, and activate or deactivate accounts. Admins cannot changer their own role, delete themselves, or deactivate themselves.
- Audit log: a read-only history of admin actions with filters and pagination. It records role changes, profile edits, activation and deactivation, user and course deletion, lecturer assignments, enrollment decisions, quiz deletion, password changes and resets, and report exports. Entries stay after the user who made them is deleted, and there is no way to edit or delete them through the app.
- Reports: user counts, totals, active students in the last 30 days, new accounts per month, and  a per-course table with enrollment. submission rate, quiz completion, average progress, and average quiz score/ Download it as CSV.
- Course CSV: lecturers and admins can download a per-student progress report for a course.

### Interface
- Dark mode: toggle in the navbar. The choice is saved in the browser, and first time visistors get their device setting
- Mobile layout: the navbar scrolls sideways, tables scroll inside their own area and the background video is turned off on small screens and for visitorss who prefer reduced motion.
- Pagination: the admin users list, notifications and the audit log.


### Background jobs
Two timers in `index.js` run every 15 minutes while the backend is running: one sends assignments deadline reminders, the other sends quiz closing reminders. Each reminder is sent once. If the sever is off, no reminders are sent, and the next run picks up anything still within 24 hours.


---

## System Architecture

The system follows a three-tier architecture:
- Frontend: React
- Backend: Node.js + Express
- Database: MySQL + Sequelize

Authentication is handled using JSON Web Tokens (JWT).

---

## Tech Stack

### Frontend
- React
- Axios
- React Router
- CSS

### Backend
- Node.js
- Express.js
- Sequelize
- MySQL
- Multer (file uploads)
- JWT Authentication
- bcrypt (password hashing)

## Tools
- XAMPP
- Visual Studio Code
- Git and GitHub

---

## Authentication and Roles

- JWT-based authentication
- Role-based access control:'student', 'lecturer', 'admin'
- Protected API routes using middleware

---

## File Uploads
- Lecturers upload course documents
- Files stored on the server ('/uploads')
- Students can view documents for enrolled courses
- Allows uploading assignments in specific documents

---

## Database Overview

Main entities:
- users
- courses
- usercourses
- assignments
- submissions
- annoucements
- quizzes
- notifications
- progress
- audit
- reports
- passwordreset

---

## Project structure

```
lms/
|-- lms_backend/
|   |-- config/
|   |   |-- database.js
|   |-- controllers/
|   |   |-- admin.controller.js 
|   |   |-- announcement.controller.js 
|   |   |-- assignment.controller.js 
|   |   |-- auth.controller.js 
|   |   |-- course.controller.js 
|   |   |-- profile.controller.js 
|   |   |-- audit.controller.js 
|   |   |-- calendar.controller.js
|   |   |-- notification.controller.js  
|   |   |-- quiz.controller.js 
|   |   |-- progress.controller.js 
|   |   |-- reports.controller.js 
|   |-- lms-frontend/
|   |   |-- public/
|   |   |-- src/
|   |   |   |-- components/
|   |   |   |   |-- ProgressBar.js
|   |   |   |   |-- Pagination.js
|   |   |   |-- utils/
|   |   |   |   |-- downloadCsv.js
|   |   |   |-- pages/
|   |   |   |   |-- AdminCourses.js
|   |   |   |   |-- AdminDashboard.js
|   |   |   |   |-- AdminUsers.js
|   |   |   |   |-- AnnoucementsLecturer.js
|   |   |   |   |-- AnnoucementsStudent.js
|   |   |   |   |-- AssignmentsLecturer.js
|   |   |   |   |-- AssignmentsStudents.js
|   |   |   |   |-- CourseDetailLecturer.js
|   |   |   |   |-- CourseDetailStudent.js
|   |   |   |   |-- DashboardPg.js
|   |   |   |   |-- ProfilePage.js
|   |   |   |   |-- LecturerDashboard.js
|   |   |   |   |-- LoginForm.js
|   |   |   |   |-- RefistrationForm.js
|   |   |   |   |-- ProfilePage.js
|   |   |   |   |-- UserProfile.js
|   |   |   |   |-- AdminEditUser.js
|   |   |   |   |-- AdminAudit.js
|   |   |   |   |-- AdminReports.js
|   |   |   |   |-- Notifications.js
|   |   |   |   |-- CalendarPage.js
|   |   |   |   |-- ForgotPassword.js
|   |   |   |   |-- ResetPassword.js
|   |   |   |   |-- QuizzesLecturer.js
|   |   |   |   |-- QuizEditor.js
|   |   |   |   |-- QuizResultsLecturer.js
|   |   |   |   |-- CourseProgressLecturer.js
|   |   |   |   |-- QuizzesStudent.js
|   |   |   |   |-- QuizTake.js
|   |   |   |   |-- QuizResult.js
|   |   |   |-- styles/
|   |   |   |   |-- app.css
|   |   |   |-- App.css
|   |   |   |-- App.js
|   |   |   |-- App.test.js
|   |   |   |-- index.css
|   |   |   |-- index.js
|   |   |   |-- logo.svg
|   |   |   |-- reportWebVitals.js
|   |   |   |-- setupTest.js
|   |   |-- Applic.js 
|   |   |-- package-lock.json
|   |   |-- package.json 
|   |-- middleware/
|   |   |-- auth.middleware.js 
|   |   |-- upload.middleware.js 
|   |   |-- currentUser.middleware.js 
|   |   |-- avatar.middleware.js 
|   |-- models/
|   |   |-- Annoucement.js 
|   |   |-- Assignment.js 
|   |   |-- Course.js 
|   |   |-- Submission.js 
|   |   |-- User.js 
|   |   |-- index.js 
|   |   |-- AuditLogjs 
|   |   |-- Notification.js
|   |   |-- PasswordReset.js  
|   |   |-- Quiz.js  
|   |-- routes/
|   |   |-- admin.routes.js 
|   |   |-- annoucement.routes.js 
|   |   |-- assignment.routes.js 
|   |   |-- auth.routes.js 
|   |   |-- course.routes.js
|   |   |-- profile.routes.js 
|   |   |-- calendar.routes.js 
|   |   |-- notification.routes.js  
|   |   |-- progress.routes.js 
|   |   |-- quiz.routes.js 
|   |   |-- reports.routes.js 
|   |-- uploads/
|   |   |-- courses/
|   |   |-- submissions/
|   |   |-- avatars/
|   |-- api_test.http 
|   |-- index.js
|   |-- package-lock.json
|   |-- package.json
|   |-- test-db.js  
|   |-- .env  
|-- README.md
```
---

## Security notes
- Roles and account status are checked against the database on every proctect request, not only the login token
- Every admin route requires the admin role. Registration refuses to create admins, and deactivated accounts cannot log in.
- User cannot read or change other people's notifications, attempts, or private profile fields. Lecturers only see course data for courses they teach.
- Uploads are limited by type and size, and only `uploads/avatars` is publicly served.
- Passwords are hashed with bcrypt. Reset tokens are random, single use, expire after an hour, and are stored hashed.
- Inputs are validated on the server.

## Login limitations
- Login tokens last 7 days and cannot be cancelled. Changing or resetting a password does not log out other devices until their tokens expire.
- Login uses the user's name which is not unique. Logging in with email would be safer.
- Quizzes support multiple choice only, with no question banks, images, or manual grading.
- Progress is a plain count of finished tasks. There are no weights or grades.
- The audit log records actions made through the app. Changes made directly in Database and login attempts are not recorded.
- Reminder jobs only run while the backend is running.
- The API address is written directly into the frontend pages.

## Installation and Setup

### Clone the repository
```bash
git clone https://github.com/Diniso-G/lms-project.git
cd lms-project
```

### Backend setup
```bash
cd lms_backend
npm install
npm run dev
```

Runs at `http://localhost:5000`

### Frontend set
```bash

cd lms_backend\lms-frontend
npm install
npm start
```

Runs at `http://localhost:3000`

DINISO GWABENI
