import { useState, useEffect, useCallback } from 'react';
import { getProducts, getCategories } from './api/client';
import type { ProductSummary, Category } from './api/client';
import { useCart } from './context/CartContext';
import ErrorBoundary from './components/ErrorBoundary';
import ShopHeader from './components/ShopHeader';
import ProductGrid from './components/ProductGrid';
import ChatAssistant from './components/ChatAssistant';
import CategoryBar from './components/CategoryBar';
import ProductModal from './components/ProductModal';
import CartDrawer from './components/CartDrawer';

export default function App() {
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);

  const cart = useCart();

  useEffect(() => {
    Promise.all([getProducts(), getCategories()])
      .then(([prods, cats]) => {
        setProducts(prods);
        setCategories(cats);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = products.filter(p => {
    if (activeCategory && p.category !== activeCategory) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some(t => t.includes(q));
    }
    return true;
  });

  const askAboutProduct = useCallback((product: ProductSummary) => {
    setPendingMessage(`Tell me about the ${product.title}`);
    setChatOpen(true);
  }, []);

  const consumePendingMessage = useCallback(() => {
    setPendingMessage(null);
  }, []);

  return (
    <div className="min-h-screen bg-cream-50">
      <ShopHeader
        searchQuery={searchQuery}
        onSearch={setSearchQuery}
        onOpenChat={() => setChatOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        cartCount={cart.totalItems}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        {/* Hero */}
        <div className="pt-8 pb-10 animate-fade-in">
          <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
            Curated Collection
          </h1>
          <p className="mt-2 text-lg text-gray-500 font-light">
            Premium essentials, thoughtfully sourced. Ask our AI assistant for personalized help.
          </p>
        </div>

        {/* Categories */}
        <CategoryBar
          categories={categories}
          active={activeCategory}
          onSelect={setActiveCategory}
        />

        {/* Product Grid */}
        <ErrorBoundary>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mt-8">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl overflow-hidden animate-pulse">
                  <div className="aspect-[4/5] bg-gray-100" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-gray-100 rounded w-3/4" />
                    <div className="h-3 bg-gray-100 rounded w-1/2" />
                    <div className="h-4 bg-gray-100 rounded w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ProductGrid
              products={filtered}
              onSelect={setSelectedProduct}
              onAskAssistant={askAboutProduct}
            />
          )}
        </ErrorBoundary>

        {/* Empty state */}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-20 animate-fade-in">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
              <svg className="w-8 h-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <p className="text-gray-400 text-lg">No products found</p>
            <button
              onClick={() => { setSearchQuery(''); setActiveCategory(null); }}
              className="mt-3 text-shop-600 hover:text-shop-700 text-sm font-medium"
            >
              Clear filters
            </button>
          </div>
        )}
      </main>

      {/* Chat Assistant */}
      <ErrorBoundary
        fallback={
          <button
            onClick={() => setChatOpen(false)}
            className="fixed bottom-6 right-6 px-4 py-2 bg-red-50 text-red-600 rounded-xl text-sm"
          >
            Chat error — click to dismiss
          </button>
        }
      >
        <ChatAssistant
          open={chatOpen}
          onToggle={() => setChatOpen(!chatOpen)}
          pendingMessage={pendingMessage}
          onMessageConsumed={consumePendingMessage}
        />
      </ErrorBoundary>

      {/* Product Modal */}
      <ErrorBoundary>
        {selectedProduct && (
          <ProductModal
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
            onAskAssistant={askAboutProduct}
          />
        )}
      </ErrorBoundary>

      {/* Cart Drawer */}
      {cartOpen && <CartDrawer onClose={() => setCartOpen(false)} />}
    </div>
  );
}
