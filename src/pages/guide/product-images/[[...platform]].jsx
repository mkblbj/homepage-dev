import { SHELL } from "components/guide/product-images/content-shell.mjs";
import ProductImageGuide from "components/guide/product-images/guide";
import { guideLangCookie, resolveGuideLang } from "components/guide/product-images/lang.mjs";
import { platformHref, resolvePlatform } from "components/guide/product-images/platforms.mjs";
import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import { getSettings } from "utils/config/config";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+JP:wght@400;500;700&family=Noto+Sans+SC:wght@400;500;700&display=swap";

// Staff reference for product images on each marketplace, in Chinese and Japanese:
// /guide/product-images (overview), /guide/product-images/rakuten, /guide/product-images/amazon.
// The language comes from ?lang=, then the reader's last choice, then the browser (lang.mjs).
export async function getServerSideProps({ params, query, req }) {
  const platform = resolvePlatform(params?.platform);
  if (!platform) return { notFound: true };
  const title = getSettings()?.title;
  return {
    props: {
      platform,
      // the link back to the dashboard carries the dashboard's own name
      siteTitle: typeof title === "string" && title.trim() ? title.trim() : null,
      initialLang: resolveGuideLang({
        query,
        cookie: req.headers.cookie,
        acceptLanguage: req.headers["accept-language"],
      }),
    },
  };
}

export default function ProductImageGuidePage({ platform, initialLang, siteTitle = null }) {
  const router = useRouter();
  const [lang, setLang] = useState(initialLang);
  const shell = SHELL[lang];
  const linkLang = router.query.lang ? lang : undefined;

  function changeLang(next) {
    if (next === lang || !SHELL[next]) return;
    setLang(next);
    document.cookie = guideLangCookie(next);
    // A shared ?lang= link would otherwise win again on reload; keep the address in step.
    if (router.query.lang) {
      router.replace({ pathname: router.pathname, query: { ...router.query, lang: next } }, undefined, {
        shallow: true,
        scroll: false,
      });
    }
  }

  return (
    <>
      <Head>
        <title>{`${shell.tabs[platform]} · ${shell.title}`}</title>
        <meta name="robots" content="noindex" />
        <link rel="icon" href="/favicon-32x32.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={FONTS} />
      </Head>
      <ProductImageGuide
        platform={platform}
        lang={lang}
        onLangChange={changeLang}
        tabHref={(id) => platformHref(id, linkLang)}
        siteTitle={siteTitle}
      />
    </>
  );
}
