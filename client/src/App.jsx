import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import SearchPage from './pages/SearchPage';
import DiscoverPage from './pages/DiscoverPage';
import Navbar from './components/Navbar';

const RepoPage = lazy(() => import('./pages/RepoPage'));
const PrAuditPage = lazy(() => import('./pages/PrAuditPage'));

export default function App() {
  return (
    <>
      <Navbar />
      <Suspense fallback={<div className="container"><p className="muted">Loading...</p></div>}>
        <Routes>
          <Route path="/" element={<DiscoverPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/repo/:owner/:name" element={<RepoPage />} />
          <Route path="/repo/:owner/:name/pr/:number" element={<PrAuditPage />} />
        </Routes>
      </Suspense>
    </>
  );
}
