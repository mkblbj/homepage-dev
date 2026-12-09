import classNames from "classnames";

import styles from "./guide.module.css";
import { guideImageSrc } from "./images.mjs";
import { MARK_SYMBOL, Mark, MarkList, PILL_CLASS, RowIcon, SectionHead } from "./parts";

// The Rakuten tab: main-image and SKU-image rules, one view per section in PLATFORM_SECTIONS.rakuten.

// The 10×10 counting example: a logo top-left, a badge top-right, a label bottom-right — 19 cells.
const TEXT_CELLS = new Set([0, 1, 2, 3, 9, 10, 11, 12, 13, 85, 86, 87, 88, 89, 95, 96, 97, 98, 99]);
const CELLS = Array.from({ length: 100 }, (_, index) => TEXT_CELLS.has(index));

function Checklist({ data, index }) {
  return (
    <section id="checklist" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>
      <div className={styles.cards}>
        {data.cards.map((card) => (
          <div key={card.label} className={styles.card}>
            <p className={styles.cardLabel}>{card.label}</p>
            <p className={styles.cardBig}>{card.big}</p>
            <p className={styles.cardText}>{card.text}</p>
            <a href={card.link} className={styles.cardLink}>
              {card.linkLabel} →
            </a>
          </div>
        ))}
      </div>
      <div className={styles.notes}>
        <div className={styles.note}>
          <Mark kind="ng" size="sm" />
          <p>{data.gif}</p>
        </div>
        <div className={styles.note}>
          <RowIcon kind="info" size="sm" />
          <p>{data.partial}</p>
        </div>
      </div>
    </section>
  );
}

