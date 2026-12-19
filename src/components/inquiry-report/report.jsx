import { useRouter } from "next/router";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import useSWR from "swr";

import { logosUrl, openListUrl, reportUrl, threadsUrl } from "./report-api";
import {
  UI,
  buildReportModel,
  dayLabel,
  isDay,
  latestReportDay,
  reportLangCookie,
  reportState,
  shiftDay,
  splitQuote,
} from "./report-model.mjs";
import { ReportIcon } from "./summary-card";

import ShopLogo from "widgets/uoattention/shop-logo";
import { MERCARI_LOGO } from "widgets/uorakutensales/platform-logos.mjs";

// The full お問い合わせ日報 for one day (/inquiry-report?day=YYYY-MM-DD; the newest without a
// day). A table of contents stays beside the report while it scrolls; on a phone it sits above.
// The look is the dashboard's dark slate whatever the board's theme, as the design was drawn.

const PREVIEW = 10;
// Chinese text takes the Simplified Chinese face first, so shared characters keep their Chinese shapes.
const FONT_STACK = {
  ja: "Manrope, 'Noto Sans JP', 'Noto Sans SC', sans-serif",
  zh: "Manrope, 'Noto Sans SC', 'Noto Sans JP', sans-serif",
};
const OPEN_LIST_REFRESH = 300000;
const LOGO_REFRESH = 1800000;
// The original conversation shows its latest messages; older ones open on request.
const RECENT_MESSAGES = 4;
// A long reply (a template with its signature) shows its start until it is opened.
const LONG_MESSAGE = 360;

// shopName → logo URL, from EC Manager's shop list; Mercari shops wear Mercari's mark.
const LogoContext = createContext(new Map());

function useShopLogo(item) {
  const logos = useContext(LogoContext);
  return item.platform === "mercari" ? MERCARI_LOGO : logos.get(item.shopName) || null;
}

function ShopName({ item, size = 16, className = "text-[12px] font-bold text-slate-100" }) {
  const url = useShopLogo(item);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <ShopLogo name={item.shopName} url={url} size={size} />
      <span className={className}>{item.shop}</span>
    </span>
  );
}

const TONE_TEXT = {
  amber: "text-amber-300",
  sky: "text-sky-300",
  violet: "text-violet-300",
  emerald: "text-emerald-300",
  rose: "text-rose-300",
};
const TONE_DOT = {
  amber: "bg-amber-400",
  sky: "bg-sky-400",
  violet: "bg-violet-400",
  emerald: "bg-emerald-400",
  rose: "bg-rose-400",
};
const CHIP = {
  amber: "border-amber-300/40 bg-amber-500/10 text-amber-300",
  sky: "border-sky-300/40 bg-sky-500/10 text-sky-300",
  rose: "border-rose-300/40 bg-rose-500/10 text-rose-300",
  emerald: "border-emerald-300/40 bg-emerald-500/10 text-emerald-300",
  violet: "border-violet-300/40 bg-violet-500/10 text-violet-200",
  plain: "border-white/15 bg-white/[0.04] text-slate-200",
};
const FILTER_ON = {
  amber: "border-amber-300/45 bg-amber-500/15 text-amber-100",
  sky: "border-sky-300/45 bg-sky-500/15 text-sky-100",
};
const CARD = "rounded-xl border border-white/[0.08] bg-black/25";
const PANEL = "rounded-md bg-white/[0.08]";

