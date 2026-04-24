import { Router } from 'express';
import { ENVIRONMENT_LIST } from '../config/environments.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(ENVIRONMENT_LIST);
});

export default router;
