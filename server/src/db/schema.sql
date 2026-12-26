CREATE TABLE IF NOT EXISTS users (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  github_id      BIGINT UNSIGNED NOT NULL UNIQUE,
  login          VARCHAR(100) NOT NULL,
  avatar_url     VARCHAR(500),
  encrypted_token TEXT,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id        BIGINT UNSIGNED NOT NULL,
  repo_full_name VARCHAR(255) NOT NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, repo_full_name),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS architecture_guides (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  repo_full_name VARCHAR(255) NOT NULL,
  commit_sha     CHAR(40) NOT NULL,
  tech_stack     JSON,
  core_modules   JSON,
  entry_points   JSON,
  summary_md     MEDIUMTEXT,
  mermaid_diagram TEXT,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_repo_sha (repo_full_name, commit_sha)
);

CREATE TABLE IF NOT EXISTS pr_audits (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  repo_full_name VARCHAR(255) NOT NULL,
  pr_number      INT UNSIGNED NOT NULL,
  head_sha       CHAR(40) NOT NULL,
  risk_score     TINYINT UNSIGNED,
  severity       ENUM('low','medium','high') NOT NULL,
  summary_md     MEDIUMTEXT,
  security_flags JSON,
  static_findings JSON,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_repo_pr (repo_full_name, pr_number)
);

CREATE TABLE IF NOT EXISTS featured_repos (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  repo_full_name VARCHAR(255) NOT NULL,
  feed_type      ENUM('trending','famous','suggested') NOT NULL,
  category       VARCHAR(64) NOT NULL DEFAULT 'all',
  description    TEXT,
  language       VARCHAR(64),
  stars          INT UNSIGNED NOT NULL DEFAULT 0,
  ai_objective   VARCHAR(500) NOT NULL,
  ai_who_its_for VARCHAR(500) NOT NULL,
  avatar_url     VARCHAR(500),
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_featured_repo_type (repo_full_name, feed_type),
  KEY idx_featured_type_cat (feed_type, category)
);

CREATE TABLE IF NOT EXISTS solution_searches (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  query_hash     CHAR(64) NOT NULL UNIQUE,
  problem_text   TEXT NOT NULL,
  github_query   VARCHAR(256) NOT NULL,
  results_json   JSON NOT NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);