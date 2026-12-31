import React, {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import axios from 'axios';

import Pagination from '../components/Pagination';
import '../styles/app.css';

function AdminUsers(){
    const token = localStorage.getItem('token');

    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);

    const [showUsers, setShowUsers] = useState(false);
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [search, setSearch] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [fetching, setFetching] = useState(false);
    
    useEffect(() => {
        setFetching(true);
    axios.get("http://localhost:5000/api/admin/users", {
        headers: {Authorization: `Bearer ${token}`},
        params: {page, limit: 10, search, role: roleFilter}
    })
    .then(res => {
        if (res.data.users.length === 0 && page > 1) {setPage(page - 1); return;}
        setUsers(res.data.users);
        setPages(res.data.pages);
        setTotal(res.data.total);
    })
    .catch(err => {
        console.error('Error fetching users:', err);
    })
    .finally(() => {setLoading(false); setFetching(false);  
    });
}, [token, page, search, roleFilter, reloadKey]);

const deleteUser = (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    axios.delete(`http://localhost:5000/api/admin/users/${userId}`, {
        headers: {Authorization: `Bearer ${token}`},
    })
    .then(() => {
        alert('User deleted');
        setReloadKey((k) => k + 1);
        //setUsers(users.filter((user) => user.id !== userId));
    })
    .catch((err) => {
        alert(err.response?.data?.message || "Failed to delete user")
    });
};

const changeUserRole = (userId, newRole) => {
    axios.put(`http://localhost:5000/api/admin/users/${userId}/role`,{
        role: newRole},{ headers: {Authorization: `Bearer ${token}`}
    })
    .then(() => {
        setUsers(
            users.map((user) => (user.id ===userId ? {...user, role: newRole} : user))
        );
        alert(`User role changed to ${newRole}`);
    })
    .catch((err) => {
        alert(err.response?.data?.message || "Failed to change role")
    });
};

if (loading) return <p>Loading...</p>;

return (
    <div className="dashboard page-enter">
        <Link className="back-link" to="/admin-dashboard">&larr; &larr; Back to Dashboard</Link>
        <h1>User Management</h1>

        <button className="btn btn-desc" onClick={() => setShowUsers(prev => !prev)}>
            {showUsers ? "Hide Users":"Show Users"}
        </button>
        { showUsers && ( <>
        <form onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());}}
            style={{display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '12px'}}>
                <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search name or email" />
                <select value={roleFilter} onChange={(e) => {setPage(1); setRoleFilter(e.target.value);}}>
                    <option value="">All roles</option>   
                    <option value="student">Students</option>   
                    <option value="lecturer">Lecturers</option>   
                    <option value="admin">Admins</option>    
                </select> 
                <button className="btn btn-desc" type="submit">Search</button>
                {fetching && <small>Updating...</small>}
            </form>

        {users.length === 0 ? (
            <p>No users found</p>
        ) : (
            <ul className="user-list">
                {users.map(user => (
                    <li key = {user.id} className="user-item">
                        <div className="course-left">
                            <div className="assignment-column">
                                <strong>User name</strong>
                            </div>
                            <p> </p>
                            <strong>{user.name}</strong><br/>
                            <small>{user.email}</small>
                        </div>
                        <div className="course-right">
                            <div className="assignment-column">
                                <strong>Actions</strong>
                            </div>
                            <p> </p>
                            {user.role !== 'admin' && (
                            <button className="btn btn-promote" onClick={() => changeUserRole(user.id, "admin")}>
                                Promote to Admin
                            </button>
                            )}
                            {user.role !== "Lecturer" && user.role !== "student" && (
                                <button className="btn btn-promote" onClick={() => changeUserRole(user.id, 'student')}>
                                    Demote to Student
                                </button>
                            )}
                            {user.role !== 'lecturer' && user.role !== 'admin' && (
                            <button className="btn btn-promote" onClick={() => changeUserRole(user.id, "lecturer")}>
                                Promote to Lecturer
                            </button>
                            )}
                            {user.role === "admin" && (
                                <button className="btn btn-promote" onClick={() => changeUserRole(user.id, 'lecturer')}>
                                    Demote to Lecturer
                                </button>
                            )}
                            <button className="btn btn-delete" onClick={() => deleteUser(user.id)}>
                                Delete User
                            </button>
                            <Link className="btn btn-desc" to={`/admin/users/${user.id}/edit`}>Edit details</Link>
                        </div>
                        <div className="assignment-column">
                            <Link to={`/profile/${user.id}`}><strong>User role</strong></Link>
                            <span>{user.role}</span>
                        </div>
                    </li>
                ))}
            </ul>
        )}
        <Pagination page={page} pages={pages} total={total} onChange={setPage} />
        </>
    )}
    </div>
);

}

export default AdminUsers;