import { Router } from 'express';
import {
  bulkDeleteLeads,
  deleteLead,
  enrichSingleLead,
  getLeadById,
  listLeads,
  toggleSaveLead,
  updateLead
} from '../controllers/leadController.js';
import { deleteAllUserLeads } from '../controllers/settingsController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  bulkDeleteLeadsSchema,
  leadIdParamSchema,
  listLeadsQuerySchema,
  saveLeadSchema,
  updateLeadSchema
} from '../validators/leadValidators.js';

const router = Router();

router.use(authenticate);

router.get('/', validateRequest({ query: listLeadsQuerySchema }), listLeads);
router.post('/bulk-delete', validateRequest({ body: bulkDeleteLeadsSchema }), bulkDeleteLeads);
router.delete('/all', deleteAllUserLeads);

router.get('/:id', validateRequest({ params: leadIdParamSchema }), getLeadById);
router.patch(
  '/:id',
  validateRequest({ params: leadIdParamSchema, body: updateLeadSchema }),
  updateLead
);
router.delete('/:id', validateRequest({ params: leadIdParamSchema }), deleteLead);
router.post('/:id/enrich', validateRequest({ params: leadIdParamSchema }), enrichSingleLead);
router.post(
  '/:id/save',
  validateRequest({ params: leadIdParamSchema, body: saveLeadSchema }),
  toggleSaveLead
);

export default router;

