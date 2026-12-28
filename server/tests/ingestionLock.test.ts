import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { describe, it } from "node:test";
import {
  createFetchArsTechnicaNewsHandler,
} from "../src/controllers/news.controller";
import {
  releaseIngestionLock,
  withIngestionLock,
  type AdvisoryLockClient,
  type IngestionLockDependencies,
} from "../src/services/ingestion.lock";
import type { Article } from "../src/types/article.types";
import { ApiError } from "../src/utils/ApiError";

class MockAdvisoryLockClient extends EventEmitter implements AdvisoryLockClient {
  connected = false;
  ended = false;
  acquired = true;
  released = false;
  connectError: Error | null = null;
  connectNeverSettles = false;
  acquireError: Error | null = null;
  acquireNeverSettles = false;
  commitError: Error | null = null;
  commitNeverSettles = false;
  endError: Error | null = null;
  endNeverSettles = false;
  endCalls = 0;
  readonly queries: Array<{ query: string; values: number[] }> = [];

  async connect(): Promise<void> {
    if (this.connectNeverSettles) return new Promise<void>(() => undefined);
    if (this.connectError) throw this.connectError;
    this.connected = true;
  }

  async query(
    query: string,
    values: number[],
  ): Promise<{ rows: Array<{ acquired?: boolean; released?: boolean }> }> {
    this.queries.push({ query, values });
    if (query === "BEGIN") {
      return { rows: [] };
    }
    if (query.includes("pg_try_advisory_xact_lock")) {
      if (this.acquireNeverSettles) {
        return new Promise<{ rows: Array<{ acquired?: boolean }> }>(
          () => undefined,
        );
      }
      if (this.acquireError) throw this.acquireError;
      return { rows: [{ acquired: this.acquired }] };
    }
    if (query === "COMMIT") {
      if (this.commitNeverSettles) {
        return new Promise<{ rows: Array<{ released?: boolean }> }>(
          () => undefined,
        );
      }
      if (this.commitError) throw this.commitError;
      this.released = true;
      return { rows: [{ released: true }] };
    }
    throw new Error(`Unexpected advisory-lock query: ${query}`);
  }

  async end(): Promise<void> {
    this.endCalls += 1;
    if (this.endNeverSettles) return new Promise<void>(() => undefined);
    if (this.endError) throw this.endError;
    this.ended = true;
    this.connected = false;
  }

  loseConnection(error: Error): void {
    this.emit("error", error);
  }
}

const makeDependencies = (
  client: MockAdvisoryLockClient,
  onConnectionLoss: (error: Error) => void = () => undefined,
  timeouts: {
    connectionTimeoutMs?: number;
    lockQueryTimeoutMs?: number;
    cleanupTimeoutMs?: number;
  } = {},
): IngestionLockDependencies => ({
  createClient: () => client,
  onConnectionLoss,
  connectionTimeoutMs: timeouts.connectionTimeoutMs ?? 25,
  lockQueryTimeoutMs: timeouts.lockQueryTimeoutMs ?? 25,
  cleanupTimeoutMs: timeouts.cleanupTimeoutMs ?? 25,
});

const assertLocalGuardHeldThenReset = async (): Promise<void> => {
  await assert.rejects(
    withIngestionLock(async () => undefined, {
      createClient: () => {
        throw new Error("local guard should remain held");
      },
      onConnectionLoss: () => undefined,
    }),
    (error: unknown) =>
      error instanceof ApiError && error.statusCode === 409,
  );
  releaseIngestionLock();
};

const article: Article = {
  title: "Ars Technica sample article",
  description: "Sample description",
  url: "https://arstechnica.example/article",
  normalizedUrl: "https://arstechnica.example/article",
  titleHash: "sample-hash",
  image: null,
  publishedAt: new Date("2026-12-20T00:00:00.000Z"),
  sourceName: "Ars Technica",
  categories: [],
  category: "Gadgets & Cybersecurity",
};

