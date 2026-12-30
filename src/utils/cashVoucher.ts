import {
  CashDepositMethod,
  CashTransaction,
  Expense,
  Language,
  PaymentMethod,
  SaleInvoice,
  StockInvoice,
} from '../types';
import { formatMoney, roundMoney, toLocalISODate } from '../data/translations';

export interface ParsedCashVoucher {
  expenseId: string;
  voucherNo: string;
  invoiceNo: string;
  supplierName: string;
  supplierPhone: string;
  productSummary: string;
  date: string;
  method: PaymentMethod;
  totalBill: number;
  prevPaid: number;
  paidNow: number;
  remainingDue: number;
  note: string;
}

export function buildVoucherDescription(params: {
  voucherNo: string;
  invoiceNo: string;
  supplierName: string;
  supplierPhone?: string;
  productSummary?: string;
  totalBill: number;
  prevPaid: number;
  paidNow: number;
  remainingDue: number;
  note?: string;
}): string {
  const safe = (v?: string) => String(v || '').replace(/[|\[\]]/g, ' ').trim();
  const meta = [
    `VOUCHER:${safe(params.voucherNo)}`,
    `INV:${safe(params.invoiceNo)}`,
    `SUP:${safe(params.supplierName)}`,
    `PHONE:${safe(params.supplierPhone)}`,
    `PROD:${safe(params.productSummary)}`,
    `TOT:${roundMoney(params.totalBill)}`,
    `PREV:${roundMoney(params.prevPaid)}`,
    `NOW:${roundMoney(params.paidNow)}`,
    `REM:${roundMoney(params.remainingDue)}`,
  ].join('|');
  const note = safe(params.note);
  return note ? `[${meta}] ${note}` : `[${meta}]`;
}

export function parseCashVoucherFromExpense(exp: Expense): ParsedCashVoucher | null {
  if (exp.category !== 'stock_purchase') return null;
  const raw = String(exp.description || '');
  const match = raw.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (!match) return null;
  const pairs: Record<string, string> = {};
  match[1].split('|').forEach((chunk) => {
    const idx = chunk.indexOf(':');
    if (idx > 0) {
      pairs[chunk.slice(0, idx).trim()] = chunk.slice(idx + 1).trim();
    }
  });
  if (!pairs.VOUCHER) return null;
  return {
    expenseId: exp.id,
    voucherNo: pairs.VOUCHER,
    invoiceNo: pairs.INV || '-',
    supplierName: pairs.SUP || exp.name,
    supplierPhone: pairs.PHONE || '',
    productSummary: pairs.PROD || '',
    date: exp.expenseDate || (exp.createdAt ? exp.createdAt.slice(0, 10) : ''),
    method: exp.paymentMethod || 'CASH',
    totalBill: Number(pairs.TOT) || Number(exp.amount) || 0,
    prevPaid: Number(pairs.PREV) || 0,
    paidNow: Number(pairs.NOW) || Number(exp.amount) || 0,
    remainingDue: Number(pairs.REM) || 0,
    note: match[2] || '',
  };
}

const DEPOSIT_EXPENSE_CATEGORIES = new Set([
  'deposit',
  'bank_deposit',
  'cash_deposit',
  'deposit_cash',
  'withdraw',
  'withdrawal',
  'cash_withdraw',
  'withdraw_cash',
  'owner_withdraw',
  'owner_withdrawal',
  'cash_out',
  'money_out',
  'drawer_out',
  'hand_cash',
  'cash_hand',
  'handover',
  'hand_over',
  'cash_handover',
  'cash_drop',
  'cash_given',
  'payout',
  'collection_deposit',
  'send_money',
  'transfer',
  'transfer_out',
  'bank_transfer',
  'cash_transfer',
  'bank',
]);

const DUE_COLLECTION_TEXT_PATTERN =
  /(বাকি\s*জমা|বাকি\s*আদ[াা][য়য়]|baki\s*aday|due\s*collect(?:ed|ion)?|due\s*received|কাস্টমার\s*জমা)/i;

