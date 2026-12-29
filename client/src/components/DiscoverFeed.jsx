import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { api } from '../api/client';

const TABS = [
  { id: 'trending', label: 'Trending' },
  { id: 'famous', label: 'Famous' },
  { id: 'suggested', label: 'Suggested' },
];

const CATEGORY_LABELS = {
  ai: 'AI',
  devtools: 'DevTools',
};

function formatCategory(cat) {
  return CATEGORY_LABELS[cat] || `${cat.charAt(0).toUpperCase()}${cat.slice(1)}`;
}

export default function DiscoverFeed() {
  const [type, setType] = useState('trending');
  const [category, setCategory] = useState('all');
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const key = `${type}:${category}`;

  useEffect(() => {
    const controller = new AbortController();
    api
      .get('/api/discover', { params: { type, category }, signal: controller.signal })
      .then((res) => setResult({ key, data: res.data, error: null }))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        const error = err.response?.data?.error || 'Could not load curated repositories';
        setResult({ key, data: null, error });
      });
    return () => controller.abort();
  }, [type, category, key]);

  const loading = result.key !== key;
  const items = result.data?.items || [];
  const categories = result.data?.categories || [];

  return (
    <section className="discover-section">
      <div className="discover-controls">
        <div className="tab-group" role="tablist" aria-label="Curated repository feed">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={type === tab.id}
              className={`tab-btn${type === tab.id ? ' active' : ''}`}
              onClick={() => { setType(tab.id); setCategory('all'); }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{formatCategory(cat)}</option>
          ))}
        </select>
      </div>

      {loading && (
        <div className="ai-loading" aria-live="polite">
          <div className="skeleton skeleton-box" />
          <div className="skeleton skeleton-box" />
        </div>
      )}
      {!loading && result.error && <p className="error" role="alert">{result.error}</p>}
      {!loading && !result.error && items.length === 0 && (
        <p className="muted">No curated repositories found yet.</p>
      )}

      {!loading && !result.error && items.length > 0 && (
        <ul className="results">
          {items.map((repo) => (
            <li key={repo.id} className="card discover-card">
              <img src={repo.avatar} alt="" width="40" height="40" />
              <div className="discover-body">
                <div className="discover-title">
                  <Link to={`/repo/${repo.fullName}`}><strong>{repo.fullName}</strong></Link>
                  <span className="tag">{formatCategory(repo.category)}</span>
                </div>
                <p><strong>Objective:</strong> {repo.aiObjective}</p>
                <p className="muted"><strong>Who it&apos;s for:</strong> {repo.aiWhoItsFor}</p>
                <div className="discover-footer">
                  <small className="muted">
                    ★ {repo.stars.toLocaleString()}
                    {repo.language && ` · ${repo.language}`}
                  </small>
                  <Link className="btn-primary btn-sm" to={`/repo/${repo.fullName}?explain=1`}>
                    Understand with AI
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
