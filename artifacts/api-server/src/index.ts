import { createServer } from "node:http";
import app from "./app";
import { logger } from "./lib/logger";
import { attachTrackingSocketServer } from "./lib/tracking-realtime";
import { startQuotationNotificationScheduler } from "./services/quotation-notification-scheduler";

const rawPort = process.env["PORT"];
if (!process.env["SESSION_SECRET"]) {
  throw new Error(
    "SESSION_SECRET must be configured before the API server starts.",
  );
}

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const httpServer = createServer(app);
attachTrackingSocketServer(httpServer);

httpServer.listen(port, () => {
  logger.info({ port }, "Server listening");
  startQuotationNotificationScheduler();
});

httpServer.on("error", (err) => {
  logger.error({ err }, "Error listening on port");
  process.exit(1);
});