function Chip({ tone = "plain", children }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-1.5 py-px text-[11px] font-bold ${CHIP[tone]}`}>
      {children}
    </span>
  );
}

function Reference({ item, ui }) {
  return (
    <>
      <ShopName item={item} />
      {item.product ? (
        <span className="text-[11.5px] text-slate-300">
          {ui.item}{" "}
          {item.product.url ? (
            <a
              href={item.product.url}
              target="_blank"
              rel="noreferrer"
              className="text-sky-300 underline hover:text-sky-100"
            >
              {item.product.label}
            </a>
          ) : (
            item.product.label
          )}
        </span>
      ) : null}
      {!item.product && item.order ? (
        <span className="text-[11.5px] text-slate-300">
          {ui.order} {item.order}
        </span>
      ) : null}
      <span className="ml-auto select-all text-[11px] text-slate-400">{item.id}</span>
    </>
  );
}

function Bubble({ message, quote, ui }) {
  const customer = message.from === "customer";
  const parts = customer ? null : splitQuote(message.text, quote);
  const marked = Boolean(parts?.some((part) => part.mark));
  const characters = Array.from(message.text);
  const long = !marked && characters.length > LONG_MESSAGE;
  const [full, setFull] = useState(false);
  let body = long && !full ? `${characters.slice(0, LONG_MESSAGE).join("")}…` : message.text;
  if (marked) {
    body = parts.map((part, index) =>
      part.mark ? (
        // eslint-disable-next-line react/no-array-index-key
        <mark key={index} className="rounded bg-sky-400/30 px-0.5 text-slate-50">
          {part.text}
        </mark>
      ) : (
        part.text
      ),
    );
  }
  return (
    <div className={`flex flex-col gap-1 ${customer ? "items-start" : "items-end"}`}>
      <span className="text-[10.5px] text-slate-400">
        <b className={customer ? "text-amber-200" : "text-sky-200"}>{customer ? ui.customer : ui.shopSide}</b>{" "}
        <span className="tabular-nums">{message.at}</span>
        {message.onDay ? <span className="ml-1.5 rounded bg-white/10 px-1 text-slate-200">{ui.onDay}</span> : null}
        {message.attachments ? <span className="ml-1.5">{ui.attachments(message.attachments)}</span> : null}
      </span>
      <div
        data-from={message.from}
        className={`max-w-[94%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-[12.5px] leading-relaxed text-slate-100 ${
          customer ? "rounded-tl-sm bg-white/[0.07]" : "rounded-tr-sm bg-sky-500/[0.12]"
        }`}
      >
        {body}
        {long && !full ? (
          <button
            type="button"
            onClick={() => setFull(true)}
            className="ml-1.5 text-[11.5px] font-semibold text-sky-300 underline hover:text-sky-100"
          >
            {ui.fullText}
          </button>
        ) : null}
      </div>
    </div>
  );
}

// The conversation as it was written (masked), opened on request: the latest messages first
// shown, older ones on a further click.
function Original({ messages, quote, ui }) {
  const [open, setOpen] = useState(false);
  const [earlier, setEarlier] = useState(false);
  const hidden = earlier ? 0 : Math.max(0, messages.length - RECENT_MESSAGES);
  return (
    <div className={open ? "rounded-lg border border-white/[0.08] bg-black/20" : "-my-0.5"}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex min-h-[28px] items-center gap-1.5 text-left text-[11.5px] font-semibold text-slate-400 hover:text-slate-100 ${
          open ? "w-full px-2.5 text-slate-200" : ""
        }`}
      >
        <span aria-hidden="true" className={`inline-block transition-transform ${open ? "rotate-90" : ""}`}>
          ▸
        </span>
        {ui.original(messages.length)}
      </button>
      {open ? (
        <div className="flex flex-col gap-2.5 border-t border-white/[0.08] p-2.5">
          <p className="text-[10.5px] text-slate-400">{ui.masked}</p>
          {hidden ? (
            <button
              type="button"
              onClick={() => setEarlier(true)}
              className="self-center text-[11.5px] font-semibold text-slate-300 underline hover:text-slate-100"
            >
              {ui.earlier(hidden)}
            </button>
          ) : null}
          {messages.slice(hidden).map((message, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <Bubble key={`${hidden + index}-${message.at}`} message={message} quote={quote} ui={ui} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

// A finding: what it is about, the note (which quotes both sides where the AI wrote one), and
// the conversation itself on request. A quoted excerpt is marked in the original; without the
// original it stands under the note.
function Finding({ item, ui, chips = null, quote = null, dim = false }) {
  const messages = item.talk?.messages ?? [];
  return (
    <article className={`flex flex-col gap-2 px-3.5 py-3 ${CARD} ${dim ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {chips}
        <Reference item={item} ui={ui} />
      </div>
      {item.text ? <p className="text-[13px] leading-relaxed text-slate-200">{item.text}</p> : null}
      {quote && !messages.length ? (
        <p className="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[12px] leading-relaxed text-slate-300">
          {ui.quote}「{quote}」
        </p>
      ) : null}
      {messages.length ? <Original messages={messages} quote={quote} ui={ui} /> : null}
    </article>
  );
}

function FilterButton({ on, tone, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition-colors ${
        on ? FILTER_ON[tone] : "border-white/[0.12] text-slate-300 hover:border-white/25 hover:text-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function MoreButton({ hidden, onClick, ui }) {
  if (hidden <= 0) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[38px] rounded-[10px] border border-dashed border-white/20 text-[12px] font-semibold text-slate-200 hover:border-white/35"
    >
      {ui.more(hidden)}
    </button>
  );
}

function SectionTitle({ id, tone, children, count }) {
  return (
    <h2 id={id} className="flex scroll-mt-4 items-center gap-2.5 text-[16px] font-bold text-slate-50">
      <span aria-hidden="true" className={`h-[18px] w-1 rounded-sm ${TONE_DOT[tone]}`} />
      {children}
      {count !== undefined ? (
        <span className={`rounded-full bg-white/[0.08] px-2.5 py-px text-[12px] ${TONE_TEXT[tone]}`}>{count}</span>
      ) : null}
    </h2>
  );
}

function SubTitle({ id, children, hint }) {
  return (
    <h3 id={id} className="mt-2 scroll-mt-4 text-[13.5px] font-bold text-slate-100">
      {children}
      {hint ? <span className="ml-2 text-[11.5px] font-medium text-slate-300">{hint}</span> : null}
    </h3>
  );
}

function None({ ui }) {
  return <p className={`px-3.5 py-2.5 text-[12.5px] text-emerald-300 ${CARD}`}>{ui.noneFound}</p>;
}

function Collapsible({ id, title, count, children }) {
  return (
    <details id={id} className={`scroll-mt-4 ${CARD} group`}>
      <summary className="flex min-h-[42px] cursor-pointer list-none items-center px-3.5 text-[12.5px] font-semibold text-slate-100">
        {title}
        <span className="ml-auto text-slate-300">
          {count} <span className="inline-block transition-transform group-open:rotate-90">▸</span>
        </span>
      </summary>
      <div className="flex flex-col gap-2 border-t border-white/[0.08] p-3">{children}</div>
    </details>
  );
}

function Header({ ui, lang, onLang, currentDay, latest, onDay, meta }) {
  const canNext = currentDay && currentDay < latest;
  const step =
    "h-8 w-8 rounded-full text-[15px] text-slate-300 hover:bg-white/10 disabled:text-slate-600 disabled:hover:bg-transparent";
  return (
    <header
      className={`flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3 shadow-md shadow-slate-900/20 ${PANEL}`}
    >
      <a
        href="/"
        className="inline-flex min-h-[32px] items-center text-[12px] font-semibold text-slate-300 hover:text-slate-50"
      >
        ‹ {ui.back}
      </a>
      <span aria-hidden="true" className="h-5 w-px bg-white/15" />
      <ReportIcon size={22} className="text-violet-300" />
      <h1 className="text-[18px] font-bold text-slate-50">{ui.title}</h1>
      <div className="inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-black/25 p-0.5">
        <button
          type="button"
          aria-label={ui.prevDay}
          disabled={!currentDay}
          onClick={() => onDay(shiftDay(currentDay, -1))}
          className={step}
        >
          ‹
        </button>
        <label className="relative inline-flex h-8 items-center rounded-full bg-violet-500/20 px-3 text-[12.5px] font-bold text-violet-50">
          <span className="sr-only">{ui.pickDay}</span>
          <span aria-hidden="true">
            {currentDay ? `${currentDay.slice(0, 4)}/${dayLabel(currentDay, lang)}` : "—"} ▾
          </span>
          <input
            type="date"
            value={currentDay || ""}
            max={latest}
            onChange={(event) => isDay(event.target.value) && onDay(event.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        <button
          type="button"
          aria-label={ui.nextDay}
          disabled={!canNext}
          onClick={() => onDay(shiftDay(currentDay, 1))}
          className={step}
        >
          ›
        </button>
      </div>
      {meta ? <span className="text-[11px] text-slate-300">{meta}</span> : null}
      <div
        role="group"
        aria-label={ui.lang}
        className="ml-auto inline-flex rounded-full border border-white/10 bg-black/25 p-0.5"
      >
        {[
          ["ja", "日本語"],
          ["zh", "中文"],
        ].map(([code, name]) => (
          <button
            key={code}
            type="button"
            aria-pressed={lang === code}
            onClick={() => onLang(code)}
            className={`h-[30px] rounded-full px-3 text-[11.5px] font-bold ${
              lang === code ? "bg-white/15 text-slate-50" : "text-slate-300 hover:text-slate-100"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
    </header>
  );
}

function Kpis({ model }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {model.kpis.map((kpi) => (
        <div
          key={kpi.key}
          className="flex min-w-0 flex-col gap-1 rounded-xl border border-white/[0.08] bg-white/[0.06] px-3.5 py-3"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[kpi.tone]}`} />
            <span className="truncate">{kpi.label}</span>
          </span>
          <span className={`text-[26px] font-extrabold leading-none tabular-nums ${TONE_TEXT[kpi.tone]}`}>
            {kpi.value}
          </span>
          <span className="truncate text-[10.5px] text-slate-300">{kpi.sub}</span>
        </div>
      ))}
    </div>
  );
}

function tocEntries(model, ui) {
  return [
    { id: "pts", label: ui.points, level: 0 },
    { id: "s1", label: ui.s1, level: 0, tone: "amber", count: model.now.length },
    { id: "s1d", label: ui.due, level: 1, count: model.promisesDue.length },
    { id: "s2", label: ui.s2, level: 0, tone: "sky" },
    { id: "s2i", label: ui.issues, level: 1, count: model.issues.length },
    { id: "s2s", label: ui.slow, level: 1, count: model.slow.length },
    { id: "s2t", label: ui.typos, level: 1, count: model.typos.length },
    { id: "s2n", label: ui.target, level: 1, count: model.targets.length },
    { id: "s3", label: ui.s3, level: 0, tone: "violet" },
    { id: "s3p", label: ui.products, level: 1, count: model.products.length },
    { id: "s3r", label: ui.risk, level: 1, count: model.risks.length },
    { id: "s3o", label: ui.chance, level: 1, count: model.chances.length },
    { id: "s3i", label: ui.productIssues.replace(/（.*$/, ""), level: 1, count: model.productIssues.length },
    { id: "s3c", label: ui.cancel, level: 1, count: model.cancellations.length },
    { id: "s3l", label: ui.later, level: 1, count: model.later.length },
  ];
}

// The heading last scrolled past is the one the table of contents marks.
function useActiveSection(ids) {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join(",");
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onScroll = () => {
      let current = ids[0];
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= 120) current = id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}

function Toc({ model, ui }) {
  const entries = tocEntries(model, ui);
  const active = useActiveSection(entries.map((entry) => entry.id));
  return (
    <nav
      aria-label={ui.toc}
      className={`flex min-w-0 flex-[1_1_220px] flex-col gap-0.5 p-3 text-[12px] lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:max-w-[260px] lg:overflow-y-auto ${PANEL}`}
    >
      <span className="px-2 py-1 text-[10.5px] font-bold tracking-[0.08em] text-slate-400">{ui.toc}</span>
      {entries.map((entry) => {
        const on = entry.id === active;
        return (
          <a
            key={entry.id}
            href={`#${entry.id}`}
            aria-current={on ? "location" : undefined}
            className={`flex items-center gap-1.5 rounded-lg ${entry.level ? "py-[5px] pl-[26px] pr-2" : "px-2 py-[7px] font-semibold"} ${
              on
                ? "bg-white/[0.1] text-slate-50"
                : entry.level
                  ? "text-slate-300 hover:text-slate-100"
                  : "text-slate-200 hover:text-slate-50"
            }`}
          >
            {entry.tone ? (
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[entry.tone]}`} />
            ) : null}
            <span className="min-w-0 truncate">{entry.label}</span>
            {entry.count !== undefined ? (
              <span className="ml-auto tabular-nums text-slate-400">{entry.count}</span>
            ) : null}
          </a>
        );
      })}
    </nav>
  );
}

function FollowUps({ model, ui }) {
  const [shop, setShop] = useState(null);
  const [hideHandled, setHideHandled] = useState(true);
  const [all, setAll] = useState(false);
  const rows = model.now.filter((item) => (!shop || item.shop === shop) && !(hideHandled && item.handled));
  const shown = all ? rows : rows.slice(0, PREVIEW);
  return (
    <section aria-labelledby="s1" className="flex flex-col gap-2.5">
      <SectionTitle id="s1" tone="amber" count={model.now.length}>
        {ui.s1}
      </SectionTitle>
      {model.now.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterButton on={!shop} tone="amber" onClick={() => setShop(null)}>
            {ui.allShops} {model.now.length}
          </FilterButton>
          {model.shops.map((entry) => (
            <FilterButton key={entry.shop} on={shop === entry.shop} tone="amber" onClick={() => setShop(entry.shop)}>
              <ShopName item={entry} size={15} className="" /> {entry.count}
            </FilterButton>
          ))}
          {model.handledCount > 0 ? (
            <label className="ml-auto inline-flex items-center gap-1.5 text-[11.5px] text-slate-300">
              <input
                type="checkbox"
                checked={hideHandled}
                onChange={(event) => setHideHandled(event.target.checked)}
                className="rounded accent-emerald-400"
              />
              {ui.hideHandled(model.handledCount)}
            </label>
          ) : null}
        </div>
      ) : (
        <None ui={ui} />
      )}
      {shown.map((item) => (
        <Finding
          key={item.id}
          item={item}
          ui={ui}
          dim={item.handled}
          chips={
            <>
              {item.handled ? <Chip tone="emerald">{ui.handled}</Chip> : null}
              {item.reasons.map((reason) => (
                <Chip key={reason.key} tone="amber">
                  {reason.label}
                  {reason.key === "unanswered" && item.waited ? `・${item.waited}` : ""}
                </Chip>
              ))}
              {item.angry ? <Chip tone="rose">{ui.angry}</Chip> : null}
            </>
          }
        />
      ))}
      <MoreButton hidden={rows.length - shown.length} onClick={() => setAll(true)} ui={ui} />

      <SubTitle id="s1d" hint={model.promisesDue.length ? ui.dueHint : null}>
        {ui.due}（{model.promisesDue.length}）
      </SubTitle>
      {model.promisesDue.length ? (
        model.promisesDue.map((item) => (
          <Finding key={`${item.id}-${item.text}`} item={item} ui={ui} chips={<Chip tone="amber">{item.due}</Chip>} />
        ))
      ) : (
        <None ui={ui} />
      )}
    </section>
  );
}

function ReplySuggestions({ model, ui }) {
  const [kind, setKind] = useState(null);
  const [all, setAll] = useState(false);
  const rows = model.issues.filter((item) => !kind || item.kind === kind);
  const shown = all ? rows : rows.slice(0, PREVIEW);
  return (
    <section aria-labelledby="s2" className="flex flex-col gap-2.5">
      <SectionTitle id="s2" tone="sky">
        {ui.s2}
      </SectionTitle>
      <SubTitle id="s2i">
        {ui.issues}（{model.issues.length}）
      </SubTitle>
      {model.issues.length ? (
        <div className="flex flex-wrap gap-1.5">
          <FilterButton on={!kind} tone="sky" onClick={() => setKind(null)}>
            {ui.allKinds} {model.issues.length}
          </FilterButton>
          {model.issueKinds.map((entry) => (
            <FilterButton key={entry.kind} on={kind === entry.kind} tone="sky" onClick={() => setKind(entry.kind)}>
              {entry.label} {entry.count}
            </FilterButton>
          ))}
        </div>
      ) : (
        <None ui={ui} />
      )}
      {shown.map((item, index) => (
        <Finding
          // one thread can carry more than one suggestion
          // eslint-disable-next-line react/no-array-index-key
          key={`${item.id}-${index}`}
          item={item}
          ui={ui}
          quote={item.quote}
          chips={
            <>
              <Chip tone="sky">{item.kindLabel}</Chip>
              <span className="text-[11px] text-slate-300">{item.certainty}</span>
            </>
          }
        />
      ))}
      <MoreButton hidden={rows.length - shown.length} onClick={() => setAll(true)} ui={ui} />

      <SubTitle id="s2s">
        {ui.slow}（{model.slow.length}）
      </SubTitle>
      {model.slow.length ? (
        model.slow.map((item, index) => (
          <Finding
            // eslint-disable-next-line react/no-array-index-key
            key={`${item.id}-${index}`}
            item={{ ...item, text: ui.span(item.askedAt, item.repliedAt) }}
            ui={ui}
            chips={<Chip tone="sky">{item.hours !== null ? ui.hours(item.hours) : "—"}</Chip>}
          />
        ))
      ) : (
        <None ui={ui} />
      )}

      <SubTitle id="s2t">{ui.typos}</SubTitle>
      {model.typos.length ? (
        model.typos.map((typo) => <TypoRow key={typo.wrong} typo={typo} ui={ui} />)
      ) : (
        <None ui={ui} />
      )}

      <SubTitle id="s2n">
        {ui.target}（{model.targets.length}）
      </SubTitle>
      {model.targets.length ? (
        model.targets.map((item, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <Finding
            key={`${item.id}-${index}`}
            item={{ ...item, text: item.names ? `${item.label}：${item.names}` : item.label }}
            ui={ui}
            chips={<Chip tone="rose">{item.at}</Chip>}
          />
        ))
      ) : (
        <None ui={ui} />
      )}
    </section>
  );
}

// A template typo, and on request the conversations it was found in.
function TypoRow({ typo, ui }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`flex flex-col gap-2 px-3.5 py-2.5 ${CARD}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] leading-relaxed text-slate-200">
        <span>
          「{typo.wrong}」→「{typo.right}」<b className="ml-1 text-sky-300">×{typo.count}</b>
        </span>
        {typo.threads.length ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="ml-auto text-[11.5px] font-semibold text-slate-300 underline hover:text-slate-100"
          >
            {ui.typoWhere(typo.threads.length)}
          </button>
        ) : null}
      </div>
      {open ? typo.threads.map((item) => <Finding key={item.id} item={{ ...item, text: "" }} ui={ui} />) : null}
    </div>
  );
}

function SignalList({ rows, ui, tone }) {
  return rows.map((item, index) => (
    <Finding
      // eslint-disable-next-line react/no-array-index-key
      key={`${item.id}-${index}`}
      item={item}
      ui={ui}
      chips={item.kindLabel ? <Chip tone={tone}>{item.kindLabel}</Chip> : null}
    />
  ));
}

function BusinessNotes({ model, ui }) {
  return (
    <section aria-labelledby="s3" className="flex flex-col gap-2.5">
      <SectionTitle id="s3" tone="violet">
        {ui.s3}
      </SectionTitle>
      {model.signals.length ? (
        <div className={`flex flex-col gap-2 px-3.5 py-3 text-[12px] text-slate-200 ${CARD}`} aria-label={ui.counts}>
          {model.signals.map((signal) => (
            <div key={signal.kind} className="flex items-center gap-2.5">
              <span className="w-[140px] shrink-0 truncate">{signal.label}</span>
              <span className="h-2 flex-1 rounded bg-white/[0.06]">
                <span className="block h-2 rounded bg-violet-400" style={{ width: `${signal.share}%` }} />
              </span>
              <b className="w-7 shrink-0 text-right tabular-nums text-slate-50">{signal.count}</b>
            </div>
          ))}
        </div>
      ) : (
        <None ui={ui} />
      )}

      <SubTitle id="s3p">{ui.products}</SubTitle>
      {model.products.length ? (
        <div className="overflow-x-auto rounded-[10px]">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 overflow-clip rounded-[10px] bg-black/25 text-[12px]">
            <thead>
              <tr className="text-left text-[11px] text-slate-300">
                <th scope="col" className="w-[22%] border-b border-white/[0.08] bg-white/[0.04] px-2.5 py-2 font-bold">
                  {ui.product}
                </th>
                <th
                  scope="col"
                  className="w-[8%] border-b border-white/[0.08] bg-white/[0.04] px-2.5 py-2 text-right font-bold"
                >
                  {ui.count}
                </th>
                <th scope="col" className="w-[26%] border-b border-white/[0.08] bg-white/[0.04] px-2.5 py-2 font-bold">
                  {ui.breakdown}
                </th>
                <th scope="col" className="w-[44%] border-b border-white/[0.08] bg-white/[0.04] px-2.5 py-2 font-bold">
                  {ui.content}
                </th>
              </tr>
            </thead>
            <tbody className="align-top text-slate-200 [&_tr:last-child_td]:border-b-0">
              {model.products.map((row) => (
                <tr key={row.product}>
                  <td className="border-b border-white/[0.08] px-2.5 py-2 font-semibold">{row.product}</td>
                  <td className="border-b border-white/[0.08] px-2.5 py-2 text-right font-bold tabular-nums">
                    {row.threads}
                  </td>
                  <td className="border-b border-white/[0.08] px-2.5 py-2">{row.kinds}</td>
                  <td className="border-b border-white/[0.08] px-2.5 py-2 leading-relaxed">{row.notes.join(" / ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <None ui={ui} />
      )}

      <SubTitle id="s3r">
        {ui.risk}（{model.risks.length}）
      </SubTitle>
      {model.risks.length ? <SignalList rows={model.risks} ui={ui} tone="rose" /> : <None ui={ui} />}

      <SubTitle id="s3o">
        {ui.chance}（{model.chances.length}）
      </SubTitle>
      {model.chances.length ? <SignalList rows={model.chances} ui={ui} tone="emerald" /> : <None ui={ui} />}

      <div className="mt-2 flex flex-col gap-2">
        <Collapsible id="s3i" title={ui.productIssues} count={model.productIssues.length}>
          {model.delays.length ? (
            <p className="text-[12px] leading-relaxed text-slate-300">
              {ui.delays}：{model.delays.map((row) => `${row.product} ×${row.count}`).join("、")}
            </p>
          ) : null}
          <SignalList rows={model.productIssues} ui={ui} tone="violet" />
        </Collapsible>
        <Collapsible id="s3c" title={ui.cancel} count={model.cancellations.length}>
          <SignalList rows={model.cancellations} ui={ui} tone="violet" />
        </Collapsible>
        <Collapsible id="s3l" title={ui.later} count={model.later.length}>
          {model.later.map((item, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <Finding key={`${item.id}-${index}`} item={item} ui={ui} chips={<Chip tone="amber">{item.due}</Chip>} />
          ))}
        </Collapsible>
      </div>
    </section>
  );
}

function Message({ children }) {
  return <p className={`px-4 py-6 text-[13px] text-slate-200 ${PANEL}`}>{children}</p>;
}

export default function InquiryReport({ widget, initialDay = null, initialLang = "ja" }) {
  const router = useRouter();
  const [lang, setLang] = useState(initialLang);
  const queryDay = Array.isArray(router.query.day) ? router.query.day[0] : router.query.day;
  const day = isDay(queryDay) ? queryDay : initialDay;
  const ui = UI[lang];

  const { data, error } = useSWR(reportUrl(widget, day));
  const { data: open } = useSWR(openListUrl(widget), { refreshInterval: OPEN_LIST_REFRESH });
  const state = widget ? reportState(data, error) : "error";
  // the conversations go with the day the report turned out to be (the newest has no day asked)
  const { data: threads } = useSWR(state === "ok" ? threadsUrl(widget, data.day) : null);
  const { data: logoList } = useSWR(logosUrl(widget), { refreshInterval: LOGO_REFRESH });
  const logos = useMemo(
    () => new Map((logoList?.shops || []).map((shop) => [shop.shopName, shop.logoUrl || null])),
    [logoList],
  );
  const model = useMemo(
    () => (state === "ok" ? buildReportModel(data, lang, open, threads) : null),
    [state, data, lang, open, threads],
  );

  const latest = latestReportDay();
  const currentDay = model?.day || day;

  function changeLang(next) {
    if (next === lang || !UI[next]) return;
    setLang(next);
    document.cookie = reportLangCookie(next);
  }

  function changeDay(next) {
    if (!isDay(next) || next > latest) return;
    router.push({ pathname: router.pathname, query: { ...router.query, day: next } }, undefined, { shallow: true });
  }

  const meta = model
    ? [
        ui.threads(model.threadCount),
        model.aiMissing ? ui.aiMissing(model.aiMissing) : null,
        model.generated ? ui.created(model.generated) : null,
      ]
        .filter(Boolean)
        .join("・")
    : null;

  return (
    <LogoContext.Provider value={logos}>
      <div
        lang={lang === "zh" ? "zh-Hans" : "ja"}
        style={{ fontFamily: FONT_STACK[lang] }}
        className="min-h-screen bg-[#1e293b] text-slate-200"
      >
        <div className="mx-auto flex max-w-[1360px] flex-col gap-3.5 px-3 pb-14 pt-6 sm:px-6 lg:px-10">
          <Header
            ui={ui}
            lang={lang}
            onLang={changeLang}
            currentDay={currentDay}
            latest={latest}
            onDay={changeDay}
            meta={meta}
          />
          {state === "loading" ? <Message>{ui.loading}</Message> : null}
          {state === "missing" ? <Message>{ui.noReport(currentDay ? dayLabel(currentDay, lang) : "")}</Message> : null}
          {state === "error" ? <Message>{ui.loadError}</Message> : null}
          {model ? (
            <>
              <Kpis model={model} />
              {model.unread.length > 0 ? (
                <p className="text-[11.5px] font-semibold text-amber-300">
                  {ui.unread}：{model.unread.join("、")}
                </p>
              ) : null}
              <div className="flex flex-wrap items-start gap-5">
                <Toc model={model} ui={ui} />
                <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
                  <section
                    id="pts"
                    aria-label={ui.points}
                    className={`flex scroll-mt-4 flex-col gap-2.5 px-[18px] py-4 ${PANEL}`}
                  >
                    {model.headline ? (
                      <p className="text-[16px] font-bold leading-normal text-slate-50">{model.headline}</p>
                    ) : null}
                    {model.points.length ? (
                      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-slate-200">
                        {model.points.map((point, index) => (
                          // eslint-disable-next-line react/no-array-index-key
                          <li key={index}>{point}</li>
                        ))}
                      </ol>
                    ) : null}
                  </section>
                  <FollowUps key={`now-${model.day}`} model={model} ui={ui} />
                  <ReplySuggestions key={`cs-${model.day}`} model={model} ui={ui} />
                  <BusinessNotes model={model} ui={ui} />
                </main>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </LogoContext.Provider>
  );
}
