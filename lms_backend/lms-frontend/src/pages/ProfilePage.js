import {useEffect, useState} from "react";

const SERVER = process.env.REACT_APP_SERVER_URL || 'http://localhost:5000';
const API = `${SERVER}/api`;
const authHeaders = () => ({Authorization: `Bearer ${localStorage.getItem('token')}`});

function ProfilePage(){

    const [profile, setProfile] = useState(null);
    const [form, setForm] = useState({});
    const [editing, setEditing] = useState(false);
   
    const [message, setMessage] = useState('');
    
    useEffect(() => {
    fetch(`${API}/profile`, {headers: authHeaders()})
    .then((res) => res.json())
    .then((data) => {
        if (data.error) return setMessage(data.error);
        setProfile(data);
        setForm(data);
    })
    .catch(() => setMessage('Could not load profile'));
    }, []);

    const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value});
    const onSocialChange = (e) => setForm({ ...form, socialLinks: { ...(form.socialLinks || {}), [e.target.name]: e.target.value} });
    const onSubjects = (e) => setForm({ ...form, subjects: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) });

    const save = async (e) => {
        e.preventDefault();
        const res = await fetch(`${API}/profile`, {method: 'PUT', headers: {'Content-Type': 'application/json', ...authHeaders()}, body: JSON.stringify(form)});

        const data = await res.json();
        if (!res.ok) return setMessage(data.error || 'Update failed');
        setProfile({...profile, ...data});
        setEditing(false);
        setMessage('Profile updated');
    };

    const uploadAvatar = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const body = new FormData();
        body.append('avatar', file);
        const res = await fetch(`${API}/profile/avatar`, {method: 'POST', headers: authHeaders(), body});
        const data = await res.json();
        if (!res.ok) return setMessage(data.error || 'Upload failed');
        setProfile({...profile, avatar: data.avatar});
        setMessage("Photo uploaded");
    }; 

    if (!profile) return <p>{message || 'Loading...'}</p>;
    const {role} = profile;
    const courses = profile.courses || [];

    return (
        <div className="course-card" style={{maxWidth: 600, margin: '2rem auto'}}>
            {profile.avatar ? (
                <img src={`${SERVER}${profile.avatar}`} alt="avatar" style={{width: 120, height: 120, borderRadius: '50%', objectFit: 'cover'}} />
            ) : (
                <div style={{width: 120, height: 120, borderRadius: '50%', background: '#ccc',
                    display: "flex", alignItems: 'center', justifyContent: 'center', fontSize: 48
                }}>
                    {profile.name?.[0]?.toUpperCase()}
                </div>    
            )}
            <div><input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} /></div>

            {message && <p>{message}</p>} 

            {!editing ? (
                <>
                <h2>{role === 'lecturer' && profile.title ? `${profile.title} `: ''}{profile.name}</h2>
                <p>{profile.email} - {role}</p>
                {profile.bio && <p>{profile.bio}</p>}
                <p>{[profile.location, profile.phone].filter(Boolean).join(' - ')}</p>

                {role === 'student' && (
                    <>
                    <p>Student number: {profile.studentNumber || 'not assigned yet'}</p>
                    <p>Office hours: {profile.officeHours}</p>
                    <p>Subject: {(profile.subjects || []).join(', ')}</p>
                    </>
                )}

                {role === 'lecturer' && (
                    <>
                    <p>Department: {profile.department}</p>
                    <p>{profile.program}{profile.yearOfStudy ? ` - Year ${profile.yearOfStudy}` : ''}</p>
                    </>
                )}

                {role !== 'admin' && (
                    <>
                    <h3>{role === 'student' ? 'Enrolled courses': 'Courses I teach'}</h3>
                    {courses.length === 0 ? <p>No courses yet.</p> :(
                        <ul>
                            {courses.map((c) => <li key={c.id}>{c.title || c.name || `Course ${c.id}`}</li>)}
                        </ul>
                    )}
                    </>
                )}

                <button onClick={() => setEditing(true)}>Edit profile</button>

                </>
            ) : (
                <form onSubmit={save}>
                    <input name="name" value={form.name || ''} onChange={onChange} placeholder="Full name" required />
                    <textarea name="bio" value={form.bio || ''} onChange={onChange} placeholder="Bio" maxLength={500}/>
                    <input name="phone" value={form.phone || ''} onChange={onChange} placeholder="Phone" />
                    <input name="location" value={form.location || ''} onChange={onChange} placeholder="Location"/>
                    <input name="github" value={form.socialLinks?.github || ''} onChange={onSocialChange} placeholder="GitHub URL (https://...)"/>
                    <input name="linkedin" value={form.socialLinks?.linkedin || ''} onChange={onSocialChange} placeholder="LinkedIn URL (https://...)"/>

                    {role === 'student' && (
                        <>
                        <input value={form.studentNumber || ''} disabled placeholder="Student number (set by admin)"/>
                        <input name="program" value={form.program || ''} onChange={onChange} placeholder="Program"/>
                        <input name="yearOfStudy" type="number" min="1" max="10" value={form.yearOfStudy || ''} onChange={onChange} placeholder="Year of study" />
                        </>
                    )}

                    {role === 'lecturer' && (
                        <>
                        <input name="title" value={form.title || ''} onChange={onChange} placeholder="Title (Dr., Prof., ...)"/>
                        <input name="department" value={form.department || ''} onChange={onChange} placeholder="Department"/>
                        <input name="officeHours" value={form.officeHours || ''} onChange={onChange} placeholder="Office hours"/>
                        <input defaultValue={(form.subjects || []).join(', ')} onChange={onSubjects} placeholder="Subkects (comma separated)" />
                        </>
                    )}

                    <button type="submit">Save</button>
                    <button type="button" onClick={() => {setForm(profile); setEditing(false);}}>Cancel</button>
                </form>
            )}  

            {!editing && <ChangePasswordForm />} 
        </div>
    );
}

