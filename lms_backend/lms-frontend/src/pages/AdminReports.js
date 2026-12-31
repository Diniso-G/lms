import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import ProgressBar from "../components/ProgressBar";
import downloadCsv from "../utils/downloadCsv";
import '../styles/app.css';

const show = (v) => (v === null || v === undefined ? '-' : `${v}%`);

function AdminReports(){
    const token = localStorage.getItem('token');

    const [data, setData] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
    axios.get(`http://localhost:5000/api/reports/overview`, {
        headers: {Authorization: `Bearer ${token}`}
        })
        .then(res => {
            setData(res.data);
        })
        .catch(res => {
            setError(res.response?.data?.message || 'Could not load the report')
        });
    }, [token]);

    if (error) return <div className="dashboard page-enter"><p>{error}</p></div>;
    if (!data) return <p>Loading...</p>;

    const { users, totals, activity, registrations, courses} = data;
    const maxReg = Math.max(1, ...registrations.map((r) => r.count));

    return (
        <div className="dashboard page-enter">
            <Link className="back-link" to="/admin-dashboard">&larr; Back to dashboard</Link>
            <h1>Reports</h1>
            
            <p><small>Generated {new Date(data.generatedAt).toLocaleString()}</small></p>

            <h2>Overview</h2>
            <ul>
                <li>Students: <strong>{users.students}</strong> - Lecturers: <strong>{users.lecturers}</strong> - Admins: <strong>{users.admins}</strong> - Deactivated: <strong>{users.inactive}</strong></li>
                <li>Courses: <strong>{totals.courses}</strong> - Enrollments: <strong>{totals.enrollments}</strong>  ({totals.pendingEnrollments} waiting for approval)</li>
                <li>Assignments: <strong>{totals.assignments}</strong> - Published quizzes: <strong>{totals.publishedQuizzes}</strong></li>
                <li>Submissions: <strong>{totals.submissions}</strong> - Finished quiz attempts: <strong>{totals.quizAttempts}</strong></li>
                <li>
                    Active students (last 30 days): <strong>{activity.activeStudents30d}</strong> of <strong>{activity.enrolledStudents}</strong> enrolled
                    <small>(active = submitted work or started a quiz)</small>
                </li>
            </ul>

            <h2>New accounts, last 6 months</h2>
            {registrations.length === 0 ? <p>No new accounts.</p> : (
                <ul style={{listStyle: 'none', paddingLeft: 0}}>
                    {registrations.map((r) => (
                        <li key={r.month}>
                            {r.month}{' '}
                            <span style={{display: 'inline-block', height: 10, width: `${(r.count / maxReg) * 200}px`, background: '#2563eb', borderRadius: 4}} />
                            {' '}{r.count}
                        </li>
                    ))}
                </ul>
            )}

            <h2>Courses</h2>
            <button className="btn btn-desc" onClick={() => downloadCsv('/reports/overview/csv', 'courses-overview.csv').catch(() => alert('Could not download the report'))}>
                Download CSV
            </button>

            <div style={{overflow: 'auto'}}>
                <table>
                    <thead>
                        <tr><th>Course</th><th>Lecturer</th><th>Enrolled</th><th>Waiting</th><th>Tasks</th></tr>
                        <tr><th>Submission rate</th><th>Quiz completion</th><th style={{minWidth: 160}}>Avg progress</th><th>Avg quiz</th></tr>
                    </thead>
                    <tbody>
                        {courses.map((c) => (
                            <tr key={c.id}>
                                <td>{c.title}</td>
                                <td>{c.lecturer || <em>unassignment</em>}</td>
                                <td>{c.enrolled}{c.capacity ? ` / ${c.capacity}` : ''}</td>
                                <td>{c.pending}</td>
                                <td>{c.assignments} + {c.quizzes}</td>
                                <td>{show(c.submissionRate)}</td>
                                <td>{show(c.quizCompletionRate)}</td>
                                <td><ProgressBar percent={c.avgProgress} /></td>
                                <td>{show(c.avgQuizPercent)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <p>
                <small>Tasks = assignments + published quizzes. Rates are calculated over approved, enrolled students only.</small>
            </p>
        </div>
    );
}

export default AdminReports;