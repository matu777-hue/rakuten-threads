import { GENRES } from "../constants";

export default function SearchForm({ keyword, setKeyword, genre, setGenre, onSearch, loading }) {
  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch();
  };

  return (
    <form className="search-form" onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="キーワードを入力"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
      />
      <select value={genre} onChange={(e) => setGenre(e.target.value)}>
        {GENRES.map((g) => (
          <option key={g.id} value={g.id}>
            {g.label}
          </option>
        ))}
      </select>
      <button type="submit" disabled={loading || !keyword.trim()}>
        {loading ? "検索中..." : "検索"}
      </button>
    </form>
  );
}
