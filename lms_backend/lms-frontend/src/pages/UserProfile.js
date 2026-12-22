import {useEffect, useState} from "react";
import {useNavigate, Link, useParams} from "react-router-dom";

const SERVER = process.env.REACT_APP_SERVER_URL || 'http://localhost:5000';
const API = `${SERVER}/api`;
const authHeaders = () => ({Authorization: `Bearer ${localStorage.getItem('token')}`});

const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\/\S+$/i.test(u) ? u : null);

function UserProfile(){

    const {id} = useParams();
    const [user, setUser] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
   
    const navigate = useNavigate();
    
    useEffect(() => {
        setLoading(true);
        setError('');
        setUser(null);
        fetch(`${API}/profile/${id}`, {headers: authHeaders()})
            .then(async (r) => {
                const data = await r.json();
                if (!r.ok) throw new Error(data.error || 'Could not load profile');
                setUser(data)
            })
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, [id]);

    if (loading) return <p>Loading...</p>;

    if (error || !user) {
        return (
            <div style={{maxWidth: 600, margin: '2rem auto'}}>
                <p>{error || 'User not found'}</p>
                <button onClick={() => navigate(-1)}>Go back</button>
            </div>
        );
    }

    const courses = user.courses || [];
    const links = user.socialLinks || {}
    const linkEntries = Object.entries(links).filter(([, url]) => safeUrl(url));

    return (
        <div className="course-card" style={{maxWidth: 600, margin: '2rem auto'}}>
            <button onClick={() => navigate(-1)}>&larr; Back</button>

            {user.avatar ? (
                <img src={`${SERVER}${user.avatar}`} alt="avatar" style={{width: 120, height: 120, borderRadius: '50%', objectFit: 'cover'}} />
            ) : (
                <div style={{width: 120, height: 120, borderRadius: '50%', background: '#ccc',
                    display: "flex", alignItems: 'center', justifyContent: 'center', fontSize: 48
                }}>
                    {user.name?.[0]?.toUpperCase()}
                </div>    
            )}
            
            <h2>{user.role === 'lecturer' && user.title ? `${user.title} `: ''}{user.name}</h2>
            <p>{[user.email, user.role].filter(Boolean).join(' - ')}</p>
            {user.bio && <p>{user.bio}</p>}
            {(user.location || user.phone) && <p>{[user.location, user.phone].filter(Boolean).join(' - ')}</p>}

            {user.role === 'student' &&  (user.studentNumber || user.program || user.yearOfStudy) && (
                <>
                    {user.studentNumber && <p>Student number: {user.studentNumber}</p>}
                    <p>{user.program}{user.yearOfStudy ? ` - Year ${user.yearOfStudy}` : ''}</p>
                </>
            )}

            {user.role === 'lecturer' && (
                <>
                    {user.department && <p>Department: {user.department}</p>}
                    {user.officeHours && <p>Office Hours: {user.officeHours}</p>}
                    {user.subjects?.length > 0 && <p>Subjects: {user.subjects.join(', ')}</p>}
                </>
            )}
            
            {linkEntries.length > 0 && (
                <p>
                    {linkEntries.map(([name, url]) => (
                        <a key={name} href={safeUrl(url)} target="_blank" rel='noopener noreferrer' style={{marginRight: 12}}>
                            {name}
                        </a>
                    ))}
                </p>
            )}

            {courses.length > 0 && (
                <>
                <h3>Courses</h3>
                <ul>
                    {courses.map((c) => <li key={c.id}>{c.title || c.name || `Course ${c.id}`}</li>)}
                </ul>
                </>
            )}

            <p><Link to='/profile'>My profile</Link></p> 
        </div>
    );
}

export default UserProfile;