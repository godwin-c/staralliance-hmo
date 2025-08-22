// routes/enrolments.js
import { Router } from "express";
import { connectToDB } from "../lib/db.js"; // adjust path

const router = Router();

/**
 * GET /enrolments/my?date_range=today|last7|last30
 * Returns enrolments created by the logged-in user within the range.
 */
router.get("/my", async (req, res) => {
  try {
    const db = await connectToDB();

    // Identify user
    let uid = req.auth?.uid ?? null;

    // TEMP fallback
    if (!uid && req.query.email) {
      const [[u]] = await db.query(
        "SELECT id FROM users WHERE email = ? AND active = 1",
        [req.query.email]
      );
      if (!u) return res.status(401).json({ message: "User not found or inactive" });
      uid = u.id;
    }

    if (!uid) return res.status(401).json({ message: "Unauthorized" });

    // Date windows
    const range = (req.query.date_range || "last7").toLowerCase();
    let startFilter;

    if (range === "today") {
      const [[{ today }]] = await db.query("SELECT DATE(NOW()) AS today");
      startFilter = `${today} 00:00:00`;
    } else if (range === "last30") {
      const [[{ start }]] = await db.query("SELECT DATE_SUB(NOW(), INTERVAL 30 DAY) AS start");
      startFilter = start;
    } else {
      const [[{ start }]] = await db.query("SELECT DATE_SUB(NOW(), INTERVAL 7 DAY) AS start");
      startFilter = start;
    }

    // Fetch enrolments created by this user
    const [rows] = await db.query(
      `
      SELECT
        e.id,
        e.enrollee_id,
        e.name,
        e.created_at,
        COALESCE(p.plan_name, '') AS plan_name
      FROM enrollees e
      LEFT JOIN plans p ON p.id = e.plan_id
      WHERE e.created_by = ?
        AND e.created_at >= ?
      ORDER BY e.created_at DESC
      LIMIT 200
      `,
      [uid, startFilter]
    );

    res.json(rows);
  } catch (err) {
    console.error("enrolments/my error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
