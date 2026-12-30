import type { Product, ProductCategoryId } from '../types';

export interface AdminCatalogBrandEntry {
  name: string;
  category?: ProductCategoryId;
  updatedAt?: string;
  createdAt?: string;
  source?: 'admin';
}

export interface AdminCatalogModelEntry {
  name: string;
  brand: string;
  category?: ProductCategoryId;
  updatedAt?: string;
  createdAt?: string;
  source?: 'admin';
}

export interface AdminCatalogData {
  brands: AdminCatalogBrandEntry[];
  models: AdminCatalogModelEntry[];
  fetchedAt: number;
  sources: string[];
}

export interface CatalogSelectOption {
  name: string;
  isNew?: boolean;
  isAdmin?: boolean;
  updatedAt?: string;
}

const VALID_CATEGORIES = new Set<ProductCategoryId>([
  'tablet',
  'mobile',
  'smartwatch',
  'cable',
  'glass_cover',
  'accessories',
  'other',
  'laptop',
  'computer',
  'monitor',
  'tv',
]);

const BENGALI_TO_LATIN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeDigits(value: string): string {
  return String(value || '').replace(/[০-৯]/g, (ch) => BENGALI_TO_LATIN_DIGITS[ch] ?? ch);
}

/**
 * Normalize arbitrary category strings (English/Bengali/aliases) from Supabase
 * or Admin Panel tables into a valid ProductCategoryId.
 */
export function normalizeCatalogCategory(raw?: string | null): ProductCategoryId | undefined {
  if (!raw) return undefined;
  const s = String(raw).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  if (!s) return undefined;

  if (VALID_CATEGORIES.has(s as ProductCategoryId)) return s as ProductCategoryId;
  const underscored = s.replace(/\s+/g, '_');
  if (VALID_CATEGORIES.has(underscored as ProductCategoryId)) return underscored as ProductCategoryId;

  // Check glass/cover before other generic checks
  if (
    s.includes('glass') ||
    s.includes('cover') ||
    s.includes('protector') ||
    s.includes('tempered') ||
    s.includes('back cover') ||
    s.includes('screen guard') ||
    s.includes('back case') ||
    s.includes('phone case') ||
    s === 'case' ||
    s.includes('গ্লাস') ||
    s.includes('কভার') ||
    s.includes('গার্ড')
  ) {
    return 'glass_cover';
  }

  if (
    s.includes('cable') ||
    s.includes('data line') ||
    s.includes('type c') ||
    s.includes('usb') ||
    s.includes('wire') ||
    s.includes('cord') ||
    s.includes('lightning') ||
    s.includes('otg') ||
    s.includes('কেবল') ||
    s.includes('ক্যাবল') ||
    s.includes('তার')
  ) {
    return 'cable';
  }

  if (
    s.includes('tablet') ||
    s.includes('ipad') ||
    s === 'tab' ||
    s.startsWith('tab ') ||
    s.includes('ট্যাবলেট') ||
    s.includes('ট্যাব')
  ) {
    return 'tablet';
  }

  if (
    s.includes('smartwatch') ||
    s.includes('smart watch') ||
    s.includes('watch') ||
    s.includes('band') ||
    s.includes('স্মার্টওয়াচ') ||
    s.includes('ওয়াচ') ||
    s.includes('ঘড়ি')
  ) {
    return 'smartwatch';
  }

  if (
    s.includes('mobile') ||
    s.includes('phone') ||
    s.includes('smartphone') ||
    s.includes('cell') ||
    s.includes('handset') ||
    s.includes('মোবাইল') ||
    s.includes('ফোন')
  ) {
    return 'mobile';
  }

  if (
    s.includes('laptop') ||
    s.includes('notebook') ||
    s.includes('macbook') ||
    s.includes('ultrabook') ||
    s.includes('ল্যাপটপ')
  ) {
    return 'laptop';
  }

  if (
    s.includes('computer') ||
    s.includes('desktop') ||
    s === 'pc' ||
    s.startsWith('pc ') ||
    s.includes('workstation') ||
    s.includes('কম্পিউটার') ||
    s.includes('ডেস্কটপ')
  ) {
    return 'computer';
  }

  if (s.includes('monitor') || s.includes('display') || s.includes('মনিটর')) {
    return 'monitor';
  }

  if (
    s === 'tv' ||
    s.includes('television') ||
    s.includes('smart tv') ||
    s.includes('led tv') ||
    s.includes('টিভি')
  ) {
    return 'tv';
  }

  if (
    s.includes('accessor') ||
    s.includes('charger') ||
    s.includes('adapter') ||
    s.includes('earphone') ||
    s.includes('earbud') ||
    s.includes('headphone') ||
    s.includes('airpod') ||
    s.includes('powerbank') ||
    s.includes('power bank') ||
    s.includes('speaker') ||
    s.includes('neckband') ||
    s.includes('এক্সেসরিজ') ||
    s.includes('চার্জার')
  ) {
    return 'accessories';
  }

  if (s.includes('other') || s.includes('misc') || s.includes('general') || s.includes('অন্যান্য')) {
    return 'other';
  }

  return undefined;
}

