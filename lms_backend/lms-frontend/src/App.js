
import React, { useState, useEffect } from 'react';
import {BrowserRouter as Router, Routes, Route, NavLink, useLocation} from 'react-router-dom';
import RegistrationForm from './pages/RegistrationForm';
import LoginForm from './pages/LoginForm';
import DashboardPg from './pages/DashboardPg';
import LecturerDashboard from './pages/LecturerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import CourseDetailLecturer from './pages/CourseDetailLecturer';
import AssignmentsLecturer from './pages/AssignmentsLecturer';
import AnnouncementsLecturer from './pages/AnnouncementsLecturer';
import CourseDetailStudent from './pages/CourseDetailStudent';
import AssignmentsStudent from './pages/AssignmentsStudent';
import AnnouncementsStudent from './pages/AnnouncementsStudent';
import AdminCourses from './pages/AdminCourses';
import AdminUsers from './pages/AdminUsers';
import ProfilePage from './pages/ProfilePage.js';
import UserProfile from './pages/UserProfile.js';
import AdminEditUser from './pages/AdminEditUser.js';

import Notification from './pages/Notification.js';
import ForgotPassword from './pages/ForgotPassword.js';
import ResetPassword from './pages/ResetPassword.js';
import QuizzesLecturer from './pages/QuizzesLecturer.js';
import QuizEditor from './pages/QuizEditor.js';

import QuizzesStudent from './pages/QuizzesStudent.js';
import QuizTake from './pages/QuizTake.js';
import QuizResultsLecturer from './pages/QuizResultsLecturer.js';
import QuizResult from './pages/QuizResult.js';

import CourseProgressLecturer from './pages/CourseProgressLecturer.js';
import AdminAudit from './pages/AdminAudit.js';
import AdminReports from './pages/AdminReports.js';
import CalendarPage from './pages/CalendarPage.js';

import './styles/app.css';
import axios from 'axios';

function WelcomePage(){
  return (

    <div className='welcome-section page-enter'>
      <span className='welcome-eyebrow'>Learning Management System</span>
      <h1 className='welcome-title'> Knowledge, <br /> <strong>delivered clearly.</strong>
      </h1>
      <p className='welcome-subtitle'>
        A modern platform for students, lecturers, and administrators to manage courses, track progress, and collaborate.
      </p>
      <div className='welcome-actions'>
        <a href="/register" className='btn btn-primary'>Get started</a>
        <a href="/login" className='btn btn-signin'>Sign in</a>
      </div>
    </div>
  )
}
function NotificationBell() {
  const [count, setCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    const load = () => {
      const token = localStorage.getItem('token');
      if (!token) return;
      axios.get('http://localhost:5000/api/notifications/unread-count', {
        headers: {Authorization: `Bearer ${token}`}
      }).then(res => setCount(res.data.count)).catch(() => {});
    };
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [location.pathname]);
  /*
  useEffect(() => {
    let active = true;
    const load = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        if (active) setCount(0);
        return;
      }
      try {
        const res = axios.get('http://localhost:5000/api/notifications/unread-count', 
          {
            headers: {Authorization: `Bearer ${token}`}
          }
    
        );
        if (active) {
          setCount(res.data.count || 0);
        } 
      } catch (error) {
        console.error('Failed to load notification count:', error.message);
      }
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [location.pathname])*/

  return (
    <NavLink to='/notifications' className={({isActive}) => isActive ? 'active' : ''}>
      🔔{count > 0 && <span className='notif-badge'>{count > 99 ? '99+' : count}</span>}
    </NavLink>
  );
}

function ThemeToggle(){
  const [theme, setTheme] = useState(document.documentElement.getAttribute('data-theme') || 'light');
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {localStorage.setItem('theme', next); } catch {}
    setTheme(next);
  };

  return (
    <button type='button' className='theme-toggle' onClick={toggle}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title='Toggle dark mode'>
        {theme === 'dark' ? 'night' : 'day'}
      </button>
  );
}

