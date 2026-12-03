import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { getSettings, settingsSchema, updateSettings } from './settings.service.js';

export const detail = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await getSettings() });
});

export const update = [
  validate(settingsSchema),
  asyncHandler(async (req, res) => {
    const data = await updateSettings(req.body);
    res.json({ success: true, data, message: 'Pengaturan sekolah disimpan.' });
  }),
];
