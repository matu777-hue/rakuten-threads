import { useState } from "react";
import SearchForm from "./components/SearchForm";
import ProductList from "./components/ProductList";
import PostGenerator from "./components/PostGenerator";
import { GENRES, WORKER_URL } from "./constants";

export default function App() {
  const [keyword, setKeyword] = useState("");
  const [genre, setGenre] = useState(GENRES[0].id);
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async () => {
    if (!keyword.trim()) return;
    setLoading(true);
    setError("");
    setSelected(null);

    try {
      const url = new URL(WORKER_URL);
      url.searchParams.set("keyword", keyword.trim());
      url.searchParams.set("genre", genre);
      url.searchParams.set("hits", "20");

      const res = await fetch(url.toString());
      if (!res.ok) {
        throw new Error(`検索に失敗しました (${res.status})`);
      }

      const data = await res.json();
      if (data.error) {
        throw new Error(data.error_description || data.error);
      }

      setItems((data.Items || []).map((wrapper) => wrapper.Item));
    } catch (e) {
      setError(e.message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <h1>楽天商品 → Threads投稿文ジェネレーター</h1>

      <div className="panel">
        <h2>商品検索</h2>
        <SearchForm
          keyword={keyword}
          setKeyword={setKeyword}
          genre={genre}
          setGenre={setGenre}
          onSearch={handleSearch}
          loading={loading}
        />
        {error && <p className="error">{error}</p>}
      </div>

      <div className="panel">
        <h2>検索結果</h2>
        <ProductList items={items} selected={selected} onSelect={setSelected} />
      </div>

      {selected && (
        <div className="panel">
          <h2>選択中の商品</h2>
          <div className="selected-product">
            <img src={selected.mediumImageUrls?.[0]?.imageUrl} alt={selected.itemName} />
            <div>
              <div>{selected.itemName}</div>
              <div className="price">{Number(selected.itemPrice).toLocaleString()}円</div>
              <div className="hint">{selected.shopName}</div>
            </div>
          </div>
        </div>
      )}

      <PostGenerator product={selected} />
    </div>
  );
}