const DEPOSIT_TEXT_PATTERN =
  /(ক্যাশ\s*জমা|ব্যাংক[ে]?\s*জমা|ব্যাংকে?\s*পাঠা|ব্যাংক\s*ট্রান্সফার|নগদ\s*জমা|হাতে\s*হাতে|হাতে\s*জমা|হাতে\s*দি(?:লাম|য়েছি|য়েছি|তে)|হাতে\s*দে(?:ওয়া|ওয়া)|হ্যান্ড\s*ক্যাশ|হ্যান্ড\s*ওভার|ক্যাশ\s*হ্যান্ড|ক্যাশ\s*ড্রপ|মালিকের?\s*(?:উইথড্র|উত্তোলন|জমা)|ক্যাশ\s*উইথড্র|উইথড্র|উত্তোলন|ক্যাশ\s*আউট|cash\s*deposit|bank\s*deposit|deposit\s*to\s*bank|bank\s*transfer|cash\s*withdraw|owner\s*withdraw|hand\s*cash|cash\s*hand|hand[\s-]*over|cash\s*drop|cash\s*given|cash\s*out|money\s*out|drawer\s*out|payout|withdraw(?:al)?)/i;

function extractCashTxBracket(raw: string): { pairs: Record<string, string>; note: string } | null {
  const idxStart = raw.indexOf('[CASH_TX:');
  if (idxStart === -1) return null;
  const sub = raw.slice(idxStart);
  const match = sub.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (!match) return null;
  const pairs: Record<string, string> = {};
  match[1].split('|').forEach((chunk) => {
    const idx = chunk.indexOf(':');
    if (idx > 0) {
      pairs[chunk.slice(0, idx).trim()] = chunk.slice(idx + 1).trim();
    }
  });
  if (!pairs.CASH_TX) return null;
  return { pairs, note: (match[2] || '').trim() };
}

function inferDepositMethodFromText(text: string, fallback: PaymentMethod = 'BANK'): CashDepositMethod {
  const low = text.toLowerCase();
  if (/(bkash|বিকাশ)/.test(low)) return 'BKASH';
  if (/(nagad|নগদ\s*(?:এ|ে|অ্যাপ|একাউন্ট|নম্বর|নাম্বার|এজেন্ট|সেন্ড|ট্রান্সফার|পে))/.test(low) || /\bnagad\b/.test(low)) {
    return 'NAGAD';
  }
  if (/(rocket|রকেট)/.test(low)) return 'ROCKET';
  if (/(bank|ব্যাংক|islami|brac|dutch|dbbl|city|ebl|sonali|rupali|janata|agrani|pubali|ucb|mtb|prime|asia)/.test(low)) {
    return 'BANK';
  }
  if (/(hand\s*cash|cash\s*hand|hand[\s-]*over|হাতে|হ্যান্ড\s*ক্যাশ|হ্যান্ড\s*ওভার|ক্যাশ\s*হ্যান্ড)/.test(low)) {
    return 'CASH';
  }
  if (fallback === 'BKASH' || fallback === 'NAGAD' || fallback === 'BANK' || fallback === 'CASH') {
    return fallback;
  }
  return 'BANK';
}

export function isCashTxExpense(exp: Expense): boolean {
  if (!exp) return false;
  if (exp.category === 'stock_purchase') return false;
  const desc = String(exp.description || '');
  const name = String(exp.name || '');
  if (desc.includes('[VOUCHER:') || name.includes('[VOUCHER:')) return false;
  if (desc.includes('[CASH_TX:') || name.includes('[CASH_TX:')) return true;
  const cat = String(exp.category || '').trim().toLowerCase();
  if (DEPOSIT_EXPENSE_CATEGORIES.has(cat)) return true;
  const combined = `${name} ${desc}`.trim();
  if (combined && DUE_COLLECTION_TEXT_PATTERN.test(combined)) return false;
  if (combined && DEPOSIT_TEXT_PATTERN.test(combined)) return true;
  return false;
}

export function buildCashTxExpenseDescription(
  tx: CashTransaction,
  remainingCash?: number
): string {
  const safe = (v?: string) => String(v || '').replace(/[|\[\]]/g, ' ').trim();
  const parts = [
    `CASH_TX:${safe(tx.id)}`,
    `TYPE:${safe(tx.type)}`,
    `METHOD:${safe(tx.method)}`,
    ...(tx.accountName ? [`ACC:${safe(tx.accountName)}`] : []),
    ...(tx.accountNumber ? [`NUM:${safe(tx.accountNumber)}`] : []),
    ...(tx.txId ? [`TXID:${safe(tx.txId)}`] : []),
    ...(typeof remainingCash === 'number' ? [`BAL:${roundMoney(remainingCash)}`] : []),
  ];
  const note = safe(tx.note);
  return note ? `[${parts.join('|')}] ${note}` : `[${parts.join('|')}]`;
}

