import { useEffect, useState } from "react";

const ACCENT = "#C6362B"; // 楽天アクセント — the fallback letter sits on its own tint

// Per-shop logo with a first-char fallback when the URL is empty or fails to load.
// Rakuten logos vary (some white-bg) → bg-white + object-contain keeps them clean.
export default function ShopLogo({ name, url, size = 16 }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);

  if (url && !failed) {
    return (
      <img
        src={url}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className="shrink-0 rounded-[5px] bg-white object-contain"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-[5px] font-bold"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.58,
        color: ACCENT,
        backgroundColor: "rgba(198,54,43,.14)",
      }}
    >
      {String(name || "?")
        .trim()
        .charAt(0) || "?"}
    </span>
  );
}
