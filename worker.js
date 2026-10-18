const RAKUTEN_ENDPOINT = "https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20220601";
const RAKUTEN_RANKING_ENDPOINT = "https://openapi.rakuten.co.jp/ichibaranking/api/IchibaItem/Ranking/20220601";

const AFFILIATE_ID = "549c0c78.6b38b67e.549c0c79.2b9d1e27";
const REFERER = "https://rough-breeze-97b5.matukoma777.workers.dev";

const ANTHROPIC_ENDPOINT = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_MODEL = "claude-haiku-4-5-20251001";
const ANTHROPIC_VERSION = "2023-06-01";

const THREADS_ME_ENDPOINT = "https://graph.threads.net/v1.0/me?fields=id,username";
const THREADS_ACCOUNTS = [
  { account: "yuyuoo127", secret: "THREADS_TOKEN_YUYUOO127" },
  { account: "hoku_blank12", secret: "THREADS_TOKEN_HOKU_BLANK12" },
  { account: "furatto", secret: "THREADS_TOKEN_FURATTO" },
];

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const COMMON_RULES = `【本文(body)のルール】
- 1行目は読む人目線の「フック」にする（自虐・ツッコミ系もOK。ただし商品にマイナスイメージをつけない）
- 本文中に商品名を入れない
- 「こちら」「ここから」という言葉は使わない

【クリック理由(clickReason)のルール】
- 商品にもっとも合うものを1つだけ選び、一文で書く
  - 価格型: 例「これで○円台？」のように価格の意外性を伝える
  - 緊急型: 例「セール中の今が一番安い」のようにタイミングの良さを伝える
  - 口コミ型: 例「★4.8の理由、見ればわかる」のように評価の高さを伝える
  - 権威型: 例「楽天○冠の実力」のように受賞歴・ランキングを伝える
- 「こちら」「ここから」という言葉は使わない

【ハッシュタグ(hashtags)のルール】
- 商品のカテゴリが伝わるハッシュタグを3〜4個作成する（「#」付き）
- 最後に必ず「#PR」を含める

【出力形式】
前置き・説明・コードブロックは一切付けず、以下のJSON形式のみを1行で出力してください。
{"body": "本文。複数行の場合は\\nで改行する", "clickReason": "クリック理由の一文", "hashtags": ["#タグ1", "#タグ2", "#タグ3"]}`;

