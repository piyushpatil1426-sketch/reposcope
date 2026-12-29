import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client';
import MermaidDiagram from './MermaidDiagram';

function formatSeconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`;
}

export default function ArchitectureGuide({ owner, name, autoStart = false }) {
  const [guide, setGuide] = useState(null);
  const [loading, setLoading] = useState(autoStart);
  const [checkingCache, setCheckingCache] = useState(!autoStart);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);

  useEffect(() => {
    if (!loading) return undefined;
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;

    if (autoStart) {
      api
        .post('/api/analyze/repo', { owner, name }, { signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) setGuide(data);
        })
        .catch((err) => {
          if (axios.isCancel(err)) return;
          setError(err.response?.data?.error || 'Could not generate architecture guide');
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    } else {
      api
        .get(`/api/analyze/repo/${owner}/${name}`, { signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) setGuide(data);
        })
        .catch((err) => {
          if (axios.isCancel(err) || err.response?.status === 404) return;
        })
        .finally(() => {
          if (!controller.signal.aborted) setCheckingCache(false);
        });
    }

    return () => {
      controller.abort();
      controllerRef.current?.abort();
    };
  }, [autoStart, owner, name]);

  async function handleAnalyze() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setElapsed(0);
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.post(
        '/api/analyze/repo',
        { owner, name },
        { signal: controller.signal }
      );
      if (!controller.signal.aborted) setGuide(data);
    } catch (err) {
      if (axios.isCancel(err)) return;
      setError(err.response?.data?.error || 'Could not generate architecture guide');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <section className="guide-section">
      <div className="guide-header">
        <h2>Architecture Guide</h2>
        <button
          type="button"
          className="btn-primary"
          onClick={handleAnalyze}
          disabled={loading}
        >
          {loading ? `Analyzing (${elapsed}s)...` : guide ? 'Refresh Guide' : 'Explain This Repo'}
        </button>
      </div>

      {loading && (
        <div className="ai-loading" aria-live="polite">
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-box" />
          <p className="muted">
            Reading file tree and README, then generating diagram... ({elapsed}s)
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="inline-error" role="alert">
          <p className="error">{error}</p>
          <button type="button" className="btn-ghost" onClick={handleAnalyze}>
            Try again
          </button>
        </div>
      )}

      {!guide && !loading && !checkingCache && !error && (
        <p className="muted">
          Generate an AI onboarding summary, module map, and architecture diagram for the default branch.
        </p>
      )}

      {guide && !loading && (
        <div className="guide-content">
          <p className="meta-row muted">
            <span>Commit <code>{guide.commitSha?.slice(0, 7)}</code></span>
            {guide.cached && <span className="badge">Cached</span>}
            {!guide.cached && guide.durationMs != null && (
              <span className="timing-pill">Generated in {formatSeconds(guide.durationMs)}</span>
            )}
          </p>

          {guide.mermaidDiagram ? (
            <MermaidDiagram chart={guide.mermaidDiagram} />
          ) : (
            guide.mermaidWarning && (
              <p className="muted">Diagram skipped: {guide.mermaidWarning}</p>
            )
          )}

          {guide.techStack?.length > 0 && (
            <>
              <h3>Tech stack</h3>
              <ul className="tags">
                {guide.techStack.map((item) => (
                  <li key={item} className="tag">{item}</li>
                ))}
              </ul>
            </>
          )}

          {guide.entryPoints?.length > 0 && (
            <>
              <h3>Entry points</h3>
              <ul>
                {guide.entryPoints.map((entry) => (
                  <li key={entry}><code>{entry}</code></li>
                ))}
              </ul>
            </>
          )}

          {guide.coreModules?.length > 0 && (
            <>
              <h3>Core modules</h3>
              <ul className="results">
                {guide.coreModules.map((mod) => (
                  <li key={`${mod.name}-${mod.path}`} className="card">
                    <div>
                      <strong>{mod.name}</strong>{' '}
                      {mod.path && <code className="muted">{mod.path}</code>}
                      {mod.purpose && <p>{mod.purpose}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {guide.summaryMd && (
            <>
              <h3>Overview</h3>
              <div className="markdown">
                <ReactMarkdown>{guide.summaryMd}</ReactMarkdown>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
