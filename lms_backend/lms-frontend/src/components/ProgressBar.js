import React from "react";

function ProgressBar({percent}) {
    if (percent === null || percent === undefined) return <small>No tasks yet</small>;
    return (
        <div className="progress-wrap" role="progressbar" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100">
            <div className="progress"><div className="progress-fill" style={{width: `${percent}%`}} /></div>
            <span className="progress-label">{percent}%</span>
        </div>
    );
}

export default ProgressBar;