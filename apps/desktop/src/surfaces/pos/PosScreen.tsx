import { formatMXN } from "@tacoos/core";
import { useEffect, useState } from "react";
import { useCategories, useProducts } from "../../hooks/useCatalog";
import { useAuthStore } from "../../stores/authStore";
import { useOrderStore } from "../../stores/orderStore";
import { CartPanel } from "./CartPanel";

export function PosScreen() {
  const { data: categories } = useCategories();
  const { data: products } = useProducts();
  const addProduct = useOrderStore((s) => s.addProduct);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  useEffect(() => {
    if (!activeCategory && categories && categories.length > 0) {
      setActiveCategory(categories[0]!.id);
    }
  }, [categories, activeCategory]);

  const visibleProducts = (products ?? []).filter((p) => p.categoryId === activeCategory && p.available);

  return (
    <div className="pos">
      <div className="pos-tabs">
        {(categories ?? []).map((cat) => (
          <button
            key={cat.id}
            className={`pos-tab ${activeCategory === cat.id ? "active" : ""}`}
            onClick={() => setActiveCategory(cat.id)}
          >
            {cat.name}
          </button>
        ))}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, paddingRight: 4 }}>
          <span style={{ fontSize: 13, color: "var(--ink-2)" }}>{user?.fullName}</span>
          <button
            onClick={() => logout()}
            style={{ background: "transparent", border: "1px solid var(--rule-strong)", borderRadius: 6, color: "var(--ink-2)", padding: "6px 12px", cursor: "pointer", fontSize: 13 }}
          >
            Salir
          </button>
        </div>
      </div>

      <div className="pos-grid">
        {visibleProducts.map((product) => (
          <button key={product.id} className="pos-product" onClick={() => addProduct(product.id)}>
            <span className="pos-product-name">{product.name}</span>
            <span className="pos-product-price">{formatMXN(product.priceCents)}</span>
          </button>
        ))}
      </div>

      <CartPanel />
    </div>
  );
}
