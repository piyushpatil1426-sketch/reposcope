import { useEffect, useState } from 'react';
import { api } from './api/client';

export default function App() {
  const [status, setStatus] = useState('checking...');

  useEffect(() => {
    api.get('/api/health')
      .then(() => setStatus('API connected ✅'))
      .catch(() => setStatus('API not reachable ❌'));
  }, []);

  return (
    <div className="container">
      <h1 className="title">RepoScope</h1>
      <p className="muted">{status}</p>
    </div>
  );
}