function normalizeExpenseDateForCash(exp: Expense): string {
  const raw = String(exp.expenseDate || '').trim();
  if (raw) {
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : toLocalISODate(raw);
  }
  return exp.createdAt ? toLocalISODate(exp.createdAt) : '';
}

export function parseCashTxFromExpense(exp: Expense): CashTransaction | null {
  if (!exp || exp.category === 'stock_purchase') return null;
  const rawDesc = String(exp.description || '').trim();
  const rawName = String(exp.name || '').trim();
  if (rawDesc.includes('[VOUCHER:') || rawName.includes('[VOUCHER:')) return null;

  const bracket = extractCashTxBracket(rawDesc) || extractCashTxBracket(rawName);
  if (bracket) {
    const { pairs, note } = bracket;
    const validMethod = (
      ['BANK', 'BKASH', 'NAGAD', 'ROCKET', 'CASH', 'OTHER'].includes(pairs.METHOD)
        ? pairs.METHOD
        : exp.paymentMethod === 'BANK' ||
          exp.paymentMethod === 'BKASH' ||
          exp.paymentMethod === 'NAGAD' ||
          exp.paymentMethod === 'CASH'
        ? exp.paymentMethod
        : 'OTHER'
    ) as CashDepositMethod;

    const cleanNote = note || (rawDesc && !rawDesc.includes('[CASH_TX:') ? rawDesc : '');

    return {
      id: pairs.CASH_TX || exp.id,
      date: normalizeExpenseDateForCash(exp),
      type:
        pairs.TYPE === 'cash_in'
          ? 'cash_in'
          : pairs.TYPE === 'due_collected'
          ? 'due_collected'
          : 'deposit',
      amount: roundMoney(Math.abs(Number(exp.amount) || 0)),
      method: validMethod,
      accountName: pairs.ACC || undefined,
      accountNumber: pairs.NUM || undefined,
      txId: pairs.TXID || undefined,
      note: cleanNote || undefined,
      createdAt: exp.createdAt || new Date().toISOString(),
    };
  }

  // Fallback: detect mobile-app bank deposit / cash withdrawal / hand-cash rows stored inside `expenses`
  const cat = String(exp.category || '').trim().toLowerCase();
  const combined = `${rawName} ${rawDesc}`.trim();
  if (!DEPOSIT_EXPENSE_CATEGORIES.has(cat)) {
    if (!combined || DUE_COLLECTION_TEXT_PATTERN.test(combined) || !DEPOSIT_TEXT_PATTERN.test(combined)) {
      return null;
    }
  }

  const refMatch = combined.match(/(?:trx|tx|ref|receipt|রসিদ|ট্রানজেকশন)[\s#:.-]*([a-zA-Z0-9_-]{4,})/i);
  const accNumMatch = combined.match(/\b(01[3-9]\d{8}|\d{10,18})\b/);
  const noteParts = [rawName, rawDesc].filter(Boolean);
  const uniqueNote = noteParts.length > 1 && rawDesc !== rawName ? `${rawName} — ${rawDesc}` : noteParts[0] || '';

  return {
    id: exp.id,
    date: normalizeExpenseDateForCash(exp),
    type: 'deposit',
    amount: roundMoney(Math.abs(Number(exp.amount) || 0)),
    method: inferDepositMethodFromText(`${cat} ${combined}`, exp.paymentMethod || 'BANK'),
    accountNumber: accNumMatch ? accNumMatch[1] : undefined,
    txId: refMatch ? refMatch[1] : undefined,
    note: uniqueNote || undefined,
    createdAt: exp.createdAt || new Date().toISOString(),
  };
}

export function mergeCashTransactions(
  primary: CashTransaction[],
  secondary: CashTransaction[] = []
): CashTransaction[] {
  const byId = new Map<string, CashTransaction>();
  const primaryFingerprints = new Set<string>();

  const makeFp = (t: CashTransaction) => {
    const amt = roundMoney(Math.abs(Number(t.amount) || 0));
    const txRef = (t.txId || '').trim().toLowerCase();
    if (txRef) return `${t.type}|${t.date}|${amt}|${txRef}`;
    return `${t.type}|${t.date}|${amt}|${t.method}|${(t.accountName || '').trim().toLowerCase()}`;
  };

  const addOne = (tx: CashTransaction, isPrimary: boolean) => {
    if (!tx || !tx.id) return;
    const existing = byId.get(tx.id);
    if (existing) {
      const merged: CashTransaction = isPrimary
        ? { ...existing, ...tx, documentUrl: tx.documentUrl || existing.documentUrl }
        : { ...tx, ...existing, documentUrl: existing.documentUrl || tx.documentUrl };
      byId.set(tx.id, merged);
      return;
    }
    const fp = makeFp(tx);
    // Avoid duplicating the exact same deposit across `cash_transactions` (primary) and `expenses` (secondary),
    // while keeping two distinct-ID same-day same-amount withdrawals that both live in `expenses`.
    if (!isPrimary && primaryFingerprints.has(fp)) return;
    if (isPrimary) primaryFingerprints.add(fp);
    byId.set(tx.id, tx);
  };

  primary.forEach((tx) => addOne(tx, true));
  secondary.forEach((tx) => addOne(tx, false));

  return Array.from(byId.values()).sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date);
    return (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0);
  });
}

