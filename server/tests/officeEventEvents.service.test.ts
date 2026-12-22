import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  publishOfficeEventUpdate,
  subscribeToOfficeEventUpdates,
} from "../src/services/officeEventEvents.service";

describe("office event update notifications", () => {
  it("notifies subscribers and stops after unsubscribe", () => {
    const updates: string[] = [];
    const unsubscribe = subscribeToOfficeEventUpdates((update) => {
      updates.push(update.updatedAt);
    });

    publishOfficeEventUpdate();
    unsubscribe();
    publishOfficeEventUpdate();

    assert.equal(updates.length, 1);
    assert.equal(Number.isNaN(Date.parse(updates[0])), false);
  });
});
