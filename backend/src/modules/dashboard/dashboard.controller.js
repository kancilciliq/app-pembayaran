import { asyncHandler } from '../../utils/asyncHandler.js';
import { getAdminDashboard, getStudentDashboard } from './dashboard.service.js';

export const admin = asyncHandler(async (_req, res) => {
  const data = await getAdminDashboard();
  res.json({ success: true, data });
});

export const student = asyncHandler(async (req, res) => {
  const data = await getStudentDashboard(req.user.studentId);
  res.json({ success: true, data });
});
