// The words around every tab: header, title, tab names. Per-tab text lives in content-<tab>.jsx.
// `back` is only the fallback: the link is named by the dashboard's own title (settings.yaml `title`).
export const SHELL = {
  zh: {
    htmlLang: "zh-CN",
    back: "看板首页",
    crumb: "员工指南",
    langNav: "语言",
    platformNav: "平台",
    toc: "目录",
    official: "官方原文",
    eyebrow: "电商做图规范",
    title: "电商商品图片指南",
    lead: "公司在各电商平台上架商品时的做图参考。先在总览里看各平台的差别，再切到对应平台查具体规定。",
    tabs: { overview: "总览", rakuten: "乐天市场", amazon: "亚马逊" },
  },
  ja: {
    htmlLang: "ja",
    back: "ダッシュボード",
    crumb: "社内ガイド",
    langNav: "言語",
    platformNav: "モール",
    toc: "目次",
    official: "公式ページ",
    eyebrow: "EC 画像制作ルール",
    title: "EC商品画像ガイド",
    lead: "各ECモールに商品を出品するときの、画像制作の参考ページです。まず総覧で各モールの違いを確認し、各モールのタブで詳しいルールを確認してください。",
    tabs: { overview: "総覧", rakuten: "楽天市場", amazon: "Amazon" },
  },
};
