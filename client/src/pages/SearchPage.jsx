import { useId, useState } from 'react';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';
import './SearchPage.css';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const searchInputId = useId();
  const { results, loading, error, cached, settled } = useDebouncedSearch(query, 400);
  const trimmed = query.trim();

  return (
    <main className="search-page">
      <header className="search-header">
        <h1>RepoScope</h1>
        <p>Search any GitHub repository to explore stats, structure, and PR audits.</p>
      </header>

      <div className="search-box">
        <label htmlFor={searchInputId} className="visually-hidden">
          Search GitHub repositories
        </label>
        <input
          id={searchInputId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search repositories (e.g., facebook/react, vite)..."
          autoFocus
        />
        {loading && <span className="search-status">Searching...</span>}
        {!loading && cached && results.length > 0 && (
          <span className="cache-badge">Cached</span>
        )}
      </div>

      {error && (
        <div className="search-error" role="alert">
          <strong>Search failed:</strong> {error}
        </div>
      )}

      {!loading && !error && settled && trimmed && results.length === 0 && (
        <p className="search-empty" aria-live="polite">
          No repositories found for &ldquo;{trimmed}&rdquo;.
        </p>
      )}

      {results.length > 0 && (
        <ul className="search-results" role="list" aria-live="polite">
          {results.map((repo) => {
            const fullName = repo.fullName || repo.full_name;
            const url = repo.html_url || `https://github.com/${fullName}`;
            const stars = repo.stars ?? repo.stargazers_count ?? 0;
            const forks = repo.forks ?? repo.forks_count ?? 0;

            return (
              <li key={repo.id || fullName} className="result-card">
                <div className="result-title">
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {fullName}
                  </a>
                  {repo.language && <span className="lang-tag">{repo.language}</span>}
                </div>
                {repo.description && <p className="result-desc">{repo.description}</p>}
                <div className="result-meta">
                  <span aria-label={`${stars.toLocaleString()} stars`}>
                    <span aria-hidden="true">★</span> {stars.toLocaleString()}
                  </span>
                  <span aria-label={`${forks.toLocaleString()} forks`}>
                    <span aria-hidden="true">⑂</span> {forks.toLocaleString()}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
