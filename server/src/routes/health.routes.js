import { Router } from 'express';

export function healthRoutes(getDbStatus) {
  const router = Router();

  router.get('/', (req, res) => {
    const database = getDbStatus();
    const ok = database === 'connected';
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', database });
  });

  return router;
}
