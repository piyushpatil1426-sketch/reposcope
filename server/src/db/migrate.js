import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(path.join(dir, 'schema.sql'), 'utf8');

for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) {
  await pool.query(stmt);
}

console.log('Migration complete');
await pool.end();