// routes/enrollees.js
import { Router } from "express";
import { connectToDB } from "../lib/db.js"; // adjust path

const router = Router();

/**
 * GET /enrollees/expiring?within=30
 * Lists enrollees whose policies end within N days from today.
 * Not user-scoped (dashboard widget), but keep it behind auth.
 */
router.get("/expiring", async (req, res) => {
  try {
    const db = await connectToDB();

    // Basic auth presence check (you mounted requireAuth at app level)
    if (!req.auth?.uid) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const within = Math.max(1, Math.min(365, parseInt(req.query.within, 10) || 30));

    const [rows] = await db.query(
      `
      SELECT
        e.id,
        e.enrollee_id,
        e.name,
        e.end_date,
        p.plan_name,
        GREATEST(DATEDIFF(e.end_date, CURDATE()), 0) AS days_left
      FROM enrollees e
      LEFT JOIN plans p ON p.id = e.plan_id
      WHERE e.end_date IS NOT NULL
        AND e.end_date >= CURDATE()
        AND e.end_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)
      ORDER BY e.end_date ASC
      LIMIT 200
      `,
      [within]
    );

    res.json(rows);
  } catch (err) {
    console.error("enrollees/expiring error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;