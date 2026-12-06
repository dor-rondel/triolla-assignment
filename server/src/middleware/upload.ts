import path from "node:path";
import type { RequestHandler } from "express";
import multer from "multer";
import { httpError } from "../errors.js";

const ALLOWED_EXTENSIONS = new Set([".csv", ".xlsx", ".xls"]);

const MAX_FILES = 50;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { files: MAX_FILES, fileSize: MAX_FILE_BYTES },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      callback(
        httpError(400, `Unsupported file type: ${extension || "(none)"}`),
      );
      return;
    }
    callback(null, true);
  },
});

/**
 * Multipart field `files` — many CSV/Excel attachments in one request.
 */
export const uploadFiles: RequestHandler = upload.array("files", MAX_FILES);