function toTimestamp(value?: string): number {
  if (!value) return 0;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : 0;
}

function isRecentEntry(updatedAt?: string, createdAt?: string): boolean {
  const ts = Math.max(toTimestamp(updatedAt), toTimestamp(createdAt));
  if (!ts) return true; // If admin table has no timestamp column, still mark admin items gently as new/updated
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return Date.now() - ts <= thirtyDaysMs;
}

/**
 * Compare two catalog entries newest-first, preserving input order as tiebreaker.
 */
function sortByNewestFirst<T extends { updatedAt?: string; createdAt?: string }>(items: T[]): T[] {
  return items
    .map((item, idx) => ({ item, idx, ts: Math.max(toTimestamp(item.updatedAt), toTimestamp(item.createdAt)) }))
    .sort((a, b) => {
      if (b.ts !== a.ts) return b.ts - a.ts;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

/**
 * Merge brand options for a category with priority order:
 * 1. Admin panel brands (newest updated first) matching category (or unspecified category)
 * 2. Shop's existing product brands for this category (newest first if timestamped)
 * 3. Built-in catalog brands for this category
 * Deduplicated case-insensitively.
 */
export function mergeAdminBrandsForCategory(
  category: ProductCategoryId,
  adminCatalog: AdminCatalogData | null | undefined,
  existingProducts: Product[],
  builtInBrands: string[]
): CatalogSelectOption[] {
  const seen = new Set<string>();
  const result: CatalogSelectOption[] = [];

  const pushUnique = (opt: CatalogSelectOption) => {
    const clean = String(opt.name || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push({ ...opt, name: clean });
  };

  if (adminCatalog) {
    // Brands directly matching this category come first, then brands without explicit category
    const matchingCategoryBrands = sortByNewestFirst(
      adminCatalog.brands.filter((b) => b.category === category)
    );
    const matchingModelBrands = sortByNewestFirst(
      adminCatalog.models
        .filter((m) => m.category === category && m.brand)
        .map((m) => ({
          name: m.brand,
          category: m.category,
          updatedAt: m.updatedAt,
          createdAt: m.createdAt,
        }))
    );
    const generalAdminBrands = sortByNewestFirst(
      adminCatalog.brands.filter((b) => !b.category)
    );

    const categoryAdminCombined = sortByNewestFirst([...matchingCategoryBrands, ...matchingModelBrands]);
    for (const entry of categoryAdminCombined) {
      pushUnique({
        name: entry.name,
        isAdmin: true,
        isNew: isRecentEntry(entry.updatedAt, entry.createdAt),
        updatedAt: entry.updatedAt || entry.createdAt,
      });
    }
    for (const entry of generalAdminBrands) {
      pushUnique({
        name: entry.name,
        isAdmin: true,
        isNew: isRecentEntry(entry.updatedAt, entry.createdAt),
        updatedAt: entry.updatedAt || entry.createdAt,
      });
    }
  }

  // Shop's own existing brands in this category
  for (const p of existingProducts) {
    if (p.category === category && p.brand) {
      pushUnique({ name: p.brand, isAdmin: false, isNew: false });
    }
  }

  // Built-in catalog brands
  for (const b of builtInBrands) {
    pushUnique({ name: b, isAdmin: false, isNew: false });
  }

  return result;
}

/**
 * Merge model options for a brand & category with priority order:
 * 1. Admin panel models (newest updated first) matching brand & category (or unspecified category)
 * 2. Built-in catalog models for this brand & category
 * 3. Shop's existing product models for this brand & category
 * Deduplicated case-insensitively.
 */
export function mergeAdminModelsForBrand(
  category: ProductCategoryId,
  brand: string,
  adminCatalog: AdminCatalogData | null | undefined,
  existingProducts: Product[],
  builtInModels: string[]
): CatalogSelectOption[] {
  const brandLower = String(brand || '').trim().toLowerCase();
  if (!brandLower) return [];

  const seen = new Set<string>();
  const result: CatalogSelectOption[] = [];

  const pushUnique = (opt: CatalogSelectOption) => {
    const clean = String(opt.name || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push({ ...opt, name: clean });
  };

  if (adminCatalog) {
    const exactCatModels = sortByNewestFirst(
      adminCatalog.models.filter(
        (m) => m.brand.trim().toLowerCase() === brandLower && m.category === category
      )
    );
    const anyCatModels = sortByNewestFirst(
      adminCatalog.models.filter(
        (m) => m.brand.trim().toLowerCase() === brandLower && !m.category
      )
    );

    for (const entry of [...exactCatModels, ...anyCatModels]) {
      pushUnique({
        name: entry.name,
        isAdmin: true,
        isNew: isRecentEntry(entry.updatedAt, entry.createdAt),
        updatedAt: entry.updatedAt || entry.createdAt,
      });
    }
  }

  for (const m of builtInModels) {
    pushUnique({ name: m, isAdmin: false, isNew: false });
  }

  for (const p of existingProducts) {
    if (
      p.category === category &&
      p.brand &&
      p.brand.trim().toLowerCase() === brandLower &&
      p.model
    ) {
      pushUnique({ name: p.model, isAdmin: false, isNew: false });
    }
  }

  return result;
}

/**
 * Return the newest admin-updated model name for a selected brand & category,
 * used to auto-select the latest model when a company/brand is chosen.
 */
export function getLatestAdminModelForBrand(
  category: ProductCategoryId,
  brand: string,
  adminCatalog: AdminCatalogData | null | undefined
): string | null {
  if (!adminCatalog) return null;
  const brandLower = String(brand || '').trim().toLowerCase();
  if (!brandLower) return null;

  const exactCatModels = sortByNewestFirst(
    adminCatalog.models.filter(
      (m) => m.brand.trim().toLowerCase() === brandLower && m.category === category && m.name.trim()
    )
  );
  if (exactCatModels.length > 0) return exactCatModels[0].name.trim();

  const anyCatModels = sortByNewestFirst(
    adminCatalog.models.filter(
      (m) => m.brand.trim().toLowerCase() === brandLower && !m.category && m.name.trim()
    )
  );
  if (anyCatModels.length > 0) return anyCatModels[0].name.trim();

  return null;
}

/**
 * Split a product's imeiOrSerial string into individual trimmed codes.
 */
export function splitCodeList(raw?: string | null): string[] {
  if (!raw) return [];
  return String(raw)
    .split(/[\n\r,;|/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Gather all codes associated with a product (barcode, sku, imeiOrSerial list, colorImeis).
 */
export function getProductAllCodes(product: Product): string[] {
  const out: string[] = [];
  if (product.barcode) out.push(String(product.barcode).trim());
  if (product.sku) out.push(String(product.sku).trim());
  if (product.imeiOrSerial) out.push(...splitCodeList(product.imeiOrSerial));
  if (product.colorImeis && typeof product.colorImeis === 'object') {
    for (const list of Object.values(product.colorImeis)) {
      if (Array.isArray(list)) {
        for (const item of list) {
          if (item && String(item).trim()) out.push(String(item).trim());
        }
      }
    }
  }
  return out;
}

/**
 * Generate a unique auto-barcode (default format: HN{YYMMDD}{4-digits}) that does not
 * collide with any existing product barcode, SKU, IMEI, or colorImei.
 */
export function generateUniqueAutoBarcode(
  entryDate: string | undefined,
  existingProducts: Product[],
  prefix = 'HN'
): string {
  const usedCodes = new Set<string>();
  for (const p of existingProducts) {
    for (const c of getProductAllCodes(p)) {
      usedCodes.add(c.toUpperCase());
    }
  }

  const datePart = entryDate && /^\d{4}-\d{2}-\d{2}$/.test(entryDate)
    ? entryDate.replace(/-/g, '').slice(2)
    : (() => {
        const now = new Date();
        const yy = String(now.getFullYear()).slice(2);
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        return `${yy}${mm}${dd}`;
      })();

  const cleanPrefix = (prefix || 'HN').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'HN';

  for (let attempt = 0; attempt < 50; attempt++) {
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    const candidate = `${cleanPrefix}${datePart}${rand}`;
    if (!usedCodes.has(candidate.toUpperCase())) return candidate;
  }

  // Fallback with 6 digits + timestamp tail
  const tail = String(Date.now()).slice(-6);
  return `${cleanPrefix}${datePart}${tail}`;
}

/**
 * Extract normalized code candidates from a raw QR/barcode scan payload.
 * Handles JSON QR payloads, labeled prefixes (BARCODE:/SKU:/CODE:/IMEI:),
 * URLs, Bengali numerals, and EAN-13/UPC leading zero variants.
 */
export function extractCodeCandidatesFromScan(raw: string): string[] {
  const trimmed = normalizeDigits(String(raw || '').trim());
  if (!trimmed) return [];

  const candidates = new Set<string>();
  const add = (val?: unknown) => {
    if (val === null || val === undefined) return;
    const s = normalizeDigits(String(val).trim());
    if (!s) return;
    candidates.add(s);
    candidates.add(s.toLowerCase());
    if (/^0+\d{6,}$/.test(s)) {
      candidates.add(s.replace(/^0+/, ''));
    }
  };

  add(trimmed);

  // JSON QR payload support
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      for (const key of ['barcode', 'code', 'sku', 'imei', 'imeiOrSerial', 'serial', 'id', 'productId']) {
        if (parsed[key] !== undefined) add(parsed[key]);
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  // Key:value prefix stripping (e.g., "BARCODE:HN1234", "SKU:ABC", "IMEI:356789...")
  const prefixMatch = trimmed.match(/^(?:barcode|sku|code|imei|serial|id|qr|hn)\s*[:=-]\s*(.+)$/i);
  if (prefixMatch && prefixMatch[1]) {
    add(prefixMatch[1]);
  }

  // Multi-line or pipe-delimited QR payload containing labeled fields
  const labeledMatches = trimmed.matchAll(/(?:barcode|sku|code|imei|serial|id)\s*[:=]\s*([^\s,;|]+)/gi);
  for (const m of labeledMatches) {
    if (m[1]) add(m[1]);
  }

  // URL trailing segment (if QR encodes a link like https://.../p/HN2612301234)
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      for (const key of ['code', 'barcode', 'sku', 'imei', 'id']) {
        const val = url.searchParams.get(key);
        if (val) add(val);
      }
      const segments = url.pathname.split('/').filter(Boolean);
      if (segments.length > 0) add(segments[segments.length - 1]);
    } catch {
      // Ignore invalid URL
    }
  }

  return Array.from(candidates);
}

function isCodeLikeToken(token: string): boolean {
  const s = token.trim();
  if (s.length < 3) return false;
  // Contains at least one digit and only code-safe characters
  if (/\d/.test(s) && /^[a-z0-9._-]+$/i.test(s)) return true;
  return false;
}

/**
 * Parse a search input into bulk code tokens when multiple barcodes/IMEIs/SKUs are entered
 * (separated by comma, semicolon, newline, tab, or spaces for code-like tokens).
 * Normal multi-word product names like "Galaxy A55" return an empty array so callers
 * perform a normal phrase match.
 */
export function parseBulkSearchTokens(raw: string): string[] {
  const normalized = normalizeDigits(String(raw || '').trim());
  if (!normalized) return [];

  // Explicit delimiter split (comma, semicolon, newline, tab, pipe)
  if (/[,;\n\r\t|]/.test(normalized)) {
    const tokens = Array.from(
      new Set(
        normalized
          .split(/[,;\n\r\t|]+/)
          .map((t) => t.trim())
          .filter(Boolean)
      )
    );
    return tokens.length > 1 ? tokens : [];
  }

  // Space-separated multiple code-like tokens (e.g. pasted barcodes/IMEIs separated by space)
  const parts = normalized.split(/\s+/).filter(Boolean);
  if (parts.length > 1 && parts.every(isCodeLikeToken)) {
    return Array.from(new Set(parts));
  }

  return [];
}

/**
 * Match a product against a search query that may be:
 * - A bulk list of barcodes/IMEIs/SKUs (comma, semicolon, newline, or space separated)
 * - A scanned QR payload (JSON, URL, prefix)
 * - A single barcode, SKU, IMEI (incl. colorImeis), name, brand, model, spec, or color.
 */
export function matchesProductSearch(product: Product, rawQuery: string): boolean {
  const qRaw = normalizeDigits(String(rawQuery || '').trim());
  if (!qRaw) return true;

  const productCodes = getProductAllCodes(product);
  const productCodesLower = productCodes.map((c) => c.toLowerCase());
  const productCodesNoZero = productCodesLower.map((c) => c.replace(/^0+/, '')).filter(Boolean);

  // Check bulk token mode first
  const bulkTokens = parseBulkSearchTokens(qRaw);
  if (bulkTokens.length > 0) {
    return bulkTokens.some((tok) => {
      const candidates = extractCodeCandidatesFromScan(tok).map((c) => c.toLowerCase());
      const q = tok.toLowerCase();
      if (
        productCodesLower.some(
          (code) =>
            code === q ||
            code.includes(q) ||
            candidates.some((cand) => code === cand || (cand.length >= 4 && code.includes(cand)))
        )
      ) {
        return true;
      }
      if (/^0+\d{4,}$/.test(q)) {
        const nz = q.replace(/^0+/, '');
        if (productCodesNoZero.some((code) => code === nz || code.includes(nz))) return true;
      }
      if (product.id && candidates.includes(product.id.toLowerCase())) return true;
      return false;
    });
  }

  // Single query mode (also supports JSON QR / labeled QR strings)
  const q = qRaw.toLowerCase();
  const candidates = extractCodeCandidatesFromScan(qRaw).map((c) => c.toLowerCase());

  if (
    candidates.some(
      (cand) =>
        cand === product.id.toLowerCase() ||
        productCodesLower.some((code) => code === cand) ||
        (cand.length >= 5 && productCodesNoZero.some((code) => code === cand.replace(/^0+/, '')))
    )
  ) {
    return true;
  }

  const haystacks = [
    product.name,
    product.brand,
    product.model,
    product.sku,
    product.barcode,
    product.imeiOrSerial,
    product.ram,
    product.rom,
    product.issue,
    ...(product.colors || []),
    ...productCodes,
  ];

  return haystacks.some((h) => h && normalizeDigits(String(h)).toLowerCase().includes(q));
}

/**
 * Find a single product matching a scanned QR/barcode/IMEI code.
 * Checks exact barcode/sku/split imei/id (with JSON QR & EAN/UPC leading-zero tolerance),
 * then colorImeis, then exact name, then unique partial match.
 */
export function findProductByScanCode(products: Product[], raw: string): Product | undefined {
  const candidates = extractCodeCandidatesFromScan(raw).map((c) => c.toLowerCase());
  if (candidates.length === 0) return undefined;

  const candSet = new Set(candidates);
  const candNoZero = new Set(
    candidates.filter((c) => /^\d{6,}$/.test(c)).map((c) => c.replace(/^0+/, ''))
  );

  // 1. Exact barcode / sku / id / split imeiOrSerial
  for (const p of products) {
    if (p.barcode && candSet.has(p.barcode.trim().toLowerCase())) return p;
    if (p.sku && candSet.has(p.sku.trim().toLowerCase())) return p;
    if (p.id && candSet.has(p.id.trim().toLowerCase())) return p;
    if (p.barcode && candNoZero.has(p.barcode.trim().toLowerCase().replace(/^0+/, ''))) return p;
    if (p.sku && candNoZero.has(p.sku.trim().toLowerCase().replace(/^0+/, ''))) return p;
    if (p.imeiOrSerial) {
      for (const im of splitCodeList(p.imeiOrSerial)) {
        const lower = im.toLowerCase();
        if (candSet.has(lower) || candNoZero.has(lower.replace(/^0+/, ''))) return p;
      }
    }
  }

  // 2. Exact match inside colorImeis
  for (const p of products) {
    if (p.colorImeis && typeof p.colorImeis === 'object') {
      for (const list of Object.values(p.colorImeis)) {
        if (!Array.isArray(list)) continue;
        for (const im of list) {
          const lower = String(im || '').trim().toLowerCase();
          if (!lower) continue;
          if (candSet.has(lower) || candNoZero.has(lower.replace(/^0+/, ''))) return p;
        }
      }
    }
  }

  // 3. Exact product name match
  for (const p of products) {
    if (p.name && candSet.has(p.name.trim().toLowerCase())) return p;
  }

  // 4. Unique partial match on any code (for scans >= 4 chars)
  const primary = candidates[0];
  if (primary && primary.length >= 4) {
    const partialMatches = products.filter((p) =>
      getProductAllCodes(p).some((code) => code.toLowerCase().includes(primary))
    );
    if (partialMatches.length === 1) return partialMatches[0];
  }

  return undefined;
}
