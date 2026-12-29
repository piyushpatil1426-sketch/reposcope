import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';

export default function SearchPage({ embedded = false }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('stars');
  const [page, setPage] = useState(1);
  const { data, loading, pending, error } = useDebouncedSearch(query, sort, page);
  const totalPages = data ? Math.min(Math.ceil(data.total / 20), 50) : 0;

  return (
    <div className={embedded ? 'search-embedded' : 'container'}>
      {!embedded && <h1 className="title">Search GitHub Repositories</h1>}

      <div className="search-row">
        <input
          className="search-input"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Try: react, language:js, or paste a GitHub URL"
          aria-label="Search GitHub repositories"
          autoFocus
        />
        {query && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setQuery('');
              setPage(1);
            }}
          >
            Clear
          </button>
        )}
        <select
          aria-label="Sort repositories"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="stars">Stars</option>
          <option value="best">Best match</option>
          <option value="forks">Forks</option>
          <option value="updated">Recently updated</option>
        </select>
      </div>

      {(loading || pending) && <p className="muted">Searching...</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!loading && !pending && !error && data && data.items.length === 0 && (
        <p className="muted">No repositories found.</p>
      )}

      {data && data.items.length > 0 && (
        <>
          <p className="meta-row muted">
            <span>{data.total.toLocaleString()} repositories found</span>
            {data.cached && <span className="badge">Cached</span>}
          </p>
          <ul className="results">
            {data.items.map((repo) => (
              <li key={repo.id} className="card discover-card">
                <img src={repo.avatar} alt="" width="40" height="40" />
                <div className="discover-body">
                  <Link to={`/repo/${repo.fullName}`}><strong>{repo.fullName}</strong></Link>
                  <p>{repo.description || 'No description'}</p>
                  <div className="discover-footer">
                    <small className="muted">
                      ★ {repo.stars.toLocaleString()} · {repo.forks.toLocaleString()} forks
                      {repo.language && ` · ${repo.language}`}
                    </small>
                    <Link className="btn-ghost btn-sm" to={`/repo/${repo.fullName}?explain=1`}>
                      Explain
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {totalPages > 1 && (
            <nav className="pagination" aria-label="Search results pagination">
              <button
                type="button"
                className="btn-ghost"
                disabled={page <= 1 || loading || pending}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
              >
                Previous
              </button>
              <span className="muted">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-ghost"
                disabled={page >= totalPages || loading || pending}
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}