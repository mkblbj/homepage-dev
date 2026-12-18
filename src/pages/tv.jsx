import Board from "components/tvboard/board";
import { parseDisplayOptions } from "components/tvboard/display-options.mjs";
import { findWidgetByType } from "components/tvboard/find-widget.mjs";
import Stage from "components/tvboard/stage";
import Head from "next/head";
import { servicesResponse } from "utils/config/api-response";
import { getSettings } from "utils/config/config";

const FONTS =
  "https://fonts.googleapis.com/css2?family=BIZ+UDPGothic:wght@400;700&family=Barlow:wght@500;600;700&family=Noto+Sans+SC:wght@400;700&display=swap";

// The workshop TV board. Data sources are found by widget type in the cleaned services config —
// the same sanitised widgets the home page already sends to browsers — and read through
// /api/services/proxy, so no URL or credential reaches the TV.
// /tv?desktop=1 is the same board as a Windows desktop wallpaper (see display-options.mjs).
export async function getServerSideProps({ query }) {
  const groups = await servicesResponse();
  const pick = (type) => findWidgetByType(groups, type);
  const weatherLabel = getSettings()?.tvboard?.weather?.label;
  return {
    props: {
      display: parseDisplayOptions(query),
      // the place name shown before the forecast; the board has none built in
      weatherLabel: typeof weatherLabel === "string" && weatherLabel.trim() ? weatherLabel.trim() : null,
      sources: {
        shipping: pick("uoshippingdashboard"),
        rakuten: pick("uorakutensales"),
        attention: pick("uoattention"),
        attendance: pick("uoattendance"),
        aiSummary: pick("uoaisummary"),
        weather: pick("kobeweather"),
      },
    },
  };
}

export default function TvPage({ sources, display, weatherLabel }) {
  return (
    <>
      <Head>
        <title>出荷ボード</title>
        <meta name="robots" content="noindex" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={FONTS} />
      </Head>
      <Stage display={display}>
        <Board sources={sources} weatherLabel={weatherLabel} />
      </Stage>
    </>
  );
}
