import { Router } from 'express';
import { getProvidersInfo } from '../controllers/settingsController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate);
router.get('/providers', getProvidersInfo);

export default router;

