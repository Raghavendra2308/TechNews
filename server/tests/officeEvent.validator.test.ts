import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createOfficeEventSchema,
  officeEventIdSchema,
  updateOfficeEventSchema,
} from "../src/validators/officeEvent.validator";

const validEvent = {
  title: "  Quarterly Town Hall  ",
  description: "  Company updates and Q&A  ",
  eventDate: "2026-12-24T11:30:00+05:30",
};

describe("office event validation", () => {
  it("trims event text and parses timezone-aware dates", () => {
    const result = createOfficeEventSchema.parse(validEvent);

    assert.deepEqual(result, {
      title: "Quarterly Town Hall",
      description: "Company updates and Q&A",
      eventDate: new Date("2026-12-24T11:30:00+05:30"),
    });
  });

  it("accepts optional fields and applies safe defaults", () => {
    const result = createOfficeEventSchema.parse({
      title: " ",
      description: "",
      eventDate: "",
    });
    assert.equal(result.title, "Untitled event");
    assert.equal(result.description, "");
    assert.equal(result.eventDate, null);
  });

  it("rejects oversized, malformed, and unexpected fields", () => {
    for (const event of [
      { ...validEvent, title: "x".repeat(201) },
      { ...validEvent, description: "x".repeat(10_001) },
      { ...validEvent, eventDate: "not-a-date" },
      { ...validEvent, status: "PUBLISHED" },
    ]) {
      assert.equal(createOfficeEventSchema.safeParse(event).success, false);
      assert.equal(updateOfficeEventSchema.safeParse(event).success, false);
    }
  });

  it("accepts only positive safe integer event ids", () => {
    assert.equal(officeEventIdSchema.parse("42"), 42);
    for (const id of ["0", "-1", "1.5", "abc", "9007199254740992"]) {
      assert.equal(officeEventIdSchema.safeParse(id).success, false);
    }
  });
});
