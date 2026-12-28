import React, {useEffect, useState} from "react";
import {useNavigate} from "react-router-dom";
import axios from 'axios';
import '../styles/app.css';

const API = 'http://localhost:5000/api/notifications';

function Notification(){

    const token = localStorage.getItem('token');
    const headers = {Authorization: `Bearer ${token}`};
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [items, setItems] = useState([]);
    //const [announcementInputs, setAnnouncementInputs] = useState({});

    useEffect(() => {
        
    const token = localStorage.getItem('token');
    const headers = {Authorization: `Bearer ${token}`};
    axios.get(API, {headers })
        .then((res) => {
            setItems(res.data.notifications)
        })
        .catch((err) => {
            console.error(err)
        })
        .finally(() => {
            setLoading(false)
        });
    }, []);

    const open = async (n) => {
        if (!n.isRead) {
            await axios.put(`${API}/${n.id}/read`, {}, {headers}).catch(() => {});
            setItems(items.map((i) =>(i.id === n.id ? { ...i, isRead: true } : i)));
        }
        if (n.link) navigate(n.link);
    };

    const markAll = async () => {
        await axios.put(`${API}/read-all`, {}, {headers}).catch(() => {});
        setItems(items.map((i) =>({ ...i, isRead: true })));
    };

    const remove = async (id) => {
        await axios.delete(`${API}/${id}`, {}, {headers}).catch(() => {});
        setItems(items.filter((i) =>i.id !== id));
    };

    if (loading) return <p> Loading...</p>;

    return (
        <div className="dashboard page-enter">
            <h1>Notifications</h1>

            {items.some((i) => !i.isRead) && (
                <button className="btn btn-desc" onClick={markAll}>Mark all as read</button>
            )}
            {items.length === 0 ? <p>You are all caught up.</p> : (
                <ul className="announcement-list">
                    {items.map((n) => (
                        <li key={n.id} className={`announcement-item ${n.isRead ? '' : 'unread'}`} style={{fontWeight: n.isRead ? 'normal' : 'bold', cursor: n.link ? 'pointer' : 'default'}}>
                            <span onClick={() => open(n)}>{n.message}<br />
                                    <strong>Date</strong>
                                    <small>{new Date(n.createdAt).toLocaleString()}</small>
                            </span>
                            <button className="btn btn-delete" onClick={() => remove(n.id)}>X</button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
export default Notification;