import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis,
} from 'recharts';
import { api } from '../api/client';
import ArchitectureGuide from '../components/ArchitectureGuide';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#9ca3af'];

function toLanguageData(languages) {
  const total = languages.reduce((sum, l) => sum + l.bytes, 0);
  if (!total) return [];
  const pct = (bytes) => Math.round((bytes / total) * 1000) / 10;
  const top = languages.slice(0, 6).map((l) => ({ name: l.name, value: pct(l.bytes) }));
  const restBytes = languages.slice(6).reduce((sum, l) => sum + l.bytes, 0);
  return restBytes ? [...top, { name: 'Other', value: pct(restBytes) }] : top;
}

export default function RepoPage() {
  const { owner, name } = useParams();
  const [searchParams] = useSearchParams();
  const autoExplain = searchParams.get('explain') === '1';
  const key = `${owner}/${name}`;
  const [result, setResult] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    document.title = `${key} | RepoScope`;
    return () => {
      document.title = 'RepoScope';
    };
  }, [key]);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get(`/api/repo/${owner}/${name}`, { signal: controller.signal })
      .then((res) => setResult({ key, data: res.data, error: null }))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        const error = err.response?.data?.error || 'Could not reach the server';
        setResult({ key, data: null, error });
      });
    return () => controller.abort();
  }, [owner, name, key]);

  const back = <Link to="/" className="back-link">← Back to discover</Link>;

  if (result.key !== key) return <div className="container">{back}<p className="muted">Loading...</p></div>;
  if (result.error) return <div className="container">{back}<p className="error">{result.error}</p></div>;

  const repo = result.data;
  const languageData = toLanguageData(repo.languages);
  const issueData = [
    { name: 'Open', count: repo.issues.open },
    { name: 'Closed', count: repo.issues.closed },
  ];

  return (
    <main className="container">
      {back}
      <h1 className="title">
        <a href={repo.url} target="_blank" rel="noopener noreferrer">{repo.fullName}</a>
      </h1>
      <p>{repo.description || 'No description'}</p>

      <div className="stats">
        <span className="stat-pill">★ {repo.stars.toLocaleString()} stars</span>
        <span className="stat-pill">{repo.forks.toLocaleString()} forks</span>
        {repo.watchers != null && (
          <span className="stat-pill">{repo.watchers.toLocaleString()} watchers</span>
        )}
        {repo.license && <span className="stat-pill">{repo.license}</span>}
        <span className="stat-pill">Branch: {repo.defaultBranch}</span>
        <span className="stat-pill">Last push: {new Date(repo.pushedAt).toLocaleDateString()}</span>
      </div>

      {repo.topics?.length > 0 && (
        <ul className="tags" aria-label="Repository topics">
          {repo.topics.slice(0, 10).map((topic) => (
            <li key={topic} className="tag">{topic}</li>
          ))}
        </ul>
      )}

      <div className="charts">
        <section className="chart-card">
          <h2>Languages</h2>
          {languageData.length === 0 ? (
            <p className="muted">No language data.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={languageData} dataKey="value" nameKey="name" outerRadius={90} label={(e) => e.name}>
                  {languageData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => `${v}%`} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="chart-card">
          <h2>Issues</h2>
          {repo.issues.open === 0 && repo.issues.closed === 0 ? (
            <p className="muted">No issues found.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={issueData}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count">
                  <Cell fill="#ef4444" />
                  <Cell fill="#10b981" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      <ArchitectureGuide key={key} owner={owner} name={name} autoStart={autoExplain} />

      <h2>Open pull requests</h2>
      {repo.pullRequests.length === 0 ? (
        <p className="muted">No open pull requests.</p>
      ) : (
        <ul className="results">
          {repo.pullRequests.map((pr) => (
            <li key={pr.number} className="card">
              <div>
                <Link to={`/repo/${owner}/${name}/pr/${pr.number}`}>
                  <strong>#{pr.number} {pr.title}</strong>
                </Link>
                <p className="muted">
                  {pr.author}{pr.draft && ' · draft'} · opened {new Date(pr.createdAt).toLocaleDateString()}
                  {' · '}
                  <a href={pr.url} target="_blank" rel="noopener noreferrer">
                    GitHub ↗
                  </a>
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
