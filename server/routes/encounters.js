import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { connectToDB } from "../lib/db.js"; // adjust path if your db util is elsewhere

const router = Router();

// GET /encounters/my
router.get("/encounters/my", requireAuth, async (req, res) => {
  try {
    const db = await connectToDB();
    const userId = req.auth?.uid;
    if (!userId) return res.status(401).json({ message: "Not authenticated" });

    const range = (req.query.date_range || "last7").toLowerCase();
    let startFilter;
    if (range === "today") {
      const [[{ today }]] = await db.query(`SELECT DATE(NOW()) AS today`);
      startFilter = `${today} 00:00:00`;
    } else if (range === "last30") {
      const [[{ start }]] = await db.query(
        `SELECT DATE_SUB(NOW(), INTERVAL 30 DAY) AS start`
      );
      startFilter = start;
    } else {
      const [[{ start }]] = await db.query(
        `SELECT DATE_SUB(NOW(), INTERVAL 7 DAY) AS start`
      );
      startFilter = start;
    }

    const [rows] = await db.query(
      `
      SELECT 
        ec.id                        AS encounter_id,
        e.name                      AS enrollee_name,
        COALESCE(GROUP_CONCAT(b.name ORDER BY b.name SEPARATOR ', '), '—') AS service,
        ec.encounter_dt             AS created_at
      FROM encounters ec
      JOIN enrollees e               ON e.id = ec.enrollee_id
      LEFT JOIN encounter_benefits eb ON eb.encounter_id = ec.id
      LEFT JOIN benefits b           ON b.id = eb.benefit_id
      WHERE ec.user_id = ?
        AND ec.encounter_dt >= ?
      GROUP BY ec.id, e.name, ec.encounter_dt
      ORDER BY ec.encounter_dt DESC
      LIMIT 200
      `,
      [userId, startFilter]
    );

    res.json(Array.isArray(rows) ? rows : []);
  } catch (err) {
    console.error("my encounters error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

export default router;
