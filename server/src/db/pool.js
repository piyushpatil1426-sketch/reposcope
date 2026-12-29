import 'dotenv/config';
import mysql from 'mysql2/promise';

const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST);
const hasSslCa = Boolean(process.env.DB_SSL_CA);

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  ssl: hasSslCa
    ? { ca: process.env.DB_SSL_CA.replace(/\\n/g, '\n'), rejectUnauthorized: true }
    : undefined,
  allowPublicKeyRetrieval: !hasSslCa && isLocalHost,
});