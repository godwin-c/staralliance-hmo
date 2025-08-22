import jwt from "jsonwebtoken";

export function requireAuth(req, res, next) {
  try {
    const token =
      req.cookies?.access_token ||
      (req.headers.authorization?.startsWith("Bearer ") &&
        req.headers.authorization.slice(7));

    if (!token) return res.status(401).json({ message: "Not authenticated" });

    const payload = jwt.verify(token, process.env.JWT_SECRET); // { uid, role }
    // expose in BOTH places for compatibility
    req.user = { id: payload.uid, role: payload.role };
    req.auth = { uid: payload.uid, role: payload.role };

    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}
