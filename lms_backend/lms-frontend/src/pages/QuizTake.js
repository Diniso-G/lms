import React, {useCallback, useEffect, useRef, useState} from "react";
import { useParams, useNavigate} from "react-router-dom";
import axios from 'axios';
import '../styles/app.css';

const fmtTime = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60; 
    return `${h ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

function QuizTake(){

    const {attemptId} = useParams();
    const token = localStorage.getItem('token');
    const navigate = useNavigate();

    const [data, setData] = useState(null);
    const [answers, setAnswers] = useState({});

    const [remaining, setRemaining] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [saveWarning, setSaveWarning] = useState(false);
    const [error, setError] = useState('');
    //const [announcementInputs, setAnnouncementInputs] = useState({});
    
    const offsetRef = useRef(0);
    const deadlineRef = useRef(null);
    const submittedRef = useRef(false);
    const autoRef = useRef(false);
    const answerRef = useRef({});

    const goToResult = useCallback(() => navigate(`/student/quizzes/attempts/${attemptId}/result`, {replace: true}), [navigate, attemptId]);

    useEffect(() => {
        axios.get(`http://localhost:5000/api/quizzes/attempts/${attemptId}`, {
            headers: {Authorization: `Bearer ${token}`}
        })
        .then((res) => {
            if (res.data.status === 'submitted') { submittedRef.current = true; return goToResult();}
            setData(res.data);
            const saved = res.data.answers || {};
            setAnswers(saved);
            answerRef.current = saved;
            offsetRef.current = new Date(res.data.serverNow).getTime() - Date.now();
            deadlineRef.current = res.data.deadline ? new Date(res.data.deadline).getTime() : null;
        })
        .catch((err) => {
            setError(err.response?.data?.message || err.response?.data?.error || 'Could not load quiz');
        })
    }, [attemptId, goToResult, token]);

    const submit = useCallback(async () => {
        if (submittedRef.current) return;
        submittedRef.current = true;
        setSubmitting(true);

        try {
            const res = await axios.post(`http://localhost:5000/api/quizzes/attempts/${attemptId}/submit`, {answers: answerRef.current}, {headers: {Authorization: `Bearer ${token}`}});
            if (res.data.expired) alert(res.data.message);
            goToResult();
        } catch (e) {
            submittedRef.current = false;
            setSubmitting(false);
            alert(e.response?.data?.message || 'Could not submit. Check your connection and try again/');
        } 
    }, [attemptId, goToResult, token]);

    useEffect(() => {
        if (!data || deadlineRef.current === null) return undefined;
        const tick = () => {
            const left = deadlineRef.current - (Date.now() + offsetRef.current);
            setRemaining(left);
            if (left <= 0 && !autoRef.current) {autoRef.current = true; submit();}
        };
        tick();
        const timer = setInterval(tick, 1000);
        return () => clearInterval(timer);
    }, [data, submit]);

    useEffect(() => {
        const handler = (e) => {if (!submittedRef.current) {e.preventDefault(); e.returnValue = '';}};
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, []);

    const choose = (questionId, optionId) => {
        const next = {...answerRef.current, [questionId]: optionId};
        answerRef.current = next;
        setAnswers(next);
        axios.put(`http://localhost:5000/api/quizzes/attempts/${attemptId}/answer`, {questionId, optionId}, {headers: {Authorization: `Bearer ${token}`}})
            .then(() => setSaveWarning(false))
            .catch((e) => {
                if (e.response?.data?.submitted) { submittedRef.current = true; goToResult(); return;}
                setSaveWarning(true);
            });
    };

    const confirmSubmit = () => {
        const unanswered = data.questions.filter((q) => !answers[q.id]).length;
        const text = unanswered ? `You have ${unanswered} unanswered question(s). Submit anyway?` : 'Submit your answers?';
        if (window.confirm(text)) submit();
    };
    
    if (error) return <div className="dashboard page-enter"><p>{error}</p></div>;

    if (!data) return <p>Loading...</p>;

    return (
        <div className="dashboard page-enter">
            <div style={{position: 'sticky', top: 0, padding: '8px 0', zIndex: 5}}>   
                <h1>{data.quiz.title}</h1>
                {remaining !== null && (
                    <strong style={{color: remaining < 60000 ? '#c2626' : 'inherit'}}>
                        Time left: {fmtTime(remaining)}
                    </strong>
                )}
                {saveWarning && (
                    <p className="form-message error">
                        You last answer couldn't be saved. It will be sent when you submit.
                    </p>
                )}
            </div>

            {data.quiz.description && <p>{data.quiz.description}</p>}

            <ol>
                {data.questions.map((q) => (
                    <li key={q.id} style={{marginBottom: 20}}>
                        <p><strong>{q.text}</strong></p>
                        {q.options.map((o) => (
                            <label key={o.id} style={{display: 'block', cursor: 'pointer'}}>
                                <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === o.id} onChange={() => choose(q.id, o.id)} disabled={submitting} />{' '}
                                {o.text}
                            </label>
                        ))}
                    </li>
                ))}
            </ol>

            <button className="btn btn-primary" onClick={confirmSubmit} disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit quiz'}
            </button>
        </div>
        );
    }
    export default QuizTake;