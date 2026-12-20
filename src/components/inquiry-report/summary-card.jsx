import { reportHref } from "./report-api";
import { UI } from "./report-model.mjs";

// お問い合わせ日報 at the top of the 問い合わせ tab: the headline, the five figures, the summary
// points and a way into each part of the full report (/inquiry-report). Type follows the board:
// 12px headings, 11px text.
export const TONE = {
  amber: {
    value: "text-amber-600 dark:text-amber-300",
    dot: "bg-amber-500 dark:bg-amber-400",
    button:
      "border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:border-amber-300/40 dark:text-amber-100",
  },
  sky: {
    value: "text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500 dark:bg-sky-400",
    button: "border-sky-500/40 bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:border-sky-300/35 dark:text-sky-100",
  },
  violet: {
    value: "text-violet-700 dark:text-violet-300",
    dot: "bg-violet-500 dark:bg-violet-400",
    button:
      "border-violet-500/40 bg-violet-500/10 text-violet-800 hover:bg-violet-500/20 dark:border-violet-300/35 dark:text-violet-100",
  },
  emerald: { value: "text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500 dark:bg-emerald-400" },
  rose: { value: "text-rose-700 dark:text-rose-300", dot: "bg-rose-500 dark:bg-rose-400" },
};

const INK = "text-theme-900 dark:text-theme-50";
const OPEN =
  "ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-full border border-violet-500/40 bg-violet-500/10 px-3.5 text-[11px] font-bold text-violet-800 transition-colors hover:bg-violet-500/20 dark:border-violet-300/45 dark:text-violet-100";
// the same way in, at the size of the button in the widget's hero: for the card under it
const OPEN_SLIM =
  "ml-auto inline-flex items-center gap-1 rounded-full border border-violet-500/40 bg-violet-500/10 px-2.5 py-1 text-[10.5px] font-bold text-violet-800 transition-colors hover:bg-violet-500/20 dark:border-violet-300/45 dark:text-violet-100";
const INK_2 = "text-theme-700 dark:text-theme-200";
const INK_3 = "text-theme-600 dark:text-theme-300";

const SIGNAL_TONE = {
  complaint_risk: "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:border-rose-300/35 dark:text-rose-100",
  sales_opportunity:
    "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:border-emerald-300/35 dark:text-emerald-100",
};
const SIGNAL_PLAIN =
  "border-violet-500/30 bg-violet-500/[0.07] text-violet-900 dark:border-violet-300/25 dark:text-violet-100";

