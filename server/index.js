// server/index.js
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRouter from "./routes/authRoute.js";
import encountersRouter from "./routes/encounters.js"; // <-- ensure this file exists
import metricsRouter    from "./routes/metrics.js";     // must exist
import enrolleesRouter  from "./routes/enrollees.js";   // must exist
import enrolmentsRouter from "./routes/enrolments.js";  // must exist
import { requireAuth } from "./middleware/requireAuth.js";

const app = express();

// CORS (same as you have)
const FRONTEND_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];
const corsOptions = {
  origin(origin, cb) {
    if (!origin || FRONTEND_ORIGINS.includes(origin)) return cb(null, true);
    return cb(new Error("Not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json());
app.use(cookieParser());

app.use("/auth", authRouter);
app.use(encountersRouter);// <-- mount
// app.use("/encounter", encountersRouter);
// app.use("/encounters", requireAuth, encountersRouter);
app.use("/metrics",    requireAuth, metricsRouter);
app.use("/enrollees",  requireAuth, enrolleesRouter);
app.use("/enrolments", requireAuth, enrolmentsRouter);

app.listen(process.env.PORT, () => console.log("Server is running"));
