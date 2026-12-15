import 'dotenv/config';
import app from '../app.js';
import { pool } from './db/pool.js';

await pool.query('SELECT 1');
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));