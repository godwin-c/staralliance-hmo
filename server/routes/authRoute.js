import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import path from "path";
import { fileURLToPath } from "url";
import { readFile } from "fs/promises";
// import { Parser } from "json2csv"; // keep commented unless you export CSV

import { getDB } from "../lib/db.js";
import verifyRole from "../middleware/verifyRole.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

// Resolve __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------- Auth ----------------------

router.post("/register", verifyRole("admin"), async (req, res) => {
  const { name, email, password, role = "user", facility_id = null } = req.body;
  try {
    const db = getDB();

    const [[exists]] = await db.query(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [String(email).trim().toLowerCase()]
    );
    if (exists) return res.status(409).json({ message: "User already exists" });

    const hashedPWD = await bcrypt.hash(String(password), 10);

    await db.query(
      `INSERT INTO users (name, email, role, facility_id, password_hash, must_change_password, active, created_at)
       VALUES (?, ?, ?, ?, ?, 0, 1, NOW())`,
      [name, String(email).trim().toLowerCase(), role, facility_id, hashedPWD]
    );

    return res.status(201).json({ message: "User created successfully" });
  } catch (error) {
    console.error("register error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const db = getDB();

    const [[user]] = await db.query(
      `SELECT u.id, u.name, u.email, u.role, u.password_hash, u.must_change_password, f.facility_name
       FROM users u
       LEFT JOIN facilities f ON f.id = u.facility_id
       WHERE u.email = ? AND u.active = 1
       LIMIT 1`,
      [String(email).trim().toLowerCase()]
    );

    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const ok = await bcrypt.compare(String(password), user.password_hash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });

    const jwtPayload = { uid: user.id, role: user.role };
    const token = jwt.sign(jwtPayload, process.env.JWT_SECRET, { expiresIn: "20m" });

    const isProd = process.env.NODE_ENV === "production";

    res.cookie("access_token", token, {
      httpOnly: true,
      secure: isProd,          // make sure you’re on HTTPS in prod
      sameSite: isProd ? "none" : "lax",
      path: "/",
      maxAge: 20 * 60 * 1000,  // 20 min
    });

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        facility_name: user.facility_name || null,
      },
      token,
      mustChangePassword: Boolean(user.must_change_password),
    });
  } catch (err) {
    console.error("login error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/logout", (req, res) => {
  const isProd = process.env.NODE_ENV === "production";
  res.clearCookie("access_token", {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
  res.json({ message: "Logged out" });
});

// JWT guard used by some routes below (kept for compatibility)
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader) {
      return res.status(403).json({ message: "Authorization header is missing" });
    }
    const token = authHeader.split(" ")[1];
    if (!token) return res.status(403).json({ message: "Token is missing" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // our tokens carry { uid, role }
    req.userId = decoded.uid;
    next();
  } catch (error) {
    console.error("Token verification error: ", error);
    return res.status(401).json({ message: "Invalid token" });
  }
};

router.get("/me", requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const uid = req.auth?.uid;
    const [[u]] = await db.query(
      `SELECT u.id, u.name, u.email, u.role, f.facility_name
       FROM users u LEFT JOIN facilities f ON f.id = u.facility_id
       WHERE u.id = ?`,
      [uid]
    );
    res.json({ user: u });
  } catch (e) {
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/home", verifyToken, async (req, res) => {
  try {
    const db = getDB();
    const [[u]] = await db.query(
      "SELECT id, name, email, role FROM users WHERE id = ?",
      [req.userId]
    );
    if (!u) return res.status(404).json({ message: "user not found" });
    return res.status(200).json({ user: u });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
});

// ---------------------- Small helpers ----------------------

router.get("/enrolleeIdsfetch", async (_req, res) => {
  try {
    const db = getDB();
    const [rows] = await db.query("SELECT enrollee_id FROM enrollees");
    const enrolleeIds = rows.map((r) => r.enrollee_id);
    return res.status(200).json({ enrolleeIds });
  } catch (error) {
    console.error("Error fetching enrollee IDs:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// ---------------------- Plans (normalized schema) ----------------------

router.get("/plans", async (_req, res) => {
  try {
    const db = getDB();
    const [rows] = await db.query(
      `SELECT 
         id, code, plan_name, premium_naira, value_accrued,
         min_members, max_members, age_min, age_max, active
       FROM plans
       WHERE plan_name NOT LIKE '%IVF%'
       ORDER BY plan_name ASC`
    );
    res.status(200).json(rows);
  } catch (error) {
    console.error("Error fetching plans:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/plans", async (req, res) => {
  try {
    const db = getDB();
    const {
      code,
      plan_name,
      premium_naira = 0,
      value_accrued = 0,
      min_members = null,
      max_members = null,
      age_min = 0,
      age_max = 59,
      active = 1,
    } = req.body;

    if (!code || !plan_name) {
      return res.status(400).json({ message: "code and plan_name are required" });
    }

    const [[exists]] = await db.query(
      `SELECT id FROM plans WHERE code = ? LIMIT 1`,
      [code]
    );
    if (exists) {
      return res.status(409).json({ message: "A plan with this code already exists" });
    }

    const [ins] = await db.query(
      `INSERT INTO plans
        (code, plan_name, premium_naira, value_accrued, min_members, max_members, age_min, age_max, active)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        code,
        plan_name,
        Number(premium_naira) || 0,
        Number(value_accrued) || 0,
        min_members != null ? Number(min_members) : null,
        max_members != null ? Number(max_members) : null,
        Number(age_min) || 0,
        Number(age_max) || 59,
        Number(active) ? 1 : 0,
      ]
    );

    const [[created]] = await db.query(
      `SELECT id, code, plan_name, premium_naira, value_accrued, min_members, max_members, age_min, age_max, active
       FROM plans WHERE id = ?`,
      [ins.insertId]
    );

    res.status(201).json(created);
  } catch (error) {
    console.error("Error creating plan:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.put("/plans/:id", async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const {
      code,
      plan_name,
      premium_naira = 0,
      value_accrued = 0,
      min_members = null,
      max_members = null,
      age_min = 0,
      age_max = 59,
      active = 1,
    } = req.body;

    if (!code || !plan_name) {
      return res.status(400).json({ message: "code and plan_name are required" });
    }

    const [[dup]] = await db.query(
      `SELECT id FROM plans WHERE code = ? AND id <> ? LIMIT 1`,
      [code, id]
    );
    if (dup) {
      return res.status(409).json({ message: "Another plan with this code already exists" });
    }

    const [upd] = await db.query(
      `UPDATE plans SET
         code = ?,
         plan_name = ?,
         premium_naira = ?,
         value_accrued = ?,
         min_members = ?,
         max_members = ?,
         age_min = ?,
         age_max = ?,
         active = ?
       WHERE id = ?`,
      [
        code,
        plan_name,
        Number(premium_naira) || 0,
        Number(value_accrued) || 0,
        min_members != null ? Number(min_members) : null,
        max_members != null ? Number(max_members) : null,
        Number(age_min) || 0,
        Number(age_max) || 59,
        Number(active) ? 1 : 0,
        id,
      ]
    );

    if (!upd.affectedRows) {
      return res.status(404).json({ message: "Plan not found" });
    }

    const [[plan]] = await db.query(
      `SELECT id, code, plan_name, premium_naira, value_accrued, min_members, max_members, age_min, age_max, active
       FROM plans WHERE id = ?`,
      [id]
    );

    res.json(plan);
  } catch (error) {
    console.error("Error updating plan:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// ---------------------- Users ----------------------

router.post("/users", async (req, res) => {
  try {
    const db = getDB();
    const { name, email, role, password, facility_id } = req.body;

    if (!name?.trim() || !email?.trim() || !role?.trim()) {
      return res.status(400).json({ message: "Name, email and role are required." });
    }

    const [[exists]] = await db.query(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [String(email).trim().toLowerCase()]
    );
    if (exists) return res.status(409).json({ message: "Email already exists." });

    const rawPwd = password ? String(password) : Math.random().toString(36).slice(-10);
    const hash = await bcrypt.hash(rawPwd, 10);
    const mustChange = password ? 0 : 1;

    const [ins] = await db.query(
      `INSERT INTO users (name, email, role, facility_id, password_hash, must_change_password, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, NOW())`,
      [name.trim(), String(email).trim().toLowerCase(), role.trim(), facility_id ?? null, hash, mustChange]
    );

    res.status(201).json({
      id: ins.insertId,
      name: name.trim(),
      email: String(email).trim().toLowerCase(),
      role: role.trim(),
      facility_id: facility_id ?? null,
      active: 1,
      must_change_password: Boolean(mustChange),
      tempPassword: password ? undefined : rawPwd,
    });
  } catch (err) {
    console.error("create user error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/users", async (req, res) => {
  try {
    const db = getDB();
    const { name = "", role = "", facility_id = "" } = req.query;

    let sql = `
      SELECT id, name, email, role, facility_id, active, must_change_password
      FROM users WHERE 1=1
    `;
    const params = [];

    if (name) {
      sql += " AND name LIKE ?";
      params.push(`%${name}%`);
    }
    if (role) {
      sql += " AND role = ?";
      params.push(role);
    }
    if (facility_id) {
      sql += " AND facility_id = ?";
      params.push(facility_id);
    }
    sql += " ORDER BY name ASC";

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error("❌ Error fetching users:", err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

router.put("/users/:id", async (req, res) => {
  const { name, email, role, facility_id } = req.body;
  const { id } = req.params;
  try {
    const db = getDB();
    await db.query(
      "UPDATE users SET name = ?, email = ?, role = ?, facility_id = ?, updated_at = NOW() WHERE id = ?",
      [name, String(email).trim().toLowerCase(), role, facility_id ?? null, id]
    );
    res.json({ message: "User updated successfully" });
  } catch (err) {
    console.error("update user error:", err);
    res.status(500).json({ error: "Failed to update user" });
  }
});

router.delete("/users/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const db = getDB();
    await db.query("DELETE FROM users WHERE id = ?", [id]);
    res.json({ message: "User deleted successfully" });
  } catch (err) {
    console.error("delete user error:", err);
    res.status(500).json({ error: "Failed to delete user" });
  }
});

router.patch("/users/:id/reset-password", async (req, res) => {
  const { id } = req.params;
  const defaultPassword = "default123";
  try {
    const db = getDB();
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);
    await db.query(
      "UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = NOW() WHERE id = ?",
      [hashedPassword, id]
    );
    res.json({
      message: "Password reset successfully. User must change password on next login.",
      newPassword: defaultPassword,
    });
  } catch (err) {
    console.error("❌ Password reset error:", err);
    res.status(500).json({ error: "Failed to reset password" });
  }
});

router.patch("/users/:id/change-password", async (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;
  try {
    const db = getDB();
    const hashedPassword = await bcrypt.hash(String(newPassword), 10);
    await db.query(
      "UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = NOW() WHERE id = ?",
      [hashedPassword, id]
    );
    res.json({ message: "Password changed successfully" });
  } catch (err) {
    console.error("❌ Change password error:", err);
    res.status(500).json({ error: "Failed to change password" });
  }
});

// Facilities list
router.get("/facilities", async (req, res) => {
  try {
    const db = getDB();
    const { active } = req.query;
    let sql = "SELECT id, facility_name FROM facilities";
    const params = [];
    if (active !== undefined) {
      sql += " WHERE active = ?";
      params.push(Number(active) ? 1 : 0);
    }
    sql += " ORDER BY facility_name ASC";
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error("facilities error:", err);
    res.status(500).json({ error: "Failed to fetch facilities" });
  }
});

// ---------------------- Reports (enrollees, encounters) ----------------------

router.get("/reports/enrollees", async (req, res) => {
  try {
    const db = getDB();
    const {
      search = "",
      family_name = "",
      company_name = "",
      plan = "",
      status = "",
      start_date = "",
      end_date = "",
    } = req.query;

    const where = [];
    const params = [];

    if (family_name) {
      where.push(`e.name LIKE ?`);
      params.push(`%${family_name}%`);
    }
    if (search) {
      const kw = `%${search}%`;
      where.push(`(e.name LIKE ? OR e.email LIKE ? OR e.company_name LIKE ?)`);
      params.push(kw, kw, kw);
    }
    if (company_name) {
      where.push(`e.company_name LIKE ?`);
      params.push(`%${company_name}%`);
    }
    if (plan) {
      where.push(`p.plan_name LIKE ?`);
      params.push(`%${plan}%`);
    }
    if (status) {
      where.push(`e.status = ?`);
      params.push(status);
    }
    if (start_date) {
      where.push(`e.created_at >= ?`);
      params.push(`${start_date} 00:00:00`);
    }
    if (end_date) {
      where.push(`e.created_at <= ?`);
      params.push(`${end_date} 23:59:59`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [rows] = await db.query(
      `
      SELECT
        e.enrollee_id,
        e.name,
        e.email,
        e.phone_number,
        e.company_name,
        e.status,
        DATE_FORMAT(e.created_at, '%Y-%m-%d %H:%i') AS created_at,
        p.plan_name
      FROM enrollees e
      JOIN plans p ON p.id = e.plan_id
      ${whereSql}
      ORDER BY e.created_at DESC
      `,
      params
    );

    res.json(rows);
  } catch (error) {
    console.error("Error fetching enrollees report:", error);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/reports/encounters", async (req, res) => {
  try {
    const db = getDB();
    const {
      date = "",
      enrollee_id = "",
      username = "",
      start_date = "",
      end_date = "",
    } = req.query;

    const where = [];
    const params = [];

    if (date) {
      where.push("DATE(ec.encounter_dt) = ?");
      params.push(date);
    }
    if (start_date) {
      where.push("ec.encounter_dt >= ?");
      params.push(`${start_date} 00:00:00`);
    }
    if (end_date) {
      where.push("ec.encounter_dt <= ?");
      params.push(`${end_date} 23:59:59`);
    }
    if (enrollee_id) {
      where.push("e.enrollee_id = ?");
      params.push(enrollee_id);
    }
    if (username) {
      where.push("(u.name LIKE ? OR u.email LIKE ?)");
      params.push(`%${username}%`, `%${username}%`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [rows] = await db.query(
      `
      SELECT
        DATE_FORMAT(ec.encounter_dt, '%Y-%m-%d %H:%i') AS encounter_dt,
        e.enrollee_id,
        e.name AS enrollee_name,
        p.plan_name AS plan,
        u.name AS user_name,
        u.email AS user_email,
        ec.facility,
        ec.notes,
        COALESCE(GROUP_CONCAT(DISTINCT b.name ORDER BY b.name SEPARATOR ', '), '') AS benefits
      FROM encounters ec
      JOIN enrollees e ON e.id = ec.enrollee_id
      JOIN plans p     ON p.id = e.plan_id
      JOIN users u     ON u.id = ec.user_id
      LEFT JOIN encounter_benefits eb ON eb.encounter_id = ec.id
      LEFT JOIN benefits b            ON b.id = eb.benefit_id
      ${whereSql}
      GROUP BY ec.id
      ORDER BY ec.encounter_dt DESC
      `,
      params
    );

    res.json(rows);
  } catch (err) {
    console.error("reports/encounters error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------------------- Enrollees (table view + CRUD) ----------------------

router.get("/fetchAllEnrollees", async (req, res) => {
  try {
    const db = getDB();

    const page  = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const search = (req.query.search || "").trim();
    const status = (req.query.status || "").trim();
    const plan   = (req.query.plan || "").trim();

    const where = [];
    const params = [];

    if (search) {
      const kw = `%${search}%`;
      where.push(`(
        e.enrollee_id  LIKE ? OR
        e.name         LIKE ? OR
        e.email        LIKE ? OR
        e.company_name LIKE ?
      )`);
      params.push(kw, kw, kw, kw);
    }
    if (status) {
      where.push(`e.status = ?`);
      params.push(status);
    }
    if (plan) {
      where.push(`p.plan_name LIKE ?`);
      params.push(`%${plan}%`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const dataSql = `
      SELECT
        e.enrollee_id,
        e.name,
        e.email,
        e.phone_number,
        e.gender,
        p.plan_name AS plan,
        e.company_name,
        e.status,
        e.created_at
      FROM enrollees e
      JOIN plans p ON p.id = e.plan_id
      ${whereSql}
      ORDER BY e.name ASC
      LIMIT ? OFFSET ?
    `;
    const countSql = `
      SELECT COUNT(*) AS total
      FROM enrollees e
      JOIN plans p ON p.id = e.plan_id
      ${whereSql}
    `;

    const [rows]      = await db.query(dataSql, [...params, limit, offset]);
    const [[cnt]]     = await db.query(countSql, params);
    const total       = Number(cnt?.total || 0);
    const totalPages  = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({ enrollees: rows, page, totalPages, total });
  } catch (error) {
    console.error("Error fetching enrollees:", error);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/fetchEnrolleeByID/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) return res.status(400).json({ message: "Enrollee ID is required" });

    const db = getDB();

    const [enrolleeRows] = await db.query(
      `
      SELECT e.enrollee_id, e.name, e.gender, e.email, e.phone_number,
             e.company_name, e.address, p.id AS plan_id, p.plan_name AS plan_name
      FROM enrollees e
      JOIN plans p ON e.plan_id = p.id
      WHERE e.enrollee_id = ?
      `,
      [id]
    );
    if (!enrolleeRows.length) return res.status(404).json({ message: "Enrollee not found" });

    const enrollee = enrolleeRows[0];

    const [benefits] = await db.query(
      `
      SELECT b.id AS benefit_id, b.name AS benefit_name, pb.visit_limit
      FROM plan_benefits pb
      JOIN benefits b ON pb.benefit_id = b.id
      WHERE pb.plan_id = ?
      `,
      [enrollee.plan_id]
    );

    const [encounters] = await db.query(
      `SELECT en.encounter_dt, en.notes,
              GROUP_CONCAT(b.name) AS benefits_used
       FROM encounters en
       LEFT JOIN encounter_benefits eb ON en.id = eb.encounter_id
       LEFT JOIN benefits b ON eb.benefit_id = b.id
       WHERE en.enrollee_id = (SELECT id FROM enrollees WHERE enrollee_id = ?)
       GROUP BY en.id
       ORDER BY en.encounter_dt DESC`,
      [id]
    );

    return res.status(200).json({
      enrollee: { ...enrollee, plan: enrollee.plan_name, benefits },
      encounters,
    });
  } catch (error) {
    console.error("Error fetching enrollee by ID: ", error);
    return res.status(500).json({ message: "Server error" });
  }
});

router.put("/updateEnrollee/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, phone_number, company_name } = req.body;

    if (!name || !email || !phone_number || !company_name) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const db = getDB();

    const [result] = await db.query(
      `UPDATE enrollees
       SET name = ?, email = ?, phone_number = ?, company_name = ?
       WHERE enrollee_id = ?`,
      [name, String(email).trim().toLowerCase(), phone_number, company_name, id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ message: "Enrollee not found" });
    }

    return res.status(200).json({ message: "Enrollee updated successfully" });
  } catch (error) {
    console.error("Error updating enrollee:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

router.delete("/deleteEnrollee/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const db = getDB();

    const [result] = await db.query(
      "DELETE FROM enrollees WHERE enrollee_id = ?",
      [id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ message: "Enrollee not found" });
    }

    return res.status(200).json({ message: "Enrollee deleted successfully" });
  } catch (error) {
    console.error("Error deleting enrollee:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

router.patch("/toggleEnrolleeStatus/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const db = getDB();

    const [[row]] = await db.query(
      "SELECT status FROM enrollees WHERE enrollee_id = ?",
      [id]
    );
    if (!row) return res.status(404).json({ message: "Enrollee not found" });

    const newStatus = String(row.status).toLowerCase() === "active" ? "inactive" : "active";

    await db.query(
      "UPDATE enrollees SET status = ? WHERE enrollee_id = ?",
      [newStatus, id]
    );

    return res.status(200).json({
      message: `Enrollee ${newStatus === "active" ? "activated" : "deactivated"} successfully`,
      newStatus,
    });
  } catch (error) {
    console.error("Error toggling enrollee status:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// ---------------------- Encounters ----------------------

router.post("/encounters", async (req, res) => {
  const pool = getDB();
  const conn = await pool.getConnection();
  try {
    const { enrolleeId, date, note, userId, email, benefits } = req.body;

    if (!enrolleeId || !Array.isArray(benefits) || benefits.length === 0) {
      conn.release();
      return res.status(400).json({ message: "Missing required fields." });
    }

    await conn.beginTransaction();

    const [[enrollee]] = await conn.query(
      `SELECT 
         e.id AS enrollee_db_id, 
         e.enrollee_id,
         e.start_date,
         COALESCE(e.end_date, DATE_ADD(e.start_date, INTERVAL 1 YEAR) - INTERVAL 1 DAY) AS end_date,
         e.status,
         p.id AS plan_id
       FROM enrollees e
       JOIN plans p ON p.id = e.plan_id
       WHERE e.enrollee_id = ?
       FOR UPDATE`,
      [enrolleeId]
    );
    if (!enrollee) throw new Error("Enrollee not found");

    if (String(enrollee.status).toLowerCase() !== "active") {
      await conn.rollback();
      conn.release();
      return res.status(422).json({
        message: "Enrollee is deactivated and not eligible for encounters.",
        code: "ENROLLEE_INACTIVE",
      });
    }

    const [[{ now: serverNow }]] = await conn.query(`SELECT NOW() AS now`);
    let effectiveDT = date || serverNow;
    if (!(effectiveDT instanceof Date)) effectiveDT = new Date(effectiveDT);
    const effectiveStr = effectiveDT.toISOString().slice(0, 19).replace("T", " ");

    const policyStartDate = new Date(enrollee.start_date);
    policyStartDate.setHours(0, 0, 0, 0);
    const policyEndDate = new Date(enrollee.end_date);
    policyEndDate.setHours(23, 59, 59, 999);

    if (!(effectiveDT >= policyStartDate && effectiveDT <= policyEndDate)) {
      await conn.rollback();
      conn.release();
      return res.status(409).json({ message: "No active coverage on the encounter date" });
    }

    let creatorUserId = userId ?? null;
    let userRow;
    if (creatorUserId) {
      const [[u]] = await conn.query(
        `SELECT id, facility_id FROM users WHERE id=? AND active=1`,
        [creatorUserId]
      );
      if (!u) {
        await conn.rollback(); conn.release();
        return res.status(404).json({ message: "User not found" });
      }
      userRow = u;
    } else {
      const [[u]] = await conn.query(
        `SELECT id, facility_id FROM users WHERE email=? AND active=1`,
        [String(email).trim().toLowerCase()]
      );
      if (!u) {
        await conn.rollback(); conn.release();
        return res.status(404).json({ message: "User not found" });
      }
      creatorUserId = u.id;
      userRow = u;
    }

    let facilityName = null;
    if (userRow.facility_id != null) {
      const [[f]] = await conn.query(
        `SELECT facility_name FROM facilities WHERE id=? AND active=1`,
        [userRow.facility_id]
      );
      facilityName = f ? f.facility_name : null;
    }

    const benefitIds = benefits.map((b) => b.benefit_id);
    if (!benefitIds.length) {
      await conn.rollback(); conn.release();
      return res.status(400).json({ message: "No benefits selected." });
    }
    const inPH = benefitIds.map(() => "?").join(",");

    const [limits] = await conn.query(
      `SELECT 
         pb.benefit_id, 
         pb.coverage_type, 
         pb.per_scope,
         pb.visit_limit, 
         pb.use_limit, 
         pb.amount_limit
       FROM plan_benefits pb
       WHERE pb.plan_id = ? AND pb.benefit_id IN (${inPH})`,
      [enrollee.plan_id, ...benefitIds]
    );

    const limitMap = new Map(limits.map((l) => [l.benefit_id, l]));
    const idsByScope = { per_annum: [], per_lifetime: [], per_day: [], per_encounter: [] };
    for (const l of limits) {
      (idsByScope[l.per_scope || "per_annum"] ?? idsByScope.per_annum).push(l.benefit_id);
    }

    const perDayStart = new Date(effectiveDT);
    perDayStart.setHours(0, 0, 0, 0);
    const perDayEnd = new Date(effectiveDT);
    perDayEnd.setHours(23, 59, 59, 999);

    async function usageFor(ids, startDT, endDT) {
      if (!ids.length) return [];
      const ph = ids.map(() => "?").join(",");
      const params = [enrollee.enrollee_db_id];
      let df = "";
      if (startDT && endDT) {
        df = " AND ec.encounter_dt >= ? AND ec.encounter_dt <= ? ";
        params.push(startDT, endDT);
      }
      params.push(...ids);
      const [rows] = await conn.query(
        `SELECT 
           eb.benefit_id,
           COUNT(eb.id)                       AS visits_used,
           COALESCE(SUM(eb.quantity),0)       AS uses_used,
           COALESCE(SUM(eb.amount_claimed),0) AS amount_used
         FROM encounter_benefits eb
         JOIN encounters ec ON ec.id = eb.encounter_id
         WHERE ec.enrollee_id = ? ${df}
           AND eb.benefit_id IN (${ph})
         GROUP BY eb.benefit_id`,
        params
      );
      return rows;
    }

    const usageMap = new Map();

    if (idsByScope.per_annum.length) {
      const rows = await usageFor(idsByScope.per_annum, policyStartDate, policyEndDate);
      rows.forEach((r) =>
        usageMap.set(r.benefit_id, {
          visits_used: +r.visits_used || 0,
          uses_used: +r.uses_used || 0,
          amount_used: +r.amount_used || 0,
        })
      );
    }
    if (idsByScope.per_lifetime.length) {
      const rows = await usageFor(idsByScope.per_lifetime, null, null);
      rows.forEach((r) =>
        usageMap.set(r.benefit_id, {
          visits_used: +r.visits_used || 0,
          uses_used: +r.uses_used || 0,
          amount_used: +r.amount_used || 0,
        })
      );
    }
    if (idsByScope.per_day.length) {
      const rows = await usageFor(idsByScope.per_day, perDayStart, perDayEnd);
      rows.forEach((r) =>
        usageMap.set(r.benefit_id, {
          visits_used: +r.visits_used || 0,
          uses_used: +r.uses_used || 0,
          amount_used: +r.amount_used || 0,
        })
      );
    }

    const errors = [];
    for (const item of benefits) {
      const lim = limitMap.get(item.benefit_id) || {};
      const scope = lim.per_scope || "per_annum";
      const cov = lim.coverage_type || "covered";
      const used = usageMap.get(item.benefit_id) || {
        visits_used: 0,
        uses_used: 0,
        amount_used: 0,
      };

      if (cov === "excluded") {
        errors.push({ benefit_id: item.benefit_id, code: "EXCLUDED" });
        continue;
      }

      const baseV = scope === "per_encounter" ? 0 : used.visits_used;
      const baseU = scope === "per_encounter" ? 0 : used.uses_used;
      const baseA = scope === "per_encounter" ? 0 : used.amount_used;

      const newV = baseV + 1;
      const newU = baseU + Number(item.quantity ?? 0);
      const newA = baseA + Number(item.amount ?? 0);

      if (cov === "limited_visits" && lim.visit_limit != null && newV > lim.visit_limit)
        errors.push({ benefit_id: item.benefit_id, code: "VISIT_LIMIT_EXCEEDED" });
      if (cov === "limited_uses" && lim.use_limit != null && newU > lim.use_limit)
        errors.push({ benefit_id: item.benefit_id, code: "USE_LIMIT_EXCEEDED" });
      if (cov === "limited_amount" && lim.amount_limit != null && newA > Number(lim.amount_limit))
        errors.push({ benefit_id: item.benefit_id, code: "AMOUNT_LIMIT_EXCEEDED" });
    }

    if (errors.length) {
      await conn.rollback();
      conn.release();
      return res.status(422).json({ message: "Limit(s) exceeded", errors });
    }

    const [encIns] = await conn.query(
      `INSERT INTO encounters (enrollee_id, user_id, encounter_dt, notes, facility)
       VALUES (?, ?, ?, ?, ?)`,
      [enrollee.enrollee_db_id, creatorUserId, effectiveStr, note ?? null, facilityName]
    );
    const encounterId = encIns.insertId;

    for (const item of benefits) {
      await conn.query(
        `INSERT INTO encounter_benefits (encounter_id, benefit_id, quantity, amount_claimed)
         VALUES (?, ?, ?, ?)`,
        [
          encounterId,
          item.benefit_id,
          item.quantity != null ? Number(item.quantity) : null,
          item.amount != null ? Number(item.amount) : null,
        ]
      );
    }

    await conn.commit();
    conn.release();
    return res.status(201).json({ id: encounterId, message: "Encounter recorded" });
  } catch (err) {
    console.error("create encounter error:", err);
    try { await conn.rollback(); } catch {}
    try { conn.release(); } catch {}
    return res.status(500).json({ message: "Server error" });
  }
});

router.get("/encounters/init/:enrolleeId", async (req, res) => {
  try {
    const { enrolleeId } = req.params;
    const db = getDB();

    const [[enrollee]] = await db.query(
      `SELECT e.enrollee_id, e.name, p.id AS plan_id, p.plan_name AS plan_name
       FROM enrollees e
       JOIN plans p ON p.id = e.plan_id
       WHERE e.enrollee_id = ?`,
      [enrolleeId]
    );
    if (!enrollee) return res.status(404).json({ message: "Enrollee not found" });

    const [catalog] = await db.query(
      `SELECT 
         pb.id   AS plan_benefit_id,
         b.id    AS benefit_id,
         b.name  AS benefit_name,
         bc.name AS category_name,
         pb.coverage_type,
         pb.per_scope,
         pb.visit_limit,
         pb.use_limit,
         pb.amount_limit
       FROM plan_benefits pb
       JOIN benefits b            ON b.id  = pb.benefit_id
       JOIN benefit_categories bc ON bc.id = b.category_id
       WHERE pb.plan_id = ?
       ORDER BY bc.sort, b.sort`,
      [enrollee.plan_id]
    );

    const grouped = catalog.reduce((acc, b) => {
      const item = {
        plan_benefit_id: b.plan_benefit_id,
        benefit_id: b.benefit_id,
        benefit_name: b.benefit_name,
        category: b.category_name,
        coverage_type: b.coverage_type,
        per_scope: b.per_scope,
        visit_limit: b.visit_limit,
        use_limit: b.use_limit,
        amount_limit: b.amount_limit,
      };
      (acc[item.category] ||= []).push(item);
      return acc;
    }, {});

    res.json({ enrollee, benefits: grouped });
  } catch (err) {
    console.error("encounter init error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

router.get("/encounters", async (req, res) => {
  try {
    const db = getDB();

    const {
      page = 1,
      limit = 10,
      date = "",
      enrollee_id = "",
      username = "",
      start_date = "",
      end_date = "",
    } = req.query;

    const p = Math.max(1, parseInt(page, 10) || 1);
    const l = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const offset = (p - 1) * l;

    const where = [];
    const params = [];

    if (enrollee_id) {
      where.push(`e.enrollee_id LIKE ?`);
      params.push(`%${enrollee_id}%`);
    }
    if (username) {
      where.push(`(u.name LIKE ? OR u.email LIKE ?)`);
      params.push(`%${username}%`, `%${username}%`);
    }
    if (date) {
      where.push(`DATE(ec.encounter_dt) = ?`);
      params.push(date);
    }
    if (start_date) {
      where.push(`ec.encounter_dt >= ?`);
      params.push(`${start_date} 00:00:00`);
    }
    if (end_date) {
      where.push(`ec.encounter_dt <= ?`);
      params.push(`${end_date} 23:59:59`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [[countRow]] = await db.query(
      `
      SELECT COUNT(*) AS total
      FROM encounters ec
      JOIN enrollees e ON e.id = ec.enrollee_id
      JOIN users u     ON u.id = ec.user_id
      JOIN plans p     ON p.id = e.plan_id
      ${whereSql}
      `,
      params
    );
    const total = Number(countRow?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / l));

    const [rows] = await db.query(
      `
      SELECT
        ec.id AS encounter_id,
        DATE_FORMAT(ec.encounter_dt, '%Y-%m-%d %H:%i') AS encounter_dt,
        e.enrollee_id,
        e.name AS enrollee_name,
        p.plan_name AS plan,
        u.name AS user_name,
        ec.facility,
        ec.notes,
        GROUP_CONCAT(b.name ORDER BY b.name SEPARATOR ', ') AS benefits
      FROM encounters ec
      JOIN enrollees e       ON e.id  = ec.enrollee_id
      JOIN plans p           ON p.id  = e.plan_id
      JOIN users u           ON u.id  = ec.user_id
      LEFT JOIN encounter_benefits eb ON eb.encounter_id = ec.id
      LEFT JOIN benefits b           ON b.id = eb.benefit_id
      ${whereSql}
      GROUP BY ec.id
      ORDER BY ec.encounter_dt DESC
      LIMIT ? OFFSET ?
      `,
      [...params, l, offset]
    );

    res.json({
      data: rows,
      page: p,
      pageSize: l,
      total,
      totalPages,
    });
  } catch (err) {
    console.error("Error fetching encounters:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------------------- Eligibility ----------------------

router.get("/eligibility/:enrolleeId", async (req, res) => {
  try {
    const { enrolleeId } = req.params;
    const db = getDB();

    const [[enrollee]] = await db.query(
      `SELECT 
         e.id AS enrollee_db_id,
         e.enrollee_id,
         e.name,
         e.email,
         e.phone_number,
         e.gender,
         e.company_name,
         e.address,
         e.start_date,
         COALESCE(e.end_date, DATE_ADD(e.start_date, INTERVAL 1 YEAR) - INTERVAL 1 DAY) AS end_date,
         e.status,
         p.id AS plan_id,
         p.plan_name AS plan
       FROM enrollees e
       JOIN plans p ON p.id = e.plan_id
       WHERE e.enrollee_id = ?`,
      [enrolleeId]
    );
    if (!enrollee) return res.status(404).json({ message: "Enrollee not found" });

    if (String(enrollee.status).toLowerCase() !== "active") {
      return res.json({
        eligible: false,
        reason: "inactive",
        enrollee: {
          enrollee_id: enrollee.enrollee_id,
          name: enrollee.name,
          plan: enrollee.plan,
          status: enrollee.status,
        },
      });
    }

    const policyStartDate = new Date(enrollee.start_date);
    policyStartDate.setHours(0, 0, 0, 0);
    const policyEndDate = new Date(enrollee.end_date);
    policyEndDate.setHours(23, 59, 59, 999);

    const now = new Date();
    const coveredNow = now >= policyStartDate && now <= policyEndDate;
    if (!coveredNow) {
      return res.json({
        eligible: false,
        reason: "no_active_coverage",
        enrollee: {
          enrollee_id: enrollee.enrollee_id,
          name: enrollee.name,
          plan: enrollee.plan,
        },
        policy_window: {
          start: policyStartDate.toISOString().slice(0,19).replace("T"," "),
          end:   policyEndDate.toISOString().slice(0,19).replace("T"," "),
        },
      });
    }

    const [planBenefits] = await db.query(
      `SELECT 
         pb.id   AS plan_benefit_id,
         b.id    AS benefit_id,
         b.name  AS benefit_name,
         bc.name AS category_name,
         pb.coverage_type,
         pb.per_scope,
         pb.visit_limit,
         pb.use_limit,
         pb.amount_limit
       FROM plan_benefits pb
       JOIN benefits b            ON b.id  = pb.benefit_id
       JOIN benefit_categories bc ON bc.id = b.category_id
       WHERE pb.plan_id = ?
       ORDER BY bc.sort, b.sort`,
      [enrollee.plan_id]
    );

    const idsByScope = { per_annum: [], per_lifetime: [], per_day: [], per_encounter: [] };
    for (const b of planBenefits) {
      (idsByScope[b.per_scope || "per_annum"] ?? idsByScope.per_annum).push(b.benefit_id);
    }

    async function usageFor(ids, startDT, endDT) {
      if (!ids.length) return [];
      const ph = ids.map(() => "?").join(",");
      const params = [enrollee.enrollee_db_id];
      let dateFilter = "";
      if (startDT && endDT) {
        dateFilter = " AND ec.encounter_dt >= ? AND ec.encounter_dt <= ? ";
        params.push(startDT, endDT);
      }
      params.push(...ids);

      const [rows] = await db.query(
        `SELECT 
           eb.benefit_id,
           COUNT(eb.id)                       AS visits_used,
           COALESCE(SUM(eb.quantity), 0)      AS uses_used,
           COALESCE(SUM(eb.amount_claimed),0) AS amount_used
         FROM encounter_benefits eb
         JOIN encounters ec ON ec.id = eb.encounter_id
         WHERE ec.enrollee_id = ? ${dateFilter}
           AND eb.benefit_id IN (${ph})
         GROUP BY eb.benefit_id`,
        params
      );
      return rows;
    }

    const usageMap = new Map();

    if (idsByScope.per_annum.length) {
      const r = await usageFor(idsByScope.per_annum, policyStartDate, policyEndDate);
      r.forEach((u) =>
        usageMap.set(u.benefit_id, {
          visits_used: Number(u.visits_used || 0),
          uses_used: Number(u.uses_used || 0),
          amount_used: Number(u.amount_used || 0),
        })
      );
    }
    if (idsByScope.per_lifetime.length) {
      const r = await usageFor(idsByScope.per_lifetime, null, null);
      r.forEach((u) =>
        usageMap.set(u.benefit_id, {
          visits_used: Number(u.visits_used || 0),
          uses_used: Number(u.uses_used || 0),
          amount_used: Number(u.amount_used || 0),
        })
      );
    }
    if (idsByScope.per_day.length) {
      const [[{ today }]] = await db.query(`SELECT CURRENT_DATE() AS today`);
      const r = await usageFor(
        idsByScope.per_day,
        new Date(`${today} 00:00:00`),
        new Date(`${today} 23:59:59`)
      );
      r.forEach((u) =>
        usageMap.set(u.benefit_id, {
          visits_used: Number(u.visits_used || 0),
          uses_used: Number(u.uses_used || 0),
          amount_used: Number(u.amount_used || 0),
        })
      );
    }

    const benefits = planBenefits.map((b) => {
      const u = usageMap.get(b.benefit_id) || {
        visits_used: 0,
        uses_used: 0,
        amount_used: 0,
      };
      const visit_limit  = b.visit_limit  != null ? Number(b.visit_limit)  : null;
      const use_limit    = b.use_limit    != null ? Number(b.use_limit)    : null;
      const amount_limit = b.amount_limit != null ? Number(b.amount_limit) : null;

      const visits_left = visit_limit  != null ? Math.max(0, visit_limit  - u.visits_used) : null;
      const uses_left   = use_limit    != null ? Math.max(0, use_limit    - u.uses_used)   : null;
      const amount_left = amount_limit != null ? Math.max(0, amount_limit - u.amount_used) : null;

      return {
        plan_benefit_id: b.plan_benefit_id,
        benefit_id:      b.benefit_id,
        benefit_name:    b.benefit_name,
        category:        b.category_name,
        coverage_type:   b.coverage_type,
        per_scope:       b.per_scope,
        visit_limit,
        visits_used:     u.visits_used,
        visits_left,
        use_limit,
        uses_used:       u.uses_used,
        uses_left,
        amount_limit,
        amount_used:     u.amount_used,
        amount_left,
      };
    });

    const grouped = benefits.reduce((acc, item) => {
      (acc[item.category] ||= []).push(item);
      return acc;
    }, {});

    return res.json({
      eligible: true,
      reason: null,
      enrollee: {
        enrollee_id: enrollee.enrollee_id,
        name: enrollee.name,
        email: enrollee.email,
        phone_number: enrollee.phone_number,
        gender: enrollee.gender,
        company_name: enrollee.company_name,
        address: enrollee.address,
        plan: enrollee.plan,
      },
      benefits: grouped,
      policy_window: {
        start: policyStartDate.toISOString().slice(0,19).replace("T"," "),
        end:   policyEndDate.toISOString().slice(0,19).replace("T"," "),
      },
    });
  } catch (err) {
    console.error("eligibility error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

// ---------------------- “My …” widgets ----------------------

router.get("/encounters/my", requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const userId = req.auth?.uid;
    if (!userId) return res.status(401).json({ message: "Not authenticated" });

    const range = (req.query.date_range || "last7").toLowerCase();
    let startFilterSql;
    if (range === "today") {
      const [[{ today }]] = await db.query(`SELECT DATE(NOW()) AS today`);
      startFilterSql = `${today} 00:00:00`;
    } else if (range === "last30") {
      const [[{ start }]] = await db.query(`SELECT DATE_SUB(NOW(), INTERVAL 30 DAY) AS start`);
      startFilterSql = start;
    } else {
      const [[{ start }]] = await db.query(`SELECT DATE_SUB(NOW(), INTERVAL 7 DAY) AS start`);
      startFilterSql = start;
    }

    const [rows] = await db.query(
      `
      SELECT 
        ec.id AS encounter_id,
        e.name AS enrollee_name,
        COALESCE(GROUP_CONCAT(b.name ORDER BY b.name SEPARATOR ', '), '—') AS service,
        ec.encounter_dt AS created_at
      FROM encounters ec
      JOIN enrollees e              ON e.id = ec.enrollee_id
      LEFT JOIN encounter_benefits eb ON eb.encounter_id = ec.id
      LEFT JOIN benefits b          ON b.id = eb.benefit_id
      WHERE ec.user_id = ?
        AND ec.encounter_dt >= ?
      GROUP BY ec.id, e.name, ec.encounter_dt
      ORDER BY ec.encounter_dt DESC
      LIMIT 200
      `,
      [userId, startFilterSql]
    );

    res.json(rows);
  } catch (err) {
    console.error("my encounters error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

router.get("/enrollees/my", requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const userId = req.auth?.uid;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const range = (req.query.date_range || "last7").toLowerCase();
    let startFilter;
    if (range === "today") {
      const [[{ today }]] = await db.query(`SELECT DATE(NOW()) AS today`);
      startFilter = `${today} 00:00:00`;
    } else if (range === "last30") {
      const [[{ start }]] = await db.query(`SELECT DATE_SUB(NOW(), INTERVAL 30 DAY) AS start`);
      startFilter = start;
    } else {
      const [[{ start }]] = await db.query(`SELECT DATE_SUB(NOW(), INTERVAL 7 DAY) AS start`);
      startFilter = start;
    }

    const [rows] = await db.query(
      `
      SELECT
        e.enrollee_id,
        e.name,
        p.plan_name,
        e.created_at
      FROM enrollees e
      JOIN plans p ON p.id = e.plan_id
      WHERE e.created_by = ?
        AND e.created_at >= ?
      ORDER BY e.created_at DESC
      LIMIT 500
      `,
      [userId, startFilter]
    );

    res.json(rows);
  } catch (err) {
    console.error("my enrollees error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

// ---------------------- Dashboard ----------------------

router.get("/dashboard/total-enrollees", async (_req, res) => {
  try {
    const db = getDB();
    const [[row]] = await db.query("SELECT COUNT(*) AS total FROM enrollees");
    res.json({ total: Number(row.total || 0) });
  } catch (err) {
    console.error("total-enrollees:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/dashboard/total-users", async (_req, res) => {
  try {
    const db = getDB();
    const [[row]] = await db.query("SELECT COUNT(*) AS total FROM users");
    res.json({ total: Number(row.total || 0) });
  } catch (err) {
    console.error("total-users:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/dashboard/recent-enrollees", async (_req, res) => {
  try {
    const db = getDB();
    const [rows] = await db.query(
      `SELECT e.enrollee_id, e.name, e.created_at, p.plan_name
       FROM enrollees e
       JOIN plans p ON p.id = e.plan_id
       ORDER BY e.created_at DESC
       LIMIT 8`
    );
    res.json(rows);
  } catch (err) {
    console.error("recent-enrollees:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/dashboard/recent-encounters", async (_req, res) => {
  try {
    const db = getDB();
    const [rows] = await db.query(
      `SELECT 
         e.enrollee_id,
         e.name AS enrollee_name,
         u.name AS user_name,
         ec.facility,
         DATE_FORMAT(ec.encounter_dt, '%Y-%m-%d %H:%i') AS occurred_at
       FROM encounters ec
       JOIN enrollees e ON e.id = ec.enrollee_id
       JOIN users u     ON u.id = ec.user_id
       ORDER BY ec.encounter_dt DESC
       LIMIT 8`
    );
    res.json(rows);
  } catch (err) {
    console.error("recent-encounters:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/dashboard/weekly-stats", async (req, res) => {
  try {
    const db = getDB();
    const range = req.query.range === "last30" ? 30 : 7;
    const days = range - 1;

    const [enrolleeStats] = await db.query(
      `SELECT DATE(created_at) AS date, COUNT(*) AS count
       FROM enrollees
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      [days]
    );

    const [encounterStats] = await db.query(
      `SELECT DATE(encounter_dt) AS date, COUNT(*) AS count
       FROM encounters
       WHERE encounter_dt >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(encounter_dt)
       ORDER BY date ASC`,
      [days]
    );

    res.json({ enrolleeStats, encounterStats });
  } catch (err) {
    console.error("weekly-stats:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------------------- Settings ----------------------

router.post("/settings/account", async (req, res) => {
  const { name, email, password } = req.body;
  const userId = req.auth?.uid || 1; // replace with real auth

  if (!name || !email) {
    return res.status(400).json({ error: "Name and email are required" });
  }

  try {
    const db = getDB();

    const updates = ["name = ?", "email = ?"];
    const params = [name, String(email).trim().toLowerCase()];

    if (password && password.trim() !== "") {
      const hashedPassword = await bcrypt.hash(password, 10);
      updates.push("password_hash = ?");
      params.push(hashedPassword);
    }

    params.push(userId);
    await db.query(
      `UPDATE users SET ${updates.join(", ")}, updated_at = NOW() WHERE id = ?`,
      params
    );

    res.json({ message: "Account updated successfully" });
  } catch (err) {
    console.error("❌ Error updating account:", err);
    res.status(500).json({ error: "Failed to update account" });
  }
});

router.post("/settings/preferences", async (req, res) => {
  const { maintenanceMode, defaultFilter } = req.body;
  try {
    const db = getDB();

    await db.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        setting_key VARCHAR(255) PRIMARY KEY,
        setting_value TEXT
      )
    `);

    const settings = [
      ["maintenanceMode", maintenanceMode ? "true" : "false"],
      ["defaultFilter", defaultFilter || "last7"],
    ];

    for (const [key, value] of settings) {
      await db.query(
        `REPLACE INTO system_settings (setting_key, setting_value) VALUES (?, ?)`,
        [key, value]
      );
    }

    res.json({ message: "Preferences saved successfully" });
  } catch (err) {
    console.error("❌ Error saving preferences:", err);
    res.status(500).json({ error: "Failed to save preferences" });
  }
});

router.get("/settings/preferences", async (_req, res) => {
  try {
    const db = getDB();

    await db.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        setting_key VARCHAR(255) PRIMARY KEY,
        setting_value TEXT
      )
    `);

    const [rows] = await db.query(`SELECT * FROM system_settings`);
    const preferences = {};
    rows.forEach(({ setting_key, setting_value }) => {
      preferences[setting_key] = setting_value;
    });

    res.json(preferences);
  } catch (err) {
    console.error("❌ Error fetching preferences:", err);
    res.status(500).json({ error: "Failed to fetch preferences" });
  }
});

export default router;
