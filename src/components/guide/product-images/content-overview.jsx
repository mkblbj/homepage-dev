// The overview tab: what one main image needs to pass on both marketplaces, and how their
// main-image rules compare. Everything here is drawn from the Rakuten and Amazon tabs; when either
// marketplace's rules change, update the matching rows here too.

const URL_RAKUTEN_JUDGE = "https://navi-manual.faq.rakuten.net/rule/000010675";
const URL_AMAZON_GUIDE = "https://sellercentral.amazon.co.jp/help/hub/reference/external/G1881";

const zh = {
  officialLinks: [
    { href: URL_RAKUTEN_JUDGE, label: "乐天：判定说明与事例集" },
    { href: URL_AMAZON_GUIDE, label: "亚马逊：Product image guide" },
  ],
  both: {
    nav: "一张主图两边用",
    title: "一张主图，乐天和亚马逊都能用吗",
    intro: "可以，但要按两边更严格的那条来做。下面五条都做到，同一张主图在两个平台都合规。",
    items: [
      {
        title: "背景纯白",
        text: (
          <>
            亚马逊主图必须是纯白（RGB 255, 255, 255）。乐天也接受纯白 <code>#FFFFFF</code>。
          </>
        ),
      },
      { title: "不加促销语、评价和星级", text: "亚马逊所有图片都不能有这些。乐天主图后加的文字也要控制在 20% 以内。" },
      { title: "不加边框和色带", text: "乐天不允许整圈外框、L 形框和沿一边铺满的色带。" },
      {
        title: "商品占画面 85%，完整入镜",
        text: "这是亚马逊主图的要求：商品只出现一次，只放一件（加上随附的配件），不能被裁掉。",
      },
      {
        title: "静态图，长边 1,000 像素以上",
        text: "两边都不能用动态 GIF。亚马逊要求最长边 500～10,000 像素，1,000 以上才能放大查看。",
      },
    ],
    warn: "反过来不一定行：乐天允许的实拍场景背景，以及「30% OFF」这类 20% 以内的促销文字，都不能直接用在亚马逊主图上。",
  },
  compare: {
    nav: "主图规定对照",
    title: "主图规定对照",
    head: ["项目", "乐天市场", "亚马逊"],
    rows: [
      {
        label: "适用哪些图",
        rakuten: "商品画像（1）首图，和已设置的 SKU 图",
        amazon: "主图（MAIN）有专门要求；另有一组规定适用所有图片",
      },
      {
        label: "背景",
        rakuten: "纯白 #FFFFFF、实拍场景或自然合成。白色以外的平涂和图形背景不行",
        amazon: "纯白 RGB 255, 255, 255。只有少数商品类型可以用生活场景图",
      },
      {
        label: "文字",
        rakuten: "后加文字占整图 20% 以内。判定工具 21～30% 为 △，31% 以上为 ×",
        amazon: "所有图片都不能有评价截图、星级、宣传语（如免运费）和卖家专属信息",
      },
      {
        label: "边框",
        rakuten: "不能加。四边框、L 形框、整边色带都算",
        amazon: "图片指南原文没有单独规定",
        amazonMuted: true,
      },
      {
        label: "构图",
        rakuten: "没有比例要求",
        rakutenMuted: true,
        amazon: "商品占画面 85%，完整入镜，只出现一次，只放一件",
      },
      {
        label: "尺寸与格式",
        rakuten: "禁止动态 GIF",
        amazon: "最长边 500～10,000 像素（建议 1,000+）；JPEG、TIFF、PNG、非动态 GIF；72 dpi 以上",
      },
      {
        label: "怎么自查",
        rakuten: "RMS「画像判定ツール」给出 ◎ △ ×",
        amazon: "没有判定工具。技术要求不达标的图片无法上传",
      },
      {
        label: "不合规的后果",
        rakuten: "人工确认违规后，可能移出排行榜、SALE 活动搜索和 RPP 广告；每店每次通知记 5 点",
        amazon: "图片可能被删除；没有合规主图时，商品可能暂时从搜索中移除",
      },
    ],
  },
  platforms: {
    nav: "按平台查",
    title: "按平台查详细规定",
    cards: [
      {
        id: "rakuten",
        title: "乐天市场",
        text: "首图和 SKU 图：交稿前三件事、判定后果、◎ △ × 读法、文字占比、边框、背景。",
        cta: "打开乐天规定",
      },
      {
        id: "amazon",
        title: "亚马逊",
        text: "提交与展示、AI 人物标注、图片类型代码、图片规格、主图要求、所有图片的要求。",
        cta: "打开亚马逊规定",
      },
    ],
  },
  footer: {
    note: "本页依据乐天和亚马逊的官方说明整理。规则如有更新，以各平台官方页面为准。",
  },
};

