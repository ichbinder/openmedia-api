import { Router, type Response } from "express";
import { requireAuth, rejectApiTokens, requireAdmin, type AuthRequest } from "../middleware/auth.js";
import { createAccount } from "./auth.js";

const router = Router();

// POST /admin/users — the only way to create an account outside the test suites
router.post("/", requireAuth, rejectApiTokens, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const result = await createAccount(req.body);
    if (result.status !== 201) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    console.log(`[admin] Account ${result.user.email} created by ${req.user!.email}`);
    res.status(201).json({ user: result.user });
  } catch (err) {
    console.error("[admin] Create account error:", err);
    res.status(500).json({ error: "Konto konnte nicht angelegt werden." });
  }
});

export default router;
