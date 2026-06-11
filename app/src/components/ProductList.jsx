export default function ProductList({ items, selected, onSelect }) {
  if (items.length === 0) {
    return <p className="hint">検索結果がここに表示されます。</p>;
  }

  return (
    <div className="product-grid">
      {items.map((item) => {
        const isSelected = selected?.itemCode === item.itemCode;
        return (
          <div
            key={item.itemCode}
            className={`product-card${isSelected ? " selected" : ""}`}
            onClick={() => onSelect(item)}
          >
            <img src={item.mediumImageUrls?.[0]?.imageUrl} alt={item.itemName} loading="lazy" />
            <div className="name">{item.itemName}</div>
            <div className="price">{Number(item.itemPrice).toLocaleString()}円</div>
          </div>
        );
      })}
    </div>
  );
}