function Result({ data, index }) {
  return (
    <section id="result" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <div className={classNames(styles.panel, styles.spaced)}>
        {data.rows.map((row) => (
          <div key={row.label} className={classNames(styles.resultRow, row.kind === "alert" && styles.resultRowAlert)}>
            <div className={styles.resultHead}>
              <RowIcon kind={row.kind} />
              <p className={styles.resultLabel}>{row.label}</p>
            </div>
            <div className={styles.resultBody}>
              <p className={styles.resultText}>{row.body}</p>
              {row.points ? (
                <div className={styles.points}>
                  <p className={styles.pointsValue}>
                    {row.points.value}
                    <span>{row.points.unit}</span>
                  </p>
                  <p className={styles.pointsCaption}>{row.points.caption}</p>
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      <p className={classNames(styles.prose, styles.after)}>{data.after}</p>
      <p className={styles.links}>{data.links}</p>
    </section>
  );
}

function Symbols({ data, index }) {
  return (
    <section id="symbols" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <div className={styles.symbolsIntro}>
        <p className={styles.symbolsText}>{data.intro}</p>
        <figure className={styles.tool}>
          <p className={styles.toolLabel}>{data.mock.overall}</p>
          <span className={classNames(styles.mark, styles.mark_xl, styles.markNg)} aria-hidden="true">
            ×
          </span>
          <div className={styles.toolItems}>
            {["warn", "ok", "ng"].map((kind, i) => (
              <div key={data.mock.labels[i]} className={styles.toolItem}>
                <Mark kind={kind} size="tool" />
                <p>{data.mock.labels[i]}</p>
              </div>
            ))}
          </div>
          <figcaption className={styles.toolCaption}>{data.mock.caption}</figcaption>
        </figure>
      </div>

      <div className={classNames(styles.panel, styles.tableScroll, styles.spaced)}>
        <div className={styles.table}>
          <div className={classNames(styles.tableRow, styles.tableHead)}>
            {data.head.slice(0, 3).map((label) => (
              <p key={label} className={styles.tableMark}>
                {label}
              </p>
            ))}
            <p className={styles.tableMain}>{data.head[3]}</p>
          </div>
          {data.rows.map((row) => (
            <div key={row.verdictLabel} className={styles.tableRow}>
              {row.marks.map((kind, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <p
                  key={i}
                  className={classNames(
                    styles.tableMark,
                    styles.tableMarkValue,
                    row.verdict !== "ok" && kind === row.verdict && styles[`cellHit_${kind}`],
                    styles[`ink_${kind}`],
                  )}
                >
                  {MARK_SYMBOL[kind]}
                </p>
              ))}
              <div className={classNames(styles.tableMain, styles.tableVerdict)}>
                <span className={classNames(styles.pill, PILL_CLASS[row.verdict])}>{row.verdictLabel}</span>
                <p>{row.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.legend}>
        <span className={styles.legendRing} aria-hidden="true" />
        <p>{data.legend}</p>
      </div>
    </section>
  );
}

function TextShare({ data, index }) {
  return (
    <section id="text" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.lead}</p>

      <figure className={classNames(styles.box, styles.scale)}>
        <div className={styles.scaleTrackWrap}>
          <span className={styles.scaleLimit}>{data.scale.limit}</span>
          <span className={styles.scaleLimitLine} aria-hidden="true" />
          <div className={styles.scaleTrack} aria-hidden="true">
            <span className={classNames(styles.scaleSeg, styles.scaleOk)}>◎</span>
            <span className={classNames(styles.scaleSeg, styles.scaleWarn)}>△</span>
            <span className={classNames(styles.scaleSeg, styles.scaleNg)}>×</span>
          </div>
        </div>
        <div className={styles.scaleLabels}>
          {data.scale.ranges.map((range) => (
            <p key={range}>{range}</p>
          ))}
        </div>
        <figcaption className={styles.caption}>{data.scale.caption}</figcaption>
      </figure>

      <h3 className={styles.h3}>{data.count.title}</h3>
      <div className={styles.count}>
        <figure className={classNames(styles.box, styles.gridFigure)}>
          <div className={styles.grid} aria-hidden="true">
            {CELLS.map((on, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <span key={i} className={on ? styles.cellOn : styles.cell} />
            ))}
          </div>
          <figcaption className={styles.gridCaption}>
            <span>{data.count.cellsLabel}</span>
            <strong>{data.count.cellsValue}</strong>
          </figcaption>
        </figure>
        <div className={styles.steps}>
          <ol className={styles.stepList}>
            {data.count.steps.map((step, i) => (
              <li key={step} className={styles.step}>
                <span className={styles.stepNum} aria-hidden="true">
                  {i + 1}
                </span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
          <p className={styles.muted}>{data.count.note}</p>
        </div>
      </div>

      <div className={styles.compare}>
        <div className={classNames(styles.card, styles.compareCard, styles.compareInclude)}>
          <p className={styles.compareTitle}>{data.include.title}</p>
          <p className={styles.cardText}>{data.include.text}</p>
        </div>
        <div className={classNames(styles.card, styles.compareCard, styles.compareExclude)}>
          <p className={styles.compareTitle}>{data.exclude.title}</p>
          <p className={styles.cardText}>{data.exclude.text}</p>
        </div>
      </div>

      <h3 className={styles.h3}>{data.examplesTitle}</h3>
      <div className={styles.examples}>
        {data.examples.map((example) => (
          <article key={example.image} className={styles.example}>
            <img src={guideImageSrc(example.image)} alt={example.alt} loading="lazy" className={styles.exampleImage} />
            <div className={styles.exampleBody}>
              <div className={styles.exampleHead}>
                <h4 className={styles.h4}>{example.name}</h4>
                <span className={classNames(styles.pill, styles.pillOk)}>{example.ok}</span>
                <span className={classNames(styles.pill, styles.pillNg)}>{example.ng}</span>
              </div>
              <p className={styles.cardText}>{example.text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Borders({ data, index }) {
  return (
    <section id="border" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>
      <div className={styles.cases}>
        {data.cases.map((item) => (
          <figure key={item.image} className={styles.case}>
            <img src={guideImageSrc(item.image)} alt={item.alt} loading="lazy" className={styles.caseImage} />
            <figcaption className={styles.caseCaption}>
              <p className={styles.caseTitle}>
                <Mark kind="ng" size="sm" />
                {item.label}
              </p>
              <p className={styles.caseText}>{item.text}</p>
            </figcaption>
          </figure>
        ))}
      </div>

      <h3 className={styles.h3}>{data.boundaryTitle}</h3>
      <MarkList items={data.boundary} />
    </section>
  );
}

function Backgrounds({ data, index }) {
  return (
    <section id="bg" className={styles.section}>
      <SectionHead index={index} title={data.title} />
      <p className={styles.prose}>{data.intro}</p>
      <div className={styles.cards}>
        {data.ways.map((way) => (
          <div key={way.title} className={styles.card}>
            <div className={styles.wayHead}>
              <span className={classNames(styles.swatch, styles[`swatch_${way.swatch}`])} aria-hidden="true" />
              <p className={styles.wayTitle}>{way.title}</p>
            </div>
            <p className={styles.cardText}>{way.text}</p>
          </div>
        ))}
      </div>

      <figure className={classNames(styles.panel, styles.spaced)}>
        <img
          src={guideImageSrc(data.figure.image)}
          alt={data.figure.alt}
          loading="lazy"
          className={styles.exampleImage}
        />
        <div className={styles.tableScroll}>
          <div className={styles.bgTable}>
            <div className={classNames(styles.bgRow, styles.tableHead)}>
              <p className={styles.bgWhere}>{data.figure.head[0]}</p>
              <p className={styles.bgMark}>{data.figure.head[1]}</p>
              <p className={styles.bgText}>{data.figure.head[2]}</p>
            </div>
            {data.figure.rows.map((row) => (
              <div key={row.where} className={styles.bgRow}>
                <p className={classNames(styles.bgWhere, styles.bgWhereValue)}>{row.where}</p>
                <p className={styles.bgMark}>
                  <Mark kind={row.kind} />
                </p>
                <p className={styles.bgText}>{row.text}</p>
              </div>
            ))}
          </div>
        </div>
      </figure>

      <div className={styles.warnBox}>
        <img src={guideImageSrc(data.warn.image)} alt={data.warn.alt} loading="lazy" className={styles.warnImage} />
        <div className={styles.warnBody}>
          <p className={styles.warnTitle}>
            <Mark kind="warn" />
            {data.warn.title}
          </p>
          <p className={styles.cardText}>{data.warn.text}</p>
        </div>
      </div>
    </section>
  );
}

export const RAKUTEN_VIEWS = {
  checklist: Checklist,
  result: Result,
  symbols: Symbols,
  text: TextShare,
  border: Borders,
  bg: Backgrounds,
};
