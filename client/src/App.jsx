import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import SearchPage from './pages/SearchPage';

const RepoPage = lazy(() => import('./pages/RepoPage'));

export default function App() {
  return (
    <Suspense fallback={<div className="container"><p className="muted">Loading...</p></div>}>
      <Routes>
        <Route path="/" element={<SearchPage />} />
        <Route path="/repo/:owner/:name" element={<RepoPage />} />
      </Routes>
    </Suspense>
  );
}
