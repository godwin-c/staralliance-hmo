// routes/metrics.js
import { Router } from "express";
import { connectToDB } from "../lib/db.js"; // adjust import path to your db helper

const router = Router();

/**
 * GET /metrics/overview?range=today|last7|last30
 * Returns quick counts for the logged-in user.
 */
router.get("/overview", async (req, res) => {
  try {
    const db = await connectToDB();

    // Who is the user?
    let uid = req.auth?.uid ?? null;

    // TEMP fallback by email (remove when all calls carry cookie/JWT)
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
    const range = (req.query.range || "last7").toLowerCase();
    let last7Start, last30Start, todayStart;

    // Precompute dates in SQL (avoids tz drift)
    const [[dates]] = await db.query(`
      SELECT
        DATE(NOW()) AS todayDate,
        DATE_SUB(NOW(), INTERVAL 7 DAY)  AS start7,
        DATE_SUB(NOW(), INTERVAL 30 DAY) AS start30
    `);

    todayStart = `${dates.todayDate} 00:00:00`;
    last7Start = dates.start7;
    last30Start = dates.start30;

    // Encounters TODAY
    const [[{ enc_today = 0 }]] = await db.query(
      `SELECT COUNT(*) AS enc_today
         FROM encounters
        WHERE user_id = ? AND encounter_dt >= ?`,
      [uid, todayStart]
    );

    // Enrolments TODAY
    const [[{ enr_today = 0 }]] = await db.query(
      `SELECT COUNT(*) AS enr_today
         FROM enrollees
        WHERE created_by = ? AND created_at >= ?`,
      [uid, todayStart]
    );

    // Encounters last7 (default in your UI)
    const since =
      range === "today" ? todayStart : range === "last30" ? last30Start : last7Start;

    const [[{ enc_last7 = 0 }]] = await db.query(
      `SELECT COUNT(*) AS enc_last7
         FROM encounters
        WHERE user_id = ? AND encounter_dt >= ?`,
      [uid, since]
    );

    res.json({
      encounters_today: Number(enc_today) || 0,
      enrolments_today: Number(enr_today) || 0,
      encounters_last7: Number(enc_last7) || 0,
    });
  } catch (err) {
    console.error("metrics/overview error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;