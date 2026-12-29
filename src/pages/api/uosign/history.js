import { join } from "path";

import { CONF_DIR } from "utils/config/config";
import createLogger from "utils/logger";
import { HISTORY_DAYS } from "utils/uosign/days.mjs";
import { readSignHistory, signHistoryFor } from "utils/uosign/history.mjs";

const logger = createLogger("uosign");

const HISTORY_FILE = join(CONF_DIR, "uosign-history.json");

// 小组件每几分钟问一次；同一种故障别每次都写日志。
const LOG_EVERY_MS = 10 * 60 * 1000;
let lastLoggedAt = 0;

// 小组件问：最近 7 天的电量走势。只读，不需要口令（和 status 的 GET 一样只回电量）。
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const now = Date.now();
  const history = readSignHistory(HISTORY_FILE);
  if (!history.ok) {
    // 读不出：不画走势（devices: null），留一条日志。提醒和卡片上的电量不受影响。
    if (now - lastLoggedAt >= LOG_EVERY_MS) {
      lastLoggedAt = now;
      logger.error(`Sign history file unreadable (${history.error}): ${HISTORY_FILE}`);
    }
    return res.status(200).json({ now, days: HISTORY_DAYS, devices: null });
  }

  return res.status(200).json({ now, days: HISTORY_DAYS, devices: signHistoryFor(history.devices, now) });
}
