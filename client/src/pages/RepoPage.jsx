import { Link, useParams } from 'react-router-dom';

export default function RepoPage() {
  const { owner, name } = useParams();

  return (
    <div className="container">
      <Link to="/">← Back to search</Link>
      <h1 className="title">
        {owner}/{name}
      </h1>
    </div>
  );
}
