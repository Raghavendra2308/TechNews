import multer from "multer";
import type { RequestHandler } from "express";
import { ApiError } from "../utils/ApiError";

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 5,
    fileSize: 5 * 1024 * 1024,
    fields: 0,
  },
});

const spreadsheetUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: 2 * 1024 * 1024,
    fields: 0,
  },
  fileFilter: (_request, file, callback) => {
    const name = file.originalname.toLowerCase();
    if (!name.endsWith(".xlsx") && !name.endsWith(".csv")) {
      callback(new ApiError(400, "Upload an .xlsx or .csv event workbook"));
      return;
    }
    callback(null, true);
  },
});

const handleUploadError = (
  error: unknown,
  next: Parameters<RequestHandler>[2],
): void => {
  if (error instanceof multer.MulterError) {
    const statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    next(
      new ApiError(
        statusCode,
        statusCode === 413
          ? "Uploaded file is too large"
          : "Invalid file upload",
      ),
    );
    return;
  }
  next(error);
};

export const parseOfficeImageUpload: RequestHandler = (
  request,
  response,
  next,
) => {
  imageUpload.array("images", 5)(request, response, (error?: unknown) => {
    if (error) {
      handleUploadError(error, next);
      return;
    }
    next();
  });
};

export const parseOfficeSpreadsheetUpload: RequestHandler = (
  request,
  response,
  next,
) => {
  spreadsheetUpload.single("file")(request, response, (error?: unknown) => {
    if (error) {
      handleUploadError(error, next);
      return;
    }
    next();
  });
};

