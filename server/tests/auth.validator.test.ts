import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loginSchema } from "../src/validators/auth.validator";

describe("admin login validation", () => {
  it("normalizes the email and preserves the password", () => {
    assert.deepEqual(
      loginSchema.parse({
        email: " Admin@Example.com ",
        password: "a secure password",
      }),
      {
        email: "admin@example.com",
        password: "a secure password",
      },
    );
  });

  it("rejects malformed email and passwords exceeding bcrypt's byte limit", () => {
    assert.equal(
      loginSchema.safeParse({
        email: "not-an-email",
        password: "password",
      }).success,
      false,
    );
    assert.equal(
      loginSchema.safeParse({
        email: "admin@example.com",
        password: "🔒".repeat(19),
      }).success,
      false,
    );
  });
});