function ChangePasswordForm(){

    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: ''});
    const [saving, setSaving] = useState(false);
   
    const [status, setStatus] = useState({type: '', text: ''});


    const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value});
    
    const close = () => {
        setOpen(false);
        setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    };

    const submit = async (e) => {
        e.preventDefault();
        setStatus({type: '', text: ''});
        
        if (form.newPassword.length < 8)
            return setStatus({type: 'error', text: 'New password must be at least 8 characters'});
        if (form.newPassword !== form.confirmPassword)
            return setStatus({type: 'error', text: 'New passwords do not match'});
        if (form.newPassword === form.confirmPassword)
            return setStatus({type: 'error', text: 'New password must be different from the current one'});

        setSaving(true);
        try {
            const res = await fetch(`${API}/profile/password`, {method: 'PUT', headers: {'Content-Type': 'application/json', ...authHeaders()}, body: JSON.stringify({currentPassword: form.currentPassword, newPassword: form.newPassword})});

            const data = await res.json();
            if (!res.ok) return setStatus({type: 'error', text: data.error || 'Could not change password'});
            close();
            setStatus({type: 'success', text: 'Password updated'});
        } catch {
            setStatus({type: 'error', text: 'Could not reach the server'});
        } finally {
            setSaving(false);
        }
    };


    return (
        <div className="course-card">
            <h3>Password</h3>
            {status.text && <p className={`form-message ${status.type}`}>{status.text}</p>}

            {!open ? (
                <button type="button" onClick={() => {setStatus({type: '', text: ''}); setOpen(true);}}>
                    Change password
                </button>
            ) : (
                <form onSubmit={submit}>
                    <input type="password" name="currentPassword" placeholder="Current Password" value={form.currentPassword} onChange={onChange} autoComplete="current-password" required/>

                    <input type="password" name="newPassword" placeholder="New Password" value={form.newPassword} onChange={onChange} autoComplete="new-password" required/>

                    <input type="password" name="confirmPassword" placeholder="Confirm Password" value={form.confirmPassword} onChange={onChange} autoComplete="new-password" required/>

                    <button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Update password'}</button>
                    <button type="button" onClick={close}>Cancel</button>
                </form>
            )}
        </div>
    );
}

export default ProfilePage;
