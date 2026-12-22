import express from "express";
import path from "node:path";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config";
import routes from "./routes";
import { errorHandler } from "./middlewares/errorHandler";

const app = express();

app.set("trust proxy", "loopback");
app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true,
    allowedHeaders: ["Content-Type", "X-CSRF-Token"],
  }),
);
app.use(helmet());
app.use(express.json());
app.use(
  "/images/events",
  express.static(env.eventImagesDir, {
    immutable: true,
    maxAge: "1y",
  }),
);
app.use(
  "/images",
  express.static(path.join(process.cwd(), "public", "images"), {
    fallthrough: true,
  }),
);
app.use("/api", routes);
app.use(errorHandler);

export default app;