// 経営上の留意事項 in three lines: the one sentence the AI wrote for the owner, the count of each
// kind of business signal, and the products named in more than one conversation.
function BusinessNotes({ model, ui }) {
  return (
    <div
      data-testid="report-business"
      className="flex flex-col gap-2 rounded-xl border border-violet-500/25 bg-violet-500/[0.05] px-3 py-2.5 dark:border-violet-300/20"
    >
      <span className={`flex items-center gap-1.5 text-[10.5px] font-bold ${INK_2}`}>
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${TONE.violet.dot}`} />
        {ui.s3short}
      </span>
      {model.business ? <p className={`text-[12px] font-semibold leading-snug ${INK}`}>{model.business}</p> : null}
      {model.signals.length ? (
        <div className="flex flex-wrap gap-1.5">
          {model.signals.map((signal) => (
            <span
              key={signal.kind}
              data-signal={signal.kind}
              className={`inline-flex items-baseline gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${SIGNAL_TONE[signal.kind] || SIGNAL_PLAIN}`}
            >
              {signal.label}
              <span className={`text-[11px] font-extrabold tabular-nums ${INK}`}>{signal.count}</span>
            </span>
          ))}
        </div>
      ) : null}
      {model.products.length ? (
        <p className={`text-[10.5px] ${INK_3}`}>
          <span className="font-bold">{ui.products}：</span>
          {model.products.slice(0, 3).map((row, index) => (
            <span key={row.product}>
              {index ? "・" : ""}
              <span className={`font-semibold ${INK_2}`}>{row.product}</span> {ui.threadsN(row.threads)}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}

export function ReportIcon({ size = 20, className = "text-violet-600 dark:text-violet-300" }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  );
}

export function Chevron() {
  return (
    <svg
      aria-hidden="true"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

// `compact` (the main view, when the list of inquiries cannot be read) keeps the headline and
// the five figures and leaves the points and the section links to the list's tab and the page;
// `className` then gives it the surface of the cards around it, and `onOpen` (where the board
// names the inquiry tab) makes its button go to that tab instead of the reading page.
// `embedded` is the compact card inside a section that gives it its surface (the main view,
// under the hero that counts the inquiries): no surface of its own and no unread shops, which
// the hero already names. It keeps its own way into the inquiry tab when `onOpen` is given;
// `openLabel` lets the widget name that button as it names its own.
export default function ReportSummaryCard({
  model,
  compact = false,
  embedded = false,
  className = "",
  onOpen = null,
  openLabel = "",
}) {
  const ui = UI[model.lang];
  const short = compact || embedded;
  const sections = [
    { id: "s1", label: ui.s1, count: model.sections.s1, tone: "amber" },
    { id: "s2", label: ui.s2, count: model.sections.s2, tone: "sky" },
    { id: "s3", label: ui.s3, count: ui.items(model.sections.s3), tone: "violet" },
  ];

  return (
    <section
      data-testid="inquiry-report-card"
      data-compact={short || undefined}
      data-embedded={embedded || undefined}
      aria-label={ui.title}
      className={`flex min-w-0 flex-col ${
        embedded
          ? "gap-2.5"
          : `gap-3 p-3.5 ${
              className ||
              "mb-4 rounded-xl border border-theme-300/50 bg-theme-50/70 dark:border-white/[0.08] dark:bg-black/20"
            }`
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <ReportIcon />
        <h2 className={`text-[12px] font-bold ${INK}`}>{ui.title}</h2>
        <span className="rounded-full border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10.5px] font-bold text-violet-800 dark:border-violet-300/35 dark:text-violet-100">
          {model.dayLabel}
        </span>
        <span className={`text-[10.5px] font-medium ${INK_3}`}>
          {ui.threads(model.threadCount)}
          {model.generated ? `・${ui.created(model.generated)}` : ""}
        </span>
        {!embedded && model.unread.length > 0 ? (
          <span className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-300">
            {ui.unread}：{model.unread.join("、")}
          </span>
        ) : null}
        {embedded && onOpen ? (
          <button type="button" onClick={onOpen} className={OPEN_SLIM}>
            {openLabel || ui.openTab}
            <Chevron />
          </button>
        ) : null}
        {embedded ? null : onOpen ? (
          <button type="button" onClick={onOpen} className={OPEN}>
            {ui.openTab}
            <Chevron />
          </button>
        ) : (
          <a href={reportHref(model.day)} className={OPEN}>
            {ui.open}
            <Chevron />
          </a>
        )}
      </div>

      {model.headline ? <p className={`text-[13.5px] font-bold leading-snug ${INK}`}>{model.headline}</p> : null}

      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-5">
        {model.kpis.map((kpi) => (
          <div
            key={kpi.key}
            data-testid="report-kpi"
            className="flex min-w-0 flex-col gap-1 rounded-xl border border-theme-300/40 bg-theme-100/60 px-3 py-2.5 dark:border-white/[0.08] dark:bg-black/25"
          >
            <span className={`flex items-center gap-1.5 text-[10.5px] font-bold ${INK_2}`}>
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${TONE[kpi.tone].dot}`} />
              <span className="truncate">{kpi.label}</span>
            </span>
            <span className={`text-[22px] font-extrabold leading-none tabular-nums ${TONE[kpi.tone].value}`}>
              {kpi.value}
            </span>
            <span className={`truncate text-[10px] font-medium ${INK_3}`}>{kpi.sub}</span>
          </div>
        ))}
      </div>

      {embedded && (model.business || model.signals.length) ? <BusinessNotes model={model} ui={ui} /> : null}

      {short ? null : (
        <div className="flex flex-wrap items-start gap-x-7 gap-y-3">
          {model.points.length > 0 ? (
            <ol className="flex min-w-0 flex-[999_1_420px] flex-col gap-1.5">
              {model.points.map((point, index) => (
                // eslint-disable-next-line react/no-array-index-key
                <li key={index} className={`flex gap-2 text-[11px] leading-relaxed ${INK_2}`}>
                  <span className="mt-px inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-[10px] font-bold text-violet-800 dark:text-violet-100">
                    {index + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ol>
          ) : null}
          <nav aria-label={ui.title} className="flex min-w-0 flex-[1_1_220px] flex-col gap-1.5">
            {sections.map((section) => (
              <a
                key={section.id}
                href={reportHref(model.day, section.id)}
                className={`flex min-h-[38px] items-center gap-2 rounded-[10px] border px-3 text-[11px] font-bold transition-colors ${TONE[section.tone].button}`}
              >
                <span className="truncate">{section.label}</span>
                <span className={`ml-auto text-[12px] tabular-nums ${TONE[section.tone].value}`}>{section.count}</span>
                <Chevron />
              </a>
            ))}
          </nav>
        </div>
      )}
    </section>
  );
}
