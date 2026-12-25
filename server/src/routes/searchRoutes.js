import { Router } from 'express';
import {
  cancelSearch,
  getSearchHistory,
  getSearchStatus,
  listSupportedCategories,
  startSearch
} from '../controllers/searchController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { searchRateLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { jobIdParamSchema, startSearchSchema } from '../validators/searchValidators.js';

const router = Router();

router.use(authenticate);

router.get('/categories', listSupportedCategories);
router.get('/history', getSearchHistory);
router.post('/', searchRateLimiter, validateRequest({ body: startSearchSchema }), startSearch);
router.get('/:jobId/status', validateRequest({ params: jobIdParamSchema }), getSearchStatus);
router.post('/:jobId/cancel', validateRequest({ params: jobIdParamSchema }), cancelSearch);

export default router;

