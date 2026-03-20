export interface Product {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  price: number;
  compareAtPrice?: number;
  currency: string;
  images: string[];
  variants: Variant[];
  vendor: string;
  rating: number;
  reviewCount: number;
}

export interface Variant {
  id: string;
  title: string;
  sku: string;
  price: number;
  inventory: number;
  reserved: number;
  warehouse: string;
  restockEta?: string;
}

export const catalog: Product[] = [
  {
    id: 'SP-001',
    title: 'Classic White T-Shirt',
    description: 'Essential everyday tee crafted from 100% organic cotton. Pre-shrunk, relaxed fit with reinforced collar.',
    category: 'Tops',
    tags: ['basics', 'cotton', 'unisex', 'bestseller'],
    price: 29.99,
    compareAtPrice: 39.99,
    currency: 'USD',
    images: ['tshirt-white-1.jpg', 'tshirt-white-2.jpg'],
    vendor: 'Essentials Co.',
    rating: 4.8,
    reviewCount: 342,
    variants: [
      { id: 'SP-001-S', title: 'Small', sku: 'TSH-WHT-S', price: 29.99, inventory: 86, reserved: 4, warehouse: 'US-EAST' },
      { id: 'SP-001-M', title: 'Medium', sku: 'TSH-WHT-M', price: 29.99, inventory: 124, reserved: 8, warehouse: 'US-EAST' },
      { id: 'SP-001-L', title: 'Large', sku: 'TSH-WHT-L', price: 29.99, inventory: 38, reserved: 0, warehouse: 'US-EAST' },
    ],
  },
  {
    id: 'SP-002',
    title: 'Slim Fit Dark Jeans',
    description: 'Japanese selvedge denim with 2% stretch. Slim tapered leg, mid-rise. Indigo wash that develops unique fading.',
    category: 'Bottoms',
    tags: ['denim', 'slim', 'casual', 'premium'],
    price: 79.99,
    currency: 'USD',
    images: ['jeans-dark-1.jpg', 'jeans-dark-2.jpg'],
    vendor: 'Denim Works',
    rating: 4.6,
    reviewCount: 189,
    variants: [
      { id: 'SP-002-30', title: '30x32', sku: 'JNS-DRK-30', price: 79.99, inventory: 22, reserved: 2, warehouse: 'US-EAST' },
      { id: 'SP-002-32', title: '32x32', sku: 'JNS-DRK-32', price: 79.99, inventory: 35, reserved: 3, warehouse: 'US-EAST' },
      { id: 'SP-002-34', title: '34x32', sku: 'JNS-DRK-34', price: 79.99, inventory: 10, reserved: 0, warehouse: 'US-EAST' },
    ],
  },
  {
    id: 'SP-003',
    title: 'Leather Weekend Bag',
    description: 'Full-grain vegetable-tanned leather duffle. Brass hardware, cotton lining, detachable shoulder strap. Ages beautifully.',
    category: 'Accessories',
    tags: ['leather', 'travel', 'premium', 'gift'],
    price: 189.99,
    currency: 'USD',
    images: ['bag-leather-1.jpg', 'bag-leather-2.jpg'],
    vendor: 'Heritage Craft',
    rating: 4.9,
    reviewCount: 87,
    variants: [
      { id: 'SP-003-TAN', title: 'Tan', sku: 'BAG-LTH-TAN', price: 189.99, inventory: 8, reserved: 1, warehouse: 'US-WEST' },
      { id: 'SP-003-BLK', title: 'Black', sku: 'BAG-LTH-BLK', price: 189.99, inventory: 6, reserved: 1, warehouse: 'US-WEST' },
    ],
  },
  {
    id: 'SP-004',
    title: 'Merino Wool Sweater',
    description: 'Ultra-fine 17.5-micron merino wool. Naturally temperature regulating, anti-odor. Seamless construction.',
    category: 'Tops',
    tags: ['wool', 'winter', 'premium', 'gift'],
    price: 129.99,
    currency: 'USD',
    images: ['sweater-merino-1.jpg'],
    vendor: 'Alpine Knits',
    rating: 4.7,
    reviewCount: 156,
    variants: [
      { id: 'SP-004-S', title: 'S / Navy', sku: 'SWT-MER-S-NV', price: 129.99, inventory: 12, reserved: 1, warehouse: 'EU-CENTRAL' },
      { id: 'SP-004-M', title: 'M / Navy', sku: 'SWT-MER-M-NV', price: 129.99, inventory: 15, reserved: 2, warehouse: 'EU-CENTRAL' },
      { id: 'SP-004-L', title: 'L / Charcoal', sku: 'SWT-MER-L-CH', price: 129.99, inventory: 4, reserved: 0, warehouse: 'EU-CENTRAL' },
    ],
  },
  {
    id: 'SP-005',
    title: 'Canvas Sneakers',
    description: 'Vulcanized rubber sole, organic canvas upper. Classic low-top silhouette. Runs true to size.',
    category: 'Footwear',
    tags: ['casual', 'canvas', 'unisex', 'sustainable'],
    price: 59.99,
    currency: 'USD',
    images: ['sneakers-canvas-1.jpg'],
    vendor: 'Step Forward',
    rating: 4.4,
    reviewCount: 267,
    variants: [
      { id: 'SP-005-8', title: 'US 8', sku: 'SNK-CVS-8', price: 59.99, inventory: 0, reserved: 0, warehouse: 'US-EAST', restockEta: '2026-04-05' },
      { id: 'SP-005-9', title: 'US 9', sku: 'SNK-CVS-9', price: 59.99, inventory: 0, reserved: 0, warehouse: 'US-EAST', restockEta: '2026-04-05' },
      { id: 'SP-005-10', title: 'US 10', sku: 'SNK-CVS-10', price: 59.99, inventory: 0, reserved: 0, warehouse: 'US-EAST', restockEta: '2026-04-05' },
    ],
  },
  {
    id: 'SP-006',
    title: 'Minimalist Watch',
    description: 'Swiss quartz movement, sapphire crystal, Italian leather strap. 40mm case, 50m water resistance.',
    category: 'Accessories',
    tags: ['watch', 'minimal', 'premium', 'gift'],
    price: 249.99,
    currency: 'USD',
    images: ['watch-minimal-1.jpg', 'watch-minimal-2.jpg'],
    vendor: 'Tempo',
    rating: 4.9,
    reviewCount: 64,
    variants: [
      { id: 'SP-006-SLV', title: 'Silver / Tan', sku: 'WCH-MIN-SLV', price: 249.99, inventory: 5, reserved: 1, warehouse: 'EU-CENTRAL' },
      { id: 'SP-006-GLD', title: 'Gold / Black', sku: 'WCH-MIN-GLD', price: 249.99, inventory: 3, reserved: 0, warehouse: 'EU-CENTRAL' },
    ],
  },
  {
    id: 'SP-007',
    title: 'Linen Summer Shirt',
    description: 'Stonewashed European linen. Relaxed fit, mother-of-pearl buttons. Gets softer with every wash.',
    category: 'Tops',
    tags: ['linen', 'summer', 'casual'],
    price: 54.99,
    currency: 'USD',
    images: ['shirt-linen-1.jpg'],
    vendor: 'Coast & Co.',
    rating: 4.3,
    reviewCount: 98,
    variants: [
      { id: 'SP-007-M', title: 'M / White', sku: 'SHT-LIN-M-WH', price: 54.99, inventory: 2, reserved: 0, warehouse: 'US-WEST', restockEta: '2026-04-12' },
      { id: 'SP-007-L', title: 'L / Sky Blue', sku: 'SHT-LIN-L-BL', price: 54.99, inventory: 1, reserved: 0, warehouse: 'US-WEST', restockEta: '2026-04-12' },
    ],
  },
  {
    id: 'SP-008',
    title: 'Running Shorts',
    description: 'Four-way stretch fabric with built-in liner. Zippered pocket, reflective details. 7" inseam.',
    category: 'Activewear',
    tags: ['running', 'sport', 'breathable'],
    price: 39.99,
    currency: 'USD',
    images: ['shorts-running-1.jpg'],
    vendor: 'Pace Athletics',
    rating: 4.5,
    reviewCount: 201,
    variants: [
      { id: 'SP-008-S', title: 'S / Black', sku: 'SHR-RUN-S-BK', price: 39.99, inventory: 44, reserved: 3, warehouse: 'US-EAST' },
      { id: 'SP-008-M', title: 'M / Black', sku: 'SHR-RUN-M-BK', price: 39.99, inventory: 52, reserved: 4, warehouse: 'US-EAST' },
      { id: 'SP-008-L', title: 'L / Navy', sku: 'SHR-RUN-L-NV', price: 39.99, inventory: 16, reserved: 1, warehouse: 'US-EAST' },
    ],
  },
  {
    id: 'SP-009',
    title: 'Silk Scarf',
    description: 'Hand-rolled edges, digital print on 100% mulberry silk. 90x90cm. Comes in signature gift box.',
    category: 'Accessories',
    tags: ['silk', 'luxury', 'gift'],
    price: 89.99,
    currency: 'USD',
    images: ['scarf-silk-1.jpg'],
    vendor: 'Maison Léger',
    rating: 4.8,
    reviewCount: 45,
    variants: [
      { id: 'SP-009-FLR', title: 'Floral', sku: 'SCF-SLK-FLR', price: 89.99, inventory: 14, reserved: 0, warehouse: 'EU-CENTRAL' },
      { id: 'SP-009-GEO', title: 'Geometric', sku: 'SCF-SLK-GEO', price: 89.99, inventory: 8, reserved: 0, warehouse: 'EU-CENTRAL' },
    ],
  },
  {
    id: 'SP-010',
    title: 'Wool Beanie',
    description: 'Ribbed-knit lambswool, fleece-lined interior. One size fits most. Fold-up or slouch wear.',
    category: 'Accessories',
    tags: ['wool', 'winter', 'unisex'],
    price: 19.99,
    currency: 'USD',
    images: ['beanie-wool-1.jpg'],
    vendor: 'Alpine Knits',
    rating: 4.2,
    reviewCount: 312,
    variants: [
      { id: 'SP-010-BLK', title: 'Black', sku: 'BNI-WOL-BLK', price: 19.99, inventory: 0, reserved: 0, warehouse: 'US-EAST', restockEta: '2026-03-28' },
      { id: 'SP-010-GRY', title: 'Grey', sku: 'BNI-WOL-GRY', price: 19.99, inventory: 0, reserved: 0, warehouse: 'US-EAST', restockEta: '2026-03-28' },
    ],
  },
  {
    id: 'SP-011',
    title: 'Yoga Mat Premium',
    description: 'Natural tree rubber, 5mm thick. Laser-etched alignment guides. Includes carrying strap.',
    category: 'Activewear',
    tags: ['yoga', 'fitness', 'eco', 'sustainable'],
    price: 69.99,
    currency: 'USD',
    images: ['yoga-mat-1.jpg'],
    vendor: 'Earth Flow',
    rating: 4.7,
    reviewCount: 178,
    variants: [
      { id: 'SP-011-SAGE', title: 'Sage', sku: 'YGA-MAT-SGE', price: 69.99, inventory: 28, reserved: 1, warehouse: 'US-WEST' },
      { id: 'SP-011-MID', title: 'Midnight', sku: 'YGA-MAT-MID', price: 69.99, inventory: 17, reserved: 1, warehouse: 'US-WEST' },
    ],
  },
  {
    id: 'SP-012',
    title: 'Organic Cotton Hoodie',
    description: 'Heavyweight 400gsm French terry. Raglan sleeves, kangaroo pocket. GOTS certified organic.',
    category: 'Tops',
    tags: ['organic', 'hoodie', 'casual', 'sustainable'],
    price: 89.99,
    currency: 'USD',
    images: ['hoodie-organic-1.jpg', 'hoodie-organic-2.jpg'],
    vendor: 'Green Thread',
    rating: 4.6,
    reviewCount: 223,
    variants: [
      { id: 'SP-012-S', title: 'S / Oatmeal', sku: 'HDI-ORG-S-OT', price: 89.99, inventory: 19, reserved: 2, warehouse: 'US-EAST' },
      { id: 'SP-012-M', title: 'M / Oatmeal', sku: 'HDI-ORG-M-OT', price: 89.99, inventory: 27, reserved: 1, warehouse: 'US-EAST' },
      { id: 'SP-012-L', title: 'L / Forest', sku: 'HDI-ORG-L-FR', price: 89.99, inventory: 12, reserved: 1, warehouse: 'US-EAST' },
    ],
  },
];

export function findProduct(id: string): Product | undefined {
  return catalog.find(p => p.id === id);
}

export function searchProducts(query: string): Product[] {
  const q = query.toLowerCase();
  return catalog.filter(p =>
    p.title.toLowerCase().includes(q) ||
    p.category.toLowerCase().includes(q) ||
    p.description.toLowerCase().includes(q) ||
    p.tags.some(t => t.includes(q))
  );
}

export function getByCategory(category: string): Product[] {
  return catalog.filter(p => p.category.toLowerCase() === category.toLowerCase());
}

export function getCategories(): string[] {
  return [...new Set(catalog.map(p => p.category))];
}

export function getTotalStock(product: Product): number {
  return product.variants.reduce((sum, v) => sum + v.inventory, 0);
}

export function isInStock(product: Product): boolean {
  return product.variants.some(v => v.inventory > v.reserved);
}
