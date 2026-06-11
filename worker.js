const RAKUTEN_ENDPOINT = "https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20220601";

const APP_ID = "637f822f-b884-4dd9-adc0-709cb8e42f68";
const ACCESS_KEY = "pk_BAn6HqtgPCZ1vMY9vyUiNeLyP51YthkyTDZQMyinxVS";
const AFFILIATE_ID = "549c0c78.6b38b67e.549c0c79.2b9d1e27";
const REFERER = "https://rough-breeze-97b5.matukoma777.workers.dev";

const ANTHROPIC_ENDPOINT = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_MODEL = "claude-haiku-4-5-20251001";
const ANTHROPIC_VERSION = "2023-06-01";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const STYLE_PROMPTS = {
  A: ({ itemName, price, caption }) => `あなたはThreads(SNS)の投稿文を作るコピーライターです。以下の商品情報をもとに、次のルールを厳密に守ってThreadsの投稿文を1つだけ作成してください。

【ルール】
- 本文は2〜3行の短い「共感フック」のみで構成する
- 商品の説明や特徴の紹介は一切しない
- 本文中に商品名を入れない
- 本文の最後に絵文字を1個だけ入れる
- 本文のあとに改行し、ハッシュタグを並べる
- ハッシュタグには商品のカテゴリが伝わる単語を含め、商品名が間接的に伝わるようにする
- ハッシュタグの最後に必ず「#PR」を入れる
- 投稿文の本文以外（前置きや説明）は一切出力しない

【商品情報】
商品名: ${itemName}
価格: ${price}円
商品説明: ${caption || "なし"}`,

  B: ({ itemName, price, caption }) => `あなたはThreads(SNS)の投稿文を作るコピーライターです。以下の商品情報をもとに、次のルールを厳密に守ってThreadsの投稿文を1つだけ作成してください。

【ルール】
- 本文は日常の「あるある」から始まる3〜4行で構成する
- 文体は「です・ます調」で統一する
- 最後の行で商品のカテゴリにさらっと触れる（商品名を強く押し出さない）
- 本文のあとに改行し、ハッシュタグを3〜4個並べる
- ハッシュタグの最後に必ず「#PR」を入れる
- 投稿文の本文以外（前置きや説明）は一切出力しない

【商品情報】
商品名: ${itemName}
価格: ${price}円
商品説明: ${caption || "なし"}`,
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

async function handleGeneratePost(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "リクエストの形式が正しくありません" }, 400);
  }

  const { itemName, itemPrice, itemCaption, style } = payload || {};
  const buildPrompt = STYLE_PROMPTS[style];

  if (!itemName || !buildPrompt) {
    return jsonResponse({ error: "itemName と style ('A' または 'B') は必須です" }, 400);
  }

  if (!env.ANTHROPIC_API_KEY) {
    return jsonResponse({ error: "ANTHROPIC_API_KEY が設定されていません" }, 500);
  }

  const prompt = buildPrompt({
    itemName,
    price: Number(itemPrice).toLocaleString(),
    caption: itemCaption,
  });

  const anthropicResponse = await fetch(ANTHROPIC_ENDPOINT, {
    method: "POST",
    headers: {
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": ANTHROPIC_VERSION,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  const data = await anthropicResponse.json();

  if (!anthropicResponse.ok) {
    return jsonResponse(
      { error: data.error?.message || "投稿文の生成に失敗しました" },
      anthropicResponse.status
    );
  }

  const text = data.content?.[0]?.text?.trim() || "";

  return jsonResponse({ text });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/generate-post") {
      return handleGeneratePost(request, env);
    }

    const keyword = url.searchParams.get("keyword");
    const genre = url.searchParams.get("genre");
    const hits = url.searchParams.get("hits");

    const target = new URL(RAKUTEN_ENDPOINT);
    target.searchParams.set("applicationId", APP_ID);
    target.searchParams.set("affiliateId", AFFILIATE_ID);
    target.searchParams.set("accessKey", ACCESS_KEY);
    target.searchParams.set("format", "json");

    if (keyword) target.searchParams.set("keyword", keyword);
    if (genre) target.searchParams.set("genreId", genre);
    if (hits) target.searchParams.set("hits", hits);

    const requestHeaders = {
      Referer: REFERER,
      Origin: REFERER,
      "User-Agent": "Mozilla/5.0",
    };

    console.log("Rakuten request URL:", target.toString());
    console.log("Rakuten request headers:", JSON.stringify(requestHeaders));

    const upstreamResponse = await fetch(target.toString(), {
      headers: requestHeaders,
    });

    const body = await upstreamResponse.text();

    console.log("Rakuten response status:", upstreamResponse.status);
    console.log("Rakuten response body:", body);

    return new Response(body, {
      status: upstreamResponse.status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...CORS_HEADERS,
      },
    });
  },
};
