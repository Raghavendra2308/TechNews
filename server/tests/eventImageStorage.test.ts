import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  identifyEventImage,
  removeStoredEventImage,
} from "../src/services/eventImageStorage.service";

describe("event image type detection", () => {
  it("recognizes JPEG, PNG, and WebP signatures", () => {
    assert.deepEqual(
      identifyEventImage(Buffer.from([0xff, 0xd8, 0xff, 0x00])),
      { mimeType: "image/jpeg", extension: "jpg" },
    );
    assert.deepEqual(
      identifyEventImage(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
      { mimeType: "image/png", extension: "png" },
    );
    assert.deepEqual(
      identifyEventImage(Buffer.from("RIFF0000WEBP", "ascii")),
      { mimeType: "image/webp", extension: "webp" },
    );
  });

  it("rejects file contents that are not a supported image format", () => {
    assert.equal(
      identifyEventImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>")),
      null,
    );
  });

  it("does not allow a storage key to escape the event image directory", async () => {
    await assert.rejects(
      removeStoredEventImage("../outside.png"),
      /invalid storage key/,
    );
  });
});
