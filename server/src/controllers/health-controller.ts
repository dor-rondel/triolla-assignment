import type { Request, Response } from "express";

/**
 * Liveness probe. Does not touch SQLite.
 *
 * @param _req - Unused
 * @param res - JSON `{ ok: true }`
 */
export function getHealth(_req: Request, res: Response): void {
  res.json({ ok: true });
}
