import React, {useEffect, useState} from "react";
import { useParams, Link, useNavigate} from "react-router-dom";
import axios from 'axios';
import '../styles/app.css';

const emptyQuestion = () => ({
    text: '', options: [{text: '', isCorrect: true}, {text: '', isCorrect: false}]
});
const pad = (n) => String(n).padStart(2, 0);
const toLocalInput = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const toIso = (local) => (local ? new Date(local).toISOString() : null);

function QuizEditor(){
    const {id: courseIdParam, quizId} = useParams();
    const token = localStorage.getItem('token');
    const isEdit = Boolean(quizId);
    const navigate = useNavigate();

    const [courseId, setCourseId] = useState(courseIdParam || null);
    const [settings, setSettings] = useState({title: '', description: '', timeLimitMinutes: '', opensAt: '', closesAt: '', maxAttempts: 1, showAnswers: 'after_submit'});

    const [questions, setQuestions] = useState([emptyQuestion()]);
    const [locked, setLocked] = useState(false);
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    //const [announcementInputs, setAnnouncementInputs] = useState({});
    

    useEffect(() => {
        if (!isEdit) return;
        axios.get(`http://localhost:5000/api/quizzes/${quizId}/manage`, {
            headers: {Authorization: `Bearer ${token}`}
        })
        .then((res) => {
            const q = res.data;
            setCourseId(q.courseId);
            setSettings({title: q.title, description: q.description || '',
                timeLimitMinutes: q.timeLimitMinutes ?? '', opensAt: toLocalInput(q.opensAt),
                closesAt: toLocalInput(q.closesAt), maxAttempts: q.maxAttempts, showAnswers: q.showAnswers
            });
            setQuestions((q.questions || []).map((qq) => ({
                text: qq.text, options: qq.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect}))
            })));
            setLocked(q.hasAttempts);
        })
        .catch((err) => {
            setError(err.response?.data?.message || 'Could not load quiz');
        })
        .finally(() => {
            setLoading(false)
        });
    }, [quizId, isEdit, token]);

    const setField = (e) => setSettings({...settings, [e.target.name]: e.target.value});
    const updateQuestion = (qi, changes) => setQuestions(questions.map((q, i) => (i === qi ? {...q, ...changes} : q)));

    const updateOption = (qi, oi, changes) => updateQuestion(qi, {options: questions[qi].options.map((o, j) => (j === oi ? {...o, ...changes} : o)) });
    const setCorrect = (qi, oi) => updateQuestion(qi, {options: questions[qi].options.map((o, j) => ({...o, isCorrect: j === oi})) });
    const addOption = (qi) => {
        if (questions[qi].options.length >= 6) return;
        updateQuestion(qi, {options: [...questions[qi].options, {text: '', isCorrect: false}]});
    };

    const removeOption = (qi, oi) => {
        const opts = questions[qi].options;
        if (opts.length <= 2) return;
        let next = opts.filter((_, j) => j !== oi);
        if (!next.some((o) => o.isCorrect)) next = next.map((o, j) => ({...o, isCorrect: j === 0}));
        updateQuestion(qi, {options: next});
    };

    const addQuestion = () => {if (questions.length < 50) setQuestions([...questions, emptyQuestion()]); };
    const removeQuestions = (qi) => setQuestions(questions.filter((_, i) => i !== qi));

    const validate = () => {
        if (!settings.title.trim()) return 'Title is required';
        if (settings.opensAt && settings.closesAt && new Date(settings.closesAt) <= new Date(settings.opensAt))
            return 'The closing date must be after the opening date';
        if (!locked) {
            for (let i = 0; i < questions.length; i++) {
                if (!questions[i].text.trim()) return `Question ${i + 1} has no text`;
                if (questions[i].options.some((o) => !o.text.trim())) return `Question ${i + 1} has an empty option`;
            }
        }
        return '';
    };

    const save = async (e) => {
        e.preventDefault();
        const problem = validate();
        if (problem) return setError(problem);
        setSaving(true);
        setError('');

        const body = {
            title: settings.title,
            description: settings.description,
            timeLimitMinutes: settings.timeLimitMinutes === '' ? null : Number(settings.timeLimitMinutes),
            opensAt: toIso(settings.opensAt),
            closesAt: toIso(settings.closesAt),
            maxAttempts: Number(settings.maxAttempts),
            showAnswers: settings.showAnswers
        };
        if (!locked) body.questions = questions;

        try {
            if (isEdit) await axios.put(`http://localhost:5000/api/quizzes/${quizId}`, body, {headers: {Authorization: `Bearer ${token}`}});
            else await axios.post(`http://localhost:5000/api/quizzes/course/${courseId}`, body, {headers: {Authorization: `Bearer ${token}`}});
            navigate(`/lecturer/course/${courseId}/quizzes`);
        } catch (e) {
            setError(e.response?.data?.message || 'Could not save the quiz');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <p>Loading...</p>;

    return (
        <div className="dashboard page-enter">
            <Link className="back-link" to={`/lecturer/course/${courseId}/quizzes`}>&larr; Back to quizzes</Link>
                <h1> {isEdit ? 'Edit quiz' : 'Create quiz'}</h1>
                {error && <p className="form-message error">{error}</p>}
    
                <form onSubmit={save} style={{maxWidth: 720, fontSize: '11px', paddingInline: '11px'}}>
                    <label>Quiz Title
                        <input name="title" value={settings.title} onChange={setField} maxLength={255} required />
                    </label>
                    <label>Description (optional)
                        <input name="description" value={settings.description} onChange={setField} maxLength={2000}/>
                    </label>
                    <label>Time limit in minutes (leave empty for no limit)
                        <input type="number" min='1' max='600' name='timeLimitMinutes' value={settings.timeLimitMinutes} onChange={setField}/>
                    </label>
                    <label>Opens at (optional)
                        <input type="datetime-local" name='opensAt' value={settings.opensAt} onChange={setField}/>
                    </label>
                    <label>Closes at (optional)
                        <input type="datetime-local" name='closesAt' value={settings.closesAt} onChange={setField}/>
                    </label>
                    <label>Attempts allowed per student (best score counts)
                        <select name='maxAttempts' value={settings.maxAttempts} onChange={setField}>
                            {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
                        </select>
                    </label>
                    <label>Show correct ansswers to studets
                        <select name='showAnswers' value={settings.showAnswers} onChange={setField}>
                            <option value='after_submit'>Rioght after they submit</option>
                            <option value='after_close'>After the quiz closes</option>
                            <option value='never'>Never</option>
                        </select>
                    </label>

                    <h2>Questions</h2>
                    {locked && (
                        <p className="form-message error">
                            Students have already attempted this quiz, so the questions are locked.
                            You can still change the seetings above.
                        </p>
                    )}

                    {questions.map((q, qi) => (
                            <fieldset key={qi} disabled={locked} style={{marginBottom: 16 }}>
                                <legend>Question {qi +  1}</legend>
                                <textarea placeholder="Question text" value={q.text} onChange={(e) => updateQuestion(qi, {text: e.target.value})} maxLength={1000} />
                                {q.options.map((o, oi) => (
                                    <div key={oi}>
                                        <input type="radio" name={`correct-${qi}`} checked={o.isCorrect} 
                                            onChange={() => setCorrect(qi, oi)} title="Mark as the correct answer" />
                                        <textarea placeholder={`Option ${oi + 1}`} value={o.text} 
                                            onChange={(e) => updateOption(qi, oi, {text: e.target.value})} maxLength={500} rows={3} style={{width: '100%', minHeight: '80px', padding: '10px', resize: 'vertical', boxSizing: 'border-box'}}/>
                                        {q.options.length > 2 && (
                                            <button type="button" onClick={() => removeOption(qi, oi)}>X</button>
                                        )}
                                    </div>
                                ))}
                                <small>The selected circle marks the correct answer.</small><br />
                                {q.options.length < 6 && <button type="button" onClick={() => addOption(qi)}>+ Add option</button>}
                                <button type="button" onClick={() => removeQuestions(qi)}>Remove question</button>
                            </fieldset>
                        ))}

                        {!locked && questions.length < 50 && (
                            <button type="button" onClick={addQuestion}>+Add Question</button>
                        )}

                        <p>
                            <button className="btn btn-primary" type="submit" disabled={saving}>
                                {saving ? 'Saving...' : 'Save quiz'}
                            </button>
                        </p>
                        <small>Quizzes are saved as drafts. Publish them from the quiz list when they are ready.</small>
                </form>

            </div>
        );
    }
    export default QuizEditor;