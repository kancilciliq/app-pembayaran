import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { billTypeSchema, listBillTypes, createBillType, updateBillType, deleteBillType } from './bill-types.service.js';

export const list = asyncHandler(async (req, res) => {
  const items = await listBillTypes({ includeInactive: req.query.includeInactive === '1' });
  res.json({ success: true, data: items });
});

export const create = [
  validate(billTypeSchema),
  asyncHandler(async (req, res) => {
    const data = await createBillType(req.body);
    res.status(201).json({ success: true, data });
  }),
];

export const update = [
  validate(billTypeSchema),
  asyncHandler(async (req, res) => {
    const data = await updateBillType(Number(req.params.id), req.body);
    res.json({ success: true, data });
  }),
];

export const remove = asyncHandler(async (req, res) => {
  await deleteBillType(Number(req.params.id));
  res.json({ success: true, message: 'Jenis tagihan dihapus.' });
});
