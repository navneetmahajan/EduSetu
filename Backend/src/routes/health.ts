import { Router } from 'express';
const router = Router();

router.get('/health', (req, res) => {
    res.send("Pong");
});

export default router;
