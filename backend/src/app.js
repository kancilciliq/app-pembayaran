import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { pingDatabase } from './config/db.js';
import { ApiError } from './utils/ApiError.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './modules/auth/auth.routes.js';
import studentRoutes from './modules/students/students.routes.js';
import billRoutes from './modules/bills/bills.routes.js';
import billTypeRoutes from './modules/bill-types/bill-types.routes.js';
import paymentRoutes from './modules/payments/payments.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import reportRoutes from './modules/reports/reports.routes.js';
import settingsRoutes from './modules/settings/settings.routes.js';

export const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new ApiError(403, `Origin ${origin} tidak diizinkan.`));
    },
    credentials: false,
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(morgan(env.isProduction ? 'combined' : 'dev'));

app.get('/api', (_req, res) => {
  res.json({
    success: true,
    data: {
      name: 'SIBAYAR API',
      version: '1.0.0',
      documentation: 'Lihat docs/API.md pada repositori proyek.',
    },
  });
});

app.get('/api/health', async (_req, res) => {
  try {
    await pingDatabase();
    res.json({ success: true, data: { status: 'ok', database: 'connected' } });
  } catch {
    res.status(503).json({
      success: false,
      message: 'Database tidak dapat dihubungi.',
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/bill-types', billTypeRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api', dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);
