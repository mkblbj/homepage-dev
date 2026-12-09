import classNames from "classnames";

import styles from "./guide.module.css";
import { PLATFORM_ICONS } from "./platform-icons.mjs";

// Pieces shared by every tab: the ◎ △ × marks, pills, section headings and marked lists.
export const MARK_SYMBOL = { ok: "◎", warn: "△", ng: "×" };
const MARK_CLASS = { ok: styles.markOk, warn: styles.markWarn, ng: styles.markNg };
export const PILL_CLASS = { ok: styles.pillOk, warn: styles.pillWarn, ng: styles.pillNg };

export function Mark({ kind, size = "md" }) {
  return (
    <span className={classNames(styles.mark, styles[`mark_${size}`], MARK_CLASS[kind])} aria-hidden="true">
      {MARK_SYMBOL[kind]}
    </span>
  );
}

function Icon({ children }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

// A row's leading icon: a ◎ △ × mark, a warning triangle ("alert") or a magnifier ("search").
export function RowIcon({ kind, size = "lg" }) {
  if (kind === "alert") {
    return (
      <span className={classNames(styles.mark, styles[`mark_${size}`], styles.markAlert)}>
        <Icon>
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
          <path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
        </Icon>
      </span>
    );
  }
  if (kind === "search") {
    return (
      <span className={classNames(styles.mark, styles[`mark_${size}`], styles.markInfo)}>
        <Icon>
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3" />
        </Icon>
      </span>
    );
  }
  if (kind === "info" || kind === "caution") {
    return (
      <span
        className={classNames(styles.mark, styles[`mark_${size}`], kind === "info" ? styles.markInfo : styles.markWarn)}
        aria-hidden="true"
      >
        {kind === "info" ? "i" : "!"}
      </span>
    );
  }
  return <Mark kind={kind} size={size} />;
}

// A marketplace's mark, always shown beside its name, so screen readers skip it.
export function PlatformIcon({ id, size = 18 }) {
  const icon = PLATFORM_ICONS[id];
  if (!icon) return null;
  return (
    <svg
      className={styles.platformIcon}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={icon.color}
      aria-hidden="true"
      focusable="false"
    >
      <path d={icon.path} />
    </svg>
  );
}

export function SectionHead({ index, title }) {
  return (
    <>
      <p className={styles.sectionNum}>{String(index + 1).padStart(2, "0")}</p>
      <h2 className={styles.h2}>{title}</h2>
    </>
  );
}

// A white panel of rules, each led by its mark, optionally under a title strip. An item whose text
// is markup carries its own `key`.
export function MarkList({ items, title, className }) {
  const rows = (
    <ul>
      {items.map((item) => (
        <li key={typeof item.text === "string" ? item.text : item.key} className={styles.listRow}>
          <RowIcon kind={item.kind} size="md" />
          <p>{item.text}</p>
        </li>
      ))}
    </ul>
  );
  return (
    <div className={classNames(styles.panel, className)}>
      {title ? <p className={styles.panelTitle}>{title}</p> : null}
      {rows}
    </div>
  );
}
