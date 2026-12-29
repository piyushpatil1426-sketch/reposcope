import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client';

function formatSeconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`;
}

export default function PrAuditPage() {
  const { owner, name, number } = useParams();
  const prNumber = Number(number);
  const key = `${owner}/${name}#${number}`;
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const [retryCount, setRetryCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const loading = result.key !== `${key}:${retryCount}`;

  useEffect(() => {
    document.title = `PR #${number} · ${owner}/${name} | RepoScope`;
    return () => {
      document.title = 'RepoScope';
    };
  }, [owner, name, number]);

  useEffect(() => {
    if (!loading) return undefined;
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    const reqKey = `${key}:${retryCount}`;
    const controller = new AbortController();
    api
      .post('/api/analyze/pr', { owner, name, prNumber }, { signal: controller.signal })
      .then((res) => setResult({ key: reqKey, data: res.data, error: null }))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        const error = err.response?.data?.error || 'Could not audit pull request';
        setResult({ key: reqKey, data: null, error });
      });
    return () => controller.abort();
  }, [owner, name, prNumber, key, retryCount]);

  const back = <Link to={`/repo/${owner}/${name}`}>← Back to {owner}/{name}</Link>;

  if (loading) {
    return (
      <main className="container">
        {back}
        <h1 className="title">PR #{number} Audit</h1>
        <div className="guide-section ai-loading" aria-live="polite">
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-box" />
          <p className="muted">
            Scanning full diff for secrets and generating security review... ({elapsed}s)
          </p>
        </div>
      </main>
    );
  }

  if (result.error) {
    return (
      <main className="container">
        {back}
        <h1 className="title">PR #{number} Audit</h1>
        <div className="inline-error" role="alert">
          <p className="error">{result.error}</p>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setElapsed(0);
              setRetryCount((c) => c + 1);
            }}
          >
            Retry audit
          </button>
        </div>
      </main>
    );
  }

  const audit = result.data;
  const severityClass = `severity-badge severity-${audit.severity}`;

  return (
    <main className="container">
      {back}
      <h1 className="title">
        {audit.fullName} · PR #{audit.prNumber}
      </h1>

      <div className="audit-meta">
        <span>
          Risk score: <strong>{audit.riskScore}/100</strong>
        </span>
        <span className={severityClass}>{audit.severity} risk</span>
        <span className="muted">
          Head <code>{audit.headSha?.slice(0, 7)}</code>
        </span>
        {audit.cached && <span className="badge">Cached</span>}
        {!audit.cached && audit.durationMs != null && (
          <span className="timing-pill">Audited in {formatSeconds(audit.durationMs)}</span>
        )}
      </div>

      <section className="guide-section">
        <h2>Static secret scan</h2>
        {audit.staticFindings?.length > 0 ? (
          <div className="table-wrap">
            <table className="findings-table">
              <caption>Detected secret or sensitive file patterns (values never stored)</caption>
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col">File</th>
                  <th scope="col">Line</th>
                </tr>
              </thead>
              <tbody>
                {audit.staticFindings.map((finding, idx) => (
                  <tr key={`${finding.type}-${finding.file}-${finding.line}-${idx}`}>
                    <td>{finding.type}</td>
                    <td><code>{finding.file}</code></td>
                    <td>{finding.line}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No potential secrets or .env changes detected in the full diff.</p>
        )}
      </section>

      {audit.securityFlags?.length > 0 && (
        <section className="guide-section">
          <h2>Security flags</h2>
          <ul className="results">
            {audit.securityFlags.map((flag, idx) => (
              <li key={`${flag.title}-${idx}`} className="card">
                <div>
                  <strong>{flag.title}</strong>{' '}
                  <span className={`severity-badge severity-${flag.severity}`}>
                    {flag.severity}
                  </span>
                  {flag.file && (
                    <p className="muted"><code>{flag.file}</code></p>
                  )}
                  {flag.detail && <p>{flag.detail}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="guide-section">
        <h2>AI review</h2>
        <div className="markdown">
          <ReactMarkdown>{audit.summaryMd || 'No summary returned.'}</ReactMarkdown>
        </div>
      </section>
    </main>
  );
}
