import express from "express";
import path from "node:path";
import cors from "cors";
import helmet from "helmet";
import routes from "./routes";
import { errorHandler } from "./middlewares/errorHandler";

const app = express();

app.use(cors());
app.use(helmet());
app.use(express.json());
app.use(
  "/images",
  express.static(path.join(process.cwd(), "public", "images"), {
    fallthrough: true,
  }),
);
app.use("/api", routes);
app.use(errorHandler);

export default app;
