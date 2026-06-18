import { useState } from "react";
import { WORKER_URL } from "../constants";

const STYLES = [
  { id: "A", label: "スタイルA（短い共感フック型）" },
  { id: "B", label: "スタイルB（あるある共感型）" },
];

export default function PostGenerator({ product }) {
  const [loadingStyle, setLoadingStyle] = useState(null);
  const [body, setBody] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [copiedBody, setCopiedBody] = useState(false);
  const [copiedReply, setCopiedReply] = useState(false);

  const handleGenerate = async (style) => {
    if (!product) return;
    setLoadingStyle(style);
    setError("");
    setBody("");
    setReply("");
    setCopiedBody(false);
    setCopiedReply(false);

    try {
      const res = await fetch(`${WORKER_URL}/generate-post`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemName: product.itemName,
          itemPrice: product.itemPrice,
          itemCaption: product.itemCaption || "",
          affiliateUrl: product.affiliateUrl || "",
          itemUrl: product.itemUrl || "",
          style,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `生成に失敗しました (${res.status})`);
      }

      setBody(data.body);
      setReply(data.reply);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingStyle(null);
    }
  };

  const handleCopy = async (text, setCopied) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="panel">
      <h2>Threads投稿文を生成</h2>
      {!product && <p className="hint">商品を選択すると生成できます。</p>}
      {product && (
        <>
          <div className="style-buttons">
            {STYLES.map((s) => (
              <button
                key={s.id}
                onClick={() => handleGenerate(s.id)}
                disabled={loadingStyle !== null}
              >
                {loadingStyle === s.id ? "生成中..." : s.label}
              </button>
            ))}
          </div>
          {error && <p className="error">{error}</p>}
          {body && (
            <>
              <h3>本文</h3>
              <div className="post-output">{body}</div>
              <button onClick={() => handleCopy(body, setCopiedBody)}>本文をコピー</button>
              {copiedBody && <span className="hint"> コピーしました</span>}
            </>
          )}
          {reply && (
            <>
              <h3>返信欄</h3>
              <div className="post-output">{reply}</div>
              <button onClick={() => handleCopy(reply, setCopiedReply)}>返信欄をコピー</button>
              {copiedReply && <span className="hint"> コピーしました</span>}
            </>
          )}
        </>
      )}
    </div>
  );
}
