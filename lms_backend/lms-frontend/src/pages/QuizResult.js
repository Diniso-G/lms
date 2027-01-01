import React, { useEffect, useState} from "react";
import { useParams, Link, useNavigate} from "react-router-dom";
import axios from 'axios';
import '../styles/app.css';

function QuizResult(){

    const {attemptId} = useParams();
    const token = localStorage.getItem('token');
    const navigate = useNavigate();

    const [data, setData] = useState(null);
    const role = localStorage.getItem('role');

    const [error, setError] = useState('');
    //const [announcementInputs, setAnnouncementInputs] = useState({});
    
    useEffect(() => {
        axios.get(`http://localhost:5000/api/quizzes/attempts/${attemptId}/result`, {
            headers: {Authorization: `Bearer ${token}`}
        })
        .then((res) => {
            setData(res.data);
        })
        .catch((err) => {
            setError(err.response?.data?.message || err.response?.data?.error || 'Could not load the result');
        })
    }, [attemptId, token]);

    const retry = async () => {
        try {
            const res = await axios.post(`http://localhost:5000/api/quizzes/${data.quiz.id}/start`, {}, {headers: {Authorization: `Bearer ${token}`}});
            navigate(`/student/quizzes/attempts/${res.data.attemptId}`);
        } catch (e) {
            alert(e.response?.data?.message || 'Could not start the quiz');
        } 
    };
    
    if (error) return <div className="dashboard page-enter"><p>{error}</p></div>;

    if (!data) return <p>Loading...</p>;

    const {attempt, quiz, student, questions, answersVisible} = data;
    return (
        <div className="dashboard page-enter">
            {role === 'student' ? <Link className="back-link" to={`/student/course/${quiz.courseId}/quizzes`}>&larr; Back to quizzes</Link> 
                : <button onClick={() => navigate(-1)}>&larr; Back</button>}

                <h1>{quiz.title}</h1>
                {student && <p>StudentL <Link to={`/profile/${student.id}`}>{student.name}</Link></p>}
                <h2>Score: {attempt.score} / {attempt.maxScore} ({attempt.percent}%)</h2>
                <p><small>Submitted {new Date(attempt.submittedAt).toLocaleString()}</small></p>
                
                {data.canRetry && (
                    <button className="btn btn-primary" onClick={retry}>
                        Try again ({data.attemptsLeft} attempt(s) left)
                    </button>
                )}

                {!answersVisible && (
                    <p>
                        {quiz.showAnswers === 'never' ? 'The correct answers are not shown for this quiz.' : `The correct answers will be shown after the quiz closes ${quiz.closesAt ? ` on ${new Date(quiz.closesAt).toLocaleString()}` : ''}.`}
                    </p>
                )}
            
            <ol>
                {questions.map((q) => (
                    <li key={q.id} style={{marginBottom: 20}}>
                        <p>
                            <strong>{q.text}</strong>{' '}
                            {answersVisible && (q.isCorrect ? 'Correct' : q.correctOptionId ? 'Incorrect' : 'Not answered')}
                        </p>
                        <ul style={{listStyle: 'none', paddingLeft: 0}}>
                            {q.options.map((o) => {
                                const chosen = o.id === q.chosenOptionId;
                                let mark = chosen ? '1' : '0';
                                if (answersVisible && o.isCorrect) mark = 'correct';
                                else if (answersVisible && chosen) mark = 'wrong';
                                return (
                                    <li key={o.id} style={{fontWeight: chosen ? 'bold' : 'normal'}}>
                                        {mark}{o.text}{chosen ? ' (your answer)' : ''}
                                    </li>
                                );
                            })}
                        </ul>    
                            
                    </li>
                ))}
            </ol>
        </div>
    );
}
export default QuizResult;