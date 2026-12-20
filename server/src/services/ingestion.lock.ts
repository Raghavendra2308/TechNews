import { Client } from "pg";
import { env } from "../config";
import { ApiError } from "../utils/ApiError";

const ADVISORY_LOCK_NAMESPACE = 0x54434846;
const ADVISORY_LOCK_ID = 0x494e4745;
const CONNECTION_TIMEOUT_MS = 6_000;
const LOCK_QUERY_TIMEOUT_MS = 5_000;
const CLEANUP_TIMEOUT_MS = 5_000;

let isIngestionRunning = false;

export interface AdvisoryLockClient {
  connect(): Promise<unknown>;
  query(
    query: string,
    values: number[],
  ): Promise<{ rows: Array<{ acquired?: boolean; released?: boolean }> }>;
  end(): Promise<void>;
  on(event: "error", listener: (error: Error) => void): this;
  removeListener(event: "error", listener: (error: Error) => void): this;
}

export interface IngestionLockDependencies {
  createClient: () => AdvisoryLockClient;
  onConnectionLoss: (error: Error) => void;
  connectionTimeoutMs?: number;
  lockQueryTimeoutMs?: number;
  cleanupTimeoutMs?: number;
}

const createPostgresLockClient = (): AdvisoryLockClient =>
  new Client({
    connectionString: env.databaseUrl,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    keepAlive: true,
    application_name: "technews-ingestion-lock",
  });

const handleUnsafeLockState = (error: Error): void => {
  console.error(
    "Ingestion lock state is unsafe; exiting to avoid continuing without distributed-lock protection.",
    error,
  );
  // The ingestion callback cannot be canceled safely once the session lock is lost.
  process.exit(1);
};

const defaultDependencies: IngestionLockDependencies = {
  createClient: createPostgresLockClient,
  onConnectionLoss: handleUnsafeLockState,
};

const withTimeout = <T>(
  operation: Promise<T>,
  timeoutMs: number,
  message: string,
): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(message)),
      timeoutMs,
    );
    operation.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

const asError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));

export const tryAcquireIngestionLock = (): boolean => {
  if (isIngestionRunning) return false;
  isIngestionRunning = true;
  return true;
};

export const releaseIngestionLock = (): void => {
  isIngestionRunning = false;
};

export const withIngestionLock = async <T>(
  run: () => Promise<T>,
  dependencies: IngestionLockDependencies = defaultDependencies,
): Promise<T> => {
  if (!tryAcquireIngestionLock()) {
    throw new ApiError(409, "A news ingestion run is already in progress");
  }

  const connectionTimeoutMs =
    dependencies.connectionTimeoutMs ?? CONNECTION_TIMEOUT_MS;
  const lockQueryTimeoutMs =
    dependencies.lockQueryTimeoutMs ?? LOCK_QUERY_TIMEOUT_MS;
  const cleanupTimeoutMs =
    dependencies.cleanupTimeoutMs ?? CLEANUP_TIMEOUT_MS;

  let client: AdvisoryLockClient | null = null;
  let connected = false;
  let distributedLockAcquired = false;
  let connectionError: Error | null = null;
  let connectionLostDuringIngestion = false;
  let ingestionInProgress = false;
  let connectionLossHandlerInvoked = false;
  let safeToReleaseLocalLock = false;
  let rejectConnectionLoss!: (error: Error) => void;
  const connectionLost = new Promise<never>((_resolve, reject) => {
    rejectConnectionLoss = reject;
  });
  const onClientError = (error: Error): void => {
    connectionError = error;
    connectionLostDuringIngestion ||= ingestionInProgress;
    if (ingestionInProgress) {
      connectionLossHandlerInvoked = true;
      dependencies.onConnectionLoss(error);
    }
    rejectConnectionLoss(error);
  };
  let runResult!: T;
  let runError: unknown;
  let runFailed = false;
  let cleanupError: Error | null = null;

  try {
    client = dependencies.createClient();
    client.on("error", onClientError);
    await Promise.race([
      withTimeout(
        client.connect(),
        connectionTimeoutMs,
        "Timed out connecting for the ingestion advisory lock",
      ),
      connectionLost,
    ]);
    connected = true;

    const lockResult = await Promise.race([
      withTimeout(
        client.query(
          "SELECT pg_try_advisory_lock($1, $2) AS acquired",
          [ADVISORY_LOCK_NAMESPACE, ADVISORY_LOCK_ID],
        ),
        lockQueryTimeoutMs,
        "Timed out acquiring the ingestion advisory lock",
      ),
      connectionLost,
    ]);

    if (lockResult.rows[0]?.acquired !== true) {
      throw new ApiError(409, "A news ingestion run is already in progress");
    }
    distributedLockAcquired = true;
    ingestionInProgress = true;
    try {
      runResult = await Promise.race([
        Promise.resolve().then(run),
        connectionLost,
      ]);
    } finally {
      ingestionInProgress = false;
    }
  } catch (error) {
    runFailed = true;
    runError = error;
  } finally {
    if (client) {
      try {
        if (connected && distributedLockAcquired && !connectionError) {
          const unlockResult = await withTimeout(
            client.query(
              "SELECT pg_advisory_unlock($1, $2) AS released",
              [ADVISORY_LOCK_NAMESPACE, ADVISORY_LOCK_ID],
            ),
            lockQueryTimeoutMs,
            "Timed out releasing the ingestion advisory lock",
          );
          if (unlockResult.rows[0]?.released !== true) {
            throw new Error(
              "PostgreSQL advisory lock was not held during release",
            );
          }
          distributedLockAcquired = false;
        }
      } catch (error) {
        cleanupError = asError(error);
      }

      try {
        await withTimeout(
          client.end(),
          cleanupTimeoutMs,
          "Timed out closing the ingestion advisory-lock connection",
        );
        connected = false;
        distributedLockAcquired = false;
        safeToReleaseLocalLock = !connectionLostDuringIngestion;
      } catch (error) {
        cleanupError ??= asError(error);
      } finally {
        client.removeListener("error", onClientError);
      }
    } else {
      safeToReleaseLocalLock = true;
    }

    if (safeToReleaseLocalLock) {
      releaseIngestionLock();
    }
  }

  if (
    connectionLostDuringIngestion ||
    (client !== null && !safeToReleaseLocalLock)
  ) {
    const unsafeStateError =
      connectionError ??
      (runFailed ? asError(runError) : null) ??
      cleanupError ??
      new Error("Could not safely release the ingestion lock connection");
    if (!connectionLossHandlerInvoked) {
      connectionLossHandlerInvoked = true;
      dependencies.onConnectionLoss(unsafeStateError);
    }
    if (runFailed && !connectionLostDuringIngestion) throw runError;
    throw new Error(
      "Ingestion stopped because its PostgreSQL advisory-lock state is unsafe",
      { cause: unsafeStateError },
    );
  }
  if (connectionError && !runFailed) throw connectionError;
  if (runFailed) throw runError;
  if (cleanupError) throw cleanupError;
  return runResult;
};
