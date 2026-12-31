import React from "react";

function Pagination({page, pages, total, onChange}) {
    if (!total) return null;
    return (
        <div className="pagination">
            <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>&larr; Previous</button>
                <span>Page {page} of {pages} - {total} total</span>
            <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next &rarr;</button>
        </div>
    );
}

export default Pagination;