import type { RequestAuthContext } from "../../../../src/auth/index.js";
import {
  checkCreditsAvailable,
  finalizeMeteredRequest,
} from "../../../../src/billing/index.js";
import { db } from "../../../../src/db/index.js";
import { parseMonitorCondition, type MonitorCondition } from "../../../../src/monitors/conditions.js";
import { sendMonitorNotifications } from "../../../../src/monitors/notify.js";
import { runMonitorCheck } from "../../../../src/monitors/runner.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Scheduled Vercel Cron: evaluates due active web monitors, charges credits,
 * checks typesafe conditions or content diffs, and sends Email + Webhook alerts.
 */
export async function GET(req: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const dueMonitors = await db.listDueWebMonitors(20);
    let checked = 0;
    let triggered = 0;
    let skippedNoCredits = 0;
    const results: Array<{
      id: string;
      url: string;
      triggered: boolean;
      diffSummary: string;
      notificationStatus?: string | null;
    }> = [];

    for (const monitor of dueMonitors) {
      const start = performance.now();
      const user = await db.getUserById(monitor.userId);
      if (!user) continue;

      const auth: RequestAuthContext = {
        authenticated: true,
        isSystemKey: false,
        isAnonymousAllowed: false,
        user,
      };

      const estPages =
        monitor.mode === "site"
          ? Math.min(25, Math.max(1, monitor.maxPages || 5))
          : Math.max(1, monitor.urls.length);

      const creditPrecheck = await checkCreditsAvailable(auth, {
        endpoint: "/v1/monitors",
        pagesCount: estPages,
      });

      if (!creditPrecheck.allowed) {
        skippedNoCredits += 1;
        continue;
      }

      let parsedCondition: MonitorCondition | null = null;
      if (monitor.condition) {
        try {
          parsedCondition = parseMonitorCondition(monitor.condition);
        } catch {
          parsedCondition = null;
        }
      }

      const checkResult = await runMonitorCheck({
        mode: monitor.mode,
        url: monitor.url,
        urls: monitor.urls,
        maxPages: monitor.maxPages,
        watchFor: monitor.watchFor,
        condition: parsedCondition,
        bypassCache: true,
        isInitialBaseline: false,
        previousContentHash: monitor.lastContentHash,
        previousSnapshot: monitor.lastSnapshot,
        previousTitle: monitor.lastTitle,
        previousTargetSnapshots: monitor.targetSnapshots,
      });

      let notificationStatus: string | null = null;
      if (checkResult.triggered) {
        triggered += 1;
        const notif = await sendMonitorNotifications({
          monitor,
          userEmail: user.email,
          userWebhookUrl: user.webhookUrl,
          checkResult,
        });
        notificationStatus = notif.summary;
      }

      await db.recordWebMonitorCheck(monitor.id, {
        urls: checkResult.trackedUrls,
        contentHash: checkResult.contentHash,
        title: checkResult.title,
        snapshot: checkResult.snapshot,
        diffSummary: checkResult.diffSummary,
        conditionMet: checkResult.conditionMet,
        triggered: checkResult.triggered,
        notificationStatus,
        targetSnapshots: checkResult.targetSnapshots,
        checkedAt: checkResult.checkedAt,
      });

      const latencyMs = Math.round(performance.now() - start);
      await finalizeMeteredRequest({
        auth,
        costInput: {
          endpoint: "/v1/monitors",
          pagesCount: checkResult.pagesChecked,
        },
        targetUrlOrQuery: monitor.url,
        cacheHit: false,
        cacheLayer: "miss",
        latencyMs,
      });

      checked += 1;
      results.push({
        id: monitor.id,
        url: monitor.url,
        triggered: checkResult.triggered,
        diffSummary: checkResult.diffSummary,
        notificationStatus,
      });
    }

    return Response.json({
      ok: true,
      due: dueMonitors.length,
      checked,
      triggered,
      skippedNoCredits,
      results,
    });
  } catch (err) {
    console.error("[cron] monitors failed", { error: (err as Error).message });
    return Response.json({ error: "Monitor cron failed" }, { status: 500 });
  }
}
