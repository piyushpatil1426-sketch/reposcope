import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { api } from '../api/client';

export default function SolutionFinder() {
  const [problem, setProblem] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  useEffect(() => {
    if (!loading) return undefined;
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [loading]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = problem.trim();
    if (!trimmed) return;

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setElapsed(0);
    setLoading(true);
    setError(null);

    try {
      const res = await api.post('/api/solutions/find', { problem: trimmed }, { signal: controller.signal });
      if (!controller.signal.aborted) setData(res.data);
    } catch (err) {
      if (axios.isCancel(err)) return;
      setError(err.response?.data?.error || 'Could not find matching repositories');
      setData(null);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <section className="solution-section">
      <form className="solution-form" onSubmit={handleSubmit}>
        <label htmlFor="solution-problem" className="muted">
          Describe the problem you want to solve in plain English
        </label>
        <textarea
          id="solution-problem"
          rows={3}
          maxLength={500}
          value={problem}
          onChange={(e) => setProblem(e.target.value)}
          placeholder="e.g., Lightweight React dashboard charts with responsive tooltips"
        />
        <button type="submit" className="btn-primary" disabled={loading || !problem.trim()}>
          {loading ? `Finding solutions (${elapsed}s)...` : 'Find a Solution'}
        </button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      {data && (
        <div className="solution-results">
          <p className="meta-row muted">
            <span>GitHub query: <code>{data.githubQuery}</code></span>
            {data.cached && <span className="badge">Cached</span>}
            {!data.cached && data.durationMs != null && (
              <span className="timing-pill">Found in {(data.durationMs / 1000).toFixed(1)}s</span>
            )}
          </p>
          {data.items.length === 0 ? (
            <p className="muted">No matching repositories found.</p>
          ) : (
            <ul className="results">
              {data.items.map((repo) => (
                <li key={repo.id || repo.fullName} className="card discover-card">
                  {repo.avatar && <img src={repo.avatar} alt="" width="40" height="40" />}
                  <div className="discover-body">
                    <Link to={`/repo/${repo.fullName}`}><strong>{repo.fullName}</strong></Link>
                    <p>{repo.reason || repo.description || 'No description'}</p>
                    <p className="muted">Start here: <code>{repo.startHere || 'README.md'}</code></p>
                    <div className="discover-footer">
                      <small className="muted">
                        ★ {repo.stars?.toLocaleString() ?? 0}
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
        </div>
      )}
    </section>
  );
}