describe("ingestion locking", () => {
  it("acquires the local and PostgreSQL locks, then releases the same connection", async () => {
    const client = new MockAdvisoryLockClient();
    const result = await withIngestionLock(
      async () => "complete",
      makeDependencies(client),
    );

    assert.equal(result, "complete");
    assert.equal(client.connected, false);
    assert.equal(client.ended, true);
    assert.equal(client.released, true);
    assert.equal(client.queries.length, 3);
    assert.equal(client.queries[0].query, "BEGIN");
    assert.match(client.queries[1].query, /pg_try_advisory_xact_lock/);
    assert.equal(client.queries[2].query, "COMMIT");
    assert.deepEqual(client.queries[1].values, [
      0x54434846,
      0x494e4745,
    ]);
  });

  it("rejects a second local acquisition while the first ingestion is active", async () => {
    const client = new MockAdvisoryLockClient();
    let markStarted!: () => void;
    let finishRun!: () => void;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    const runGate = new Promise<void>((resolve) => {
      finishRun = resolve;
    });
    const firstRun = withIngestionLock(
      async () => {
        markStarted();
        await runGate;
      },
      makeDependencies(client),
    );
    await started;

    await assert.rejects(
      withIngestionLock(async () => undefined, {
        createClient: () => {
          throw new Error("local guard should reject before creating a client");
        },
        onConnectionLoss: () => undefined,
      }),
      (error: unknown) =>
        error instanceof ApiError && error.statusCode === 409,
    );

    finishRun();
    await firstRun;
    assert.equal(client.released, true);
  });

  it("releases both locks after ingestion work fails", async () => {
    const client = new MockAdvisoryLockClient();
    const failure = new Error("ingestion failed");

    await assert.rejects(
      withIngestionLock(
        async () => {
          throw failure;
        },
        makeDependencies(client),
      ),
      (error: unknown) => error === failure,
    );

    assert.equal(client.released, true);
    assert.equal(client.ended, true);
  });

  it("returns HTTP 409 when PostgreSQL reports the advisory lock is occupied", async () => {
    const client = new MockAdvisoryLockClient();
    client.acquired = false;

    await assert.rejects(
      withIngestionLock(async () => undefined, makeDependencies(client)),
      (error: unknown) =>
        error instanceof ApiError && error.statusCode === 409,
    );

    assert.equal(client.queries.length, 2);
    assert.equal(client.released, false);
    assert.equal(client.ended, true);
  });

  it("fails closed and releases the local guard when connection establishment fails", async () => {
    const client = new MockAdvisoryLockClient();
    const failure = new Error("database connection failed");
    client.connectError = failure;

    await assert.rejects(
      withIngestionLock(async () => undefined, makeDependencies(client)),
      (error: unknown) => error === failure,
    );

    assert.equal(client.queries.length, 0);
    assert.equal(client.ended, true);
    assert.equal(client.endCalls, 1);
    assert.equal(
      await withIngestionLock(
        async () => "local guard released",
        makeDependencies(new MockAdvisoryLockClient()),
      ),
      "local guard released",
    );
  });

  it("fails stop and retains the local guard when the lock session is lost during ingestion", async () => {
    const client = new MockAdvisoryLockClient();
    const connectionError = new Error("lock connection lost");
    const observedConnectionErrors: Error[] = [];

    await assert.rejects(
      withIngestionLock(
        async () => {
          client.loseConnection(connectionError);
          return new Promise<never>(() => undefined);
        },
        makeDependencies(client, (error) => {
          observedConnectionErrors.push(error);
        }),
      ),
      /advisory-lock state is unsafe/,
    );

    assert.deepEqual(observedConnectionErrors, [connectionError]);
    assert.equal(client.ended, true);
    await assertLocalGuardHeldThenReset();
  });

  it("cleans up after an advisory-lock acquisition query failure", async () => {
    const client = new MockAdvisoryLockClient();
    const failure = new Error("advisory lock query failed");
    client.acquireError = failure;

    await assert.rejects(
      withIngestionLock(async () => undefined, makeDependencies(client)),
      (error: unknown) => error === failure,
    );

    assert.equal(client.endCalls, 1);
    assert.equal(client.ended, true);
    assert.equal(
      await withIngestionLock(
        async () => "local guard released",
        makeDependencies(new MockAdvisoryLockClient()),
      ),
      "local guard released",
    );
  });

  it("bounds advisory-lock acquisition and releases the local guard after safe cleanup", async () => {
    const client = new MockAdvisoryLockClient();
    client.acquireNeverSettles = true;

    await assert.rejects(
      withIngestionLock(
        async () => undefined,
        makeDependencies(client, undefined, { lockQueryTimeoutMs: 10 }),
      ),
      /Timed out acquiring the ingestion advisory lock/,
    );

    assert.equal(client.ended, true);
    assert.equal(client.endCalls, 1);
    assert.equal(
      await withIngestionLock(
        async () => "local guard released after connection closed",
        makeDependencies(new MockAdvisoryLockClient()),
      ),
      "local guard released after connection closed",
    );
  });

  it("cleans up after connection loss during advisory-lock acquisition", async () => {
    const client = new MockAdvisoryLockClient();
    const connectionError = new Error("connection lost during acquisition");
    client.acquireNeverSettles = true;

    const acquisition = withIngestionLock(
      async () => {
        throw new Error("ingestion must not start");
      },
      makeDependencies(client),
    );
    const acquisitionResult = acquisition.catch((error: unknown) => error);

    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(client.queries.length, 2);
    client.loseConnection(connectionError);
    const error = await acquisitionResult;

    assert.equal(error, connectionError);
    assert.equal(client.endCalls, 1);
    assert.equal(client.ended, true);
    assert.equal(
      await withIngestionLock(
        async () => "local guard released",
        makeDependencies(new MockAdvisoryLockClient()),
      ),
      "local guard released",
    );
  });

  it("fails closed after commit failure when the connection can be closed safely", async () => {
    const client = new MockAdvisoryLockClient();
    const commitError = new Error("advisory-lock transaction commit failed");
    client.commitError = commitError;

    await assert.rejects(
      withIngestionLock(async () => undefined, makeDependencies(client)),
      (error: unknown) => error === commitError,
    );

    assert.equal(client.endCalls, 1);
    assert.equal(client.ended, true);
    assert.equal(
      await withIngestionLock(
        async () => "session was closed before reuse",
        makeDependencies(new MockAdvisoryLockClient()),
      ),
      "session was closed before reuse",
    );
  });

  it("retains the local guard and fails stop when commit times out and cleanup hangs", async () => {
    const client = new MockAdvisoryLockClient();
    client.commitNeverSettles = true;
    client.endNeverSettles = true;
    const unsafeErrors: Error[] = [];

    await assert.rejects(
      withIngestionLock(
        async () => undefined,
        makeDependencies(client, (error) => unsafeErrors.push(error), {
          lockQueryTimeoutMs: 10,
          cleanupTimeoutMs: 10,
        }),
      ),
      /advisory-lock state is unsafe/,
    );

    assert.equal(client.endCalls, 1);
    assert.equal(client.ended, false);
    assert.equal(unsafeErrors.length, 1);
    await assertLocalGuardHeldThenReset();
  });

  it("keeps the original connection error when connection cleanup fails", async () => {
    const client = new MockAdvisoryLockClient();
    const connectionError = new Error("database connection failed");
    client.connectError = connectionError;
    client.endError = new Error("cleanup failed");

    await assert.rejects(
      withIngestionLock(async () => undefined, makeDependencies(client)),
      (error: unknown) => error === connectionError,
    );

    assert.equal(client.endCalls, 1);
    assert.equal(client.ended, false);
    await assertLocalGuardHeldThenReset();
  });

  it("fails stop when connection establishment times out and cleanup cannot finish", async () => {
    const client = new MockAdvisoryLockClient();
    client.connectNeverSettles = true;
    client.endNeverSettles = true;
    const unsafeErrors: Error[] = [];

    await assert.rejects(
      withIngestionLock(
        async () => undefined,
        makeDependencies(client, (error) => unsafeErrors.push(error), {
          connectionTimeoutMs: 10,
          cleanupTimeoutMs: 10,
        }),
      ),
      /Timed out connecting for the ingestion advisory lock/,
    );

    assert.equal(client.endCalls, 1);
    assert.equal(client.ended, false);
    assert.equal(unsafeErrors.length, 1);
    await assertLocalGuardHeldThenReset();
  });

  it("runs Ars Technica through the lock and preserves its response contract", async () => {
    const callOrder: string[] = [];
    let statusCode = 0;
    let responseBody: unknown;
    const handler = createFetchArsTechnicaNewsHandler(
      async (sourceName) => {
        callOrder.push(`fetch:${sourceName}`);
        return [article];
      },
      async <T>(run: () => Promise<T>): Promise<T> => {
        callOrder.push("lock:acquired");
        const result = await run();
        callOrder.push("lock:released");
        return result;
      },
    );
    const response = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(body: unknown) {
        responseBody = body;
        return this;
      },
    };

    await handler({} as never, response as never, () => undefined);

    assert.deepEqual(callOrder, [
      "lock:acquired",
      "fetch:Ars Technica",
      "lock:released",
    ]);
    assert.equal(statusCode, 200);
    assert.deepEqual(responseBody, {
      success: true,
      total: 1,
      data: [article],
    });
  });
});
