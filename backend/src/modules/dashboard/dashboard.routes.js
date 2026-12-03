import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { getStudentDashboard, getStudentProfile } from './dashboard.service.js';
import { listStudentBills } from '../bills/bills.service.js';
import { listPayments, paymentSummary } from '../payments/payments.service.js';
import * as dashboardController from './dashboard.controller.js';

const router = Router();

router.use(authenticate);

router.get('/dashboard', authorize('admin'), dashboardController.admin);

router.get('/me', authorize('student'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
}));

router.get('/me/dashboard', authorize('student'), dashboardController.student);

router.get('/me/profile', authorize('student'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getStudentProfile(req.user.studentId) });
}));

router.get('/me/bills', authorize('student'), asyncHandler(async (req, res) => {
  const items = await listStudentBills(req.user.studentId, req.query);
  const dashboard = await getStudentDashboard(req.user.studentId);
  res.json({
    success: true,
    data: {
      items,
      stats: dashboard.stats,
      period: dashboard.period,
      profile: dashboard.profile,
    },
  });
}));

router.get('/me/payments', authorize('student'), asyncHandler(async (req, res) => {
  const result = await listPayments(req.query, { forceStudentId: req.user.studentId });
  const summary = await paymentSummary(req.query, { forceStudentId: req.user.studentId });
  res.json({ success: true, data: { ...result, summary } });
}));

export default router;
