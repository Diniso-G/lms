import React, {useEffect, useState} from "react";
import { useParams, Link} from "react-router-dom";
import axios from 'axios';
import '../styles/app.css';

function QuizzesLecturer(){
    const {id} = useParams();
    const token = localStorage.getItem('token');

    const [quizzes, setQuizzes] = useState([]);

    const [loading, setLoading] = useState(true);
    const [message, setMassage] = useState('');
    //const [announcementInputs, setAnnouncementInputs] = useState({});
    

    useEffect(() => {
        axios.get(`http://localhost:5000/api/quizzes/course/${id}/manage`, {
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

const togglePublish = (quiz) => {
    axios.put(`http://localhost:5000/api/quizzes/${quiz.id}/publish`, {publish: !quiz.isPublished }, {
        headers: {Authorization: `Bearer ${token}`}
    })
    .then(res => {
        setQuizzes(quizzes.map((q) => (q.id === quiz.id ? { ...q, isPublished: !q.isPublished} : q)))
    })
    .catch(err => {
        alert(err.response?.data?.message || 'Failed')
    });
};

const remove = (quiz) => {
    const warn = quiz.attemptCount > 0 ? `This quiz has ${quiz.attemptCount} student attempt(s). Deleting it will delete them all.` : '';
    if (!window.confirm(`${warn}Delete "${quiz.title}"?`)) return;
    axios.delete(`http://localhost:5000/api/quizzes/${quiz.id}`, {
        headers: {Authorization: `Bearer ${token}`}
    })
    .then(() => {
        setQuizzes(quizzes.filter((q) => (q.id === quiz.id)))
    })
    .catch(err => {
        alert(err.response?.data?.message || 'Failed to delete')
    });
};

const fmt = (d) => (d ? new Date(d).toLocaleString() : '-');

if (loading) return <p> Loading...</p>;

return (
        <div className="dashboard page-enter">
            <Link className="back-link" to={`/lecturer/course/${id}`}>&larr; Back to Course</Link>
            <h1> Quizzes </h1>
            {message && <p>{message}</p>}
            <br />
            <br />

            <Link className="btn btn-primary" to={`/lecturer/course/${id}/quizzes/new`}>Create quiz</Link>
            <br />
            <br />
  
            {quizzes.length === 0 ? <p>No quizzes available yet</p> : (
                <ul className="announcement-list">
                    {quizzes.map((q) => (
                        <li key={q.id} className="announcement-item">
                            <div className="assignment-details">
                                <div className="assignment-column">
                                    <strong>Title</strong>
                                    <span style={{fontSize: '11px'}}>{q.title}</span>{q.isPublished ? '(Published)' : '(Draft)'}<br />
                                </div>
                                <div className="assignment-column">
                                    <strong>Time limit</strong>
                                    <small style={{fontSize: '11px'}}>
                                        {q.questionCount} question(s) - {q.attemptCount} attempt(s)
                                        {q.timeLimitMinutes ? ` - ${q.timeLimitMinutes} min` : ' - no time limit'}
                                        - up to {q.maxAttempts} attempt(s) each
                                    </small> 
                                </div>
                                <div className="assignment-column">
                                    <strong>Quiz duration</strong>
                                    <small style={{fontSize: '11px'}}>Opens: {fmt(q.opensAt)} - Closes: {fmt(q.closesAt)}</small>
                                </div>

                                <div className="assignment-column">
                                    <strong>Actions</strong>
                                    <Link className="btn btn-desc" to={`/lecturer/quizzes/${q.id}/edit`}>Edit</Link>
                                    <Link className="btn btn-desc" to={`/lecturer/quizzes/${q.id}/results`}>Results</Link>
                                    <button className="btn btn-promote" onClick={() => togglePublish(q)}>
                                        {q.isPublished ? 'Unpublish' : 'Publish'}
                                    </button>
                                    <button className="btn btn-delete" onClick={() => remove(q)}>Delete</button>
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
export default QuizzesLecturer;