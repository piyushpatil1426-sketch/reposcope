import { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';

let initialized = false;
let renderCount = 0;

function ensureMermaidInit() {
  if (initialized) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'default',
  });
  initialized = true;
}

export default function MermaidDiagram({ chart }) {
  const reactId = useId();
  const diagramId = `mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [result, setResult] = useState({ chart: null, svg: '', error: null });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const source = typeof chart === 'string' ? chart.trim() : '';
    if (!source) return undefined;

    let cancelled = false;
    const renderId = `${diagramId}-${++renderCount}`;
    ensureMermaidInit();

    mermaid
      .render(renderId, source)
      .then(({ svg }) => {
        if (!cancelled) {
          setResult({ chart: source, svg, error: null });
        }
      })
      .catch((err) => {
        document.getElementById(`d${renderId}`)?.remove();
        if (!cancelled) {
          setResult({
            chart: source,
            svg: '',
            error: err?.message || 'Could not render diagram',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [chart, diagramId]);

  const source = typeof chart === 'string' ? chart.trim() : '';
  if (!source) return null;

  if (result.chart !== source) {
    return <p className="muted">Rendering diagram...</p>;
  }

  if (result.error) {
    const handleCopy = () => {
      navigator.clipboard?.writeText(source).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      });
    };

    return (
      <figure className="mermaid-box">
        <div className="copy-row">
          <figcaption className="error">Diagram could not be rendered. Showing raw source:</figcaption>
          <button type="button" className="btn-ghost" onClick={handleCopy}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre className="code-block">
          <code>{source}</code>
        </pre>
      </figure>
    );
  }

  return (
    <figure className="mermaid-box">
      <div
        className="mermaid-svg"
        role="img"
        aria-label="Repository architecture diagram"
        dangerouslySetInnerHTML={{ __html: result.svg }}
      />
    </figure>
  );
}
