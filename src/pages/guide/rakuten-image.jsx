import { platformHref } from "components/guide/product-images/platforms.mjs";

// The guide's first address (Rakuten only, until 2026-12). Old bookmarks and links land on the
// Rakuten tab of the combined guide, keeping an explicit ?lang=.
export async function getServerSideProps({ query }) {
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  const known = lang === "zh" || lang === "ja";
  return {
    redirect: { destination: platformHref("rakuten", known ? lang : undefined), permanent: false },
  };
}

export default function RakutenImageGuideRedirect() {
  return null;
}
