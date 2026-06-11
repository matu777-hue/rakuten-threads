import { useState } from "react";
import { WORKER_URL } from "../constants";

const STYLES = [
  { id: "A", label: "スタイルA（短い共感フック型）" },
  { id: "B", label: "スタイルB（あるある共感型）" },
];

export default function PostGenerator({ product }) {
  const [loadingStyle, setLoadingStyle] = useState(null);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (style) => {
    if (!product) return;
    setLoadingStyle(style);
    setError("");
    setResult("");
    setCopied(false);

    try {
      const res = await fetch(`${WORKER_URL}/generate-post`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemName: product.itemName,
          itemPrice: product.itemPrice,
          itemCaption: product.itemCaption || "",
          style,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `生成に失敗しました (${res.status})`);
      }

      setResult(data.text);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingStyle(null);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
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
          {result && (
            <>
              <div className="post-output">{result}</div>
              <button onClick={handleCopy}>投稿文をコピー</button>
              {copied && <span className="hint"> コピーしました</span>}
            </>
          )}
        </>
      )}
    </div>
  );
}
