import assert from "node:assert/strict";
import type { Server } from "node:net";
import express, { type RequestHandler } from "express";
import { after, before, describe, it } from "node:test";
import { Role } from "../generated/prisma/client";
import adminOfficeEventRoutes from "../src/routes/adminOfficeEvent.routes";
import officeEventRoutes from "../src/routes/officeEvent.routes";
import { errorHandler } from "../src/middlewares/errorHandler";
import { requireAdmin } from "../src/middlewares/auth.middleware";

const app = express();
app.set("trust proxy", "loopback");
app.use(express.json());
app.use("/api/events", officeEventRoutes);
app.use("/api/admin/events", adminOfficeEventRoutes);

const withRole = (role: Role): RequestHandler => (request, _response, next) => {
  request.authUser = { id: 1, email: "test@example.com", role };
  next();
};

app.get(
  "/test/admin-only",
  withRole(Role.USER),
  requireAdmin,
  (_request, response) => response.sendStatus(204),
);
app.get(
  "/test/admin",
  withRole(Role.ADMIN),
  requireAdmin,
  (_request, response) => response.sendStatus(204),
);
app.use(errorHandler);

let server: Server;
let baseUrl: string;

describe("office event authorization", () => {
  before(async () => {
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.once("listening", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Test server did not expose a TCP address");
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    if (!server?.listening) return;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  it("requires authentication for admin event reads and writes", async () => {
    const headers = {
      "X-Forwarded-Proto": "https",
      "Content-Type": "application/json",
    };
    const requests = [
      fetch(`${baseUrl}/api/admin/events`, { headers }),
      fetch(`${baseUrl}/api/admin/events`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "Town Hall",
          description: "Company updates",
          eventDate: "2026-12-24T11:30:00Z",
        }),
      }),
      fetch(`${baseUrl}/api/admin/events/1/images`, {
        method: "POST",
        headers,
      }),
      fetch(`${baseUrl}/api/admin/events/import`, {
        method: "POST",
        headers,
      }),
    ];

    for (const response of await Promise.all(requests)) {
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), {
        success: false,
        message: "Authentication required",
      });
    }
  });

  it("rejects USER role and permits ADMIN role", async () => {
    const userResponse = await fetch(`${baseUrl}/test/admin-only`);
    const adminResponse = await fetch(`${baseUrl}/test/admin`);

    assert.equal(userResponse.status, 403);
    assert.equal(adminResponse.status, 204);
  });
});
