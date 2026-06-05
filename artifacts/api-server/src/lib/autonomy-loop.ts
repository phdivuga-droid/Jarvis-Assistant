import { logger } from "./logger";
import { getOrInitSettings } from "./settings";
import { runAutonomyReport } from "../routes/business";

const CHECK_INTERVAL_MS = 10 * 60 * 1000; // check every 10 minutes

export function startAutonomyLoop(): void {
  setInterval(async () => {
    try {
      const settings = await getOrInitSettings();
      if (!settings.autonomyEnabled) return;

      const intervalMs = (settings.autonomyIntervalHours ?? 24) * 60 * 60 * 1000;
      const lastRun = settings.autonomyLastRunAt
        ? new Date(settings.autonomyLastRunAt).getTime()
        : 0;
      const now = Date.now();

      if (now - lastRun < intervalMs) return;

      logger.info("Autonomy loop: running scheduled report");
      await runAutonomyReport(false);
      logger.info("Autonomy loop: report sent");
    } catch (err) {
      logger.error({ err }, "Autonomy loop error");
    }
  }, CHECK_INTERVAL_MS);

  logger.info("Autonomy loop started (check interval: 10 min)");
}
