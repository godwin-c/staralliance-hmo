import express from "express";
import { connectToDB } from "../lib/db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import verifyRole from "../middleware/verifyRole.js";
import { requireAuth } from "../middleware/requireAuth.js";

import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

import { Parser } from "json2csv";

const router = express.Router();

// Resolve __dirname manually in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

router.post("/register", verifyRole("admin"), async (req, res) => {
  const { name, email, password } = req.body;
  console.log(name);
  try {
    const db = await connectToDB();
    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);

    if (rows.length > 0) {
      return res.status(409).json({ message: "user already existing" });
    }

    const hashedPWD = await bcrypt.hash(password, 10);

    await db.query(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
      [name, email, hashedPWD]
    );

    return res.status(201).json({ message: "User Created Successfuly" });
  } catch (error) {
    res.status(500).json(error);
  }
});

// routes/authRoute.js (login unchanged)
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const db = await connectToDB();

    const [[user]] = await db.query(
      `SELECT u.id, u.name, u.email, u.role, u.password_hash, f.facility_name
       FROM users u
       LEFT JOIN facilities f ON f.id = u.facility_id
       WHERE u.email = ? AND u.active = 1`,
      [email]
    );
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });

    const jwtPayload = { uid: user.id, role: user.role };
    const token = jwt.sign(jwtPayload, process.env.JWT_SECRET, { expiresIn: "20m" });
    const isProd = process.env.NODE_ENV === "production";

    res.cookie("access_token", token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
      maxAge: 20 * 60 * 1000,
    });

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        facility_name: user.facility_name || null,
      },
      token, // <— add this
      mustChangePassword: false,
    });
  } catch (err) {
    console.error("login error:", err);
    res.status(500).json({ message: "Server error" });
  }
});


// logout route
// router.post("/logout", (req, res) => {
//   res.clearCookie("access_token", { path: "/" });
//   res.json({ ok: true });
// });
// routes/authRoute.js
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


// auth middleware
// function requireAuth(req, res, next) {
//   const token = req.cookies?.access_token;
//   if (!token) return res.status(401).json({ message: "Unauthorized" });
//   try {
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     req.user = { id: decoded.uid, role: decoded.role };
//     return next();
//   } catch {
//     return res.status(401).json({ message: "Unauthorized" });
//   }
// }

// optional: profile
router.get("/me", requireAuth, async (req, res) => {
  const db = await connectToDB();
  const [[u]] = await db.query(
    `SELECT u.id, u.name, u.email, u.role, f.facility_name
     FROM users u LEFT JOIN facilities f ON f.id = u.facility_id
     WHERE u.id = ?`,
    [req.user.id]
  );
  res.json({ user: u });
});


const verifyToken = async (req, res, next) => {
  try {
    console.log("Headers received: ", req.headers);

    // Correct header key access
    const authHeader = req.headers["authorization"]; // Note: 'authorization' is lowercase here
    if (!authHeader) {
      return res
        .status(403)
        .json({ message: "Authorization header is missing" });
    }

    const token = authHeader.split(" ")[1]; // Extract token after 'Bearer'
    if (!token) {
      return res.status(403).json({ message: "Token is missing" });
    }

    const decoded = jwt.verify(token, process.env.JWT_KEY);
    req.userId = decoded.id; // Attach decoded user ID to the request object
    next();
  } catch (error) {
    console.error("Token verification error: ", error);
    return res.status(500).json({ message: "Server Error" });
  }
};

router.get("/home", verifyToken, async (req, res) => {
  try {
    // console.log("About to connect to DB 2")
    const db = await connectToDB();
    // console.log("About to querry DB 2")
    const [rows] = await db.query("SELECT * FROM users WHERE id = ? ", [
      req.userId,
    ]);

    // console.log("About to compare 2")
    if (rows.length === 0) {
      return res.status(404).json({ message: "user not found" });
    }

    // console.log("About to return 2")
    return res.status(201).json({ user: rows[0] });
  } catch (error) {
    return res.status(500).json({ message: "Server Error" });
  }
});

// Define the enrolleeIds function
// const enrolleeIdsfetch = async (req, res) => {

// };

