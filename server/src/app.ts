import type { Database } from "better-sqlite3";
import express from "express";
import { errorHandler } from "./middleware/error-handler.js";
import { createApiRouter } from "./routes/index.js";

/**
 * Builds the Express application (no listen) so tests can call it in-process.
 *
 * @param db - SQLite connection (`:memory:` in tests, file in `index.ts`)
 * @returns Configured Express app
 */
export function createApp(db: Database) {
  const app = express();
  app.use(express.json());
  app.use("/api", createApiRouter(db));
  app.use(errorHandler);
  return app;
}
