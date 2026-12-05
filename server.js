const express = require("express");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const databaseConfigured = Boolean(process.env.DATABASE_URL);
const pool = databaseConfigured
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false },
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000
    })
  : null;

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(express.static(path.join(__dirname, "public"), {
  etag: true,
  maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
}));

app.get("/api/health", async (_req, res) => {
  let database = "not_configured";
  if (pool) {
    try {
      await pool.query("SELECT 1");
      database = "connected";
    } catch (error) {
      database = "unavailable";
      console.error("Pixora database health check failed:", error.message);
    }
  }
  res.json({
    ok: true,
    app: "Pixora",
    stage: 2,
    mode: "shared-database-foundation",
    database,
    timestamp: new Date().toISOString()
  });
});

app.get("/api/emnity/status", async (_req, res) => {
  if (!pool) return res.status(503).json({ connected: false, error: "Database is not configured." });
  try {
    const result = await pool.query("SELECT current_database() AS database");
    res.json({ connected: true, database: result.rows[0].database });
  } catch (error) {
    console.error("Pixora database status failed:", error.message);
    res.status(503).json({ connected: false, error: "Pixora cannot reach the shared database yet." });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Pixora is running on port ${PORT}`);
});

async function shutdown() {
  server.close(async () => {
    if (pool) await pool.end();
    process.exit(0);
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
