import { Router } from 'express';
import {
  exportCsv,
  exportExcel,
  getExportHistory
} from '../controllers/exportController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { exportLeadsSchema } from '../validators/exportValidators.js';

const router = Router();

router.use(authenticate);

router.get('/history', getExportHistory);
router.post('/csv', validateRequest({ body: exportLeadsSchema }), exportCsv);
router.post('/excel', validateRequest({ body: exportLeadsSchema }), exportExcel);

export default router;

