import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('stars');
  const { data, loading, error } = useDebouncedSearch(query, sort);

  return (
    <div className="container">
      <h1 className="title">RepoScope</h1>

      <div className="search-row">
        <input
          className="search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try: react language:javascript stars:>1000"
          autoFocus
        />
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="stars">Stars</option>
          <option value="forks">Forks</option>
          <option value="updated">Recently updated</option>
        </select>
      </div>

      {loading && <p className="muted">Searching...</p>}
      {error && <p className="error">{error}</p>}
      {data && data.items.length === 0 && <p className="muted">No repositories found.</p>}

      {data && data.items.length > 0 && (
        <>
          <p className="muted">{data.total.toLocaleString()} repositories found</p>
          <ul className="results">
            {data.items.map((repo) => (
              <li key={repo.id} className="card">
                <img src={repo.avatar} alt="" width="40" height="40" />
                <div>
                  <Link to={`/repo/${repo.fullName}`}><strong>{repo.fullName}</strong></Link>
                  <p>{repo.description || 'No description'}</p>
                  <small className="muted">
                    ★ {repo.stars.toLocaleString()} · {repo.forks.toLocaleString()} forks
                    {repo.language && ` · ${repo.language}`}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}