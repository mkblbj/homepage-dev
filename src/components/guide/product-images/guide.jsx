import classNames from "classnames";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { AMAZON_CONTENT } from "./content-amazon";
import { OVERVIEW_CONTENT } from "./content-overview";
import { RAKUTEN_CONTENT } from "./content-rakuten";
import { SHELL } from "./content-shell.mjs";
import styles from "./guide.module.css";
import { PlatformIcon } from "./parts";
import { PLATFORM_IDS, PLATFORM_SECTIONS } from "./platforms.mjs";
import { AMAZON_VIEWS } from "./sections-amazon";
import { OVERVIEW_VIEWS } from "./sections-overview";
import { RAKUTEN_VIEWS } from "./sections-rakuten";

// The product-image guide: a shared header and tab row, then one tab's sections beside a side
// navigation that stays in view (a pinned row on phones) and marks the section being read.
export const GUIDE_CONTENT = { overview: OVERVIEW_CONTENT, rakuten: RAKUTEN_CONTENT, amazon: AMAZON_CONTENT };
const VIEWS = { overview: OVERVIEW_VIEWS, rakuten: RAKUTEN_VIEWS, amazon: AMAZON_VIEWS };

// Where a section counts as "being read": its top has passed this line below the viewport top.
const READING_LINE = 120;

function useActiveSection(ids) {
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      let current = ids[0];
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= READING_LINE) current = id;
      }
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setActive(atBottom ? ids[ids.length - 1] : current);
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [ids]);

  return ids.includes(active) ? active : ids[0];
}

// The page owns the document while it is open: a light background behind overscroll (the rest
// of the site may be in dark mode) and smooth scrolling for the in-page links.
function usePageChrome(htmlLang) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = {
      lang: root.lang,
      background: root.style.backgroundColor,
      scroll: root.style.scrollBehavior,
    };
    root.style.backgroundColor = "#F5F6F8";
    root.style.scrollBehavior = "smooth";
    return () => {
      root.lang = previous.lang;
      root.style.backgroundColor = previous.background;
      root.style.scrollBehavior = previous.scroll;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = htmlLang;
  }, [htmlLang]);
}

function SideNav({ ids, content, shell, active }) {
  const navRef = useRef(null);

  // On a phone the navigation is one scrolling row; keep the current section's tab in view.
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector(`[data-section="${active}"]`);
    if (!nav || !link || nav.scrollWidth <= nav.clientWidth) return;
    const left = link.offsetLeft - 16;
    if (typeof nav.scrollTo === "function") nav.scrollTo({ left, behavior: "smooth" });
  }, [active]);

  return (
    <aside className={styles.aside}>
      <p className={styles.asideLabel}>{shell.toc}</p>
      <nav ref={navRef} aria-label={shell.toc} className={styles.toc}>
        {ids.map((id) => (
          <a
            key={id}
            href={`#${id}`}
            data-section={id}
            aria-current={active === id ? "location" : undefined}
            className={classNames(styles.tocLink, active === id && styles.tocLinkActive)}
          >
            {content[id].nav}
          </a>
        ))}
      </nav>
      <div className={styles.asideExtra}>
        <p className={styles.asideLabel}>{content.officialLabel ?? shell.official}</p>
        <div className={styles.asideLinks}>
          {content.officialLinks.map((link) => (
            <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </aside>
  );
}

function PlatformIntro({ platform, intro }) {
  if (!intro) return null;
  return (
    <div className={styles.intro}>
      <p className={styles.introTitle}>
        <PlatformIcon id={platform} size={22} />
        {intro.title}
      </p>
      {intro.lead ? <p className={styles.introLead}>{intro.lead}</p> : null}
      {intro.inLabel ? (
        <div className={styles.scope}>
          <div className={classNames(styles.scopeBox, styles.scopeIn)}>
            <p className={styles.scopeLabel}>{intro.inLabel}</p>
            <p className={styles.scopeText}>{intro.inText}</p>
          </div>
          <div className={classNames(styles.scopeBox, styles.scopeOut)}>
            <p className={styles.scopeLabel}>{intro.outLabel}</p>
            <p className={styles.scopeText}>{intro.outText}</p>
          </div>
        </div>
      ) : null}
      {intro.note ? <p className={styles.introNote}>{intro.note}</p> : null}
    </div>
  );
}

export default function ProductImageGuide({ platform, lang, onLangChange, tabHref, siteTitle = null }) {
  const shell = SHELL[lang];
  const content = GUIDE_CONTENT[platform][lang];
  const ids = PLATFORM_SECTIONS[platform];
  const views = VIEWS[platform];
  const active = useActiveSection(ids);
  usePageChrome(shell.htmlLang);

  return (
    <div className={classNames(styles.page, lang === "ja" ? styles.ja : styles.zh)} lang={shell.htmlLang}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.crumbs}>
            <Link href="/" className={styles.back}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 18l-6-6 6-6" />
              </svg>
              {siteTitle || shell.back}
            </Link>
            <span className={styles.crumbDivider} aria-hidden="true" />
            <span className={styles.crumb}>{shell.crumb}</span>
          </div>
          <div role="group" aria-label={shell.langNav} className={styles.langSwitch}>
            {[
              ["zh", "中文"],
              ["ja", "日本語"],
            ].map(([code, label]) => (
              <button
                key={code}
                type="button"
                lang={code === "zh" ? "zh-CN" : "ja"}
                aria-pressed={lang === code}
                className={classNames(styles.langButton, lang === code && styles.langButtonActive)}
                onClick={() => onLangChange(code)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <p className={styles.eyebrow}>{shell.eyebrow}</p>
          <h1 className={styles.title}>{shell.title}</h1>
          <p className={styles.lead}>{shell.lead}</p>
          <nav aria-label={shell.platformNav} className={styles.tabs}>
            {PLATFORM_IDS.map((id) => (
              <Link
                key={id}
                href={tabHref(id)}
                aria-current={id === platform ? "page" : undefined}
                className={classNames(styles.tab, id === platform && styles.tabActive)}
              >
                <PlatformIcon id={id} />
                {shell.tabs[id]}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <div className={styles.layout}>
        <SideNav ids={ids} content={content} shell={shell} active={active} />
        <main className={styles.main}>
          <PlatformIntro platform={platform} intro={content.intro} />
          {ids.map((id, index) => {
            const View = views[id];
            return <View key={id} data={content[id]} index={index} tabHref={tabHref} />;
          })}
          <footer className={styles.footer}>
            {content.footer.title ? <p className={styles.footerTitle}>{content.footer.title}</p> : null}
            {content.footer.links ? (
              <div className={styles.footerLinks}>
                {content.footer.links.map((link) => (
                  <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                ))}
              </div>
            ) : null}
            <p className={styles.footerNote}>{content.footer.note}</p>
          </footer>
        </main>
      </div>
    </div>
  );
}