const STYLE_PROMPTS = {
  A: ({ itemName, price, caption }) => `あなたはThreads(SNS)の投稿文を作るコピーライターです。以下の商品情報をもとに、次のルールを厳密に守ってJSONを1つだけ作成してください。

${COMMON_RULES}

【本文(body)の追加ルール】
- 1行目のフックに続けて1〜2行の補足を加え、全体で2〜3行の短い「共感フック」にまとめる
- 商品の説明や特徴の紹介は一切しない
- 本文の最後に絵文字を1個だけ入れる

【商品情報】
商品名: ${itemName}
価格: ${price}円
商品説明: ${caption || "なし"}`,

  B: ({ itemName, price, caption }) => `あなたはThreads(SNS)の投稿文を作るコピーライターです。以下の商品情報をもとに、次のルールを厳密に守ってJSONを1つだけ作成してください。

${COMMON_RULES}

【本文(body)の追加ルール】
- 1行目のフックに続けて、日常の「あるある」を1〜2行加え、全体で3〜4行で構成する
- 文体は「です・ます調」で統一する
- 最後の行で商品のカテゴリにさらっと触れる（商品名を強く押し出さない）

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
  let { affiliateUrl, itemUrl } = payload || {};
  const buildPrompt = STYLE_PROMPTS[style];

  if (!itemName || !buildPrompt) {
    return jsonResponse({ error: "itemName と style ('A' または 'B') は必須です" }, 400);
  }

  // affiliateId付きでAPIを呼ぶとitemUrlも同じアフィリエイトURLになるため、そのまま代替として使える
  if (!affiliateUrl && itemUrl) {
    affiliateUrl = itemUrl;
  }

  if (!affiliateUrl) {
    return jsonResponse({ error: "affiliateUrl が取得できませんでした。itemUrl も未指定です" }, 400);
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

  const rawText = data.content?.[0]?.text?.trim() || "";
  const jsonText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return jsonResponse({ error: "投稿文の生成結果を解析できませんでした" }, 502);
  }

  const { body, clickReason, hashtags } = parsed || {};
  if (!body || !clickReason || !Array.isArray(hashtags)) {
    return jsonResponse({ error: "投稿文の生成結果が不正な形式です" }, 502);
  }

  const reply = `${clickReason}\nPR Rakuten ${affiliateUrl}\n${hashtags.join(" ")}`;

  return jsonResponse({ body, reply });
}

async function handleResearch(request, env) {
  const url = new URL(request.url);
  const minReview = Number(url.searchParams.get("minReview") ?? 100);
  const w1 = Number(url.searchParams.get("w1") ?? 3);
  const w2 = Number(url.searchParams.get("w2") ?? 1);
  const w3 = Number(url.searchParams.get("w3") ?? 0.1);
  const excludeCodes = (url.searchParams.get("exclude") ?? "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);

  const requestHeaders = {
    Referer: REFERER,
    Origin: REFERER,
    "User-Agent": "Mozilla/5.0",
  };

  async function callRanking(params) {
    const target = new URL(RAKUTEN_RANKING_ENDPOINT);
    Object.entries(params).forEach(([key, value]) => target.searchParams.set(key, value));
    const upstreamResponse = await fetch(target.toString(), { headers: requestHeaders });
    const text = await upstreamResponse.text();
    return { upstreamResponse, text };
  }

  const baseParams = {
    applicationId: env.RAKUTEN_APP_ID,
    affiliateId: AFFILIATE_ID,
    genreId: "215783",
    format: "json",
  };

  let { upstreamResponse, text } = await callRanking(baseParams);

  if (!upstreamResponse.ok) {
    ({ upstreamResponse, text } = await callRanking({ ...baseParams, accessKey: env.RAKUTEN_ACCESS_KEY }));
  }

  if (!upstreamResponse.ok) {
    return new Response(text, {
      status: upstreamResponse.status,
      headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
    });
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return new Response(text, {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
    });
  }

  console.log(data.Items?.[0]);

  const allItems = (data.Items || []).map((wrapper) => {
    const item = wrapper.Item ?? wrapper;
    return {
      rank: item.rank,
      itemName: item.itemName,
      itemPrice: item.itemPrice,
      reviewCount: item.reviewCount,
      reviewAverage: item.reviewAverage,
      availability: item.availability,
      shopName: item.shopName,
      itemCode: item.itemCode,
      affiliateUrl: item.affiliateUrl,
    };
  });

  const beforeExclude = allItems
    .filter((item) => item.availability === 1)
    .filter((item) => item.reviewCount >= minReview);

  const items = beforeExclude
    .filter((item) => !excludeCodes.includes(item.itemCode?.trim()))
    .map((item) => ({
      ...item,
      score: Math.log10(item.reviewCount + 1) * w1 + item.reviewAverage * w2 - item.rank * w3,
    }))
    .sort((a, b) => b.score - a.score);

  const excludedCount = beforeExclude.length - items.length;

  return jsonResponse({ rawCount: allItems.length, count: items.length, excludedCount, items });
}

// トークンはAuthorizationヘッダーでのみ送り、レスポンス・ログには一切含めない
async function checkThreadsAccount({ account, secret }, env) {
  const token = env[secret];
  if (!token) {
    return { account, ok: false, username: null, id: null, error: `${secret} が設定されていません` };
  }

  try {
    const upstreamResponse = await fetch(THREADS_ME_ENDPOINT, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await upstreamResponse.json().catch(() => ({}));

    if (!upstreamResponse.ok) {
      return {
        account,
        ok: false,
        username: null,
        id: null,
        error: data.error?.message || `HTTP ${upstreamResponse.status}`,
      };
    }

    return { account, ok: true, username: data.username ?? null, id: data.id ?? null };
  } catch {
    return { account, ok: false, username: null, id: null, error: "Threads APIへの接続に失敗しました" };
  }
}

async function handleThreadsCheck(env) {
  const results = await Promise.all(THREADS_ACCOUNTS.map((entry) => checkThreadsAccount(entry, env)));
  return jsonResponse(results);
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

    if (request.method === "GET" && url.pathname === "/research") {
      return handleResearch(request, env);
    }

    if (request.method === "GET" && url.pathname === "/threads/check") {
      return handleThreadsCheck(env);
    }

    const keyword = url.searchParams.get("keyword");
    const genre = url.searchParams.get("genre");
    const hits = url.searchParams.get("hits");

    const target = new URL(RAKUTEN_ENDPOINT);
    target.searchParams.set("applicationId", env.RAKUTEN_APP_ID);
    target.searchParams.set("affiliateId", AFFILIATE_ID);
    target.searchParams.set("accessKey", env.RAKUTEN_ACCESS_KEY);
    target.searchParams.set("format", "json");

    if (keyword) target.searchParams.set("keyword", keyword);
    if (genre) target.searchParams.set("genreId", genre);
    if (hits) target.searchParams.set("hits", hits);

    const requestHeaders = {
      Referer: REFERER,
      Origin: REFERER,
      "User-Agent": "Mozilla/5.0",
    };

    const upstreamResponse = await fetch(target.toString(), {
      headers: requestHeaders,
    });

    const body = await upstreamResponse.text();

    if (!upstreamResponse.ok) {
      return new Response(body, {
        status: upstreamResponse.status,
        headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch (e) {
      return new Response(body, {
        status: 502,
        headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
      });
    }

    const processedItems = (parsed.Items || []).map((wrapper) => {
      const item = wrapper.Item ?? wrapper;
      const itemUrl = item.itemUrl || "";
      const affiliateUrl = item.affiliateUrl || itemUrl;
      return {
        Item: {
          itemCode: item.itemCode,
          itemName: item.itemName,
          itemPrice: item.itemPrice,
          itemCaption: item.itemCaption || "",
          itemUrl,
          affiliateUrl,
          mediumImageUrls: item.mediumImageUrls || [],
          shopName: item.shopName || "",
        },
      };
    });

    return jsonResponse({
      count: parsed.count,
      page: parsed.page,
      hits: parsed.hits,
      Items: processedItems,
    });
  },
};
