import { createHash, timingSafeEqual } from "crypto";
import { join } from "path";

import { CONF_DIR } from "utils/config/config";
import createLogger from "utils/logger";
import { normalizeSignReport, signAlertsFrom } from "utils/uosign/report.mjs";
import { readSignStore, saveSignReport } from "utils/uosign/store.mjs";

const logger = createLogger("uosign");

const STATUS_FILE = join(CONF_DIR, "uosign-status.json");

// 上报很小，给个小上限就够。
export const config = { api: { bodyParser: { sizeLimit: "4kb" } } };

// 每个打开的主页每 30 秒问一次，牌子每分钟报一次；同一种故障别每次都写日志。
const LOG_EVERY_MS = 10 * 60 * 1000;
const lastLoggedAt = {};

function logErrorSometimes(key, message) {
  const now = Date.now();
  if (now - (lastLoggedAt[key] ?? 0) < LOG_EVERY_MS) return;
  lastLoggedAt[key] = now;
  logger.error(message);
}

function sha256(value) {
  return createHash("sha256").update(String(value)).digest();
}

function tokenMatches(given) {
  const expected = process.env.UOSIGN_TOKEN;
  if (!expected || typeof given !== "string" || !given) return false;
  return timingSafeEqual(sha256(given), sha256(expected));
}

function parseBody(body) {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch (e) {
    return null;
  }
}

function describe(record) {
  return `${record.level}${record.percent === null ? "" : ` ${record.percent}%`} (${record.state})`;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  switch (req.method) {
    // 主页问：现在要不要提醒。只回提醒本身，不回口令和电压。
    case "GET": {
      const store = readSignStore(STATUS_FILE);
      if (!store.ok) {
        // 读不出 ≠ 正常，也 ≠ 没电：什么都不显示，留一条日志。
        logErrorSometimes("store", `Sign status file unreadable (${store.error}): ${STATUS_FILE}`);
        return res.status(200).json({ alerts: [] });
      }
      return res.status(200).json({ alerts: signAlertsFrom(store.devices, Date.now()) });
    }

    // 牌子报：我现在的电量。
    case "POST": {
      if (!process.env.UOSIGN_TOKEN) {
        logErrorSometimes("token", "UOSIGN_TOKEN is not set; sign reports are rejected");
        return res.status(401).json({ error: "Unauthorized" });
      }
      if (!tokenMatches(req.headers["x-sign-token"])) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const report = normalizeSignReport(parseBody(req.body));
      if (!report) {
        return res.status(400).json({ error: "Invalid sign report" });
      }

      try {
        const { record, previous, recovered } = saveSignReport(STATUS_FILE, report, Date.now());
        if (recovered) {
          logger.warn(`Sign status file was unreadable and has been rewritten: ${STATUS_FILE}`);
        }
        if (!previous || previous.level !== record.level || previous.state !== record.state) {
          logger.info(`${record.device}: ${previous ? `${describe(previous)} -> ` : ""}${describe(record)}`);
        }
        return res.status(200).json({ ok: true });
      } catch (e) {
        logger.error(`Could not save sign report: ${e.message}`);
        return res.status(500).json({ error: "Could not save sign report" });
      }
    }

    default:
      res.setHeader("Allow", ["GET", "POST"]);
      return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
