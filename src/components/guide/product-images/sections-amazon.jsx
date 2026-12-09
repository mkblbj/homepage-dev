import classNames from "classnames";

import { VARIANT_CODES } from "./content-amazon";
import styles from "./guide.module.css";
import { Mark, MarkList, SectionHead } from "./parts";

// The Amazon tab, one view per section in PLATFORM_SECTIONS.amazon.

const NEED_CLASS = { must: styles.needMust, rec: styles.needRec, opt: styles.needOpt };
const SCALE_CLASS = { ok: styles.scaleOk, warn: styles.scaleWarn, ng: styles.scaleNg };

function Submit({ data, index }) {
  return (
    <section id="submit" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <div className={styles.cards}>
        {data.stats.map((stat) => (
          <div key={stat.label} className={styles.card}>
            <p className={styles.cardLabel}>{stat.label}</p>
            <p className={styles.cardBig}>{stat.big}</p>
            <p className={styles.cardText}>{stat.text}</p>
          </div>
        ))}
      </div>
      <p className={classNames(styles.prose, styles.after)}>{data.shown}</p>
      <MarkList title={data.failTitle} items={data.fails} className={styles.spaced} />
    </section>
  );
}

function AiPeople({ data, index }) {
  return (
    <section id="ai" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>
      <div className={classNames(styles.card, styles.howCard)}>
        <p className={styles.compareTitle}>{data.howTitle}</p>
        <p className={styles.cardText}>{data.how}</p>
        <p className={styles.codeLine}>
          <code className={styles.codeBlock}>{data.keyword}</code>
        </p>
        <p className={styles.muted}>{data.howNote}</p>
      </div>
      <div className={styles.compare}>
        <div className={classNames(styles.card, styles.compareCard, styles.compareInclude)}>
          <p className={styles.compareTitle}>{data.yesTitle}</p>
          <p className={styles.cardText}>{data.yes}</p>
        </div>
        <div className={classNames(styles.card, styles.compareCard, styles.compareExclude)}>
          <p className={styles.compareTitle}>{data.noTitle}</p>
          <ul className={styles.bullets}>
            {data.no.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Variants({ data, index }) {
  return (
    <section id="variants" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>
      <div className={classNames(styles.panel, styles.tableScroll, styles.spaced)}>
        <table className={classNames(styles.dataTable, styles.variantTable)}>
          <thead>
            <tr>
              {data.head.map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.id} className={row.id === "main" ? styles.rowStrong : undefined}>
                <th scope="row">{row.type}</th>
                <td>
                  <code className={styles.codeChip}>{VARIANT_CODES[row.id]}</code>
                </td>
                <td>{row.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Specs({ data, index }) {
  return (
    <section id="specs" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>

      <figure className={classNames(styles.box, styles.scale)}>
        <p className={styles.cardLabel}>{data.scale.label}</p>
        <div className={classNames(styles.scaleTrack, styles.pixelTrack)} aria-hidden="true">
          {data.scale.segments.map((segment) => (
            <span key={segment.range} className={classNames(styles.scaleSeg, SCALE_CLASS[segment.kind])}>
              {segment.kind === "ok" ? "◎" : segment.kind === "warn" ? "△" : "×"}
            </span>
          ))}
        </div>
        <div className={classNames(styles.scaleLabels, styles.pixelLabels)}>
          {data.scale.segments.map((segment) => (
            <p key={segment.range}>
              {segment.range}
              <br />
              <span className={styles.mutedInline}>{segment.note}</span>
            </p>
          ))}
        </div>
        <figcaption className={styles.caption}>{data.scale.caption}</figcaption>
      </figure>

      <div className={classNames(styles.panel, styles.tableScroll, styles.spaced)}>
        <table className={classNames(styles.dataTable, styles.specTable)}>
          <thead>
            <tr>
              {data.head.map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>
                  <p>{row.spec}</p>
                  {row.example ? (
                    <p className={styles.codeLine}>
                      <code className={styles.codeBlock}>{row.example}</code>
                    </p>
                  ) : null}
                  {row.note ? <p className={styles.muted}>{row.note}</p> : null}
                </td>
                <td>
                  <span className={classNames(styles.pill, NEED_CLASS[row.need])}>{row.needLabel}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={classNames(styles.muted, styles.below)}>{data.after}</p>
    </section>
  );
}

function MainImage({ data, index }) {
  return (
    <section id="main-image" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>
      <div className={styles.frames}>
        {data.frames.map((frame) => (
          <figure key={frame.shape} className={styles.frame}>
            <div className={classNames(styles.frameBox, styles[`frameBox_${frame.shape}`])} aria-hidden="true">
              <span className={classNames(styles.shape, styles[`shape_${frame.shape}`])} />
              {frame.shape === "twice" ? <span className={classNames(styles.shape, styles.shape_back)} /> : null}
            </div>
            <figcaption className={styles.frameCaption}>
              <Mark kind={frame.kind} size="sm" />
              {frame.label}
            </figcaption>
          </figure>
        ))}
      </div>
      {data.groups.map((group) => (
        <div key={group.title}>
          <h3 className={styles.h3}>{group.title}</h3>
          <MarkList items={group.items} />
        </div>
      ))}
      <p className={classNames(styles.muted, styles.below)}>{data.more}</p>
    </section>
  );
}

function AllImages({ data, index }) {
  return (
    <section id="all-images" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>
      <MarkList items={data.items} className={styles.spaced} />
      <p className={classNames(styles.muted, styles.below)}>{data.after}</p>
    </section>
  );
}

export const AMAZON_VIEWS = {
  submit: Submit,
  ai: AiPeople,
  variants: Variants,
  specs: Specs,
  "main-image": MainImage,
  "all-images": AllImages,
};
