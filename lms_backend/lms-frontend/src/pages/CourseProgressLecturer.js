import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import '../styles/app.css';
import ProgressBar from "../components/ProgressBar";
import downloadCsv from "../utils/downloadCsv";


function CourseProgressLecturer(){
    const {id} = useParams();
    const token = localStorage.getItem('token');

    const [data, setData] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
    axios.get(`http://localhost:5000/api/progress/course/${id}`, {
        headers: {Authorization: `Bearer ${token}`}
        })
        .then(res => {
            setData(res.data)
        })
        .catch(res => {
            setError(res.response?.data?.message || 'Could not load progress')
        });
    }, [id, token]);

    if (error) return <div className="dashboard page-enter"><p>{error}</p></div>;
    if (!data) return <p> Loading...</p>;

    const {summary, students, course} = data;

    return (
        <div className="dashboard page-enter">
            <Link className="back-link" to={`/lecturer/course/${id}`}>&larr; Back to course</Link>
            <h1>Progress: {course.title}</h1>
            <p>
                Students: <strong>{summary.students}</strong> - Average: <strong>{summary.average === null ? '-' : `${summary.average}%`}</strong> -
                Below {summary.atRiskBelow}%: <strong>{summary.atRisk}</strong> - 
                With overdue work: <strong>{summary.withOverdue}</strong> - Finished everything: <strong>{summary.completed}</strong>
            </p>
            <p><small>{summary.assignments} assignment(s) and {summary.quizzes} published quiz(zes) count towards progress.</small></p>
            <button className="btn btn-desc" 
                onClick={() => downloadCsv(`/reports/course/${id}/csv`, `course-${id}-progress.csv`)
                    .catch(() => alert('Could not download the report'))}>
                        Download CSV
            </button>

            {students.length === 0 ? <p>No enrolled students yet.</p> : (
                <div style={{overflow: 'auto'}}>
                    <table>
                        <thead>
                            <tr><th>Student</th><th style={{minWidth: 180}}>Progress</th><th>Assignments</th><th>Quizzes</th><th>Overdue</th><th>Avg quiz</th></tr>
                        </thead>
                        <tbody>
                            {students.map((s) => (
                                <tr key={s.id}>
                                    <td><Link to={`/profile/${s.id}`}>{s.name}</Link></td>
                                    <td><ProgressBar percent={s.percent} /></td>
                                    <td>{s.assignmentsDone}/{s.assignmentsTotal}</td>
                                    <td>{s.quizzesDone}/{s.quizzesTotal}</td>
                                    <td>{s.overdue > 0 ? `X ${s.overdue}` : '0'}</td>
                                    <td>{s.avgQuizPercent === null ? '-' : `${s.avgQuizPercent}%`}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default CourseProgressLecturer;
    