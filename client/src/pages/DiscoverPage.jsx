import { useState } from 'react';
import DiscoverFeed from '../components/DiscoverFeed';
import SolutionFinder from '../components/SolutionFinder';
import SearchPage from './SearchPage';

export default function DiscoverPage() {
  const [mode, setMode] = useState('search');

  return (
    <main className="container">
      <h1 className="title">RepoScope</h1>
      <p className="muted">
        Explore curated repositories, find solutions to problems, or search GitHub directly.
      </p>

      <div className="tab-group mode-toggle" role="tablist" aria-label="Search mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'search'}
          className={`tab-btn${mode === 'search' ? ' active' : ''}`}
          onClick={() => setMode('search')}
        >
          GitHub Search
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'solution'}
          className={`tab-btn${mode === 'solution' ? ' active' : ''}`}
          onClick={() => setMode('solution')}
        >
          Find a Solution
        </button>
      </div>

      {mode === 'search' ? <SearchPage embedded /> : <SolutionFinder />}

      <DiscoverFeed />
    </main>
  );
}
