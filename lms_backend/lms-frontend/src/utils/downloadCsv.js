import axios from "axios";

export default async function downloadCsv(path, filename) {
    const token = localStorage.getItem('token');
    const res = await axios.get(`http://localhost:5000/api${path}`, {
        headers: {Authorization: `Bearer ${token}`},
        responseType: 'blob'
    });

    const url = window.URL.createObjectURL(new Blob([res.data], {type: 'text/csv'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
}