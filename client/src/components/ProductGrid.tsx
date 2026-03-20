import type { ProductSummary } from '../api/client';
import ProductCard from './ProductCard';

interface Props {
  products: ProductSummary[];
  onSelect: (p: ProductSummary) => void;
  onAskAssistant: (p: ProductSummary) => void;
}

export default function ProductGrid({ products, onSelect, onAskAssistant }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mt-8">
      {products.map((product, i) => (
        <ProductCard
          key={product.id}
          product={product}
          index={i}
          onClick={() => onSelect(product)}
          onAskAssistant={() => onAskAssistant(product)}
        />
      ))}
    </div>
  );
}
