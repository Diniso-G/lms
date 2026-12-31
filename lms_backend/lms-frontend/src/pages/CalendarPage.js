import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import '../styles/app.css';

const WEEKDATS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TYPE = {
    assignment_due: { label: 'Assignment due', cls: 'cal-due'},
    quiz_opens: {label: 'Quiz opens', cls: 'cal-open'},
    quiz_closes: { label: 'Quiz closes', cls: 'cal-close'}
};

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const timeOf = (iso) => new Date(iso).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}); 

function CalendarPage(){
    const token = localStorage.getItem('token');

    const [month, setMonth] = useState(startOfMonth(new Date()));
    const [selected, setSelected] = useState(dayKey(new Date()));
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const days = useMemo(() => {
        const offset = (month.getDay() + 6) % 7;
        return Array.from({length: 42}, (_, i) =>
        new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
    }, [month]);

    useEffect(() => {
        setLoading(true);
        const last = days[41];
        const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
        axios.get(`http://localhost:5000/api/calendar`, {
            headers: {Authorization: `Bearer ${token}`},
            params: {from: days[0].toISOString(), to: to.toISOString()}
            })
            .then(res => {
                setEvents(res.data);
                setError('');
            })
            .catch(res => {
                setError(res.response?.data?.message || 'Could not load the calendar')
            })
            .finally(() => setLoading(false));
    }, [days, token]);

    const byDay = useMemo(() => {
        const map = {};
        events.forEach((e) => {
            const k = dayKey(new Date(e.date));
            (map[k] = map[k] || []).push(e);
        });
        return map;
    }, [events]);

    const goTo = (target) => {
        setMonth(startOfMonth(target));
        const today = new Date();
        const sameMonth = target.getFullYear() === today.getFullYear() && target.getMonth() === today.getMonth();
        setSelected(dayKey(sameMonth ? today : startOfMonth(target)));
    };

    const todayKey = dayKey(new Date());
    const title = month.toLocaleDateString(undefined, {month: 'long', year: 'numeric'});
    const selectedEvents = byDay[selected] || [];
    const selectedLabel = new Date(`${selected}T00:00:00`).toLocaleDateString(undefined, {
        weekday: 'long', day: 'numeric', month: 'long'
    });

    return (
        <div className="dashboard page-enter">
            <h1>Calendar</h1>
            
            <div className="cal-head">
                <button onClick={() => goTo(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>&lsaquo; Prev</button>
                <button onClick={() => goTo(new Date())}>Today</button>
                <button onClick={() => goTo(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>Next &rsaquo;</button>
                <h2 style={{margin: 0}}>{title}</h2>
            </div>

            {error && <p className="form-message error">{error}</p>}
            {loading && <p><small>Loading...</small></p>}

            <div className="cal-grid">
                {WEEKDATS.map((d) => <div key={d} className="cal-dow">{d}</div>)}
                {days.map((d) => {
                    const k = dayKey(d);
                    const list = byDay[k] || [];
                    const classes = ['cal-cell'];
                    if (d.getMonth() !== month.getMonth()) classes.push('other');
                    if (k === todayKey) classes.push('today');
                    if (k === selected) classes.push('selected');
                    return (
                        <button key={k} type='button' className={classes.join(' ')} onClick={() => setSelected(k)}
                            aria-label={`${d.toDateString()}, ${list.length} event(s)`}>
                            <span className="cal-num">{d.getDate()}</span>
                            {list.slice(0, 2).map((e) => (
                                <span key={e.id} className={`cal-chip ${TYPE[e.type].cls} ${e.done ? 'cal-done' : ''}`}>
                                    {e.title}
                                </span>
                            ))}
                            {list.length > 2 && <span className='cal-more'>+{list.length - 2} more</span>}
                            {list.length > 0 && (
                                <span className="cal-dots">
                                    {list.slice(0, 4).map((e) => (
                                        <span key={e.id} className={`cal-dot ${TYPE[e.type].cls} ${e.done ? 'cal-done' : ''}`} />
                                    ))}
                                </span>
                            )}
                        </button>
                    );
                    
                })}
            </div>
            
            <p className="cal-legend">
                <span className="cal-chip cal-due">Assignment due</span>{' '}
                <span className="cal-chip cal-open">Quiz opens</span>{' '}
                <span className="cal-chip cal-close">Quiz closes</span>{' '}
                <span className="cal-chip cal-due cal-done">Done</span>
            </p>

            <h2>{selectedLabel}</h2>
            {selectedEvents.length === 0 ? <p>Nothing scheduled.</p> : (
                <ul>
                    {selectedEvents.map((e) => (
                        <li key={e.id} style={{marginBottom: 8}}>
                            <strong>{timeOf(e.date)}</strong> - {TYPE[e.type].label}{e.done ? 'check' : ''}:{' '}
                            <Link to={e.link}>{e.title}</Link>
                            <br /><small>{e.courseTitle}</small>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default CalendarPage;