router.get("/enrolleeIdsfetch", async (req, res) => {
  try {
    // Get database connection
    const db = await connectToDB();

    // Query the enrollees table to get all enrollee_id records
    const [rows] = await db.query("SELECT enrollee_id FROM enrollees");

    // If no records found, return an empty array
    if (rows.length === 0) {
      return res.status(200).json({ enrolleeIds: [] });
    }

    // Extract enrollee_id from each record
    const enrolleeIds = rows.map((row) => row.enrollee_id);

    // Return the extracted enrollee_ids
    return res.status(200).json({ enrolleeIds });
  } catch (error) {
    console.error("Error fetching enrollee IDs: ", error);
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
});

// router.post("/enrol", async (req, res) => {
//   try {
//     console.log("Entered /enrol 1");
//     const {
//       enrolleeId,
//       name,
//       email,
//       phoneNumber,
//       gender,
//       companyName,
//       address,
//       plan,
//     } = req.body;

//     console.log("validate fields 1 : " + enrolleeId);
//     // Validate input fields
//     if (
//       !enrolleeId ||
//       !name ||
//       !email ||
//       !phoneNumber ||
//       !gender ||
//       !companyName ||
//       !address ||
//       !plan
//     ) {
//       return res.status(400).json({ message: "All fields are required" });
//     }

//     console.log("connect to DB enrollee 1");
//     const db = await connectToDB();

//     console.log("vaidate enrollee ID enrollee 1");
//     // Check if enrollee already exists based on enrollee ID, email, or phone number
//     const [existingEnrollee] = await db.query(
//       "SELECT * FROM enrollees WHERE enrollee_id = ? OR email = ? OR phone_number = ?",
//       [enrolleeId, email, phoneNumber]
//     );

//     console.log("check eisting ID enrollee 1");
//     if (existingEnrollee.length > 0) {
//       return res
//         .status(409)
//         .json({ message: "Enrollee already exists or ID is not unique" });
//     }

//     console.log("insert data to DB enrollee 1");
//     // Insert enrollee into the database
//     const query = `
//             INSERT INTO enrollees (enrollee_id, name, email, phone_number, gender, company_name, address, plan)
//             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
//         `;
//     // console.log("nsert data to DB enrollee 2")
//     await db.query(query, [
//       enrolleeId,
//       name,
//       email,
//       phoneNumber,
//       gender,
//       companyName,
//       address,
//       plan,
//     ]);

//     // console.log("return to home enrollee 1")
//     return res.status(201).json({
//       message: "Enrollee successfully added",
//     });
//   } catch (error) {
//     console.error(error);
//     return res.status(500).json({ message: "Server Error" });
//   }
// });

// routes/authRoute.js
//import { requireAuth } from "../middleware/requireAuth.js";

// ...S

// routes/authRoute.js (refresh)
router.post("/refresh", async (req, res) => {
  const token = req.cookies?.refresh_token;
  if (!token) return res.status(401).json({ message: "No refresh token" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.token_use !== "refresh") throw new Error("bad token");
    const accessToken = jwt.sign({ uid: payload.uid, role: payload.role }, process.env.JWT_SECRET, { expiresIn: "15m" });
    res.json({ accessToken });
  } catch {
    res.status(401).json({ message: "Invalid refresh token" });
  }
});

// ⬇️ add requireAuth as the 2nd arg
router.post("/enrol", requireAuth, async (req, res) => {
  try {
    const {
      enrolleeId,
      name,
      email,
      phoneNumber,
      gender,
      companyName,
      address,
      plan,
      startDate, // YYYY-MM-DD
    } = req.body;

    if (!enrolleeId || !name || !email || !phoneNumber || !gender || !companyName || !address || !plan || !startDate) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // ✅ THIS is how you get the logged-in user id
    const createdBy = req.auth?.uid;
    if (!createdBy) {
      // Shouldn’t happen since requireAuth guards the route, but belt & suspenders
      return res.status(401).json({ message: "Unauthorized" });
    }

    // compute end_date on server
    const start = new Date(`${startDate}T00:00:00Z`);
    if (isNaN(start.getTime())) {
      return res.status(400).json({ message: "Invalid start date" });
    }
    const end = new Date(start);
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    // end.setUTCDate(end.getUTCDate() - 1); // if you want an inclusive year

    const pad = (n) => String(n).padStart(2, "0");
    const endDate = `${end.getUTCFullYear()}-${pad(end.getUTCMonth() + 1)}-${pad(end.getUTCDate())}`;

    const db = await connectToDB();

    // duplicates
    const [existing] = await db.query(
      "SELECT 1 FROM enrollees WHERE enrollee_id = ? OR email = ? OR phone_number = ?",
      [enrolleeId, email, phoneNumber]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: "An enrollee with this ID, email, or phone number already exists" });
    }

    // plan lookup
    const [planRow] = await db.query("SELECT id FROM plans WHERE plan_name = ?", [plan]);
    if (planRow.length === 0) {
      return res.status(400).json({ message: "Invalid plan selected" });
    }
    const planId = planRow[0].id;

    // ✅ insert with created_by
    await db.query(
      `INSERT INTO enrollees
       (enrollee_id, name, email, phone_number, gender, company_name, address, plan_id, start_date, end_date, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
      `,
      [enrolleeId, name, email, phoneNumber, gender, companyName, address, planId, startDate, endDate, createdBy]
    );

    res.status(201).json({
      message: "Enrollee successfully registered",
      enrolleeId,
      startDate,
      endDate,
      created_by: createdBy,
    });
  } catch (error) {
    console.error("Error in /auth/enrol:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /plans
router.get("/plans", async (req, res) => {
  try {
    const db = await connectToDB();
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

// POST /plans
router.post("/plans", async (req, res) => {
  try {
    const db = await connectToDB();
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

    // Ensure unique code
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

// PUT /plans/:id
router.put("/plans/:id", async (req, res) => {
  try {
    const db = await connectToDB();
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

    // Ensure unique code (excluding current plan)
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


// router.get("/fetchEnrolleeByID/:id", async (req, res) => {
//   try {
//     const { id } = req.params; // Extract the ID from the URL params
//     console.log("ID to Search : " + id);

//     if (!id) {
//       return res.status(400).json({ message: "Enrollee ID is required" });
//     }

//     const db = await connectToDB(); // Establish database connection

//     // Query the database to fetch enrollee details by ID
//     const [enrollee] = await db.query(
//       "SELECT * FROM enrollees WHERE enrollee_id = ?",
//       [id]
//     );

//     // Check if the enrollee exists
//     if (!enrollee || enrollee.length === 0) {
//       return res.status(404).json({ message: "Enrollee not found" });
//     }

//     // Return the fetched enrollee details
//     console.log("Enrollee " + enrollee[0]);
//     return res.status(200).json(enrollee[0]);
//   } catch (error) {
//     console.error("Error fetching enrollee by ID: ", error);
//     return res.status(500).json({ message: "Server error" });
//   }
// });

// GET /reports/enrollees
router.get("/reports/enrollees", async (req, res) => {
  try {
    const db = await connectToDB();

    const {
      search = "",
      family_name = "",     // maps to name LIKE
      company_name = "",
      plan = "",
      status = "",
      start_date = "",
      end_date = "",
    } = req.query;

    const where = [];
    const params = [];

    // name / family_name / global search
    if (family_name) {
      where.push(`e.name LIKE ?`);
      params.push(`%${family_name}%`);
    }
    if (search) {
      where.push(`(e.name LIKE ? OR e.email LIKE ? OR e.company_name LIKE ?)`);
      const kw = `%${search}%`;
      params.push(kw, kw, kw);
    }

    if (company_name) {
      where.push(`e.company_name LIKE ?`);
      params.push(`%${company_name}%`);
    }

    if (plan) {
      // plan text match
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

    // NOTE: select only what the UI table needs; include created_at for date filters/exports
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
      `
      , params
    );

    res.json(rows);
  } catch (error) {
    console.error("Error fetching enrollees report:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /reports/encounters
// Filters: date (YYYY-MM-DD), enrollee_id, username (matches user name or email),
//          start_date, end_date (YYYY-MM-DD)
router.get("/reports/encounters", async (req, res) => {
  try {
    const db = await connectToDB();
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
      // match by user's display name OR email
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

// (Optional) Backward-compatible alias for your old route name:
// router.get("/fetchAllEnrollees", async (req, res) => {
//   // simply delegate to the new endpoint (share same logic)
//   req.url = req.url.replace("/fetchAllEnrollees", "/reports/enrollees");
//   router.handle(req, res);
// });

// GET /fetchAllEnrollees
router.get("/fetchAllEnrollees", async (req, res) => {
  try {
    const db = await connectToDB();

    // pagination (guarded)
    const page  = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    // filters
    const search = (req.query.search || "").trim();
    const status = (req.query.status || "").trim();     // optional: 'active' | 'inactive'
    const plan   = (req.query.plan || "").trim();       // optional: plan name contains

    // build WHERE
    const where = [];
    const params = [];

    if (search) {
      const kw = `%${search}%`;
      // include enrollee_id as well (useful in UI)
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
      // filter by plan name (partial)
      where.push(`p.plan_name LIKE ?`);
      params.push(`%${plan}%`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    // data query — return only columns your UI needs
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

    // count query — mirrors filters but only counts
    const countSql = `
      SELECT COUNT(*) AS total
      FROM enrollees e
      JOIN plans p ON p.id = e.plan_id
      ${whereSql}
    `;

    // run queries
    const dataParams  = [...params, limit, offset];
    const [rows]      = await db.query(dataSql, dataParams);
    const [countRows] = await db.query(countSql, params);

    const total = Number(countRows?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      enrollees: Array.isArray(rows) ? rows : [],
      page,
      totalPages,
      total,
    });
  } catch (error) {
    console.error("Error fetching enrollees:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// routes/authRoute.js
router.get("/fetchEnrolleeByID/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "Enrollee ID is required" });
    }

    const db = await connectToDB();

    // 1. Fetch enrollee with plan info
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

    if (enrolleeRows.length === 0) {
      return res.status(404).json({ message: "Enrollee not found" });
    }

    const enrollee = enrolleeRows[0];

    // 2. Fetch plan benefits with limits
    const [benefits] = await db.query(
      `
      SELECT b.id AS benefit_id, b.name AS benefit_name, pb.visit_limit
      FROM plan_benefits pb
      JOIN benefits b ON pb.benefit_id = b.id
      WHERE pb.plan_id = ?
      `,
      [enrollee.plan_id]
    );

    // 3. Fetch past encounters for enrollee
    const [encounters] = await db.query(
      `SELECT en.encounter_dt, en.notes,
       GROUP_CONCAT(b.name) AS benefits_used
      FROM encounters en
      LEFT JOIN encounter_benefits eb ON en.id = eb.encounter_id
      LEFT JOIN benefits b ON eb.benefit_id = b.id
      WHERE en.enrollee_id = ?
      GROUP BY en.id
      ORDER BY en.encounter_dt DESC`,[id]
    );

    // Response
    return res.status(200).json({
      enrollee: {
        ...enrollee,
        plan: enrollee.plan_name,
        benefits,
      },
      encounters,
    });
  } catch (error) {
    console.error("Error fetching enrollee by ID: ", error);
    return res.status(500).json({ message: "Server error" });
  }
});




// Update Enrollee by ID
router.put("/updateEnrollee/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, phone_number, company_name } = req.body;

    if (!name || !email || !phone_number || !company_name) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const db = await connectToDB();

    const [result] = await db.query(
      `UPDATE enrollees
       SET name = ?, email = ?, phone_number = ?, company_name = ?
       WHERE enrollee_id = ?`,
      [name, email, phone_number, company_name, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Enrollee not found" });
    }

    return res.status(200).json({ message: "Enrollee updated successfully" });
  } catch (error) {
    console.error("Error updating enrollee:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// Delete Enrollee
router.delete("/deleteEnrollee/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const db = await connectToDB();

    const [result] = await db.query(
      "DELETE FROM enrollees WHERE enrollee_id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Enrollee not found" });
    }

    return res.status(200).json({ message: "Enrollee deleted successfully" });
  } catch (error) {
    console.error("Error deleting enrollee:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// Toggle Enrollee Status (active <-> inactive)
router.patch("/toggleEnrolleeStatus/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const db = await connectToDB();

    // Fetch current status
    const [rows] = await db.query(
      "SELECT status FROM enrollees WHERE enrollee_id = ?",
      [id]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ message: "Enrollee not found" });
    }

    const currentStatus = rows[0].status;
    const newStatus = currentStatus === "active" ? "inactive" : "active";

    const [updateResult] = await db.query(
      "UPDATE enrollees SET status = ? WHERE enrollee_id = ?",
      [newStatus, id]
    );

    return res.status(200).json({
      message: `Enrollee ${
        newStatus === "active" ? "activated" : "deactivated"
      } successfully`,
      newStatus,
    });
  } catch (error) {
    console.error("Error toggling enrollee status:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

router.post("/uploadEncounter", async (req, res) => {
  try {
    const { enrolleeId, selectedBenefits, date, note, enrolleePlan, username } =
      req.body;

    // Validate the required fields
    if (
      !enrolleeId ||
      !selectedBenefits ||
      !date ||
      !enrolleePlan ||
      !username
    ) {
      return res.status(400).json({ message: "All fields are required." });
    }

    const db = await connectToDB();

    // Insert the encounter into the database
    const insertQuery = `
      INSERT INTO encounter (enrollee_id, benefits, date_visited, note, plan, username)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    await db.query(insertQuery, [
      enrolleeId,
      JSON.stringify(selectedBenefits),
      date,
      note,
      enrolleePlan,
      username,
    ]);

    return res
      .status(201)
      .json({ message: "Encounter uploaded successfully." });
  } catch (error) {
    console.error("Error uploading encounter: ", error);
    return res.status(500).json({ message: "Server error." });
  }
});

router.get("/fetchVisitsByID/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("ID to Search:", id);

    if (!id) {
      return res.status(400).json({ message: "Enrollee ID is required" });
    }

    const db = await connectToDB();

    // Query the database to fetch hospital visits by enrollee ID
    const [visits] = await db.query(
      "SELECT enrollee_id, note, benefits, date_visited FROM encounter WHERE enrollee_id = ?",
      [id]
    );

    if (!visits || visits.length === 0) {
      return res
        .status(404)
        .json({ message: "No hospital visits found for this enrollee" });
    }

    // Parse benefits from string to array
    const parsedVisits = visits.map((visit) => ({
      ...visit,
      benefits: JSON.parse(visit.benefits), // Parse the JSON string
    }));

    console.log("Hospital Visits:", parsedVisits);
    return res.status(200).json(parsedVisits);
  } catch (error) {
    console.error("Error fetching hospital visits by ID:", error);
    return res.status(500).json({ message: "Server error" });
  }
});



router.get("/admin/dashboard", verifyRole("admin"), (req, res) => {
  res.json({ message: "Welcome to the Admin Dashboard!" });
});

// router.get("/users", async (req, res) => {
//   try {
//     const [users] = await db.execute("SELECT id, name, email, role FROM users");
//     res.json(users);
//   } catch (err) {
//     res.status(500).json({ error: "Failed to fetch users" });
//   }
// });

// router.get("/users", async (req, res) => {
//   try {
//     const db = await connectToDB(); // ✅ You need to connect to DB first

//     const [users] = await db.execute("SELECT id, name, email, role FROM users");
//     res.json(users);
//   } catch (err) {
//     console.error("❌ Error fetching users:", err.message);
//     res.status(500).json({ error: "Failed to fetch users" });
//   }
// });

// CREATE user
// CREATE user
router.post("/users", async (req, res) => {
  try {
    const db = await connectToDB();
    const { name, email, role, password, facility_id } = req.body;

    if (!name?.trim() || !email?.trim() || !role?.trim()) {
      return res.status(400).json({ message: "Name, email and role are required." });
    }

    // unique email check
    const [exists] = await db.query("SELECT id FROM users WHERE email = ?", [email.trim().toLowerCase()]);
    if (exists.length) {
      return res.status(409).json({ message: "Email already exists." });
    }

    // password: use provided or generate a temp one
    const rawPwd = (password && String(password)) || Math.random().toString(36).slice(-10);
    const hash = await bcrypt.hash(rawPwd, 10);

    // If password is auto-generated, force change on first login
    const mustChange = password ? 0 : 1;

    const [ins] = await db.query(
      `INSERT INTO users (name, email, role, facility_id, password_hash, must_change_password, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, NOW())`,
      [name.trim(), email.trim().toLowerCase(), role.trim(), facility_id ?? null, hash, mustChange]
    );

    res.status(201).json({
      id: ins.insertId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: role.trim(),
      facility_id: facility_id ?? null,
      active: 1,
      must_change_password: Boolean(mustChange),
      tempPassword: password ? undefined : rawPwd, // remove if you email it instead
    });
  } catch (err) {
    console.error("create user error:", err);
    res.status(500).json({ message: "Server error" });
  }
});


router.get("/users", async (req, res) => {
  try {
    const db = await connectToDB();

    const { name = "", role = "", facility_id = "" } = req.query;

    let query = "SELECT id, name, email, role, facility_id, active, must_change_password FROM users WHERE 1=1";
    const params = [];

    if (name) {
      query += " AND name LIKE ?";
      params.push(`%${name}%`);
    }

    if (role) {
      query += " AND role = ?";
      params.push(role);
    }

    if (facility_id) {
      query += " AND facility_id = ?";
      params.push(facility_id);
    }

    query += " ORDER BY name ASC";

    const [users] = await db.execute(query, params);
    res.json(users);
  } catch (err) {
    console.error("❌ Error fetching users:", err.message);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

router.put("/users/:id", async (req, res) => {
  const { name, email, role, facility_id } = req.body;
  const { id } = req.params;
  try {
    const db = await connectToDB();
    await db.execute(
      "UPDATE users SET name = ?, email = ?, role = ?, facility_id = ?, updated_at = NOW() WHERE id = ?",
      [name, email, role, facility_id ?? null, id]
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
    const db = await connectToDB();
    await db.execute("DELETE FROM users WHERE id = ?", [id]);
    res.json({ message: "User deleted successfully" });
  } catch (err) {
    console.error("delete user error:", err);
    res.status(500).json({ error: "Failed to delete user" });
  }
});

router.patch("/users/:id/reset-password", async (req, res) => {
  const { id } = req.params;
  const defaultPassword = "default123"; // replace with a generator if you like

  try {
    const db = await connectToDB();
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    await db.execute(
      "UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = NOW() WHERE id = ?",
      [hashedPassword, id]
    );

    res.json({
      message: "Password reset successfully. User must change password on next login.",
      newPassword: defaultPassword,
    });
  } catch (err) {
    console.error("❌ Password reset error:", err.message);
    res.status(500).json({ error: "Failed to reset password" });
  }
});

router.patch("/users/:id/change-password", async (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;

  try {
    const db = await connectToDB();
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.execute(
      "UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = NOW() WHERE id = ?",
      [hashedPassword, id]
    );

    res.json({ message: "Password changed successfully" });
  } catch (err) {
    console.error("❌ Change password error:", err.message);
    res.status(500).json({ error: "Failed to change password" });
  }
});


router.get("/facilities", async (req, res) => {
  try {
    const db = await connectToDB();
    const { active } = req.query;
    let sql = "SELECT id, facility_name FROM facilities";
    const params = [];
    if (active) {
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


router.patch("/users/:id/change-password", async (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;

  try {
    const db = await connectToDB();
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.execute(
      "UPDATE users SET password = ?, must_change_password = false WHERE id = ?",
      [hashedPassword, id]
    );

    res.json({ message: "Password changed successfully" });
  } catch (err) {
    console.error("❌ Change password error:", err.message);
    res.status(500).json({ error: "Failed to change password" });
  }
});

router.post("/importPlans", async (req, res) => {
  try {
    const filePath = path.join(__dirname, "../data/healthcare_plans.json");
    const rawData = await readFile(filePath, "utf-8");
    const plansData = JSON.parse(rawData);
    const db = await connectToDB();

    const insertQuery = "INSERT INTO plans (name, benefits) VALUES (?, ?)";

    for (const plan of plansData.plans) {
      await db.execute(insertQuery, [plan.name, JSON.stringify(plan.benefits)]);
    }

    res.json({ message: "Plans imported successfully" });
  } catch (error) {
    console.error("Import error:", error);
    res.status(500).json({ message: "Failed to import plans" });
  }
});

router.get("/plans", async (req, res) => {
  try {
    const db = await connectToDB();
    const [plans] = await db.query("SELECT * FROM plans ORDER BY name");
    res.json(plans);
  } catch (err) {
    console.error("Error fetching plans:", err);
    res.status(500).json({ error: "Failed to fetch plans" });
  }
});

router.get("/plans/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const db = await connectToDB();
    const [plan] = await db.query("SELECT * FROM plans WHERE id = ?", [id]);
    if (!plan.length) {
      return res.status(404).json({ message: "Plan not found" });
    }
    res.json(plan[0]);
  } catch (err) {
    res.status(500).json({ error: "Error fetching plan" });
  }
});

router.post("/plans", async (req, res) => {
  const { name, description, benefits } = req.body;

  if (!name || !description || !benefits || !Array.isArray(benefits)) {
    return res.status(400).json({
      message: "All fields are required and benefits must be an array",
    });
  }

  try {
    const db = await connectToDB();
    await db.query(
      "INSERT INTO plans (name, description, benefits) VALUES (?, ?, ?)",
      [name, description, JSON.stringify(benefits)]
    );
    res.status(201).json({ message: "Plan created successfully" });
  } catch (err) {
    console.error("Error creating plan:", err);
    res.status(500).json({ error: "Failed to create plan" });
  }
});

router.put("/plans/:id", async (req, res) => {
  const { id } = req.params;
  const { name, description, benefits } = req.body;

  if (!name || !description || !benefits || !Array.isArray(benefits)) {
    return res.status(400).json({ message: "Invalid data provided" });
  }

  try {
    const db = await connectToDB();
    await db.query(
      "UPDATE plans SET name = ?, description = ?, benefits = ? WHERE id = ?",
      [name, description, JSON.stringify(benefits), id]
    );
    res.json({ message: "Plan updated successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to update plan" });
  }
});

router.delete("/plans/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const db = await connectToDB();
    await db.query("DELETE FROM plans WHERE id = ?", [id]);
    res.json({ message: "Plan deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete plan" });
  }
});

// GET /encounters?date=2024-01-01&enrollee_id=ST1234&username=admin

// router.get("/encounters", async (req, res) => {
//   const {
//     date,
//     enrollee_id,
//     username,
//     page = 1,
//     limit = 10,
//     sortBy = "date_visited",
//     sortOrder = "desc", // or "asc"
//     start_date,
//     end_date,
//     exportCsv,
//   } = req.query;

//   try {
//     const db = await connectToDB();

//     let baseQuery = "FROM encounter WHERE 1=1";
//     const params = [];

//     // Filters
//     if (date) {
//       baseQuery += " AND DATE(date_visited) = ?";
//       params.push(date);
//     }

//     if (start_date && end_date) {
//       baseQuery += " AND DATE(date_visited) BETWEEN ? AND ?";
//       params.push(start_date, end_date);
//     }

//     if (enrollee_id) {
//       baseQuery += " AND enrollee_id LIKE ?";
//       params.push(`%${enrollee_id}%`);
//     }

//     if (username) {
//       baseQuery += " AND username LIKE ?";
//       params.push(`%${username}%`);
//     }

//     // Sort
//     const allowedSortFields = [
//       "date_visited",
//       "username",
//       "enrollee_id",
//       "plan",
//     ];
//     const safeSortBy = allowedSortFields.includes(sortBy)
//       ? sortBy
//       : "date_visited";
//     const safeSortOrder = sortOrder.toLowerCase() === "asc" ? "ASC" : "DESC";

//     // Export CSV
//     if (exportCsv === "true") {
//       const [allRows] = await db.execute(
//         `SELECT * ${baseQuery} ORDER BY ${safeSortBy} ${safeSortOrder}`,
//         params
//       );
//       const parser = new Parser();
//       const csv = parser.parse(allRows);

//       res.header("Content-Type", "text/csv");
//       res.attachment("encounters.csv");
//       return res.send(csv);
//     }

//     // Pagination
//     const offset = (parseInt(page) - 1) * parseInt(limit);

//     const [data] = await db.execute(
//       `SELECT * ${baseQuery} ORDER BY ${safeSortBy} ${safeSortOrder} LIMIT ? OFFSET ?`,
//       [...params, parseInt(limit), offset]
//     );

//     const [countResult] = await db.execute(
//       `SELECT COUNT(*) as total ${baseQuery}`,
//       params
//     );
//     const total = countResult[0].total;
//     const totalPages = Math.ceil(total / limit);

//     res.json({
//       data,
//       page: parseInt(page),
//       totalPages,
//       total,
//     });
//   } catch (err) {
//     console.error("Error fetching encounters:", err);
//     res.status(500).json({ message: "Server error while fetching encounters" });
//   }
// });

// GET /eligibility/:enrolleeId
// GET /eligibility/:enrolleeId
router.get("/eligibility/:enrolleeId", async (req, res) => {
  try {
    const { enrolleeId } = req.params;
    const db = await connectToDB();

    // Pull active flag and coverage window
    // router.get("/eligibility/:enrolleeId", async (req, res) => { ... })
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
     e.status,                                      -- <-- use status
     p.id AS plan_id,
     p.plan_name AS plan
   FROM enrollees e
   JOIN plans p ON p.id = e.plan_id
   WHERE e.enrollee_id = ?`,
  [enrolleeId]
);
if (!enrollee) {
  return res.status(404).json({ message: "Enrollee not found" });
}

// 🚫 If deactivated, short‑circuit with a clear response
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


    // Build coverage window (today must be within it)
    const policyStartDate = new Date(enrollee.start_date);
    policyStartDate.setHours(0, 0, 0, 0);

    const policyEndDate = new Date(enrollee.end_date);
    policyEndDate.setHours(23, 59, 59, 999);

    const now = new Date();
    const coveredNow = now >= policyStartDate && now <= policyEndDate;

    // ⛔ No active coverage right now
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

    // ✅ Active & covered — compute benefits/usage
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

    // per_annum → policy window (this policy year)
    if (idsByScope.per_annum.length) {
      const r = await usageFor(idsByScope.per_annum, policyStartDate, policyEndDate);
      r.forEach(u => usageMap.set(u.benefit_id, {
        visits_used: Number(u.visits_used || 0),
        uses_used:   Number(u.uses_used   || 0),
        amount_used: Number(u.amount_used || 0),
      }));
    }

    // per_lifetime → all time
    if (idsByScope.per_lifetime.length) {
      const r = await usageFor(idsByScope.per_lifetime, null, null);
      r.forEach(u => usageMap.set(u.benefit_id, {
        visits_used: Number(u.visits_used || 0),
        uses_used:   Number(u.uses_used   || 0),
        amount_used: Number(u.amount_used || 0),
      }));
    }

    // per_day → today
    if (idsByScope.per_day.length) {
      const [[{ today }]] = await db.query(`SELECT CURRENT_DATE() AS today`);
      const r = await usageFor(
        idsByScope.per_day,
        new Date(`${today} 00:00:00`),
        new Date(`${today} 23:59:59`)
      );
      r.forEach(u => usageMap.set(u.benefit_id, {
        visits_used: Number(u.visits_used || 0),
        uses_used:   Number(u.uses_used   || 0),
        amount_used: Number(u.amount_used || 0),
      }));
    }

    const benefits = planBenefits.map(b => {
      const u = usageMap.get(b.benefit_id) || { visits_used: 0, uses_used: 0, amount_used: 0 };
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
      }
    });
  } catch (err) {
    console.error("eligibility error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

// Metrics overview (per-user)
router.get("/metrics/overview", async (req, res) => {
  try {
    // TODO: use req.user once auth middleware is in place
    const email = req.query.email || "";
    // Fake or query real counts by user/email
    // Example static-ish response so UI shows something:
    res.json({
      encounters_today: 3,
      enrolments_today: 1,
      encounters_last7: 14,
    });
  } catch (e) {
    res.status(500).json({ message: "Failed to load metrics" });
  }
});

// Enrollees expiring within N days
router.get("/enrollees/expiring", async (req, res) => {
  try {
    const within = parseInt(req.query.within || "30", 10);
    // Return upcoming expirations. Example static payload:
    res.json([
      { enrollee_id: "ST-001", name: "Ada Obi", plan_name: "Silver", end_date: "2025-09-12", days_left: 12 },
      { enrollee_id: "ST-002", name: "Jide Akin", plan_name: "Gold", end_date: "2025-09-05", days_left: 5 },
    ]);
  } catch (e) {
    res.status(500).json({ message: "Failed to load expiring policies" });
  }
});


// GET /encounters
router.get("/encounters", async (req, res) => {
  try {
    const db = await connectToDB();

    // query params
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

    // dynamic filters
    const where = [];
    const params = [];

    if (enrollee_id) {
      where.push(`e.enrollee_id LIKE ?`);
      params.push(`%${enrollee_id}%`);
    }

    if (username) {
      // match by user name or email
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

    // Count (avoid benefit join to prevent duplicate rows)
    const [countRows] = await db.query(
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
    const total = countRows[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / l));

    // Data with aggregated benefits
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

// POST /encounters
// POST /encounters
router.post("/encounters", async (req, res) => {
  const conn = await connectToDB();
  try {
    const { enrolleeId, date, note, userId, email, benefits } = req.body;

    if (!enrolleeId || !Array.isArray(benefits) || benefits.length === 0) {
      return res.status(400).json({ message: "Missing required fields." });
    }

    await conn.beginTransaction();

    // Pull active + coverage window
    const [[enrollee]] = await conn.query(
  `SELECT 
     e.id AS enrollee_db_id, 
     e.enrollee_id,
     e.start_date,
     COALESCE(e.end_date, DATE_ADD(e.start_date, INTERVAL 1 YEAR) - INTERVAL 1 DAY) AS end_date,
     e.status,                                   -- <-- add
     p.id AS plan_id
   FROM enrollees e
   JOIN plans p ON p.id = e.plan_id
   WHERE e.enrollee_id = ?
   FOR UPDATE`,
  [enrolleeId]
);
if (!enrollee) throw new Error("Enrollee not found");

// 🚫 Block inactive
if (String(enrollee.status).toLowerCase() !== "active") {
  await conn.rollback();
  return res.status(422).json({
    message: "Enrollee is deactivated and not eligible for encounters.",
    code: "ENROLLEE_INACTIVE",
  });
}

    // Determine encounter date
    const [[{ now: serverNow }]] = await conn.query(`SELECT NOW() AS now`);
    let effectiveDT = date || serverNow;
    if (!(effectiveDT instanceof Date)) effectiveDT = new Date(effectiveDT);
    const effectiveStr = effectiveDT.toISOString().slice(0, 19).replace("T", " ");

    // Policy window
    const policyStartDate = new Date(enrollee.start_date);
    policyStartDate.setHours(0, 0, 0, 0);

    const policyEndDate = new Date(enrollee.end_date);
    policyEndDate.setHours(23, 59, 59, 999);

    // ⛔ Block encounter outside coverage window
    if (!(effectiveDT >= policyStartDate && effectiveDT <= policyEndDate)) {
      await conn.rollback();
      return res.status(409).json({ message: "No active coverage on the encounter date" });
    }

    // Resolve user creating the encounter
    let creatorUserId = userId ?? null;
    if (!creatorUserId && !email) {
      await conn.rollback();
      return res.status(400).json({ message: "Provide either userId or email" });
    }

    let userRow;
    if (creatorUserId) {
      const [[u]] = await conn.query(
        `SELECT id, facility_id FROM users WHERE id=? AND active=1`,
        [creatorUserId]
      );
      if (!u) {
        await conn.rollback();
        return res.status(404).json({ message: "User not found" });
      }
      userRow = u;
    } else {
      const [[u]] = await conn.query(
        `SELECT id, facility_id FROM users WHERE email=? AND active=1`,
        [email]
      );
      if (!u) {
        await conn.rollback();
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

    const benefitIds = benefits.map(b => b.benefit_id);
    if (!benefitIds.length) {
      await conn.rollback();
      return res.status(400).json({ message: "No benefits selected." });
    }
    const inPH = benefitIds.map(() => "?").join(",");

    // Limits for selected benefits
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

    const limitMap = new Map(limits.map(l => [l.benefit_id, l]));
    const idsByScope = { per_annum: [], per_lifetime: [], per_day: [], per_encounter: [] };
    for (const l of limits) {
      (idsByScope[l.per_scope || "per_annum"] ?? idsByScope.per_annum).push(l.benefit_id);
    }

    // per-day window for per_day scope (based on encounter date)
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
      rows.forEach(r => usageMap.set(r.benefit_id, {
        visits_used: +r.visits_used || 0,
        uses_used:   +r.uses_used   || 0,
        amount_used: +r.amount_used || 0,
      }));
    }
    if (idsByScope.per_lifetime.length) {
      const rows = await usageFor(idsByScope.per_lifetime, null, null);
      rows.forEach(r => usageMap.set(r.benefit_id, {
        visits_used: +r.visits_used || 0,
        uses_used:   +r.uses_used   || 0,
        amount_used: +r.amount_used || 0,
      }));
    }
    if (idsByScope.per_day.length) {
      const rows = await usageFor(idsByScope.per_day, perDayStart, perDayEnd);
      rows.forEach(r => usageMap.set(r.benefit_id, {
        visits_used: +r.visits_used || 0,
        uses_used:   +r.uses_used   || 0,
        amount_used: +r.amount_used || 0,
      }));
    }

    // Validate against limits (per_encounter ignores historical usage)
    const errors = [];
    for (const item of benefits) {
      const lim = limitMap.get(item.benefit_id) || {};
      const scope = lim.per_scope || "per_annum";
      const cov   = lim.coverage_type || "covered";
      const used  = usageMap.get(item.benefit_id) || { visits_used: 0, uses_used: 0, amount_used: 0 };

      if (cov === "excluded") {
        errors.push({ benefit_id: item.benefit_id, code: "EXCLUDED" });
        continue;
      }

      const baseV = scope === "per_encounter" ? 0 : used.visits_used;
      const baseU = scope === "per_encounter" ? 0 : used.uses_used;
      const baseA = scope === "per_encounter" ? 0 : used.amount_used;

      const newV  = baseV + 1;
      const newU  = baseU + Number(item.quantity ?? 0);
      const newA  = baseA + Number(item.amount   ?? 0);

      if (cov === "limited_visits"  && lim.visit_limit  != null && newV > lim.visit_limit)
        errors.push({ benefit_id: item.benefit_id, code: "VISIT_LIMIT_EXCEEDED" });
      if (cov === "limited_uses"    && lim.use_limit    != null && newU > lim.use_limit)
        errors.push({ benefit_id: item.benefit_id, code: "USE_LIMIT_EXCEEDED" });
      if (cov === "limited_amount"  && lim.amount_limit != null && newA > Number(lim.amount_limit))
        errors.push({ benefit_id: item.benefit_id, code: "AMOUNT_LIMIT_EXCEEDED" });
    }

    if (errors.length) {
      await conn.rollback();
      return res.status(422).json({ message: "Limit(s) exceeded", errors });
    }

    // Insert encounter header
    const [encIns] = await conn.query(
      `INSERT INTO encounters (enrollee_id, user_id, encounter_dt, notes, facility)
       VALUES (?, ?, ?, ?, ?)`,
      [enrollee.enrollee_db_id, creatorUserId, effectiveStr, note ?? null, facilityName]
    );
    const encounterId = encIns.insertId;

    // Insert selected benefits
    for (const item of benefits) {
      await conn.query(
        `INSERT INTO encounter_benefits (encounter_id, benefit_id, quantity, amount_claimed)
         VALUES (?, ?, ?, ?)`,
        [
          encounterId,
          item.benefit_id,
          item.quantity != null ? Number(item.quantity) : null,
          item.amount   != null ? Number(item.amount)   : null,
        ]
      );
    }

    await conn.commit();
    return res.status(201).json({ id: encounterId, message: "Encounter recorded" });
  } catch (err) {
    console.error("create encounter error:", err);
    try { await conn.rollback(); } catch {}
    return res.status(500).json({ message: "Server error" });
  }
});


// GET /encounters/init/:enrolleeId
router.get("/encounters/init/:enrolleeId", async (req, res) => {
  try {
    const { enrolleeId } = req.params;
    const db = await connectToDB();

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
       JOIN benefits b           ON b.id  = pb.benefit_id
       JOIN benefit_categories bc ON bc.id = b.category_id
       WHERE pb.plan_id = ?
       ORDER BY bc.sort, b.sort`,
      [enrollee.plan_id]
    );

    const grouped = catalog.reduce((acc, b) => {
      const item = {
        plan_benefit_id: b.plan_benefit_id,
        benefit_id:      b.benefit_id,
        benefit_name:    b.benefit_name,
        category:        b.category_name,
        coverage_type:   b.coverage_type,
        per_scope:       b.per_scope,
        visit_limit:     b.visit_limit,
        use_limit:       b.use_limit,
        amount_limit:    b.amount_limit,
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

// ✅ JWT-only: no more uid/email query params
router.get("/encounters/my", requireAuth, async (req, res) => {
  try {
    const db = await connectToDB();
    const userId = req.auth?.uid; // set by requireAuth

    if (!userId) return res.status(401).json({ message: "Not authenticated" });

    // Date range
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
        ec.id                        AS encounter_id,
        e.name                      AS enrollee_name,
        COALESCE(GROUP_CONCAT(b.name ORDER BY b.name SEPARATOR ', '), '—') AS service,
        ec.encounter_dt             AS created_at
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

// routes/enrollees.js
router.get("/enrollees/my", async (req, res) => {
  try {
    const db = await connectToDB();

    // Prefer authenticated user ID
    let userId = req.user?.id ?? null;

    // TEMP: email fallback until auth is fully wired
    if (!userId && req.query.email) {
      const [[u]] = await db.query(
        `SELECT id FROM users WHERE email = ? AND active = 1`,
        [req.query.email]
      );
      if (!u) return res.status(401).json({ message: "User not found or inactive" });
      userId = u.id;
    }
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    // Date filter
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

    // Ensure you have enrollees.created_by referencing users.id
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

// routes/metrics.js
router.get("/metrics/overview", async (req, res) => {
  try {
    const db = await connectToDB();

    // Resolve user (prefer auth)
    let userId = req.user?.id ?? null;
    if (!userId && req.query.email) {
      const [[u]] = await db.query(
        `SELECT id FROM users WHERE email = ? AND active = 1`,
        [req.query.email]
      );
      if (!u) return res.status(401).json({ message: "User not found or inactive" });
      userId = u.id;
    }
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    // Range (we only use last7 for now, but keep it flexible)
    const range = (req.query.range || "last7").toLowerCase();

    // Today
    const [[todayRow]] = await db.query(
      `SELECT 
         SUM(CASE WHEN DATE(encounter_dt) = CURDATE() THEN 1 ELSE 0 END) AS encounters_today
       FROM encounters
       WHERE user_id = ?`,
      [userId]
    );

    // Enrolments today
    const [[enrToday]] = await db.query(
      `SELECT COUNT(*) AS enrolments_today
         FROM enrollees
         WHERE created_by = ? AND DATE(created_at) = CURDATE()`,
      [userId]
    );

    // Last 7 days (rolling)
    const [[enc7]] = await db.query(
      `SELECT COUNT(*) AS encounters_last7
       FROM encounters
       WHERE user_id = ?
         AND encounter_dt >= DATE_SUB(NOW(), INTERVAL 7 DAY)`,
      [userId]
    );

    res.json({
      encounters_today: Number(todayRow?.encounters_today || 0),
      enrolments_today: Number(enrToday?.enrolments_today || 0),
      encounters_last7: Number(enc7?.encounters_last7 || 0),
    });
  } catch (err) {
    console.error("metrics overview error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

// routes/enrollees.js
router.get("/enrollees/expiring", async (req, res) => {
  try {
    const db = await connectToDB();
    const within = Math.max(1, Math.min(180, Number(req.query.within) || 30)); // 1..180 days

    const [rows] = await db.query(
      `
      SELECT 
        e.enrollee_id,
        e.name,
        e.end_date,
        p.plan_name,
        DATEDIFF(e.end_date, CURDATE()) AS days_left
      FROM enrollees e
      JOIN plans p ON p.id = e.plan_id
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
    console.error("expiring error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

// Total enrollees
router.get("/dashboard/total-enrollees", async (_req, res) => {
  try {
    const db = await connectToDB();
    const [[row]] = await db.query("SELECT COUNT(*) AS total FROM enrollees");
    res.json({ total: Number(row.total || 0) });
  } catch (err) {
    console.error("total-enrollees:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// Total users
router.get("/dashboard/total-users", async (_req, res) => {
  try {
    const db = await connectToDB();
    const [[row]] = await db.query("SELECT COUNT(*) AS total FROM users");
    res.json({ total: Number(row.total || 0) });
  } catch (err) {
    console.error("total-users:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// Recent enrollees (join plans for plan_name)
router.get("/dashboard/recent-enrollees", async (_req, res) => {
  try {
    const db = await connectToDB();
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

// /dashboard/recent-encounters
router.get("/dashboard/recent-encounters", async (_req, res) => {
  try {
    const db = await connectToDB();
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

// Time-series stats (param: ?range=last7|last30)
router.get("/dashboard/weekly-stats", async (req, res) => {
  try {
    const db = await connectToDB();
    const range = req.query.range === "last30" ? 30 : 7;
    const days = range - 1; // include today

    // Enrolments by day
    const [enrolleeStats] = await db.query(
      `SELECT DATE(created_at) AS date, COUNT(*) AS count
       FROM enrollees
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      [days]
    );

    // Encounters by day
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

router.post("/settings/account", async (req, res) => {
  const { name, email, password } = req.body;
  const userId = req.user?.id || 1; // Replace with actual session auth logic

  if (!name || !email) {
    return res.status(400).json({ error: "Name and email are required" });
  }

  try {
    const db = await connectToDB();

    const updates = ["name = ?", "email = ?"];
    const params = [name, email];

    if (password && password.trim() !== "") {
      const hashedPassword = await bcrypt.hash(password, 10);
      updates.push("password = ?");
      params.push(hashedPassword);
    }

    params.push(userId);
    await db.execute(
      `UPDATE users SET ${updates.join(", ")} WHERE id = ?`,
      params
    );

    res.json({ message: "Account updated successfully" });
  } catch (err) {
    console.error("❌ Error updating account:", err.message);
    res.status(500).json({ error: "Failed to update account" });
  }
});

router.post("/settings/preferences", async (req, res) => {
  const { maintenanceMode, defaultFilter } = req.body;

  try {
    const db = await connectToDB();

    await db.execute(`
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
      await db.execute(
        `REPLACE INTO system_settings (setting_key, setting_value) VALUES (?, ?)`,
        [key, value]
      );
    }

    res.json({ message: "Preferences saved successfully" });
  } catch (err) {
    console.error("❌ Error saving preferences:", err.message);
    res.status(500).json({ error: "Failed to save preferences" });
  }
});

router.get("/settings/preferences", async (req, res) => {
  try {
    const db = await connectToDB();

    await db.execute(`
      CREATE TABLE IF NOT EXISTS system_settings (
        setting_key VARCHAR(255) PRIMARY KEY,
        setting_value TEXT
      )
    `);

    const [rows] = await db.execute(`SELECT * FROM system_settings`);
    const preferences = {};

    rows.forEach(({ setting_key, setting_value }) => {
      preferences[setting_key] = setting_value;
    });

    res.json(preferences);
  } catch (err) {
    console.error("❌ Error fetching preferences:", err.message);
    res.status(500).json({ error: "Failed to fetch preferences" });
  }
});

export default router;
