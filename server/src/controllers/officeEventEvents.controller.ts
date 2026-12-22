import type { RequestHandler } from "express";
import { subscribeToOfficeEventUpdates } from "../services/officeEventEvents.service";

export const streamOfficeEventUpdates: RequestHandler = (
  _request,
  response,
) => {
  response.status(200).set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  response.flushHeaders();
  response.write("retry: 5000\n\n");

  const unsubscribe = subscribeToOfficeEventUpdates((update) => {
    response.write(
      `event: office-events-updated\ndata: ${JSON.stringify(update)}\n\n`,
    );
  });
  const heartbeat = setInterval(() => {
    response.write(": keep-alive\n\n");
  }, 30_000);

  response.on("close", () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
};