/**
 * Reconcile a DB-stored `cash_balance` (e.g. from `cash_accounts` or `shop_settings`)
 * against any mobile cash deposit/withdrawal/cash-in transactions created strictly AFTER
 * the stored balance's `updated_at` timestamp (with a 3s grace buffer to avoid double-counting).
 */
export function reconcileDbCashBalance(
  dbBalance: number | null | undefined,
  dbBalanceUpdatedAt: string | null | undefined,
  cashTransactions: CashTransaction[]
): number | null {
  if (typeof dbBalance !== 'number' || !Number.isFinite(dbBalance)) return null;
  let adjusted = roundMoney(dbBalance);
  if (!dbBalanceUpdatedAt || cashTransactions.length === 0) return adjusted;
  const balMs = new Date(dbBalanceUpdatedAt).getTime();
  if (!Number.isFinite(balMs) || balMs <= 0) return adjusted;
  const bufferMs = 3000;
  for (const tx of cashTransactions) {
    const txMs = tx.createdAt ? new Date(tx.createdAt).getTime() : NaN;
    if (!Number.isFinite(txMs) || txMs <= balMs + bufferMs) continue;
    const amt = Math.abs(Number(tx.amount) || 0);
    if (amt <= 0) continue;
    if (tx.type === 'deposit') {
      adjusted = roundMoney(adjusted - amt);
    } else if (tx.type === 'cash_in' || tx.type === 'due_collected') {
      adjusted = roundMoney(adjusted + amt);
    }
  }
  return adjusted;
}

const MANUAL_SALE_TEXT_PATTERN =
  /(ম্যানু(?:য়|য়)াল|হাতে\s*(?:যোগ|বিক্রি)|manual\s*(?:purchase|sale)|auto\s*purchase\s*from\s*manual)/i;

const GENERIC_PRODUCT_NAMES_SET = new Set([
  '',
  'product',
  'item',
  'unnamed product',
  'পণ্য',
  'বিক্রিত পণ্য',
  'sold product',
  'manual sale',
  'manual purchase',
]);

function normalizeManualDateKey(primary?: string, fallback?: string): string {
  const raw = String(primary || fallback || '').trim();
  if (!raw) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : toLocalISODate(raw);
}

export function isManualPurchaseStockInvoice(si: {
  id?: string;
  invoiceNo?: string;
  supplierName?: string;
  notes?: string;
}): boolean {
  const id = String(si.id || '').toLowerCase();
  if (id.startsWith('manual-buy-')) return true;
  const invNo = String(si.invoiceNo || '').toUpperCase();
  const supplier = String(si.supplierName || '');
  const notes = String(si.notes || '');
  if (MANUAL_SALE_TEXT_PATTERN.test(supplier) || MANUAL_SALE_TEXT_PATTERN.test(notes)) {
    return true;
  }
  if (invNo.startsWith('PUR-HN-') || invNo.startsWith('PUR-MS-')) return true;
  return false;
}

export function isManualSaleInvoiceLike(inv: {
  notes?: string;
  items?: Array<{ isManual?: boolean; productId?: string | null }>;
}): boolean {
  const items = Array.isArray(inv.items) ? inv.items : [];
  if (items.some((it) => it.isManual)) return true;
  return MANUAL_SALE_TEXT_PATTERN.test(String(inv.notes || ''));
}

