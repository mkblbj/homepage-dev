import InquiryReport from "components/inquiry-report/report";
import { UI, isDay, resolveReportLang } from "components/inquiry-report/report-model.mjs";
import { findWidgetByType } from "components/tvboard/find-widget.mjs";
import Head from "next/head";
import { servicesResponse } from "utils/config/api-response";
import { getSettings } from "utils/config/config";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Noto+Sans+SC:wght@400;500;700&display=swap";

// お問い合わせ日報 in full: /inquiry-report (the newest) or /inquiry-report?day=YYYY-MM-DD.
// The report is read in the browser through /api/services/proxy under the uoattention widget
// found in the cleaned services config — the same sanitised widget the home page already sends
// to browsers — so no address or credential reaches the page.
export async function getServerSideProps({ query, req }) {
  const groups = await servicesResponse();
  const day = Array.isArray(query.day) ? query.day[0] : query.day;
  return {
    props: {
      widget: findWidgetByType(groups, "uoattention"),
      initialDay: isDay(day) ? day : null,
      initialLang: resolveReportLang({ query, cookie: req.headers.cookie, boardLanguage: getSettings()?.language }),
    },
  };
}

export default function InquiryReportPage({ widget, initialDay, initialLang }) {
  return (
    <>
      <Head>
        <title>{UI[initialLang].title}</title>
        <meta name="robots" content="noindex" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={FONTS} />
      </Head>
      <InquiryReport widget={widget} initialDay={initialDay} initialLang={initialLang} />
    </>
  );
}
