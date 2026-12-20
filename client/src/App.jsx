import { Routes, Route } from 'react-router-dom';
import SearchPage from './pages/SearchPage';
import RepoPage from './pages/RepoPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<SearchPage />} />
      <Route path="/repo/:owner/:name" element={<RepoPage />} />
    </Routes>
  );
}
