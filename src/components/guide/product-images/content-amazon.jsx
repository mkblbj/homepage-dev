// The Amazon tab's text, translated from Seller Central's "Product image guide" (G1881). The Japan
// marketplace serves the same English article as the US one. Sections follow the article's order;
// sections-amazon.jsx lays them out.

const URL_GUIDE = "https://sellercentral.amazon.co.jp/help/hub/reference/external/G1881";
const URL_TECH = "https://sellercentral.amazon.com/help/hub/reference/external/G9FUUH87RBNXGKB7";
const URL_STYLE = "https://sellercentral.amazon.com/gp/help/external/G200270100";
const URL_CLOTHING = "https://sellercentral.amazon.com/gp/help/external/G200498950";
const URL_MULTIPACK = "https://sellercentral.amazon.com/gp/help/external/G94GSFMC79RSLDBY";
const URL_SUPPRESSION = "https://sellercentral.amazon.com/gp/help/external/GT8RSE9S9NK4LP6Z";
const URL_TRADEMARK = "https://sellercentral.amazon.com/help/hub/reference/external/GZUQ6GBBXQVHQKF2";
const URL_AI_TAG = "https://sellercentral.amazon.com/help/hub/reference/external/GFXHCHYZRGJRBZA5";

function Ext({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

// Codes and the file-name example are the same in both languages.
const VARIANT_CODES = {
  main: "MAIN",
  pt: "PT01–PT99",
  swch: "SWCH",
  angle: "TOPP BOTT LEFT RGHT FRNT BACK SIDE",
  ps: "PS01–PS06",
  dtls: "DTLS",
  in: "IN01–IN99",
  ingr: "INGR",
  eegl: "EEGL",
};
const FILE_NAME_EXAMPLE = "B000123456.MAIN.jpg";
const AI_KEYWORD = "contains-synthetic-performer";

const zh = {
  officialLabel: "官方原文（英文）",
  officialLinks: [
    { href: URL_GUIDE, label: "Product image guide" },
    { href: URL_TECH, label: "Technical image file requirements" },
    { href: URL_STYLE, label: "Product page style guide" },
  ],
  intro: {
    title: "亚马逊：商品图片",
    note: "依据亚马逊日本站的 Product image guide 整理。原文是英文，日本站与美国站的规定相同。",
  },
  submit: {
    nav: "提交与展示",
    title: "提交与展示",
    stats: [
      { label: "主图", big: "至少 1 张", text: "每个商品至少需要 1 张合规的主图。" },
      { label: "建议另加", big: "6 张 + 1 视频", text: "附加图片随时可以补传。" },
      { label: "显示时间", big: "最长 24 小时", text: "图片被选中后，上传后最长 24 小时出现在详情页。" },
    ],
    shown: (
      <>
        <strong>上传了不等于会显示。</strong>
        亚马逊会从多个卖家提交的图片里挑选和排列，让每个商品都有足够的高质量图片。为了符合要求或改善购物体验，亚马逊也可能修改你提交的图片。图片越符合要求，越有可能被显示。
      </>
    ),
    failTitle: "不符合要求会怎样",
    fails: [
      { kind: "ng", text: "不符合技术要求的图片无法上传。" },
      { kind: "ng", text: "不符合图片要求、或违反销售政策和卖家行为准则的图片，可能被删除。" },
      {
        kind: "alert",
        key: "suppressed",
        text: (
          <>
            <strong>没有合规主图时，商品可能暂时从搜索中移除</strong>，直到补上合规的主图。
          </>
        ),
      },
    ],
  },
  ai: {
    nav: "AI 生成人物的标注",
    title: "AI 生成人物的标注",
    intro: (
      <>
        部分地区要求标注含有逼真 AI 生成人物的商品图。图里有这类人物时，<strong>上传前必须给图片加上元数据</strong>。
      </>
    ),
    howTitle: "怎么加",
    how: "用支持 IPTC 的元数据编辑器，在图片文件的 dc:subject（XMP）字段里加入关键词：",
    keyword: AI_KEYWORD,
    howNote: (
      <>
        加了这个标记，亚马逊会在适用时显示「含 AI 生成人物」的说明。<Ext href={URL_AI_TAG}>官方标注说明</Ext>
      </>
    ),
    yesTitle: "要加",
    yes: "图中人物完全由 AI 生成，不是以真人为原型。",
    noTitle: "不要加",
    no: [
      "只有真人，即使用 AI 工具修过图",
      "只有电影、游戏等作品里的角色，例如电影海报、游戏封面",
      "图里没有人",
      "人物不是逼真风格",
    ],
  },
  variants: {
    nav: "图片类型和代码",
    title: "图片类型和代码",
    intro: (
      <>
        详情页第一张是主图（MAIN），也显示在搜索结果里。其余图片叫「图片变体」，每种有自己的代码。用 Image manager
        上传时，系统会按品类风格指南推荐类型；<strong>用批量上传工具时，文件名里必须带上类型代码</strong>。
      </>
    ),
    head: ["类型", "代码", "用途"],
    rows: [
      { id: "main", type: "主图", text: "显示在搜索和浏览结果里，也是详情页的第一张图。" },
      { id: "pt", type: "附加图", text: "其他角度、使用场景、截图、配件或细节。" },
      {
        id: "swch",
        type: "色样图",
        text: "大图下方或右侧的缩略图，多款式时通常是颜色样本。没有 SWCH 时用 MAIN 作缩略图。",
      },
      { id: "angle", type: "角度图", text: "商品的其他角度或侧面。" },
      { id: "ps", type: "安全与合规", text: "警告和安全信息，显示在「安全与产品资源」区域。" },
      { id: "dtls", type: "多件装", text: "多件打包在一起，或大量相同商品。" },
      { id: "in", type: "内页图", text: "通常是书的样页。" },
      { id: "ingr", type: "成分信息", text: "成分信息。" },
      { id: "eegl", type: "能耗标识", text: "能源指南（Energy guide）图片。" },
    ],
  },
  specs: {
    nav: "图片规格",
    title: "图片规格",
    intro: "看图片像素：大多数修图软件都能查看和修改。没有修图软件时，右键图片文件查看「属性」。",
    scale: {
      label: "最长边的像素",
      segments: [
        { kind: "ng", range: "500 以下", note: "无法上传" },
        { kind: "warn", range: "500～999", note: "可上传，不能放大" },
        { kind: "ok", range: "1,000～10,000", note: "推荐，可放大查看" },
        { kind: "ng", range: "超过 10,000", note: "超出上限" },
      ],
      caption: "不要把小图人为放大。",
    },
    head: ["项目", "规格", "是否必须"],
    rows: [
      {
        label: "文件格式",
        spec: "JPEG（.jpg / .jpeg）、TIFF（.tif / .tiff）、PNG（.png）、非动态 GIF（.gif）",
        need: "rec",
        needLabel: "推荐 JPEG",
      },
      {
        label: "尺寸",
        spec: "最长边 500～10,000 像素。建议 1,000 像素以上，顾客可以放大查看",
        need: "must",
        needLabel: "必须",
      },
      { label: "分辨率", spec: "至少 72 dpi", need: "must", needLabel: "必须" },
      { label: "画质", spec: "清晰、没有像素颗粒、边缘没有锯齿", need: "must", needLabel: "必须" },
      { label: "色彩模式", spec: "RGB", need: "rec", needLabel: "推荐" },
      {
        label: "文件名",
        spec: "商品编码 + 类型代码 + 扩展名，用英文句点隔开：",
        example: FILE_NAME_EXAMPLE,
        note: "有空格、连字符或其他字符会上传失败。商品编码可以用条码、ASIN、UPC、ISBN（10 或 13 位）、EAN、GTIN 或 JAN。",
        need: "opt",
        needLabel: "可选",
      },
    ],
    after: (
      <>
        色彩模式、ICC 配置文件和压缩的细节见 <Ext href={URL_TECH}>Technical image file requirements</Ext>。
      </>
    ),
  },
  "main-image": {
    nav: "主图要求",
    title: "主图（MAIN）要求",
    intro: "详情页的第一张图叫主图，代码 MAIN，也会显示在搜索结果里。",
    frames: [
      { shape: "fill", kind: "ok", label: "占画面 85%" },
      { shape: "small", kind: "ng", label: "商品太小" },
      { shape: "cut", kind: "ng", label: "商品被裁掉" },
      { shape: "twice", kind: "ng", label: "正反面同框" },
    ],
    groups: [
      {
        title: "基本要求",
        items: [
          { kind: "ok", text: "真实、专业品质的照片，准确呈现商品真实的大小、数量和颜色。" },
          {
            kind: "ng",
            text: "不用占位图，临时占位也不行。第一张上传的图片决定商品身份，用了占位图，之后正式图片可能无法上传。",
          },
          { kind: "ok", text: "商品占画面 85%。" },
          { kind: "ok", text: "整件商品都在画面内，不能裁掉任何部分。" },
          { kind: "ok", text: "商品在图中只出现一次。例如只拍正面，不要把正面和背面放在同一张图里。" },
          { kind: "ok", text: "只放一件商品，以及商品随附的配件。" },
        ],
      },
      {
        title: "背景与画面",
        items: [
          {
            kind: "ok",
            key: "white",
            text: (
              <>
                <strong>纯白背景（RGB 255, 255, 255）</strong>，让搜索结果和详情页看起来一致。
              </>
            ),
          },
          {
            kind: "warn",
            key: "lifestyle",
            text: (
              <>
                只有少数商品类型可以用生活场景图作主图，而且不能有文字或额外的标志。详见{" "}
                <Ext href={URL_STYLE}>Product page style guide</Ext>。
              </>
            ),
          },
          { kind: "ng", text: "不放包装，除非包装本身是重要的商品功能，例如收纳盒、礼品篮。" },
        ],
      },
      {
        title: "模特与展示",
        items: [
          { kind: "ng", text: "不展示商品里不包含、可能让顾客误会的配件或道具。" },
          { kind: "ng", text: "不能出现人台的任何部分。透明、纯色、肤色、骨架式或挂在衣架上的都算。" },
          {
            kind: "ok",
            key: "shoe",
            text: (
              <>
                <strong>鞋类：只放一只，鞋头朝左，呈 45 度角。</strong>所有鞋类都适用。
              </>
            ),
          },
          { kind: "ok", text: "服饰配件和多件装：平铺拍摄，不用模特。" },
          {
            kind: "ok",
            text: "成人尺码的服装：由模特穿着展示。模特要站着，不能坐、跪、倚靠或躺。也鼓励使用轮椅、义肢等辅助器具的模特。",
          },
        ],
      },
    ],
    more: (
      <>
        品类指引：<Ext href={URL_CLOTHING}>服装图片指南</Ext> ·{" "}
        <Ext href={URL_MULTIPACK}>多件装图片标准（服装除外）</Ext>
      </>
    ),
  },
  "all-images": {
    nav: "所有图片的要求",
    title: "所有图片的要求",
    intro: (
      <>
        除了主图的要求，<strong>所有商品图片</strong>还要符合下面这些。
      </>
    ),
    items: [
      { kind: "ok", text: "准确呈现所卖的商品，并与商品标题一致。" },
      { kind: "ng", text: "不能有裸露或性暗示的内容，模特和绘画都算。" },
      { kind: "ok", text: "儿童和婴儿的内衣、紧身衣、泳衣等贴身商品，必须平铺拍摄，不用模特。" },
      {
        kind: "ng",
        key: "claims",
        text: <strong>不能有顾客评价截图、五星图案、宣传语（例如免运费）或卖家专属信息。</strong>,
      },
      { kind: "ng", text: "色样图（SWCH）上不能有文字或价格信息。" },
      {
        kind: "ng",
        text: "不能使用亚马逊的标志或商标，也不能用改动过或容易混淆的相似设计，包括带有「Amazon」「Prime」「Alexa」字样或 Amazon Smile 图案的文字和标志。",
      },
      {
        kind: "ng",
        text: "不能使用亚马逊上的徽章及其相似设计，包括「Amazon's Choice」「Premium Choice」「Amazon Alexa」「Works with Amazon Alexa」「Best seller」「Top seller」。",
      },
    ],
    after: (
      <>
        不符合要求的图片无法上传，或可能被从搜索中移除。详见 <Ext href={URL_SUPPRESSION}>Image suppression</Ext> 和{" "}
        <Ext href={URL_TRADEMARK}>商标相关的知识产权政策</Ext>。
      </>
    ),
  },
  footer: {
    title: "官方原文（英文）",
    links: [
      { href: URL_GUIDE, label: "Product image guide" },
      { href: URL_TECH, label: "Technical image file requirements" },
      { href: URL_STYLE, label: "Product page style guide" },
      { href: URL_CLOTHING, label: "Image guidelines for clothing" },
      { href: URL_MULTIPACK, label: "Multipack imaging standards" },
      { href: URL_SUPPRESSION, label: "Image suppression" },
      { href: URL_AI_TAG, label: "How to tag media that contains an AI-generated person" },
    ],
    note: "本页依据亚马逊官方说明整理翻译。规则如有更新，以亚马逊卖家平台的官方页面为准。",
  },
};

const ja = {
  officialLabel: "公式ページ（英語）",
  officialLinks: zh.officialLinks,
  intro: {
    title: "Amazon：商品画像",
    note: "Amazon日本のセラーセントラル「Product image guide」をもとにまとめました。原文は英語で、日本とアメリカのマーケットプレイスで内容は同じです。",
  },
  submit: {
    nav: "提出と表示",
    title: "画像の提出と表示",
    stats: [
      { label: "メイン画像", big: "1枚以上", text: "すべての商品に、要件を満たすメイン画像が1枚以上必要です。" },
      { label: "追加の推奨", big: "6枚＋動画1本", text: "追加画像はいつでも追加できます。" },
      {
        label: "表示まで",
        big: "最大24時間",
        text: "画像が選ばれた場合、アップロードから最大24時間で商品詳細ページに表示されます。",
      },
    ],
    shown: (
      <>
        <strong>アップロードしても表示されるとは限りません。</strong>
        Amazonは複数の出品者の画像から選んで並べ、どの商品にも高品質な画像が十分そろうようにしています。要件を満たすため、または購入体験を良くするために、提出した画像が修正されることもあります。要件を満たすほど、表示される可能性が高くなります。
      </>
    ),
    failTitle: "要件を満たさない場合",
    fails: [
      { kind: "ng", text: "技術要件を満たさない画像はアップロードできません。" },
      {
        kind: "ng",
        text: "画像の要件を満たさない画像や、出品ポリシーと出品者行動規範に違反する画像は、削除されることがあります。",
      },
      {
        kind: "alert",
        key: "suppressed",
        text: (
          <>
            <strong>要件を満たすメイン画像がない場合、商品が一時的に検索結果から外れることがあります。</strong>
            要件を満たすメイン画像を登録するまで続きます。
          </>
        ),
      },
    ],
  },
  ai: {
    nav: "AI生成人物の開示",
    title: "AI生成人物の開示",
    intro: (
      <>
        一部の地域では、写実的なAI生成人物を含む商品画像に開示が求められます。そのような人物が写っている場合、
        <strong>アップロード前に画像へメタデータを付ける必要があります</strong>。
      </>
    ),
    howTitle: "付け方",
    how: "IPTC対応のメタデータ編集ツールで、画像ファイルのdc:subject（XMP）フィールドに次のキーワードを追加します。",
    keyword: AI_KEYWORD,
    howNote: (
      <>
        このメタデータがあると、Amazonは該当する場合に「AI生成人物を含む」旨を表示します。
        <Ext href={URL_AI_TAG}>公式の説明</Ext>
      </>
    ),
    yesTitle: "付ける",
    yes: "画像の人物がすべてAIで生成されている（実在の人物をもとにしていない）。",
    noTitle: "付けない",
    no: [
      "実在の人物だけが写っている（AIツールで加工していても同じ）",
      "映画やゲームなどの作品のキャラクターだけが写っている（映画のポスター、ゲームのパッケージなど）",
      "人物が写っていない",
      "人物が写実的ではない",
    ],
  },
  variants: {
    nav: "画像の種類とコード",
    title: "画像の種類とコード",
    intro: (
      <>
        商品詳細ページの1枚目はメイン画像（MAIN）で、検索結果にも表示されます。それ以外の画像は「画像バリエーション」と呼ばれ、種類ごとにコードがあります。Image
        managerでアップロードすると、カテゴリーのスタイルガイドに沿った種類が提案されます。
        <strong>一括アップロードツールを使う場合は、ファイル名に種類のコードが必要です</strong>。
      </>
    ),
    head: ["種類", "コード", "用途"],
    rows: [
      { id: "main", type: "メイン画像", text: "検索・閲覧結果に表示され、商品詳細ページの1枚目になる画像。" },
      { id: "pt", type: "追加画像", text: "別の角度、使用シーン、スクリーンショット、付属品、細部。" },
      {
        id: "swch",
        type: "スウォッチ",
        text: "大きな画像の下か右に出るサムネイル。複数のバリエーションがあるページでは主に色見本。SWCHがない場合はMAINがサムネイルになります。",
      },
      { id: "angle", type: "アングル", text: "商品の別の角度や側面。" },
      {
        id: "ps",
        type: "安全・コンプライアンス",
        text: "警告や安全に関する情報。「安全と製品のリソース」欄に表示されます。",
      },
      { id: "dtls", type: "マルチパック", text: "複数の商品をまとめた包装や、同じ商品を大量に示す画像。" },
      { id: "in", type: "中身", text: "主に本のサンプルページ。" },
      { id: "ingr", type: "成分", text: "成分の情報。" },
      { id: "eegl", type: "エネルギーガイド", text: "エネルギーガイドの画像。" },
    ],
  },
  specs: {
    nav: "画像の仕様",
    title: "画像の仕様",
    intro:
      "ピクセル数は、たいていの画像編集ソフトで確認・変更できます。ソフトがない場合は、画像ファイルを右クリックして「プロパティ」で確認します。",
    scale: {
      label: "長辺のピクセル数",
      segments: [
        { kind: "ng", range: "500未満", note: "アップロード不可" },
        { kind: "warn", range: "500～999", note: "アップロード可、ズーム不可" },
        { kind: "ok", range: "1,000～10,000", note: "推奨、ズーム可" },
        { kind: "ng", range: "10,000超", note: "上限を超える" },
      ],
      caption: "小さな画像を無理に拡大しないでください。",
    },
    head: ["項目", "仕様", "必須か"],
    rows: [
      {
        label: "ファイル形式",
        spec: "JPEG（.jpg / .jpeg）、TIFF（.tif / .tiff）、PNG（.png）、アニメーションなしのGIF（.gif）",
        need: "rec",
        needLabel: "JPEG推奨",
      },
      {
        label: "サイズ",
        spec: "長辺500～10,000ピクセル。1,000ピクセル以上を推奨（ズーム機能が使えます）",
        need: "must",
        needLabel: "必須",
      },
      { label: "解像度", spec: "72dpi以上", need: "must", needLabel: "必須" },
      { label: "画質", spec: "鮮明で、ピクセルが粗くなく、輪郭にギザギザがない", need: "must", needLabel: "必須" },
      { label: "カラーモード", spec: "RGB", need: "rec", needLabel: "推奨" },
      {
        label: "ファイル名",
        spec: "商品コード＋種類のコード＋拡張子を、半角ピリオドで区切ります。",
        example: FILE_NAME_EXAMPLE,
        note: "スペース、ハイフン、その他の文字が入るとアップロードできません。商品コードには、バーコード番号、ASIN、UPC、ISBN（10桁または13桁）、EAN、GTIN、JANを使えます。",
        need: "opt",
        needLabel: "任意",
      },
    ],
    after: (
      <>
        カラーモード、ICCプロファイル、圧縮の詳細は <Ext href={URL_TECH}>Technical image file requirements</Ext>{" "}
        を参照してください。
      </>
    ),
  },
  "main-image": {
    nav: "メイン画像の要件",
    title: "メイン画像（MAIN）の要件",
    intro: "商品詳細ページの1枚目をメイン画像と呼び、コードはMAINです。検索結果にも表示されます。",
    frames: [
      { shape: "fill", kind: "ok", label: "画像の85％" },
      { shape: "small", kind: "ng", label: "商品が小さすぎる" },
      { shape: "cut", kind: "ng", label: "商品が切れている" },
      { shape: "twice", kind: "ng", label: "表と裏を同じ画像に" },
    ],
    groups: [
      {
        title: "基本要件",
        items: [
          { kind: "ok", text: "写実的でプロ品質の画像で、商品の実際の大きさ、数量、色を正確に表す。" },
          {
            kind: "ng",
            text: "仮の画像（プレースホルダー）は使わない。最初にアップロードした画像が商品を特定するため、仮の画像を使うと本来の画像がアップロードできなくなることがあります。",
          },
          { kind: "ok", text: "商品が画像の85％を占める。" },
          { kind: "ok", text: "商品全体を画像内に収め、どこも切れないようにする。" },
          { kind: "ok", text: "商品は1回だけ写す。たとえば正面だけにし、正面と背面を同じ画像に入れない。" },
          { kind: "ok", text: "商品は1点だけ。商品に付属するアクセサリーは含めてよい。" },
        ],
      },
      {
        title: "背景と見た目",
        items: [
          {
            kind: "ok",
            key: "white",
            text: (
              <>
                <strong>背景は純白（RGB 255, 255, 255）</strong>。検索結果と商品詳細ページで見た目をそろえるためです。
              </>
            ),
          },
          {
            kind: "warn",
            key: "lifestyle",
            text: (
              <>
                ライフスタイル画像をメイン画像にできるのは一部の商品タイプだけで、テキストや追加のロゴは入れられません。詳しくは{" "}
                <Ext href={URL_STYLE}>Product page style guide</Ext>。
              </>
            ),
          },
          {
            kind: "ng",
            text: "パッケージは入れない。ただし、キャリングケースやギフトバスケットのように、パッケージが重要な商品の特長である場合は除きます。",
          },
        ],
      },
      {
        title: "モデルと見せ方",
        items: [
          { kind: "ng", text: "商品に含まれず、お客様を誤解させるおそれのある付属品や小道具は見せない。" },
          {
            kind: "ng",
            text: "マネキンは一部でも写さない。透明、単色、肌色、骨組みだけのもの、ハンガーにかけたものも含みます。",
          },
          {
            kind: "ok",
            key: "shoe",
            text: (
              <>
                <strong>靴：片方だけを、つま先を左に向けて45度の角度で写す。</strong>すべての靴に適用されます。
              </>
            ),
          },
          { kind: "ok", text: "服飾雑貨やマルチパック：モデルを使わず、平置きで撮影する。" },
          {
            kind: "ok",
            text: "大人サイズの衣類：モデルが着用して見せる。モデルは立った姿勢で、座る、ひざまずく、もたれる、横になるは不可。車いすや義肢などの補助具を使うモデルなど、多様な身体の表現も推奨されています。",
          },
        ],
      },
    ],
    more: (
      <>
        カテゴリー別のガイド：<Ext href={URL_CLOTHING}>衣類の画像ガイドライン</Ext>・
        <Ext href={URL_MULTIPACK}>マルチパックの画像基準（衣類以外）</Ext>
      </>
    ),
  },
  "all-images": {
    nav: "すべての画像の要件",
    title: "すべての画像の要件",
    intro: (
      <>
        メイン画像の要件に加えて、<strong>すべての商品画像</strong>が次の要件を満たす必要があります。
      </>
    ),
    items: [
      { kind: "ok", text: "販売する商品を正確に表し、商品名と一致している。" },
      { kind: "ng", text: "ヌードや性的な画像は不可。モデルにもイラストにも適用されます。" },
      {
        kind: "ok",
        text: "子ども・ベビー用の下着、レオタード、水着など体に密着する商品は、モデルを使わず平置きで撮影する。",
      },
      {
        kind: "ng",
        key: "claims",
        text: <strong>カスタマーレビュー、星5つの画像、販促文言（送料無料など）、出品者固有の情報は入れない。</strong>,
      },
      { kind: "ng", text: "スウォッチ画像（SWCH）にはテキストや価格を入れない。" },
      {
        kind: "ng",
        text: "Amazonのロゴや商標、その変形・改変、紛らわしく似たものは使わない。「Amazon」「Prime」「Alexa」という語やAmazonのスマイルロゴを含む文字やロゴも含みます。",
      },
      {
        kind: "ng",
        text: "Amazonで使われるバッジや、その変形・紛らわしく似たものは使わない。「Amazon's Choice」「Premium Choice」「Amazon Alexa」「Works with Amazon Alexa」「Best seller」「Top seller」などが該当します。",
      },
    ],
    after: (
      <>
        要件を満たさない画像はアップロードできないか、検索から外れることがあります。詳しくは{" "}
        <Ext href={URL_SUPPRESSION}>Image suppression</Ext> と{" "}
        <Ext href={URL_TRADEMARK}>商標に関する知的財産ポリシー</Ext> を参照してください。
      </>
    ),
  },
  footer: {
    title: "公式ページ（英語）",
    links: zh.footer.links,
    note: "本ページはAmazonの公式説明をもとにまとめ、翻訳したものです。ルールが更新された場合は、セラーセントラルの公式ページを優先してください。",
  },
};

export const AMAZON_CONTENT = { zh, ja };
export { VARIANT_CODES };
