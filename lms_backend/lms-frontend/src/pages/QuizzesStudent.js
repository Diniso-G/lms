import React, {useEffect, useState} from "react";
import { useParams, Link, useNavigate} from "react-router-dom";
import axios from 'axios';
import '../styles/app.css';


function QuizzesStudent(){
    const {id} = useParams();
    const navigate = useNavigate();
    const token = localStorage.getItem('token');

    const [quizzes, setQuizzes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMassage] = useState('');
    const [busyId, setBusyId] = useState(null);

    useEffect(() => {
        axios.get(`http://localhost:5000/api/quizzes/course/${id}`, {
            headers: {Authorization: `Bearer ${token}`}
        })
        .then(res => {
            setQuizzes(res.data)
        })
        .catch(err => {
            setMassage(err.response?.data?.message || 'Could not load quizzes');
        })
        .finally(() => {
            setLoading(false)
        });
    }, [id, token]);

const start = async (quiz) => {
    if (!quiz.inProgressAttemptId) {
        const mins = quiz.timeLimitMinutes ? `You will have  ${quiz.timeLimitMinutes} minutes once you start.` : '';
        if (!window.confirm(`${mins}This uses 1 of you ${quiz.attemptsLeft} remaining attempt(s). Star now?`)) return;
    }
    setBusyId(quiz.id);
    try {
        const res = await axios.post(`http://localhost:5000/api/quizzes/${quiz.id}/start`, {}, {headers: {Authorization: `Bearer ${token}`}} );
        navigate(`/student/quizzes/attempts/${res.data.attemptId}`);
    } catch (e) {
        alert(e.response?.data?.message || e.response?.data?.error || 'Could not start the quiz');
        setBusyId(null);
    }
};

const fmt = (d) => (d ? new Date(d).toLocaleString() : '-');

if (loading) return <p> Loading...</p>;

return (
        <div className="dashboard page-enter">
            <Link className="back-link" to={`/student/course/${id}`}>&larr; Back to Course</Link>
            <h1> Quizzes </h1>
            {message && <p>{message}</p>}

            {quizzes.length === 0 ? <p>No quizzes available yet</p> : (
                <ul className="announcement-list">
                    {quizzes.map((q) => (
                        <li key={q.id} className="announcement-item">
                            <div className="assignment-details">
                                <strong>{q.title}</strong><br />
                                {q.description && <p>{q.description}</p>}
                                <small>
                                    {q.questionCount} question(s) 
                                    {q.timeLimitMinutes ? ` - ${q.timeLimitMinutes} min` : ' - no time limit'}
                                    {'- '}attempts used: {q.attemptsUsed}/{q.maxAttempts}
                                </small> <br />
                                <small>
                                    {q.status === 'upcoming' && `Opens ${fmt(q.opensAt)}`}
                                    {q.status === 'open' && (q.closesAt ? `Closes ${fmt(q.closesAt)}` : 'Open')}
                                    {q.status === 'closed' && `Closed ${fmt(q.closesAt)}`}
                                </small>
                                {q.best && <p>Best score: {q.best.score} / {q.best.maxScore}</p>}
                            </div>
                            <div className="assignment-details">
                                {q.canStart && (
                                    <button className="btn btn-primary" disabled={busyId === q.id} onClick={() => start(q)}>
                                        {q.inProgressAttemptId ? 'Resume' : q.attemptsUsed > 0 ? 'Try again' : 'Start quiz'}
                                    </button>
                                )}
                                {!q.canStart && q.status === 'open' && q.attemptsLeft === 0 && <span>No attempts left</span>}
                                {q.best && (
                                    <Link className="btn btn-desc" to={`/student/quizzes/attempts/${q.best.attemptId}/result`}>
                                        View Result
                                    </Link>
                                )}                                
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
export default QuizzesStudent;