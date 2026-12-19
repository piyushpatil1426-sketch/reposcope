export function mapRepo(r) {
  return {
    id: r.id,
    fullName: r.full_name,
    description: r.description,
    stars: r.stargazers_count,
    forks: r.forks_count,
    language: r.language,
    updatedAt: r.updated_at,
    avatar: r.owner?.avatar_url,
  };
}
