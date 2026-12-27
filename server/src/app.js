import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import searchRouter from './routes/search.js';
import repoRouter from './routes/repo.js';
import analyzeRouter from './routes/analyze.js';
import discoverRouter from './routes/discover.js';
import solutionsRouter from './routes/solutions.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api', apiLimiter);
app.use('/api/search', searchRouter);
app.use('/api/repo', repoRouter);
app.use('/api/analyze', analyzeRouter);
app.use('/api/discover', discoverRouter);
app.use('/api/solutions', solutionsRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
