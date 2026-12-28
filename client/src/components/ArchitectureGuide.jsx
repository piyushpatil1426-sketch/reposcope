import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client';
import MermaidDiagram from './MermaidDiagram';

export default function ArchitectureGuide({ owner, name, autoStart = false }) {
  const [guide, setGuide] = useState(null);
  const [loading, setLoading] = useState(autoStart);
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);

  useEffect(() => {
    if (!autoStart) {
      return () => {
        controllerRef.current?.abort();
      };
    }

    const controller = new AbortController();
    controllerRef.current = controller;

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

    return () => {
      controller.abort();
      controllerRef.current?.abort();
    };
  }, [autoStart, owner, name]);

  async function handleAnalyze() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const { data } = await api.post(
        '/api/analyze/repo',
        { owner, name },
        { signal: controller.signal }
      );
      if (!controller.signal.aborted) {
        setGuide(data);
      }
    } catch (err) {
      if (axios.isCancel(err)) return;
      const message = err.response?.data?.error || 'Could not generate architecture guide';
      setError(message);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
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
          {loading ? 'Analyzing...' : guide ? 'Refresh Guide' : 'Explain This Repo'}
        </button>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {!guide && !loading && !error && (
        <p className="muted">
          Generate an AI onboarding summary, module map, and architecture diagram for the default branch.
        </p>
      )}

      {guide && (
        <div className="guide-content">
          <p className="muted">
            Commit <code>{guide.commitSha?.slice(0, 7)}</code>
            {guide.cached && <span className="badge">Cached</span>}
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
                  <li key={item} className="tag">
                    {item}
                  </li>
                ))}
              </ul>
            </>
          )}

          {guide.entryPoints?.length > 0 && (
            <>
              <h3>Entry points</h3>
              <ul>
                {guide.entryPoints.map((entry) => (
                  <li key={entry}>
                    <code>{entry}</code>
                  </li>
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
