import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import '../styles/app.css';

const CATEGORIES = ['user', 'course', 'enrollment', 'quiz', 'auth', 'report'];

function AdminAudit(){
    const token = localStorage.getItem('token');

    const [filters, setFilters] = useState({category: '', search: '', from: '', to: ''});
    const [applied, setApplied] = useState(filters);
    const [page, setPage] = useState(1);

    const [data, setData] = useState({entries: [], total: 0, pages: 1});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        setLoading(true);
        const params = {page, limit: 25};
        Object.entries(applied).forEach(([k, v]) => { if (v) params[k] = v;});
        
        axios.get(`http://localhost:5000/api/admin/audit`, {
        headers: {Authorization: `Bearer ${token}`}, params
        })
        .then(res => {
            setData(res.data);
            setError('');
        })
        .catch(res => {
            setError(res.response?.data?.message || 'Could not load AUDIT')
        })
        .finally(() => setLoading(false));
    }, [page, applied, token]);

    const apply = (e) => {e.preventDefault(); setPage(1); setApplied(filters);};
    const onChange = (e) => setFilters({...filters, [e.target.name]: e.target.value});

    return (
        <div className="dashboard page-enter">
            <Link className="back-link" to="/admin-dashboard">&larr; Back to dashboard</Link>
            <h1>Audit log</h1>
            
            <form onSubmit={apply} style={{display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end'}}>
                <label>Type
                    <select name="category" value={filters.category} onChange={onChange}>
                        <option value="">All</option>
                        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                </label>
                <label>Search <input name="search" value={filters.search} onChange={onChange} placeholder="name or text" /></label>
                <label>From <input type="date" name="from" value={filters.from} onChange={onChange} /></label>
                <label>To <input type="date" name="to" value={filters.to} onChange={onChange} /></label>
                <button className="btn btn-primary" type='submit'>Filters</button>
            </form>

            {error && <p className="form-message error">{error}</p>}
            {loading? <p>Loading...</p> : data.entries.length === 0 ? <p>No entries found.</p> : (
                <div style={{overflow: 'auto'}}>
                    <table>
                        <thead>
                            <tr><th>When</th><th>Who</th><th>Action</th><th>What happened</th></tr>
                        </thead>
                        <tbody>
                            {data.entries.map((s) => (
                                <tr key={s.id}>
                                    <td>{new Date(s.createdAt).toLocaleDateString()}</td>
                                    <td>{s.actorName}</td>
                                    <td>{s.action}</td>
                                    <td>{s.summary}
                                        {s.details && (
                                            <details><summary>Details</summary><pre style={{whiteSpace: 'pre-wrap'}}>{JSON.stringify(s.details, null, 2)}</pre></details>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <p>
                <button disabled={page <= 1} onClick={() => setPage(page - 1)}>&larr; Previous</button>
                {' '}Page {page} of {data.pages} ({data.total} entries){' '}
                <button disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next &rarr;</button>
            </p>
        </div>
    );
}

export default AdminAudit;
    