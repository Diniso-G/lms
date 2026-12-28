import React, { useState} from "react";
import axios from 'axios';
import {Link} from 'react-router-dom';

import '../styles/app.css';

function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState({type: '', text: ''});
    const [sending, setSending] = useState(false);

    const handleSubmit = async e => {
        e.preventDefault();
        setSending(true);
        setStatus({type: '', text: ''});
        try{
            const res = await axios.post('http://localhost:5000/api/auth/forgot-password', {email });
            setStatus({type: 'success', text: res.data.message});
        } catch (err){
            setStatus({type: 'error', text: err.response?.data?.error || 'Something went wrong'});
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="dashboard page-enter">
            <Link className="back-link" to="/login">&larr; Back to Login</Link>
            <h1>Forgot password</h1>
            <p>Enter your email and we'll send you a link to set a new password.</p>
            {status.text && <p className={`form-message ${status.type}`}>{status.text}</p>}
            <form onSubmit={handleSubmit} style={{maxWidth: 420}}>
                <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <button className="btn btn-primary" type="submit" disabled={sending}>
                    {sending ? 'Sending...' : 'Send reset link'}
                </button>
            </form>
        </div>
    );
}

export default ForgotPassword;