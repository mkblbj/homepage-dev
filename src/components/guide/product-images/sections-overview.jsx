import classNames from "classnames";
import Link from "next/link";

import styles from "./guide.module.css";
import { PlatformIcon, RowIcon, SectionHead } from "./parts";

// The overview tab, one view per section in PLATFORM_SECTIONS.overview.

function Both({ data, index }) {
  return (
    <section id="both" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>
      <ol className={classNames(styles.panel, styles.spaced)}>
        {data.items.map((item, i) => (
          <li key={item.title} className={styles.recipeRow}>
            <span className={styles.stepNum} aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <p className={styles.recipeTitle}>{item.title}</p>
              <p className={styles.recipeText}>{item.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className={styles.caution}>
        <RowIcon kind="caution" size="sm" />
        <p>{data.warn}</p>
      </div>
    </section>
  );
}

function Compare({ data, index }) {
  return (
    <section id="compare" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <div className={classNames(styles.panel, styles.tableScroll, styles.spaced)}>
        <table className={classNames(styles.dataTable, styles.compareTable)}>
          <thead>
            <tr>
              <th scope="col">{data.head[0]}</th>
              <th scope="col">
                <span className={styles.withIcon}>
                  <PlatformIcon id="rakuten" size={16} />
                  {data.head[1]}
                </span>
              </th>
              <th scope="col">
                <span className={styles.withIcon}>
                  <PlatformIcon id="amazon" size={16} />
                  {data.head[2]}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td data-label={data.head[1]} className={row.rakutenMuted ? styles.mutedCell : undefined}>
                  {row.rakuten}
                </td>
                <td data-label={data.head[2]} className={row.amazonMuted ? styles.mutedCell : undefined}>
                  {row.amazon}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Platforms({ data, index, tabHref }) {
  return (
    <section id="platforms" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <div className={classNames(styles.cards, styles.spaced)}>
        {data.cards.map((card) => (
          <Link
            key={card.id}
            href={tabHref(card.id)}
            className={classNames(styles.card, styles.platformCard, styles[`platformCard_${card.id}`])}
          >
            <p className={styles.platformCardTitle}>
              <PlatformIcon id={card.id} size={22} />
              {card.title}
            </p>
            <p className={styles.cardText}>{card.text}</p>
            <p className={styles.platformCardCta}>{card.cta} →</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export const OVERVIEW_VIEWS = { both: Both, compare: Compare, platforms: Platforms };
