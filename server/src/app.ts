import express from "express";

/**
 * Builds the Express application (no listen) so tests can call it in-process.
 * @returns Configured Express app
 */
export function createApp() {
  const app = express();

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  return app;
}
