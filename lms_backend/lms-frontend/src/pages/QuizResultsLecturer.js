import React, { useEffect, useState} from "react";
import { useParams, Link} from "react-router-dom";
import axios from 'axios';
import '../styles/app.css';

const Bar = ({percent, good}) => (
    <div style={{background: '#e5e7eb', borderRadius: 4, height: 10, width: 200, display: 'inherit-block'}}>
        <div style={{width: `${percent}%`, height: '100%', borderRadius: 4, background: good ? '#16a34a' : '#9ca3af'}} />
    </div>
);

const STATUS = {completed: 'Completed', in_progress: 'In progress', not_started: 'Not started'};

function QuizResultsLecturer(){

    const {quizId} = useParams();
    const token = localStorage.getItem('token');

    const [data, setData] = useState(null);

    const [error, setError] = useState('');
    //const [announcementInputs, setAnnouncementInputs] = useState({});
    
    useEffect(() => {
        axios.get(`http://localhost:5000/api/quizzes/${quizId}/results`, {
            headers: {Authorization: `Bearer ${token}`}
        })
        .then((res) => {
            setData(res.data);
        })
        .catch((err) => {
            setError(err.response?.data?.message || err.response?.data?.error || 'Could not load results');
        })
    }, [quizId, token]);
    
    if (error) return <div className="dashboard page-enter"><p>{error}</p></div>;

    if (!data) return <p>Loading...</p>;

    const { quiz, summary, students, questions, attemptsCounted} = data;
    const show = (v) => (v === null ? '-' : `${v}%`);

    return (
        <div className="dashboard page-enter">
            <Link className="back-link" to={`/lecturer/course/${quiz.courseId}/quizzes`}>&larr; Back to quizzes</Link> 
            <h1>Results: {quiz.title}</h1>

            <p>
                Enrolled: <strong>{summary.enrolled}</strong> - Completed: <strong>{summary.completed}</strong> -
                Average (best attempts): <strong>{show(summary.average)}</strong> -
                Highest: <strong>{show(summary.highest)}</strong> - Lowest: <strong>{show(summary.lowest)}</strong>
            </p>

            <h2>Students</h2>
            {students.length === 0 ? <p>No students enrolled yet.</p> : (
                <div style={{overflow: 'auto'}}>
                    <table>
                        <thead>
                            <tr><th>Student</th><th>Status</th><th>Best score</th><th>Attempts</th></tr>
                        </thead>
                        <tbody>
                            {students.map((s) => (
                                <tr key={s.id}>
                                    <td><Link to={`/profile/${s.id}`}>{s.name}</Link></td>
                                    <td>{STATUS[s.status]}</td>
                                    <td>{s.best ? `${s.best.score} / ${s.best.maxScore} (${s.best.percent}%)` : '-'}</td>
                                    <td>
                                        {s.attempts.length === 0 ? '-' : s.attempts.map((a, i) => (
                                            <span key={a.id} style={{marginRight: 10}}>
                                                <Link to={`/lecturer/quizzes/attempts/${a.id}/result`}>
                                                    #{i + 1}: {a.score}/{a.maxScore}
                                                </Link>
                                            </span>
                                        ))}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <h2>Question breakdown</h2>
            <p><small>Based on {attemptsCounted} submitted attempt(s). Unanswered questions count as wrong.</small></p>
                {questions.map((q, i) => (
                    <div key={q.id} style={{marginBottom: 24}}>
                        <p>
                            <strong>{i + 1}. {q.text}</strong><br />
                            Answered correctly: <strong>{show(q.percentCorrect)}</strong>
                            {q.percentCorrect !== null && <> <Bar percent={q.percentCorrect} good /></>}
                        </p>
                        <ul style={{listStyle: 'none', paddingLeft: 0}}>
                            {q.options.map((o) => {
                                const pct = attemptsCounted ? Math.round((o.count / attemptsCounted) * 100) : 0;
                                return (
                                    <li key={o.id}>
                                        {o.isCorrect ? '1' : '0'}{o.text} <Bar percent={pct} good={o.isCorrect} /> {o.count} ({pct}%)
                                    </li>
                                );
                            })}
                            {q.unanswered > 0 && <li><small>Not answered: {q.unanswered}</small></li>}
                        </ul>    
                            
                    </div>
                ))}
        </div>
    );
}
export default QuizResultsLecturer;