import React, { useState} from "react";
import axios from 'axios';
import {useParams, Link} from 'react-router-dom';

import '../styles/app.css';

function ResetPassword() {
    const {token} = useParams();
    const [form, setForm] = useState({newPassword: '', confirmPassword: ''});
    const [status, setStatus] = useState({type: '', text: ''});
    const [saving, setSaving] = useState(false);
    const [done, setDone] = useState(false);

    const onChange = (e) => setForm({...form, [e.target.name]: e.target.value});

    const handleSubmit = async e => {
        e.preventDefault();
        if (form.newPassword.length < 8)
            return setStatus({type: 'error', text: 'Password must be at least 8 characters'});
        if (form.newPassword !== form.confirmPassword)
            return setStatus({type: 'error', text: 'Passwords do not match'});

        setSaving(true);
        setStatus({type: '', text: ''});
        try{
            const res = await axios.post('http://localhost:5000/api/auth/reset-password', {token, newPassword: form.newPassword });
            setStatus({type: 'success', text: res.data.message});
            setDone(true);
        } catch (err){
            setStatus({type: 'error', text: err.response?.data?.error || 'Something went wrong'});
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="dashboard page-enter">
            <h1>Set a new password</h1>
            {status.text && <p className={`form-message ${status.type}`}>{status.text}</p>}
            {done ? (
                <Link className="btn btn-primary" to='/login'>Go to Login</Link>
            ) : (
                <form onSubmit={handleSubmit} style={{maxWidth: 420}}>
                    <input type="password" name='newPassword' placeholder="New password (Min 8 characters" value={form.newPassword} onChange={onChange} autoComplete="new-password" required />
                    <input type="password" name='confirmPassword' placeholder="Confirm new password" value={form.confirmPassword} onChange={onChange} autoComplete="new-password" required />
                    <button className="btn btn-primary" type="submit" disabled={saving}>
                        {saving ? 'Saving...' : 'Update password'}
                    </button>
                    <p><Link to='/forgot-password'>Need a new link?</Link></p>
                </form>
            )}
        </div>
    );
}

export default ResetPassword;