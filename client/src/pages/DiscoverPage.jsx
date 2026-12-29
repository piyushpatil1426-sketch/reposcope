import { useState } from 'react';
import DiscoverFeed from '../components/DiscoverFeed';
import SolutionFinder from '../components/SolutionFinder';
import SearchPage from './SearchPage';

export default function DiscoverPage() {
  const [mode, setMode] = useState('search');

  return (
    <main className="container">
      <section className="hero-card">
        <h1 className="title">Explore GitHub with AI clarity</h1>
        <p className="hero-subtitle muted">
          Search repositories, translate plain-English problems into ranked repos, and get instant architecture guides and PR security audits.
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
      </section>

      <div className="section-heading">
        <h2>Curated repositories</h2>
      </div>
      <DiscoverFeed />
    </main>
  );
}