function Navbar(){
  const [role, setRole] = useState(localStorage.getItem('role'));
  useEffect(() => {
    const handleStorageChange = () => {
      setRole(localStorage.getItem('role'));
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const dashboardPath = role === 'admin' ? '/admin-dashboard' :
  role === 'lecturer' ? '/lecturer-dashboard' : '/dashboard';

  return (
    <nav className='navbar'>
      <NavLink to='/' className="brand">Edify</NavLink>
      <NavLink to='/'   end className={({isActive}) => isActive ? 'active' : ''}>Home</NavLink>
      {/*
      <NavLink to='/register'    className={({isActive}) => isActive ? 'active' : ''}>Register</NavLink>
      <NavLink to='/login'   className={({isActive}) => isActive ? 'active' : ''}>Login</NavLink>
      */}
      <NavLink to={dashboardPath} className={({isActive}) => isActive ? 'active' : ''}>Dashboard</NavLink>
      {role && (
        <>
          <NavLink to='/profile' className={({isActive}) => isActive ? 'active' : ''}>Profile</NavLink>
          <NavLink to='/calendar' className={({isActive}) => isActive ? 'active' : ''}>Calendar</NavLink>
          <NotificationBell />
        </>
      )}
      <ThemeToggle />
    </nav>
  );
}

function FootBar() {
  return (
    <nav className='footer'style={{fontSize: '13px'}}>
      <div className='footer-legal'>
        <p className="footer-copyright">&copy; 2026 Edify LMS. All rights reserved</p>
        <a href='/termsandconditions.html' target='_blank' rel='noopener noreferrer' className="t-and-c">Terms and Conditions</a> {/*make the pages with terms and conditions and privacy policy */}
        <a href='/privacypolicy.html' target='_blank' rel='noopener noreferrer' className="privacy">Privacy Policy</a>
      </div>
      <div className='footer-contact'>
        <p>Contact info</p>
        <a href="mailto:dinisogwabeni@gmail.com">dinisogwabeni@gmail.com</a>
        <a href="https://github.com/Diniso-G">GitHub</a>
        <a href="https://www.linkedin.com/in/diniso-gwabeni-6a14a5322/">LinkedIn</a>
      </div>
    </nav>
  );
}

function App(){
  //const token = localStorage.getItem('token');
    return ( 
    <Router future={{ v7_relativeSplatPath: true}}>
      <div className='app-layout'>
        <video autoPlay muted loop playsInline className='background-video'>
        <source src='/videos/welcome-bg.mp4' type='video/mp4'/>
      </video>
      <div className='video-overlay'></div>
      <Navbar />

      {/*PAGE CONTENT*/}
      <div className='container'>
        <Routes>
          <Route path='/' element={<WelcomePage />} />
          <Route path='/register' element={<RegistrationForm/>}/>
          <Route path='/login' element={<LoginForm/>}/>
          <Route path='/dashboard' element={<DashboardPg/>}/>
          <Route path='/student/course/:id' element={<CourseDetailStudent/>}/>
          <Route path='/student/course/:id/assignments' element={<AssignmentsStudent/>}/>
          <Route path='/student/course/:id/announcements' element={<AnnouncementsStudent/>}/>
          
          <Route path='/lecturer-dashboard' element={<LecturerDashboard/>}/>
          <Route path='/lecturer/course/:id' element={<CourseDetailLecturer/>}/>
          <Route path='/lecturer/course/:id/assignments' element={<AssignmentsLecturer/>}/>
          <Route path='/lecturer/course/:id/announcements' element={<AnnouncementsLecturer/>}/>

          <Route path='/admin-dashboard' element={<AdminDashboard/>}/>
          <Route path='/admin/courses' element={<AdminCourses/>}/>
          <Route path='/admin/users' element={<AdminUsers/>}/>

          <Route path='/profile' element={<ProfilePage/>}/>
          <Route path='/profile/:id' element={<UserProfile/>}/>
          <Route path='/admin/users/:id/edit' element={<AdminEditUser/>}/>

          <Route path='/notifications' element={<Notification/>}/>
          <Route path='/forgot-password' element={<ForgotPassword/>}/>
          <Route path='/reset-password/:token' element={<ResetPassword/>}/>

          <Route path='/lecturer/course/:id/quizzes' element={<QuizzesLecturer/>}/>
          <Route path='/lecturer/course/:id/quizzes/new' element={<QuizEditor/>}/>
          <Route path='/lecturer/quizzes/:quizId/edit' element={<QuizEditor/>}/>

          <Route path='/student/course/:id/quizzes' element={<QuizzesStudent/>}/>
          <Route path='/student/quizzes/attempts/:attemptId' element={<QuizTake/>}/>
          <Route path='/student/quizzes/attempts/:attemptId/result' element={<QuizResult/>}/>
          <Route path='/lecturer/quizzes/attempts/:attemptId/result' element={<QuizResult/>}/>
          <Route path='/lecturer/quizzes/:quizId/results' element={<QuizResultsLecturer/>}/>

          <Route path='/lecturer/course/:id/progress' element={<CourseProgressLecturer/>}/>
          <Route path='/admin/audit' element={<AdminAudit/>}/>
          <Route path='/admin/reports' element={<AdminReports/>}/>
          <Route path='/calendar' element={<CalendarPage/>}/>
        </Routes>
      </div>
      <FootBar />
      </div>
    </Router>
  );
}

export default App;

