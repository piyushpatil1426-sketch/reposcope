import { pool } from './pool.js';

const FEATURED = [
  ['vitejs/vite', 'trending', 'frontend', 'Next generation frontend tooling.', 'TypeScript', 72000, 'Fast dev server and ES-module bundler for modern web apps.', 'Frontend developers building React, Vue, or vanilla JS apps.'],
  ['expressjs/express', 'trending', 'backend', 'Fast, unopinionated, minimalist web framework for node.', 'JavaScript', 66000, 'Lightweight HTTP routing and middleware layer for Node.js APIs.', 'Backend developers building REST APIs and microservices.'],
  ['modelcontextprotocol/servers', 'trending', 'ai', 'Reference MCP server implementations.', 'TypeScript', 50000, 'Standardized tool servers connecting AI agents to data and APIs.', 'AI engineers building agentic workflows and tool integrations.'],
  ['facebook/react', 'famous', 'frontend', 'The library for web and native user interfaces.', 'JavaScript', 234000, 'Declarative component library for building interactive UIs.', 'Web and mobile engineers building scalable user interfaces.'],
  ['nodejs/node', 'famous', 'backend', 'Node.js JavaScript runtime.', 'JavaScript', 110000, 'Cross-platform JS runtime for servers, CLIs, and tooling.', 'Full-stack and systems engineers running JavaScript outside browsers.'],
  ['torvalds/linux', 'famous', 'devtools', 'Linux kernel source tree.', 'C', 190000, 'Open-source OS kernel powering servers, cloud, and embedded devices.', 'Systems programmers, kernel contributors, and DevOps engineers.'],
  ['recharts/recharts', 'suggested', 'frontend', 'Redefined chart library built with React and D3.', 'TypeScript', 25000, 'Composable React components for responsive data visualizations.', 'Dashboard builders needing clean charts in React apps.'],
  ['mermaid-js/mermaid', 'suggested', 'devtools', 'Generation of diagrams from text in a similar manner as markdown.', 'TypeScript', 78000, 'Turns plain-text definitions into flowcharts and architecture diagrams.', 'Developers and tech writers documenting systems in Markdown.'],
  ['googleapis/js-genai', 'suggested', 'ai', 'Google Gen AI JavaScript SDK.', 'TypeScript', 10000, 'Official Node.js and browser SDK for calling Gemini models.', 'Developers integrating structured AI generation into JS/TS apps.'],
];

for (const [repo, type, category, desc, lang, stars, objective, who] of FEATURED) {
  await pool.query(
    `INSERT INTO featured_repos
       (repo_full_name, feed_type, category, description, language, stars, ai_objective, ai_who_its_for, avatar_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       category = VALUES(category),
       description = VALUES(description),
       language = VALUES(language),
       stars = VALUES(stars),
       ai_objective = VALUES(ai_objective),
       ai_who_its_for = VALUES(ai_who_its_for)`,
    [
      repo,
      type,
      category,
      desc,
      lang,
      stars,
      objective,
      who,
      `https://github.com/${repo.split('/')[0]}.png?size=80`,
    ]
  );
}

console.log(`Seeded ${FEATURED.length} featured repos`);
await pool.end();