export function isSellOnlyManualSale(inv: {
  grandTotal?: number;
  totalCost?: number;
  profit?: number;
  notes?: string;
  items?: Array<{
    isManual?: boolean;
    productId?: string | null;
    purchasePrice?: number;
    qty?: number;
  }>;
}): boolean {
  const items = Array.isArray(inv.items) ? inv.items : [];
  const itemsCost = items.reduce(
    (s, it) => s + Math.max(0, Number(it.purchasePrice) || 0) * Math.max(0, Number(it.qty) || 0),
    0
  );
  const totalCost = Math.max(Number(inv.totalCost) || 0, itemsCost);
  if (totalCost > 0) return false;
  if (items.length === 0) {
    return isManualSaleInvoiceLike(inv) && (Number(inv.grandTotal) || 0) > 0;
  }
  if (items.every((it) => it.isManual)) return true;
  const grandTotal = Number(inv.grandTotal) || 0;
  const profit = Number(inv.profit) || 0;
  const allUnlinkedZeroCost = items.every(
    (it) => !String(it.productId || '').trim() && (Number(it.purchasePrice) || 0) <= 0
  );
  if (allUnlinkedZeroCost && isManualSaleInvoiceLike(inv)) return true;
  return (
    grandTotal > 0 &&
    profit > 0 &&
    Math.abs(profit - grandTotal) < 0.01 &&
    allUnlinkedZeroCost
  );
}

export function getManualSalePurchaseCost(inv: {
  totalCost?: number;
  notes?: string;
  items?: Array<{
    isManual?: boolean;
    productId?: string | null;
    purchasePrice?: number;
    qty?: number;
  }>;
}): number {
  const items = Array.isArray(inv.items) ? inv.items : [];
  const noteSaysManual = MANUAL_SALE_TEXT_PATTERN.test(String(inv.notes || ''));
  if (items.length === 0) {
    const tc = roundMoney(Math.max(0, Number(inv.totalCost) || 0));
    return noteSaysManual && tc > 0 ? tc : 0;
  }
  const hasManualOrUnlinked = items.some(
    (it) => it.isManual || (!String(it.productId || '').trim() && (noteSaysManual || (Number(it.purchasePrice) || 0) > 0))
  );
  if (!hasManualOrUnlinked) return 0;
  const manualItemsCost = roundMoney(
    items.reduce((s, it) => {
      const isEligible =
        Boolean(it.isManual) ||
        (!String(it.productId || '').trim() && (noteSaysManual || (Number(it.purchasePrice) || 0) > 0));
      if (!isEligible) return s;
      const buy = Math.max(0, Number(it.purchasePrice) || 0);
      const qty = Math.max(0, Number(it.qty) || 0);
      return s + buy * qty;
    }, 0)
  );
  if (manualItemsCost > 0) return manualItemsCost;
  const allManualOrUnlinked = items.every(
    (it) => Boolean(it.isManual) || !String(it.productId || '').trim()
  );
  if (allManualOrUnlinked && (items.some((it) => it.isManual) || noteSaysManual) && (Number(inv.totalCost) || 0) > 0) {
    return roundMoney(Number(inv.totalCost) || 0);
  }
  return 0;
}