const ja = {
  officialLinks: [
    { href: URL_RAKUTEN_JUDGE, label: "楽天：説明と事例集" },
    { href: URL_AMAZON_GUIDE, label: "Amazon：Product image guide" },
  ],
  both: {
    nav: "両方で使うメイン画像",
    title: "1枚のメイン画像を、楽天とAmazonの両方で使えるか",
    intro:
      "使えます。ただし、両方のうち厳しいほうのルールに合わせて作ります。次の5つを満たせば、同じメイン画像が両方のモールで基準を満たします。",
    items: [
      {
        title: "背景は白",
        text: (
          <>
            Amazonのメイン画像は純白（RGB 255, 255, 255）が必須です。楽天も白（<code>#FFFFFF</code>）の背景を使えます。
          </>
        ),
      },
      {
        title: "販促文言・レビュー・星評価を入れない",
        text: "Amazonではすべての画像で使えません。楽天でも、後から配置したテキストは20％以内に収めます。",
      },
      { title: "枠線や帯を入れない", text: "楽天では、画像を囲む枠線、L字の枠線、1辺いっぱいの帯が使えません。" },
      {
        title: "商品が画像の85％、全体が写っている",
        text: "Amazonのメイン画像の要件です。商品は1回だけ、1点だけ（付属品は可）写し、どこも切れないようにします。",
      },
      {
        title: "静止画で、長辺1,000ピクセル以上",
        text: "どちらもアニメーションGIFは使えません。Amazonは長辺500～10,000ピクセルで、1,000ピクセル以上でズーム機能が使えます。",
      },
    ],
    warn: "逆は成り立ちません。楽天で使える写真背景や、「30％ OFF」のような20％以内の販促テキストは、そのままAmazonのメイン画像には使えません。",
  },
  compare: {
    nav: "メイン画像ルールの比較",
    title: "メイン画像ルールの比較",
    head: ["項目", "楽天市場", "Amazon"],
    rows: [
      {
        label: "対象の画像",
        rakuten: "商品画像（1）と、登録したSKU画像",
        amazon: "メイン画像（MAIN）に専用の要件があり、すべての画像に共通の要件もあります",
      },
      {
        label: "背景",
        rakuten: "白（#FFFFFF）、写真背景、自然な合成。白以外の塗りつぶしやグラフィック背景は不可",
        amazon: "純白（RGB 255, 255, 255）。ライフスタイル画像をメインにできるのは一部の商品タイプのみ",
      },
      {
        label: "テキスト",
        rakuten: "後から配置したテキストは画像の20％以内。判定ツールでは21～30％が△、31％以上が×",
        amazon: "すべての画像で、レビュー、星評価、販促文言（送料無料など）、出品者固有の情報は不可",
      },
      {
        label: "枠線",
        rakuten: "不可。四辺の枠線、L字の枠線、1辺いっぱいの帯",
        amazon: "画像ガイドの本文には個別の規定なし",
        amazonMuted: true,
      },
      {
        label: "構図",
        rakuten: "比率の規定なし",
        rakutenMuted: true,
        amazon: "商品が画像の85％、全体が写る、1回だけ、1点だけ",
      },
      {
        label: "サイズと形式",
        rakuten: "アニメーションGIFは不可",
        amazon: "長辺500～10,000ピクセル（推奨1,000以上）。JPEG、TIFF、PNG、アニメーションなしのGIF。72dpi以上",
      },
      {
        label: "確認方法",
        rakuten: "RMSの「画像判定ツール」で◎・△・×を確認",
        amazon: "判定ツールはなし。技術要件を満たさない画像はアップロードできない",
      },
      {
        label: "違反時",
        rakuten: "目視で違反が確認されると、ランキング、SALEサーチ、RPPの対象外になることがある。通知1回につき1店舗5点",
        amazon: "画像が削除されることがある。要件を満たすメイン画像がないと、商品が一時的に検索から外れることがある",
      },
    ],
  },
  platforms: {
    nav: "モール別の詳細",
    title: "モール別の詳細ルール",
    cards: [
      {
        id: "rakuten",
        title: "楽天市場",
        text: "商品画像（1）とSKU画像：入稿前の3項目、判定結果、◎・△・×の読み方、テキスト要素、枠線、背景。",
        cta: "楽天のルールを開く",
      },
      {
        id: "amazon",
        title: "Amazon",
        text: "提出と表示、AI生成人物の開示、画像の種類とコード、画像の仕様、メイン画像の要件、すべての画像の要件。",
        cta: "Amazonのルールを開く",
      },
    ],
  },
  footer: {
    note: "本ページは楽天市場とAmazonの公式説明をもとにまとめたものです。ルールが更新された場合は、各モールの公式ページを優先してください。",
  },
};

export const OVERVIEW_CONTENT = { zh, ja };
