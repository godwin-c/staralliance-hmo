// server/lib/db.js
import mysql from "mysql2/promise";

let pool;

export function getDB() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || "star_alliance_db_user",
      password: process.env.DB_PASSWORD || "work@stives2023",
      database: process.env.DB_NAME || "star_alliance_db",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }
  return pool;
}