export function getCoveredManualSaleInvoiceNos(stockInvoices: StockInvoice[]): Set<string> {
  const covered = new Set<string>();
  for (const si of stockInvoices || []) {
    if (String(si.id || '').startsWith('auto-entry-')) continue;
    const invNo = String(si.invoiceNo || '').trim();
    if (/^PUR-/i.test(invNo)) {
      covered.add(invNo.replace(/^PUR-/i, '').trim().toLowerCase());
    }
    const notes = String(si.notes || '');
    if (!notes) continue;
    const matches = notes.match(/\b(?:HN|MS|INV|SALE)-[A-Za-z0-9-]+/gi);
    if (matches) {
      matches.forEach((m) => covered.add(m.trim().toLowerCase()));
    }
    const refMatch = notes.match(
      /(?:ম্যানু(?:য়|য়)াল\s*বিক্রি\s*ইনভ(?:য়ে|য়ে)স|auto\s*purchase\s*from\s*manual\s*sale|manual\s*sale)\s*[:#-]?\s*([A-Za-z0-9-]+)/i
    );
    if (refMatch?.[1]) {
      covered.add(refMatch[1].trim().toLowerCase());
    }
  }
  return covered;
}

export function buildMissingManualPurchaseInvoices(
  stockInvoices: StockInvoice[],
  invoices: SaleInvoice[],
  products?: Array<{ id?: string; name?: string; sku?: string; imeiOrSerial?: string }>
): StockInvoice[] {
  const covered = getCoveredManualSaleInvoiceNos(stockInvoices);
  const existingIds = new Set((stockInvoices || []).map((si) => String(si.id || '').toLowerCase()));

  // Track real stock-invoiced product names so an unlinked non-manual sale whose productId
  // was stripped doesn't accidentally double-count an existing stock product's purchase.
  const stockInvoicedNames = new Set<string>();
  for (const si of stockInvoices || []) {
    if (String(si.id || '').startsWith('auto-entry-')) continue;
    if (isManualPurchaseStockInvoice(si)) continue;
    for (const it of si.items || []) {
      const n = String(it.productName || '').trim().toLowerCase();
      if (n && !GENERIC_PRODUCT_NAMES_SET.has(n)) stockInvoicedNames.add(n);
    }
  }
  if (products && products.length > 0) {
    const invoicedProdIds = new Set<string>();
    for (const si of stockInvoices || []) {
      if (String(si.id || '').startsWith('auto-entry-')) continue;
      if (isManualPurchaseStockInvoice(si)) continue;
      for (const it of si.items || []) {
        if (it.productId) invoicedProdIds.add(String(it.productId).trim().toLowerCase());
      }
    }
    for (const p of products) {
      const pid = String(p.id || '').trim().toLowerCase();
      const pname = String(p.name || '').trim().toLowerCase();
      if (pname && !GENERIC_PRODUCT_NAMES_SET.has(pname) && (!pid || invoicedProdIds.has(pid))) {
        stockInvoicedNames.add(pname);
      }
    }
  }

  const out: StockInvoice[] = [];

  for (const inv of invoices || []) {
    const invNoKey = String(inv.invoiceNo || '').trim().toLowerCase();
    const invIdKey = String(inv.id || '').trim().toLowerCase();
    if (!invIdKey) continue;
    if (invNoKey && covered.has(invNoKey)) continue;
    const synId = `manual-buy-${inv.id}`;
    if (existingIds.has(synId.toLowerCase())) continue;

    const noteSaysManual = MANUAL_SALE_TEXT_PATTERN.test(String(inv.notes || ''));
    const rawItems = Array.isArray(inv.items) ? inv.items : [];

    const purchaseItems = rawItems
      .filter((it) => {
        const buy = Number(it.purchasePrice) || 0;
        const qty = Number(it.qty) || 0;
        if (buy <= 0 || qty <= 0) return false;
        if (it.isManual) return true;
        // Mobile app or cross-device manual sale where isManual was dropped
        const hasProductLink = Boolean(String(it.productId || '').trim());
        if (hasProductLink) return false;
        if (noteSaysManual) return true;
        const nameKey = String(it.name || '').trim().toLowerCase();
        // If unlinked, buy > 0, and NOT an existing stock-invoiced product name -> treat as manual purchase!
        if (!nameKey || GENERIC_PRODUCT_NAMES_SET.has(nameKey)) return true;
        return !stockInvoicedNames.has(nameKey);
      })
      .map((it, idx) => {
        const qty = Math.max(0, Number(it.qty) || 0);
        const unitPrice = roundMoney(Math.max(0, Number(it.purchasePrice) || 0));
        return {
          id: `manual-buy-item-${inv.id}-${idx}`,
          productId: '',
          productName: String(it.name || '').trim() || 'Manual Purchase',
          unit: it.unit || 'piece',
          qty,
          unitPrice,
          totalPrice: roundMoney(unitPrice * qty),
          color: it.color,
          colorStocks: it.color ? { [it.color]: qty } : undefined,
          ram: it.ram,
          rom: it.rom,
          imeiOrSerial: it.imeiOrSerial,
        };
      });

    let totalAmount = roundMoney(purchaseItems.reduce((s, it) => s + it.totalPrice, 0));
    if (purchaseItems.length === 0) {
      const fallbackCost = getManualSalePurchaseCost(inv);
      if (fallbackCost <= 0) continue;
      // Only fall back when the sale is clearly manual (avoid double-counting regular stock sales with missing item prices)
      const isClearlyManual =
        rawItems.some((it) => it.isManual) ||
        noteSaysManual ||
        (rawItems.length > 0 &&
          rawItems.every((it) => !String(it.productId || '').trim()) &&
          !rawItems.some((it) => {
            const nameKey = String(it.name || '').trim().toLowerCase();
            return nameKey && stockInvoicedNames.has(nameKey);
          }));
      if (!isClearlyManual) continue;
      totalAmount = fallbackCost;
      const first = rawItems[0];
      const fallbackQty = Math.max(1, Number(first?.qty) || 1);
      purchaseItems.push({
        id: `manual-buy-item-${inv.id}-0`,
        productId: '',
        productName: String(first?.name || '').trim() || 'Manual Purchase',
        unit: first?.unit || 'piece',
        qty: fallbackQty,
        unitPrice: roundMoney(fallbackCost / fallbackQty),
        totalPrice: fallbackCost,
        color: first?.color,
        colorStocks: first?.color ? { [first.color]: fallbackQty } : undefined,
        ram: first?.ram,
        rom: first?.rom,
        imeiOrSerial: first?.imeiOrSerial,
      });
    }

    const pDate = normalizeManualDateKey(inv.saleDate, inv.createdAt);
    if (invNoKey) covered.add(invNoKey);
    out.push({
      id: synId,
      invoiceNo: `PUR-${inv.invoiceNo || inv.id.slice(0, 8)}`,
      purchaseDate: pDate,
      createdAt: inv.createdAt || new Date().toISOString(),
      supplierName: 'ম্যানুয়াল ক্রয় (হাতে বিক্রি)',
      supplierPhone: '',
      supplierAddress: '',
      items: purchaseItems,
      subtotal: totalAmount,
      discount: 0,
      totalAmount,
      paidAmount: totalAmount,
      dueAmount: 0,
      paymentStatus: 'paid',
      paymentMethod: inv.paymentMethod === 'DUE' ? 'CASH' : inv.paymentMethod,
      notes: `ম্যানুয়াল বিক্রি ইনভয়েস: ${inv.invoiceNo || inv.id} (${inv.customerName || ''})`.trim(),
    });
  }

  return out;
}

export function getSaleCashPaid(inv: {
  grandTotal?: number;
  paidAmount?: number;
  dueAmount?: number;
  totalCost?: number;
  profit?: number;
  notes?: string;
  items?: Array<{
    isManual?: boolean;
    productId?: string | null;
    purchasePrice?: number;
    qty?: number;
  }>;
}): number {
  if (isSellOnlyManualSale(inv)) return 0;
  const paid = Number(inv.paidAmount) || 0;
  if (paid > 0) return roundMoney(paid);
  const due = Number(inv.dueAmount) || 0;
  if (due <= 0.01) return roundMoney(Math.max(0, Number(inv.grandTotal) || 0));
  return 0;
}

export function getEffectiveSaleProfit(
  inv: {
    profit?: number;
    totalCost?: number;
    grandTotal?: number;
    items?: Array<{
      purchasePrice?: number;
      qty?: number;
      productId?: string | null;
      isManual?: boolean;
    }>;
  },
  productCostById?: Map<string, number>
): number {
  const rawProfit = Number(inv.profit) || 0;
  if (rawProfit !== 0) return roundMoney(rawProfit);
  const items = inv.items || [];
  const itemsCost = items.reduce((sum, it) => {
    const directBuy = Number(it.purchasePrice) || 0;
    const itemCost =
      directBuy > 0
        ? directBuy
        : it.productId && productCostById
        ? productCostById.get(String(it.productId).toLowerCase()) || 0
        : 0;
    return sum + itemCost * Math.max(0, Number(it.qty) || 0);
  }, 0);
  const totalCost = (Number(inv.totalCost) || 0) > 0 ? Number(inv.totalCost) : itemsCost;
  const grandTotal = Number(inv.grandTotal) || 0;
  if (totalCost > 0 && grandTotal > 0) {
    return roundMoney(grandTotal - totalCost);
  }
  if (totalCost <= 0 && grandTotal > 0 && items.length > 0 && items.every((it) => it.isManual)) {
    return roundMoney(grandTotal);
  }
  return 0;
}

export function computeCashBreakdown(params: {
  invoices: Array<{
    saleDate?: string;
    createdAt?: string;
    customerId?: string | null;
    grandTotal?: number;
    paidAmount?: number;
    dueAmount?: number;
    totalCost?: number;
    profit?: number;
    notes?: string;
    items?: Array<{
      isManual?: boolean;
      productId?: string | null;
      purchasePrice?: number;
      qty?: number;
    }>;
  }>;
  expenses: Expense[];
  cashTransactions: CashTransaction[];
  matchDate?: (dateStr: string) => boolean;
  normalizeDate: (primary?: string, fallback?: string) => string;
}): {
  salesTotal: number;
  salesPaid: number;
  expTotal: number;
  cashIn: number;
  dueCollected: number;
  depositOut: number;
  net: number;
} {
  const match = params.matchDate || (() => true);
  const matchedInvoices = params.invoices.filter((i) =>
    match(params.normalizeDate(i.saleDate, i.createdAt))
  );
  const salesTotal = roundMoney(
    matchedInvoices.reduce((s, i) => s + (Number(i.grandTotal) || 0), 0)
  );
  const salesPaid = roundMoney(
    matchedInvoices.reduce((s, i) => s + getSaleCashPaid(i), 0)
  );
  const paidCustomerIds = new Set<string>();
  params.invoices.forEach((i) => {
    if (i.customerId && getSaleCashPaid(i) > 0) {
      paidCustomerIds.add(String(i.customerId).trim().toLowerCase());
    }
  });

  const expTotal = roundMoney(
    params.expenses
      .filter((e) => !isCashTxExpense(e) && match(params.normalizeDate(e.expenseDate, e.createdAt)))
      .reduce((s, e) => s + Math.abs(Number(e.amount) || 0), 0)
  );
  const cashIn = roundMoney(
    params.cashTransactions
      .filter((t) => t.type === 'cash_in' && match(params.normalizeDate(t.date, t.createdAt)))
      .reduce((s, t) => s + Math.abs(Number(t.amount) || 0), 0)
  );
  // Exclude due_collected entries that are already rolled into matching invoices' paidAmount
  const dueCollected = roundMoney(
    params.cashTransactions
      .filter((t) => {
        if (t.type !== 'due_collected') return false;
        if (!match(params.normalizeDate(t.date, t.createdAt))) return false;
        if (t.customerId && paidCustomerIds.has(String(t.customerId).trim().toLowerCase())) {
          return false;
        }
        return true;
      })
      .reduce((s, t) => s + Math.abs(Number(t.amount) || 0), 0)
  );
  const depositOut = roundMoney(
    params.cashTransactions
      .filter((t) => t.type === 'deposit' && match(params.normalizeDate(t.date, t.createdAt)))
      .reduce((s, t) => s + Math.abs(Number(t.amount) || 0), 0)
  );
  const net = roundMoney(cashIn + salesPaid + dueCollected - expTotal - depositOut);
  return { salesTotal, salesPaid, expTotal, cashIn, dueCollected, depositOut, net };
}

export function formatExpenseTitle(exp: Expense, lang: Language): string {
  const cashTx = parseCashTxFromExpense(exp);
  if (cashTx) {
    return lang === 'bn'
      ? `ক্যাশ জমা — ${cashTx.method}`
      : `Cash Deposit — ${cashTx.method}`;
  }
  const voucher = parseCashVoucherFromExpense(exp);
  if (voucher) {
    return lang === 'bn'
      ? `বকেয়া পরিশোধ — ${voucher.supplierName}`
      : `Due Paid — ${voucher.supplierName}`;
  }
  return (exp.name || '').trim() || (lang === 'bn' ? 'খরচ' : 'Expense');
}

export function formatExpenseDescription(exp: Expense, lang: Language): string {
  const cashTx = parseCashTxFromExpense(exp);
  if (cashTx) {
    const parts: string[] = [];
    if (cashTx.accountName) parts.push(cashTx.accountName);
    if (cashTx.accountNumber) parts.push(cashTx.accountNumber);
    if (cashTx.txId) parts.push(`${lang === 'bn' ? 'রসিদ' : 'Ref'}: ${cashTx.txId}`);
    if (cashTx.note) parts.push(cashTx.note);
    return parts.join(' · ');
  }
  const voucher = parseCashVoucherFromExpense(exp);
  if (!voucher) {
    return (exp.description || '').trim();
  }
  const parts: string[] = [];
  if (voucher.productSummary) parts.push(voucher.productSummary);
  if (voucher.invoiceNo && voucher.invoiceNo !== '-') {
    parts.push(`${lang === 'bn' ? 'ইনভয়েস' : 'Invoice'}: ${voucher.invoiceNo}`);
  }
  parts.push(`${lang === 'bn' ? 'ভাউচার' : 'Voucher'}: ${voucher.voucherNo}`);
  if (voucher.remainingDue <= 0) {
    parts.push(lang === 'bn' ? 'সম্পূর্ণ পরিশোধিত' : 'Fully Paid');
  } else {
    parts.push(
      `${lang === 'bn' ? 'অবশিষ্ট বাকি' : 'Due Left'}: ${formatMoney(voucher.remainingDue, lang)}`
    );
  }
  if (voucher.note) parts.push(voucher.note);
  return parts.join(' · ');
}
