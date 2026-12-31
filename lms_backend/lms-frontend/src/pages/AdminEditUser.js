import React, {useEffect, useState} from "react";
import {useParams, Link} from "react-router-dom";
import axios from 'axios';
import '../styles/app.css';

const API = `http://localhost:5000/api`;

function AdminEditUser(){
    const {id} = useParams();
    const token = localStorage.getItem('token');

    const [user, setUser] = useState(null);
    const [form, setForm] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [status, setStatus] = useState({type: '', text: ''});
    
    useEffect(() => {
    axios.get(`${API}/profile/${id}`, {
        headers: {Authorization: `Bearer ${token}`}
    })
    .then(res => {
        setUser(res.data);
        setForm({ ...res.data, subjectsText: (res.data.subjects || []).join(', ')});
    })
    .catch(err => {
        setStatus({type: 'error', text: err.response?.data?.error || 'Could not load user'})
    })
    .finally(() => setLoading(false));
}, [id, token]);

const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value});

const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({type: '', text: ''});

    const payload = {
        name: form.name, 
        bio: form.bio, 
        phone: form.phone, 
        location: form.location, 
        dateOfBirth: form.dateOfBirth, 
        isActive: !!form.isActive
    };

    if (user.role === 'student') {
        payload.studentNumber = form.studentNumber || '';
        payload.program = form.program;
        payload.yearOfStudy = form.yearOfStudy === '' || form.yearOfStudy == null ? null : Number(form.yearOfStudy);
    }
    if (user.role === 'lecturer') {
        payload.title = form.title;
        payload.department = form.department;
        payload.officeHours = form.officeHours;
        payload.subjects = (form.subjectsText || '').split(',').map((s) => s.trim()).filter(Boolean);
    }

    try {
        const res = await axios.put(`${API}/admin/users/${id}/details`, payload, {headers: {Authorization: `Bearer ${token}`}});
        setUser({...user, ...res.data});
        setStatus({type: 'success', text: 'User updated'});
    } catch (e) {
        setStatus({type: 'error', text: e.response?.data?.message || e.response?.data?.error || 'Update failed'});
    } finally {
        setSaving(false);
    }
};


if (loading) return <p>Loading...</p>;

if (!user) {
    return (
        <div className="dashboard page-enter">
            <Link className="back-link" to='/admin/users'>&larr; Back to Users</Link>
            <p>{status.text || 'User not found'}</p>
        </div>
    );
}

return (
    <div className="dashboard page-enter">
        <Link className="back-link" to="/admin/users">&larr; Back to Users</Link>
        <h1>Edit {user.name}</h1>
        <p>{user.email} - {user.role}</p>

        {status.text && <p className={`form-message ${status.type}`}>{status.text}</p>}

        <form onSubmit={save} style={{maxWidth: 520}}>
            <label>Full name
                <input name="name" value={form.name || ''} onChange={onChange} required />
            </label>
            <label>Bio_Status
                <input name="bio" value={form.bio|| ''} onChange={onChange} maxLength={500} />
            </label>
            <label>Phone
                <input name="phone" value={form.phone || ''} onChange={onChange}/>
            </label>
            <label>Location
                <input name="location" value={form.location || ''} onChange={onChange} />
            </label>
            <label>Date of birth
                <input type='date' name="dateOfBirth" value={form.dateOfBirth || ''} onChange={onChange}/>
            </label>

            {user.role === 'student' && (
                <>
                    <label>Student number
                        <input name="studentNumber" value={form.studentNumber || ''} onChange={onChange} placeholder="e.g. 2026-0001" />
                    </label>
                    <label>Program
                        <input name="program" value={form.program || ''} onChange={onChange} />
                    </label>
                    <label>Year of Study
                        <input type='number' min='1' max='10' name="yearOfStudy" value={form.yearOfStudy || ''} onChange={onChange}/>
                    </label>
                </>
            )}

            {user.role === 'student' && (
                <>
                    <label>Title
                        <input name="title" value={form.title || ''} onChange={onChange} placeholder="Dr., Prof., ..." />
                    </label>
                    <label>Department
                        <input name="department" value={form.department || ''} onChange={onChange} />
                    </label>
                    <label>Office Hours
                        <input name="officeHours" value={form.officeHour || ''} onChange={onChange} />
                    </label>
                    <label>Subjects (comma separated)
                        <input name="subjectsText" value={form.subjectsText || ''} onChange={onChange}/>
                    </label>
                </>
            )}

            <label>
                <input type="checkbox" checked={!!form.isActive} onChange={(e) => setForm({...form, isActive: e.target.checked})}/>
                {' '}
                Account active (untick to block this user)
            </label>
            <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving...': 'Save changes'}
            </button>
        </form>

    </div>
);
}

export default AdminEditUser;
