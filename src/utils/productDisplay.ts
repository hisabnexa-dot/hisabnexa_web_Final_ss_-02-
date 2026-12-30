import { Product, ProductUnit, SaleInvoice, SaleItem, StockInvoice, StockPurchaseItem } from '../types';

const BN_TO_EN_DIGITS: Record<string, string> = {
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

function toAsciiDigits(str: string): string {
  return String(str || '').replace(/[০-৯]/g, (d) => BN_TO_EN_DIGITS[d] || d);
}

export function normalizeMemToken(raw: string): string {
  const s = toAsciiDigits(raw)
    .replace(/জিবি|জ\.বি/gi, 'GB')
    .replace(/টিবি/gi, 'TB')
    .trim()
    .replace(/\s+/g, '');
  if (!s) return '';
  if (/^\d+$/.test(s)) return `${s}GB`;
  return s.toUpperCase();
}

const KNOWN_COLOR_PATTERN =
  /^(?:(?:midnight|starlight|phantom|space|dark|light|deep|sky|ocean|ice|pacific|alpine|sierra|natural|desert|cosmic|astral|lunar|solar|mist|frost|matte|glossy|velvet|metallic|electric|neon|royal|pearl|crystal|aurora|sunset|forest|emerald|mint|sage|olive|lime|sea|coral|peach|champagne|graphite|obsidian|onyx|porcelain|ivory|titanium|platinum|chrome|cobalt|cyan|aqua|teal|indigo|violet|lilac|lavender|magenta|maroon|burgundy|crimson|charcoal|slate|ash|sand|bronze|copper|coffee|mocha|cream|beige)\s+)*(?:black|white|blue|green|red|gold|silver|gr[ae]y|purple|violet|pink|rose|yellow|orange|brown|cyan|teal|navy|sky|mint|sage|emerald|olive|lavender|lilac|indigo|maroon|burgundy|crimson|coral|peach|champagne|graphite|obsidian|onyx|titanium|platinum|midnight|starlight|bronze|copper|cream|beige|ivory|porcelain|aqua|charcoal|slate|ash|coffee|কালো|সাদা|নীল|আকাশি|সবুজ|লাল|সোনালি|সোনালী|রূপালি|রূপালী|ধূসর|বেগুনি|গোলাপি|হলুদ|কমলা|বাদামি|খয়েরি|খয়েরি|মেরুন|টিল)$/i;

export function isKnownColorToken(raw: string): boolean {
  const clean = String(raw || '').trim().replace(/^[-–—•·|/,:;]+|[-–—•·|/,:;]+$/g, '').trim();
  if (!clean || clean.length > 28) return false;
  return KNOWN_COLOR_PATTERN.test(clean);
}

export function splitColorValues(input: unknown): string[] {
  const rawList: string[] = [];
  if (Array.isArray(input)) {
    input.forEach((v) => {
      if (typeof v === 'string') rawList.push(v);
      else if (v && typeof v === 'object') {
        const obj = v as Record<string, any>;
        const label = obj.color ?? obj.name ?? obj.label ?? obj.title ?? obj.value ?? '';
        if (label) rawList.push(String(label));
      }
    });
  } else if (typeof input === 'string') {
    rawList.push(input);
  }

  const seen = new Set<string>();
  const out: string[] = [];
  for (const chunk of rawList) {
    const parts = String(chunk || '')
      .split(/[,;|•·/\n&]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      // Avoid accidental spec tokens like "6GB" or "128GB" slipping into color list
      const asciiPart = toAsciiDigits(part);
      if (/^\d{1,4}\s*(?:GB|TB|MB|RAM|ROM)?$/i.test(asciiPart)) continue;
      if (/^\d{1,2}\s*[+/]\s*\d{2,4}\s*(?:GB|TB)?$/i.test(asciiPart)) continue;
      const key = part.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(part);
    }
  }
  return out;
}

const COMPOSITE_COLOR_SPLIT_RE = /[,;|•·/\n&]+/;

export function isCompositeColorKey(raw: string): boolean {
  const s = String(raw || '').trim();
  if (!s || !COMPOSITE_COLOR_SPLIT_RE.test(s)) return false;
  return (
    s
      .split(COMPOSITE_COLOR_SPLIT_RE)
      .map((t) => t.trim())
      .filter(Boolean).length > 1
  );
}

export function getColorSwatchClass(rawColor: string): string {
  const c = String(rawColor || '').trim().toLowerCase();
  if (/black|midnight|obsidian|phantom|graphite|onyx|charcoal|কালো/.test(c)) return 'bg-zinc-950';
  if (/white|starlight|pearl|ivory|porcelain|সাদা/.test(c)) return 'bg-white border-zinc-400';
  if (/navy|cobalt|dark\s*blue/.test(c)) return 'bg-blue-900';
  if (/sky|ice|aqua|আকাশি/.test(c)) return 'bg-sky-400';
  if (/blue|ocean|azure|sierra|নীল/.test(c)) return 'bg-blue-600';
  if (/mint|sage|lime/.test(c)) return 'bg-emerald-300';
  if (/cyan|teal|টিল/.test(c)) return 'bg-teal-500';
  if (/green|emerald|olive|forest|alpine|সবুজ/.test(c)) return 'bg-green-600';
  if (/maroon|burgundy|মেরুন/.test(c)) return 'bg-rose-900';
  if (/red|crimson|coral|লাল/.test(c)) return 'bg-red-600';
  if (/champagne|cream|beige/.test(c)) return 'bg-amber-100 border-zinc-300';
  if (/gold|amber|সোনালি|সোনালী/.test(c)) return 'bg-amber-400';
  if (/silver|platinum|chrome|রূপালি|রূপালী/.test(c)) return 'bg-zinc-300 border-zinc-400';
  if (/titanium|natural|desert/.test(c)) return 'bg-stone-400';
  if (/gr[ae]y|slate|ash|space|ধূসর/.test(c)) return 'bg-zinc-500';
  if (/lavender|lilac/.test(c)) return 'bg-purple-300';
  if (/purple|violet|indigo|বেগুনি/.test(c)) return 'bg-purple-600';
  if (/pink|rose|magenta|গোলাপি/.test(c)) return 'bg-pink-500';
  if (/yellow|lemon|হলুদ/.test(c)) return 'bg-yellow-400';
  if (/orange|peach|sunset|কমলা/.test(c)) return 'bg-orange-500';
  if (/brown|bronze|copper|coffee|mocha|বাদামি|খয়েরি|খয়েরি/.test(c)) return 'bg-amber-800';
  return 'bg-[#8C0D18]';
}

export interface ParsedProductDisplay {
  displayName: string;
  ramLabel: string;
  romLabel: string;
  colors: string[];
  hasRamRom: boolean;
}

function extractRamRomFromText(text: string): { ram: string; rom: string; cleaned: string } {
  let ram = '';
  let rom = '';
  let working = toAsciiDigits(text)
    .replace(/\u00A0/g, ' ')
    .replace(/র[\u200D\u200C]?[যয়]্যাম|র‍্যাম|র্যাম|রেম/gi, ' RAM ')
    .replace(/রোম|রম|স্টোরেজ/gi, ' ROM ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/জিবি|জ\.বি/gi, 'GB')
    .replace(/টিবি/gi, 'TB')
    .replace(/এমবি/gi, 'MB');

  const isValidRamNum = (n: number) => n >= 1 && n <= 64;
  const isValidRomNum = (n: number) => [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048].includes(n);

  // Pattern 0a: Label-first "RAM: 8GB" / "RAM 8" / "ROM: 128GB" / "STORAGE 256"
  working = working.replace(
    /\bRAM\s*[:=\-–—]?\s*(\d{1,2})\s*(GB|G|TB|MB)?\b/gi,
    (full, nStr, unit) => {
      const n = Number(nStr);
      if (isValidRamNum(n)) {
        if (!ram) ram = `${nStr}${unit && /mb|tb/i.test(unit) ? unit.toUpperCase() : 'GB'}`;
        return ' ';
      }
      return full;
    }
  );
  working = working.replace(
    /\b(?:ROM|STORAGE|INTERNAL)\s*[:=\-–—]?\s*(\d{1,4})\s*(GB|G|TB|T)?\b/gi,
    (full, nStr, unit) => {
      const n = Number(nStr);
      if (isValidRomNum(n)) {
        const u = unit ? (unit.toUpperCase().startsWith('T') ? 'TB' : 'GB') : n <= 4 ? 'TB' : 'GB';
        if (!rom) rom = `${nStr}${u}`;
        return ' ';
      }
      return full;
    }
  );

  // Pattern 1: "6GB RAM 128GB ROM" / "6 GB RAM, 128 GB Storage"
  working = working.replace(
    /(\d{1,2}\s*(?:GB|G))\s*RAM\s*[/,+–—\-&\s]*(\d{1,4}\s*(?:GB|G|TB|T))\s*(?:ROM|STORAGE)?/gi,
    (_m, r1, r2) => {
      if (!ram) ram = r1.replace(/G$/i, 'GB');
      if (!rom) rom = r2.replace(/G$/i, 'GB').replace(/T$/i, 'TB');
      return ' ';
    }
  );

  // Pattern 2: "6/128GB", "6GB/128GB", "8+256GB", "8x128", "8_128", "6|128", "A15(6/128)"
  working = working.replace(
    /(?:^|[\s,•·|(\-–—])(\d{1,2})\s*(?:GB|G)?\s*[/+×xX:\\_\-–—|]\s*(\d{1,4})\s*(GB|G|TB|T)?(?=$|[\s,•·|)\]])/gi,
    (full, r1, r2, unit) => {
      const n1 = Number(r1);
      const n2 = Number(r2);
      const validPair = isValidRamNum(n1) && (isValidRomNum(n2) || (unit && n2 > n1));
      if (validPair && (unit || (n2 >= 16 || n2 <= 4))) {
        if (!ram) ram = `${r1}GB`;
        const normUnit = unit
          ? unit.toUpperCase().startsWith('T')
            ? 'TB'
            : 'GB'
          : n2 <= 4
          ? 'TB'
          : 'GB';
        if (!rom) rom = `${r2}${normUnit}`;
        return ' ';
      }
      return full;
    }
  );

  // Pattern 2b: "6GB 128GB" / "8 128GB" / "8GB 128" (space-separated pair)
  working = working.replace(
    /(?:^|[\s,•·|(\-–—])(\d{1,2})\s*(GB|G)?\s+(\d{2,4})\s*(GB|G|TB|T)?(?=$|[\s,•·|)\]])/gi,
    (full, r1, u1, r2, u2) => {
      const n1 = Number(r1);
      const n2 = Number(r2);
      const ramOk = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64].includes(n1);
      const romOk = [16, 32, 64, 128, 256, 512, 1024, 2048].includes(n2);
      if ((u1 || u2) && ramOk && romOk) {
        if (!ram) ram = `${r1}GB`;
        const normU2 = u2 ? (u2.toUpperCase().startsWith('T') ? 'TB' : 'GB') : 'GB';
        if (!rom) rom = `${r2}${normU2}`;
        return ' ';
      }
      return full;
    }
  );

  // Pattern 3: Standalone "6GB RAM" / "6G RAM" or "128GB ROM" / "256GB Storage"
  working = working.replace(/(\d{1,2}\s*(?:GB|G))\s*RAM/gi, (_m, r1) => {
    if (!ram) ram = r1.replace(/G$/i, 'GB');
    return ' ';
  });
  working = working.replace(/(\d{1,4}\s*(?:GB|G|TB|T))\s*(?:ROM|STORAGE)/gi, (_m, r2) => {
    if (!rom) rom = r2.replace(/G$/i, 'GB').replace(/T$/i, 'TB');
    return ' ';
  });

  // Pattern 4: Standalone "6 128" (common mobile shorthand like "Samsung A15 6 128")
  working = working.replace(
    /(?:^|\s)(2|3|4|6|8|12|16|24|32)\s+(32|64|128|256|512)(?=$|\s|[,•·|)])/g,
    (_m, r1, r2) => {
      if (!ram) ram = `${r1}GB`;
      if (!rom) rom = `${r2}GB`;
      return ' ';
    }
  );

  // Pattern 5: Standalone "128GB" / "256GB" / "512GB" / "1TB" (when clearly storage)
  working = working.replace(/(?:^|[\s,•·|(])(32|64|128|256|512)\s*(?:GB|G)(?=$|[\s,•·|)])/gi, (_m, r2) => {
    if (!rom) rom = `${r2}GB`;
    return ' ';
  });
  working = working.replace(/(?:^|[\s,•·|(])(1|2)\s*(?:TB|T)(?=$|[\s,•·|)])/gi, (_m, r2) => {
    if (!rom) rom = `${r2}TB`;
    return ' ';
  });

  // Pattern 6: Standalone small GB token when RAM is still missing (e.g. "Samsung A15 6GB")
  if (!ram) {
    working = working.replace(
      /(?:^|[\s,•·|(])(2|3|4|6|8|12|16|24)\s*(?:GB|G)(?=$|[\s,•·|)])/gi,
      (_m, r1) => {
        if (!ram) ram = `${r1}GB`;
        return ' ';
      }
    );
  }

  return { ram, rom, cleaned: working };
}

export function extractRamRomFromRow(
  row: Record<string, any> | null | undefined
): { ram: string; rom: string } {
  if (!row || typeof row !== 'object') return { ram: '', rom: '' };
  let ram = '';
  let rom = '';

  const pickVal = (raw: unknown): string => {
    if (raw === undefined || raw === null) return '';
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return String(raw);
    if (typeof raw === 'string') return raw.trim();
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      const inner = obj.value ?? obj.val ?? obj.label ?? obj.name ?? obj.size ?? obj.capacity;
      if (typeof inner === 'string' || typeof inner === 'number') return String(inner).trim();
    }
    return '';
  };

  const assignRam = (val: unknown) => {
    if (ram) return;
    const s = pickVal(val);
    if (!s || /^(?:null|undefined|n\/?a|none|-+)$/i.test(s)) return;
    const ascii = toAsciiDigits(s).replace(/জিবি|জ\.বি/gi, 'GB').replace(/এমবি/gi, 'MB').trim();
    // If someone stored "6/128GB" inside the ram field, split both
    const splitSpec = extractRamRomFromText(ascii);
    if (splitSpec.ram) ram = normalizeMemToken(splitSpec.ram);
    if (splitSpec.rom && !rom) rom = normalizeMemToken(splitSpec.rom);
    if (!ram && /\d/.test(ascii)) {
      const m = ascii.match(/^(\d{1,5})\s*(GB|G|TB|MB)?$/i);
      if (m) {
        const n = Number(m[1]);
        const unit = (m[2] || '').toUpperCase();
        if (unit === 'MB' && n >= 1024 && n % 1024 === 0) {
          ram = `${n / 1024}GB`;
        } else if (!unit && n >= 1024 && n % 1024 === 0 && n <= 65536) {
          ram = `${n / 1024}GB`;
        } else if (n >= 1 && n <= 64) {
          ram = `${n}${unit === 'MB' || unit === 'TB' ? unit : 'GB'}`;
        }
      }
    }
  };

  const assignRom = (val: unknown) => {
    if (rom) return;
    const s = pickVal(val);
    if (!s || /^(?:null|undefined|n\/?a|none|-+)$/i.test(s)) return;
    const ascii = toAsciiDigits(s).replace(/জিবি|জ\.বি/gi, 'GB').replace(/টিবি/gi, 'TB').trim();
    const splitSpec = extractRamRomFromText(ascii);
    if (splitSpec.ram && !ram) ram = normalizeMemToken(splitSpec.ram);
    if (splitSpec.rom) rom = normalizeMemToken(splitSpec.rom);
    if (!rom && /\d/.test(ascii)) {
      const m = ascii.match(/^(\d{1,4})\s*(GB|G|TB|T|MB)?$/i);
      if (m) {
        const n = Number(m[1]);
        const u = m[2] ? (m[2].toUpperCase().startsWith('T') ? 'TB' : m[2].toUpperCase() === 'MB' ? 'MB' : 'GB') : n <= 4 ? 'TB' : 'GB';
        rom = `${m[1]}${u}`;
      }
    }
  };

  const assignCombined = (val: unknown) => {
    if (ram && rom) return;
    const s = pickVal(val);
    if (!s) return;
    const spec = extractRamRomFromText(s);
    if (spec.ram && !ram) ram = normalizeMemToken(spec.ram);
    if (spec.rom && !rom) rom = normalizeMemToken(spec.rom);
  };

  const isRamKeyName = (key: string): boolean => {
    const low = key.trim().toLowerCase().replace(/[\u200B-\u200D\uFEFF]/g, '');
    if (/program|frame|param|diagram|telegram|instagram|brand|camera|panorama|scram/.test(low)) {
      return false;
    }
    if (/র[যয়]্যাম|র্যাম|রেম/.test(low)) return true;
    return /(?:^|[^a-z])ram(?:$|[^a-z]|gb|mb|tb|size|val|value|info|spec|cap|capacity|mem|memory|str|text|label|num)/.test(
      low
    );
  };

  const isRomKeyName = (key: string): boolean => {
    const low = key.trim().toLowerCase().replace(/[\u200B-\u200D\uFEFF]/g, '');
    if (/from|promo|chrom|brom/.test(low)) return false;
    if (/রোম|রম|স্টোরেজ/.test(low)) return true;
    return /(?:^|[^a-z])(?:rom|storage|internal_storage|internal_memory|hdd|ssd)(?:$|[^a-z]|gb|tb|size|val|value|info|spec|cap|capacity|mem|memory|str|text|label|num)/.test(
      low
    );
  };

  // 0. Check key-value spec pair objects like { key: "RAM", value: "8GB" } or { name: "ROM", val: "128GB" }
  const pairLabel = String(row.key ?? row.name ?? row.label ?? row.title ?? row.attribute ?? '').trim();
  const pairVal = row.value ?? row.val ?? row.data ?? row.content;
  if (pairLabel && pairVal !== undefined && pairVal !== null) {
    if (isRamKeyName(pairLabel)) assignRam(pairVal);
    if (isRomKeyName(pairLabel)) assignRom(pairVal);
  }

  // 1. Dynamic case-insensitive scan of ALL keys in row for RAM / ROM
  for (const [k, v] of Object.entries(row)) {
    if (v === undefined || v === null || v === '') continue;
    const low = k.toLowerCase();
    // Combined ram_rom / ramAndRom keys
    if (/ram.?rom|ram.?and.?rom/.test(low)) {
      assignCombined(v);
      continue;
    }
    if (isRamKeyName(k)) assignRam(v);
    if (isRomKeyName(k)) assignRom(v);
  }

  // 2. Direct RAM keys (explicit backup for numeric edge cases)
  for (const k of [
    'ram',
    'ram_gb',
    'ramGb',
    'ram_size',
    'ramSize',
    'memory_ram',
    'memoryRam',
    'ram_capacity',
    'ramCapacity',
    'ram_value',
    'device_ram',
    'phone_ram',
    'product_ram',
    'ram_label',
    'ram_info',
    'ram_text',
    'ram_mb',
    'mem_ram',
  ]) {
    assignRam(row[k]);
  }

  // 3. Direct ROM / Storage keys
  for (const k of [
    'rom',
    'storage',
    'rom_gb',
    'romGb',
    'storage_gb',
    'storageGb',
    'internal_storage',
    'internalStorage',
    'internal_memory',
    'internalMemory',
    'memory_rom',
    'memoryRom',
    'rom_size',
    'romSize',
    'storage_size',
    'storageSize',
    'storage_capacity',
    'rom_capacity',
    'device_rom',
    'device_storage',
    'product_rom',
    'disk',
    'rom_label',
    'storage_label',
  ]) {
    assignRom(row[k]);
  }

  // 4. Combined RAM/ROM keys (including arrays like ["8GB", "128GB"])
  for (const k of [
    'ram_rom',
    'ramRom',
    'ram_and_rom',
    'memory',
    'capacity',
    'variant',
    'variant_name',
    'variantName',
    'configuration',
    'config',
    'spec',
    'specification',
    'sku_variant',
    'size',
  ]) {
    const val = row[k];
    if (Array.isArray(val)) {
      val.forEach((item) => assignCombined(item));
    } else {
      assignCombined(val);
    }
  }

  // 5. Nested JSON objects & variant arrays
  for (const k of [
    'specs',
    'specifications',
    'attributes',
    'meta',
    'metadata',
    'details',
    'extra',
    'extras',
    'options',
    'variants',
    'product_variants',
    'color_variants',
    'stock_variants',
    'variant_list',
    'info',
    'properties',
    'custom_fields',
    'color_stocks',
    'colors',
  ]) {
    let val = row[k];
    if (!val) continue;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          val = JSON.parse(trimmed);
        } catch {
          assignCombined(trimmed);
          val = null;
        }
      } else {
        assignCombined(trimmed);
        val = null;
      }
    }
    if (Array.isArray(val)) {
      for (const entry of val) {
        if (entry && typeof entry === 'object') {
          const nested = extractRamRomFromRow(entry as Record<string, any>);
          if (nested.ram && !ram) ram = nested.ram;
          if (nested.rom && !rom) rom = nested.rom;
        } else if (typeof entry === 'string') {
          assignCombined(entry);
        }
        if (ram && rom) break;
      }
    } else if (val && typeof val === 'object') {
      const nested = extractRamRomFromRow(val as Record<string, any>);
      if (nested.ram && !ram) ram = nested.ram;
      if (nested.rom && !rom) rom = nested.rom;
    }
    if (ram && rom) break;
  }

  // 6. Fallback text fields (name, model, title, description, notes)
  if (!ram || !rom) {
    for (const k of [
      'name',
      'product_name',
      'item_name',
      'title',
      'model',
      'model_name',
      'description',
      'notes',
      'note',
      'remark',
      'remarks',
    ]) {
      assignCombined(row[k]);
      if (ram && rom) break;
    }
  }

  // Final safety sweep: inspect any remaining string/object value containing "ram" / "র‍্যাম"
  if (!ram) {
    for (const [, v] of Object.entries(row)) {
      if (typeof v === 'string' && /ram|র[যয়]্যাম|র্যাম|রেম/i.test(v)) {
        const sp = extractRamRomFromText(v);
        if (sp.ram) {
          ram = normalizeMemToken(sp.ram);
          if (!rom && sp.rom) rom = normalizeMemToken(sp.rom);
          break;
        }
      }
    }
  }

  return { ram, rom };
}

export function parseProductDisplay(
  product:
    | (Pick<Product, 'name' | 'ram' | 'rom' | 'colors'> & Partial<Pick<Product, 'model' | 'notes'>>)
    | null
    | undefined
): ParsedProductDisplay {
  const originalName = String(product?.name || '').trim();
  let ram = String(product?.ram || '').trim();
  let rom = String(product?.rom || '').trim();
  const colors = splitColorValues(product?.colors || []);
  const colorSet = new Set(colors.map((c) => c.toLowerCase()));

  const addColor = (clr: string) => {
    const clean = clr.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (colorSet.has(key)) return;
    colorSet.add(key);
    colors.push(clean);
  };

  // Step 1: Remove ALL parenthesized/bracketed spec/color groups (e.g., "(6/128GB)", "(Black, Blue)", "(6GB RAM 128GB ROM)")
  let workingName = originalName.replace(/\s*([(\[])([^)\]]*)([)\]])\s*/g, (_full, _open, inner) => {
    const innerStr = String(inner || '').trim();
    if (!innerStr) return ' ';

    // Extract any RAM/ROM from bracket content
    const spec = extractRamRomFromText(innerStr);
    if (spec.ram && !ram) ram = spec.ram;
    if (spec.rom && !rom) rom = spec.rom;

    // Extract any colors from bracket content
    const tokens = spec.cleaned
      .split(/[,;|•·/&\n]+|\s+-\s+/)
      .map((t) => t.trim())
      .filter(Boolean);
    for (const tok of tokens) {
      if (isKnownColorToken(tok) || colorSet.has(tok.toLowerCase())) {
        addColor(tok);
      }
    }

    // Remove the bracketed segment so no bracketed specs/colors stay next to the product name
    return ' ';
  });

  // Step 2: Extract & remove inline un-bracketed RAM/ROM anywhere in the name
  const inlineSpec = extractRamRomFromText(workingName);
  if (inlineSpec.ram && !ram) ram = inlineSpec.ram;
  if (inlineSpec.rom && !rom) rom = inlineSpec.rom;
  workingName = inlineSpec.cleaned;

  // Step 3: Remove trailing/separated color tokens from the name (e.g. "Samsung A15 - Black, Blue" or "Samsung A15 Black")
  // First check segments after explicit separators (-, •, ·, |, /, ,)
  const sepParts = workingName.split(/\s*(?:[-–—•·|]|,\s*)\s*/).filter(Boolean);
  if (sepParts.length > 1) {
    const kept: string[] = [sepParts[0]];
    for (let i = 1; i < sepParts.length; i++) {
      const seg = sepParts[i].trim();
      const subTokens = seg.split(/[,/&\s]+/).filter(Boolean);
      const isAllColors =
        subTokens.length > 0 &&
        subTokens.every((t) => isKnownColorToken(t) || colorSet.has(t.toLowerCase()));
      if (isAllColors || isKnownColorToken(seg) || colorSet.has(seg.toLowerCase())) {
        seg
          .split(/[,/&]+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .forEach((t) => addColor(t));
      } else {
        kept.push(seg);
      }
    }
    workingName = kept.join(' - ');
  }

  // Also strip trailing space-separated known color words (or colors already listed in product.colors)
  const words = workingName.split(/\s+/).filter(Boolean);
  while (words.length > 1) {
    const last = words[words.length - 1].replace(/^[,/•·|-]+|[,/•·|-]+$/g, '').trim();
    if (!last) {
      words.pop();
      continue;
    }
    if (isKnownColorToken(last) || colorSet.has(last.toLowerCase())) {
      addColor(last);
      words.pop();
    } else {
      break;
    }
  }
  workingName = words.join(' ');

  // Clean leftover stray separators and double spaces
  workingName = workingName
    .replace(/^[\s\-–—•·|/,;:]+|[\s\-–—•·|/,;:]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Step 4: If RAM/ROM still missing, inspect model/notes as fallback
  if ((!ram || !rom) && (product?.model || product?.notes)) {
    const fallbackSpec = extractRamRomFromText(`${product?.model || ''} ${product?.notes || ''}`);
    if (fallbackSpec.ram && !ram) ram = fallbackSpec.ram;
    if (fallbackSpec.rom && !rom) rom = fallbackSpec.rom;
  }

  const ramLabel = normalizeMemToken(ram);
  const romLabel = normalizeMemToken(rom);

  return {
    displayName: workingName || originalName || 'Unnamed Product',
    ramLabel,
    romLabel,
    colors,
    hasRamRom: Boolean(ramLabel || romLabel),
  };
}

function getColorStocksStorageKey(userId?: string): string {
  return `hisabnexa_color_stocks_${userId || 'default'}`;
}

export function normalizeColorStocksMap(raw: unknown): Record<string, number> | undefined {
  if (!raw) return undefined;
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    try {
      obj = JSON.parse(trimmed);
      // Handle double-encoded JSON strings
      if (typeof obj === 'string' && (obj.trim().startsWith('{') || obj.trim().startsWith('['))) {
        obj = JSON.parse(obj.trim());
      }
    } catch {
      return undefined;
    }
  }
  const parseQtyValue = (v: unknown): number | null => {
    if (v === undefined || v === null || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null;
    if (typeof v === 'string') {
      const cleaned = toAsciiDigits(v)
        .replace(/(?:pcs?|pieces?|qty|units?|পিস|টি|টা)\s*$/i, '')
        .trim();
      if (!cleaned) return null;
      const n = Number(cleaned);
      return Number.isFinite(n) && n >= 0 ? n : null;
    }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const inner = v as Record<string, unknown>;
      for (const qk of ['qty', 'quantity', 'stock', 'stock_qty', 'stockQty', 'available_qty', 'count', 'balance', 'pcs', 'pieces', 'amount']) {
        if (inner[qk] !== undefined && inner[qk] !== null && inner[qk] !== '') {
          const n = parseQtyValue(inner[qk]);
          if (n !== null) return n;
        }
      }
    }
    return null;
  };
  const out: Record<string, number> = {};
  const seen = new Map<string, string>();
  const add = (rawKey: unknown, rawVal: unknown) => {
    const color = String(rawKey ?? '')
      .replace(/^["'{[\s]+|["'}\]\s]+$/g, '')
      .replace(/^(?:color|colour|কালার|রঙ)\s*[:=-]\s*/i, '')
      .trim();
    if (!color) return;
    if (isCompositeColorKey(color)) return;
    if (/^\d+\s*(?:GB|TB|MB|RAM|ROM)?$/i.test(toAsciiDigits(color))) return;
    const n = parseQtyValue(rawVal);
    if (n === null) return;
    const low = color.toLowerCase();
    const rounded = Math.round(n * 1000) / 1000;
    const existing = seen.get(low);
    if (existing) {
      out[existing] = Math.round((out[existing] + rounded) * 1000) / 1000;
    } else {
      seen.set(low, color);
      out[color] = rounded;
    }
  };
  if (Array.isArray(obj)) {
    for (const entry of obj) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const rec = entry as Record<string, unknown>;
      const c =
        rec.color ??
        rec.colour ??
        rec.color_name ??
        rec.colorName ??
        rec.colour_name ??
        rec.variant_color ??
        rec.variantColor ??
        rec.color_label ??
        rec.colour_label ??
        rec.color_value ??
        rec.colorValue ??
        rec.stock_color ??
        rec.option_value ??
        rec.variant_name ??
        rec.variantName ??
        rec.name ??
        rec.label;
      add(c, rec);
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  if (!obj || typeof obj !== 'object') return undefined;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    add(k, v);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function loadProductColorStocksMap(userId?: string): Record<string, Record<string, number>> {
  try {
    const raw = localStorage.getItem(getColorStocksStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, Record<string, number>> = {};
    for (const [prodId, mapVal] of Object.entries(parsed)) {
      const normalized = normalizeColorStocksMap(mapVal);
      if (normalized) result[prodId] = normalized;
    }
    return result;
  } catch {
    return {};
  }
}

export function saveProductColorStocks(
  productId: string,
  colorStocks: Record<string, number> | undefined,
  userId?: string
): void {
  if (!productId) return;
  try {
    const current = loadProductColorStocksMap(userId);
    const cleaned = normalizeColorStocksMap(colorStocks);
    if (cleaned) {
      current[productId] = cleaned;
    } else {
      delete current[productId];
    }
    localStorage.setItem(getColorStocksStorageKey(userId), JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

export function removeProductColorStocks(productId: string, userId?: string): void {
  if (!productId) return;
  try {
    const current = loadProductColorStocksMap(userId);
    if (productId in current) {
      delete current[productId];
      localStorage.setItem(getColorStocksStorageKey(userId), JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

function sumColorStocksMap(map: Record<string, number> | undefined): number {
  if (!map) return 0;
  let total = 0;
  for (const v of Object.values(map)) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) total += n;
  }
  return Math.round(total * 1000) / 1000;
}

function zeroColorStocksMap(map: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of Object.keys(map)) {
    out[k] = 0;
  }
  return out;
}

export function mergeProductColorStocks(products: Product[], userId?: string): Product[] {
  const cached = loadProductColorStocksMap(userId);
  return products.map((p) => {
    const fromRow = normalizeColorStocksMap(p.colorStocks);
    const totalStock = Number(p.stockQty);
    if (fromRow) {
      if (Number.isFinite(totalStock) && totalStock <= 0 && sumColorStocksMap(fromRow) > 0) {
        return { ...p, colorStocks: zeroColorStocksMap(fromRow) };
      }
      return { ...p, colorStocks: fromRow };
    }
    const fromCache = cached[p.id];
    if (fromCache) {
      if (Number.isFinite(totalStock) && totalStock <= 0) {
        return { ...p, colorStocks: zeroColorStocksMap(fromCache) };
      }
      // Do not resurrect stale cached color quantities after a mobile sale reduced stockQty
      if (Number.isFinite(totalStock) && sumColorStocksMap(fromCache) > totalStock + 0.001) {
        return p;
      }
      return { ...p, colorStocks: fromCache };
    }
    return p;
  });
}

export function reconcileProductColorStocksWithSales(
  products: Product[],
  invoices: SaleInvoice[]
): Product[] {
  if (!products.length) return products;
  // Index sold quantities per product + normalized color (newest first)
  const sortedSales = [...invoices].sort((a, b) => {
    const tb = new Date(b.createdAt || b.saleDate).getTime() || 0;
    const ta = new Date(a.createdAt || a.saleDate).getTime() || 0;
    return tb - ta;
  });
  const salesByProductId = new Map<string, Array<{ variant: string; qty: number }>>();
  for (const inv of sortedSales) {
    for (const it of inv.items || []) {
      const pid = String(it.productId || '').trim().toLowerCase();
      const qty = Number(it.qty) || 0;
      if (!pid || qty <= 0 || !it.variant) continue;
      const list = salesByProductId.get(pid) || [];
      list.push({ variant: String(it.variant), qty });
      salesByProductId.set(pid, list);
    }
  }

  return products.map((p) => {
    const map = normalizeColorStocksMap(p.colorStocks);
    if (!map) return p;
    const totalStock = Number(p.stockQty);
    if (!Number.isFinite(totalStock)) return { ...p, colorStocks: map };
    const currentSum = sumColorStocksMap(map);
    if (totalStock <= 0) {
      return currentSum > 0 ? { ...p, colorStocks: zeroColorStocksMap(map) } : { ...p, colorStocks: map };
    }
    if (currentSum <= totalStock + 0.001) {
      return { ...p, colorStocks: map };
    }
    // Excess exists (e.g. mobile sale decremented stock_qty from 2 -> 1 without updating color_stocks).
    // Deduct excess from the matching color(s) recorded on recent sales invoices.
    let excess = Math.round((currentSum - totalStock) * 1000) / 1000;
    const updated: Record<string, number> = { ...map };
    const colorKeys = Object.keys(updated);
    const sales = salesByProductId.get(String(p.id || '').trim().toLowerCase()) || [];
    for (const sale of sales) {
      if (excess <= 0.001) break;
      const extracted = extractColorFromVariant(sale.variant, colorKeys)
        .split(/[,]+/)[0]
        ?.trim()
        .toLowerCase();
      if (!extracted) continue;
      const matchedKey = colorKeys.find((k) => k.trim().toLowerCase() === extracted);
      if (!matchedKey) continue;
      const avail = Number(updated[matchedKey]) || 0;
      if (avail <= 0) continue;
      const deduct = Math.min(avail, sale.qty, excess);
      updated[matchedKey] = Math.max(0, Math.round((avail - deduct) * 1000) / 1000);
      excess = Math.round((excess - deduct) * 1000) / 1000;
    }
    return { ...p, colorStocks: updated };
  });
}

function getColorImeisStorageKey(userId?: string): string {
  return `hisabnexa_color_imeis_${userId || 'default'}`;
}

export function extractImeisFromValue(raw: unknown): string[] {
  if (raw === undefined || raw === null || raw === '') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (val: unknown) => {
    const clean = String(val ?? '')
      .replace(/^["'[\s]+|["'\]\s]+$/g, '')
      .trim();
    if (!clean || /^(?:null|undefined|n\/?a|none|-+)$/i.test(clean)) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  const visit = (val: unknown, depth = 0) => {
    if (depth > 3 || val === undefined || val === null || val === '') return;
    if (typeof val === 'number' && Number.isFinite(val)) {
      // Ignore small integers (stock quantities/counts/flags) — real numeric IMEIs/serials are long
      if (Math.abs(val) >= 100000) {
        push(String(Math.trunc(val)));
      }
      return;
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return;
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed);
          visit(parsed, depth + 1);
          return;
        } catch {
          // fall through to delimiter split
        }
      }
      trimmed
        .split(/[,;\n|]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach(push);
      return;
    }
    if (Array.isArray(val)) {
      val.forEach((item) => visit(item, depth + 1));
      return;
    }
    if (typeof val === 'object') {
      const rec = val as Record<string, unknown>;
      for (const k of [
        'imeis',
        'imei_list',
        'imeiList',
        'imei_numbers',
        'imeiNumbers',
        'serials',
        'serial_list',
        'serialList',
        'serial_numbers',
        'serialNumbers',
        'imei_or_serial',
        'imeiOrSerial',
        'imei',
        'imei_number',
        'imeiNumber',
        'imei_no',
        'imeiNo',
        'device_imei',
        'deviceImei',
        'imei1',
        'imei_1',
        'imei2',
        'imei_2',
        'serial',
        'serial_number',
        'serialNumber',
        'serial_no',
        'serialNo',
        'value',
      ]) {
        if (rec[k] !== undefined && rec[k] !== null && rec[k] !== '') {
          visit(rec[k], depth + 1);
        }
      }
    }
  };
  visit(raw);
  return out;
}

export function mergeColorImeisMaps(
  base: Record<string, string[]> | undefined,
  incoming: Record<string, string[]> | undefined
): Record<string, string[]> | undefined {
  const b = normalizeColorImeisMap(base);
  const inc = normalizeColorImeisMap(incoming);
  if (!b && !inc) return undefined;
  if (!b) return inc;
  if (!inc) return b;
  const out: Record<string, string[]> = {};
  const keyLookup = new Map<string, string>();
  const addMap = (src: Record<string, string[]>) => {
    for (const [k, list] of Object.entries(src)) {
      const cleanColor = k.trim();
      if (!cleanColor || !Array.isArray(list) || list.length === 0) continue;
      const low = cleanColor.toLowerCase();
      const targetKey = keyLookup.get(low) || cleanColor;
      if (!keyLookup.has(low)) keyLookup.set(low, targetKey);
      const existing = out[targetKey] || [];
      const seen = new Set(existing.map((s) => s.trim().toLowerCase()));
      const merged = [...existing];
      for (const item of list) {
        const cleanImei = String(item ?? '').trim();
        if (!cleanImei) continue;
        const ik = cleanImei.toLowerCase();
        if (seen.has(ik)) continue;
        seen.add(ik);
        merged.push(cleanImei);
      }
      if (merged.length > 0) {
        out[targetKey] = merged;
      }
    }
  };
  addMap(b);
  addMap(inc);
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeColorImeisMap(raw: unknown): Record<string, string[]> | undefined {
  if (!raw) return undefined;
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    try {
      obj = JSON.parse(trimmed);
      if (typeof obj === 'string' && (obj.trim().startsWith('{') || obj.trim().startsWith('['))) {
        obj = JSON.parse(obj.trim());
      }
    } catch {
      return undefined;
    }
  }
  const out: Record<string, string[]> = {};
  const keyLookup = new Map<string, string>();
  const addList = (rawColor: unknown, rawImeis: unknown) => {
    const color = String(rawColor ?? '')
      .replace(/^["'{[\s]+|["'}\]\s]+$/g, '')
      .replace(/^(?:color|colour|কালার|রঙ)\s*[:=-]\s*/i, '')
      .trim();
    if (!color) return;
    if (isCompositeColorKey(color)) return;
    if (/^\d+\s*(?:GB|TB|MB|RAM|ROM)?$/i.test(toAsciiDigits(color))) return;
    const list = extractImeisFromValue(rawImeis);
    if (list.length === 0) return;
    const low = color.toLowerCase();
    const targetKey = keyLookup.get(low) || color;
    if (!keyLookup.has(low)) keyLookup.set(low, targetKey);
    const existing = out[targetKey] || [];
    const seen = new Set(existing.map((s) => s.trim().toLowerCase()));
    const merged = [...existing];
    for (const im of list) {
      const ik = im.toLowerCase();
      if (seen.has(ik)) continue;
      seen.add(ik);
      merged.push(im);
    }
    if (merged.length > 0) out[targetKey] = merged;
  };
  if (Array.isArray(obj)) {
    for (const entry of obj) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const rec = entry as Record<string, unknown>;
      const c =
        rec.color ??
        rec.colour ??
        rec.color_name ??
        rec.colorName ??
        rec.colour_name ??
        rec.variant_color ??
        rec.variantColor ??
        rec.color_label ??
        rec.colour_label ??
        rec.color_value ??
        rec.colorValue ??
        rec.stock_color ??
        rec.option_value ??
        rec.variant_name ??
        rec.variantName ??
        rec.name ??
        rec.label;
      addList(c, rec);
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  if (!obj || typeof obj !== 'object') return undefined;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    // Never treat bare numeric/boolean map values (e.g. stock counts like { Black: 3 }) as IMEIs
    if (typeof v === 'number' || typeof v === 'boolean' || v === null || v === undefined) {
      continue;
    }
    if (typeof v === 'string' && /^\s*[0-9০-৯]+(?:\.[0-9০-৯]+)?\s*(?:pcs?|pieces?|qty|units?|পিস|টি|টা)\s*$/i.test(v)) {
      continue;
    }
    addList(k, v);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function extractColorImeisFromRow(
  row: Record<string, any> | null | undefined
): Record<string, string[]> | undefined {
  if (!row || typeof row !== 'object') return undefined;
  let result: Record<string, string[]> | undefined;
  const mergeIn = (map: Record<string, string[]> | undefined) => {
    if (!map) return;
    result = mergeColorImeisMaps(result, map);
  };
  const addSingle = (rawColor: unknown, rawImeis: unknown) => {
    const color = String(rawColor ?? '')
      .replace(/^["'{[\s]+|["'}\]\s]+$/g, '')
      .replace(/^(?:color|colour|কালার|রঙ)\s*[:=-]\s*/i, '')
      .trim();
    if (!color) return;
    if (/^\d+\s*(?:GB|TB|MB|RAM|ROM)?$/i.test(toAsciiDigits(color))) return;
    const list = extractImeisFromValue(rawImeis);
    if (list.length === 0) return;
    mergeIn({ [color]: list });
  };

  const imeiMapKeys = [
    'color_imeis',
    'colorImeis',
    'imei_by_color',
    'imeis_by_color',
    'imeiByColor',
    'imeisByColor',
    'imei_map',
    'imeiMap',
    'color_imei',
    'colorImei',
    'color_serials',
    'colorSerials',
    'serials_by_color',
    'variant_imeis',
    'variantImeis',
  ];
  const stockMapObjectImeiKeys = [
    'color_stocks',
    'colorStocks',
    'color_stock',
    'colorStock',
    'variant_stocks',
    'variantStocks',
  ];
  const colorKeyCandidates = (entry: Record<string, any>) =>
    entry.color ??
    entry.colour ??
    entry.primary_color ??
    entry.primaryColor ??
    entry.main_color ??
    entry.mainColor ??
    entry.selected_color ??
    entry.selectedColor ??
    entry.device_color ??
    entry.deviceColor ??
    entry.body_color ??
    entry.bodyColor ??
    entry.product_color ??
    entry.productColor ??
    entry.item_color ??
    entry.itemColor ??
    entry.color_name ??
    entry.colorName ??
    entry.colour_name ??
    entry.variant_color ??
    entry.variantColor ??
    entry.color_label ??
    entry.colour_label ??
    entry.color_value ??
    entry.colorValue ??
    entry.stock_color ??
    entry.stockColor ??
    entry.option_value ??
    entry.optionValue ??
    entry.attribute_value ??
    entry.variant_name ??
    entry.variantName ??
    entry.name ??
    entry.label ??
    entry.title ??
    entry.value ??
    '';

  const scanContainer = (container: Record<string, any>, depth = 0) => {
    if (!container || typeof container !== 'object' || depth > 2) return;
    for (const mk of imeiMapKeys) {
      const val = container[mk];
      if (!val) continue;
      mergeIn(normalizeColorImeisMap(val));
    }
    // For color_stocks-like maps, ONLY extract IMEIs when entries are objects/arrays with IMEI fields
    // (never treat scalar stock counts like { Black: 3, Blue: 2 } as IMEI numbers).
    for (const sk of stockMapObjectImeiKeys) {
      let val = container[sk];
      if (!val) continue;
      if (typeof val === 'string') {
        const t = val.trim();
        if (!t.startsWith('{') && !t.startsWith('[')) continue;
        try {
          val = JSON.parse(t);
          if (typeof val === 'string' && (val.trim().startsWith('{') || val.trim().startsWith('['))) {
            val = JSON.parse(val.trim());
          }
        } catch {
          continue;
        }
      }
      if (Array.isArray(val)) {
        mergeIn(normalizeColorImeisMap(val));
      } else if (val && typeof val === 'object') {
        for (const [ck, cv] of Object.entries(val as Record<string, unknown>)) {
          if (cv && (Array.isArray(cv) || typeof cv === 'object')) {
            addSingle(ck, cv);
          }
        }
      }
    }

    for (const arrKey of [
      'variants',
      'product_variants',
      'color_variants',
      'colorVariants',
      'colour_variants',
      'colourVariants',
      'stock_variants',
      'stock_items',
      'stock_entries',
      'colors',
      'colours',
      'color_list',
      'colorList',
      'variant_list',
      'imeis',
      'imei_list',
      'imeiList',
      'imei_numbers',
      'imeiNumbers',
      'serials',
      'serial_numbers',
      'options',
      'attributes',
      'specs',
      'specifications',
      'details',
      'extra',
      'extras',
      'custom_fields',
      'info',
      'properties',
      'meta',
      'metadata',
    ]) {
      let val = container[arrKey];
      if (!val) continue;
      if (typeof val === 'string') {
        const t = val.trim();
        if (!t.startsWith('[') && !t.startsWith('{')) continue;
        try {
          val = JSON.parse(t);
          if (typeof val === 'string' && (val.trim().startsWith('[') || val.trim().startsWith('{'))) {
            val = JSON.parse(val.trim());
          }
        } catch {
          continue;
        }
      }
      if (Array.isArray(val)) {
        for (const entry of val) {
          if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
          const rec = entry as Record<string, any>;
          const clr = colorKeyCandidates(rec);
          if (clr) {
            addSingle(clr, rec);
          }
          if (depth < 2) {
            scanContainer(rec, depth + 1);
          }
        }
      } else if (val && typeof val === 'object') {
        const rec = val as Record<string, any>;
        const directClr = colorKeyCandidates(rec);
        const directImeis = extractImeisFromValue(rec);
        if (typeof directClr === 'string' && directClr.trim() && directImeis.length > 0) {
          addSingle(directClr, directImeis);
        }
        if (depth < 2) {
          scanContainer(rec, depth + 1);
        }
      }
    }

    // Numbered columns: color_0 + imei_0 / color_0_imei / color_0_imeis
    for (let i = 0; i <= 6; i++) {
      const cVal =
        container[`color_${i}`] ??
        container[`color${i}`] ??
        container[`colour_${i}`] ??
        container[`colour${i}`];
      const iVal =
        container[`color_${i}_imeis`] ??
        container[`color_${i}_imei`] ??
        container[`color${i}_imeis`] ??
        container[`color${i}_imei`] ??
        container[`color${i}Imeis`] ??
        container[`color${i}Imei`] ??
        container[`imei_${i}`] ??
        container[`imei${i}`];
      if (cVal && iVal !== undefined && iVal !== null && iVal !== '') {
        addSingle(cVal, iVal);
      }
    }
  };

  scanContainer(row, 0);

  // If the row itself specifies a single color alongside row-level IMEI field(s), bind them
  const directRowColor = [
    row.primary_color,
    row.primaryColor,
    row.primary_colour,
    row.main_color,
    row.mainColor,
    row.first_color,
    row.firstColor,
    row.default_color,
    row.defaultColor,
    row.base_color,
    row.baseColor,
    row.color,
    row.colour,
    row.selected_color,
    row.selectedColor,
    row.device_color,
    row.deviceColor,
    row.variant_color,
    row.variantColor,
    row.color_name,
    row.colorName,
    row.product_color,
    row.productColor,
  ]
    .filter((v) => typeof v === 'string' && v.trim())
    .map((v) => String(v).trim());
  if (directRowColor.length > 0) {
    const parts = splitColorValues(directRowColor[0]);
    if (parts.length === 1) {
      const rowImeis = extractImeisFromValue({
        imei_or_serial: row.imei_or_serial ?? row.imeiOrSerial,
        imei: row.imei,
        imei_number: row.imei_number ?? row.imeiNumber,
        imei_no: row.imei_no ?? row.imeiNo,
        device_imei: row.device_imei ?? row.deviceImei,
        imei1: row.imei1 ?? row.imei_1,
        imei2: row.imei2 ?? row.imei_2,
        imeis: row.imeis ?? row.imei_list ?? row.imeiList ?? row.imei_numbers ?? row.imeiNumbers,
        serial: row.serial ?? row.serial_number ?? row.serialNumber ?? row.serial_no ?? row.serialNo,
        serials: row.serials ?? row.serial_numbers ?? row.serialNumbers,
      });
      if (rowImeis.length > 0) {
        addSingle(parts[0], rowImeis);
      }
    }
  }

  return result;
}

export function extractAllImeisFromRow(row: Record<string, any> | null | undefined): string[] {
  if (!row || typeof row !== 'object') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (imei: string) => {
    const clean = String(imei || '').trim();
    if (!clean) return;
    const k = clean.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push(clean);
  };
  for (const key of [
    'imei_or_serial',
    'imeiOrSerial',
    'imei',
    'imei_number',
    'imeiNumber',
    'imei_no',
    'imeiNo',
    'device_imei',
    'deviceImei',
    'imei1',
    'imei_1',
    'imei2',
    'imei_2',
    'imeis',
    'imei_list',
    'imeiList',
    'imei_numbers',
    'imeiNumbers',
    'serial',
    'serial_number',
    'serialNumber',
    'serial_no',
    'serialNo',
    'serials',
    'serial_numbers',
    'serialNumbers',
  ]) {
    extractImeisFromValue(row[key]).forEach(push);
  }
  const byColor = extractColorImeisFromRow(row);
  if (byColor) {
    Object.values(byColor).forEach((list) => list.forEach(push));
  }
  return out;
}

export function loadProductColorImeisMap(userId?: string): Record<string, Record<string, string[]>> {
  try {
    const raw = localStorage.getItem(getColorImeisStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, Record<string, string[]>> = {};
    for (const [prodId, mapVal] of Object.entries(parsed)) {
      const normalized = normalizeColorImeisMap(mapVal);
      if (normalized) result[prodId] = normalized;
    }
    return result;
  } catch {
    return {};
  }
}

export function saveProductColorImeis(
  productId: string,
  colorImeis: Record<string, string[]> | undefined,
  userId?: string
): void {
  if (!productId) return;
  try {
    const current = loadProductColorImeisMap(userId);
    const cleaned = normalizeColorImeisMap(colorImeis);
    if (cleaned) {
      current[productId] = cleaned;
    } else {
      delete current[productId];
    }
    localStorage.setItem(getColorImeisStorageKey(userId), JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

export function removeProductColorImeis(productId: string, userId?: string): void {
  if (!productId) return;
  try {
    const current = loadProductColorImeisMap(userId);
    if (productId in current) {
      delete current[productId];
      localStorage.setItem(getColorImeisStorageKey(userId), JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

export function mergeProductColorImeis(products: Product[], userId?: string): Product[] {
  const cached = loadProductColorImeisMap(userId);
  if (!Object.keys(cached).length) return products;
  return products.map((p) => {
    const fromRow = normalizeColorImeisMap(p.colorImeis);
    if (fromRow) return { ...p, colorImeis: fromRow };
    const fromCache = cached[p.id];
    if (fromCache) return { ...p, colorImeis: fromCache };
    return p;
  });
}

export interface StoredSaleItemMeta {
  id?: string;
  color?: string;
  variant?: string;
  ram?: string;
  rom?: string;
  imeiOrSerial?: string;
  isManual?: boolean;
  productId?: string | null;
  name?: string;
  brand?: string;
  model?: string;
  unit?: ProductUnit;
  qty?: number;
  unitPrice?: number;
  purchasePrice?: number;
  totalPrice?: number;
}

interface StoredInvoiceMetaEntry {
  byId: Record<string, StoredSaleItemMeta>;
  byIndex: StoredSaleItemMeta[];
  items?: StoredSaleItemMeta[];
}

function getSaleItemMetaStorageKey(userId?: string): string {
  return `hisabnexa_sale_item_meta_${userId || 'default'}`;
}

function loadSaleItemMetaMap(userId?: string): Record<string, StoredInvoiceMetaEntry> {
  try {
    const raw = localStorage.getItem(getSaleItemMetaStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, StoredInvoiceMetaEntry>;
  } catch {
    return {};
  }
}

const GENERIC_SALE_ITEM_NAMES = new Set([
  'item',
  'product',
  'unnamed product',
  'পণ্য',
  'বিক্রিত পণ্য',
  'sold product',
  'ম্যানুয়াল বিক্রি',
  'হাতে যোগ করা বিক্রি',
  'manual sale',
  'hand sale',
]);

export function isGenericSaleItemName(raw?: string | null): boolean {
  const low = String(raw || '').trim().toLowerCase();
  return !low || GENERIC_SALE_ITEM_NAMES.has(low);
}

export function isGenericManualSaleNote(raw?: string | null): boolean {
  const low = String(raw || '').trim().toLowerCase();
  if (!low) return true;
  return (
    low === 'হাতে যোগ করা বিক্রি' ||
    low === 'ম্যানুয়াল বিক্রি' ||
    low === 'ম্যানুয়াল বিক্রয়' ||
    low === 'manual sale' ||
    low === 'hand sale' ||
    low === 'বিক্রিত পণ্য' ||
    low === 'sold product'
  );
}

export function formatManualSaleSummaryNotes(
  items: Array<{
    name?: string;
    product_name?: string;
    color?: string;
    ram?: string;
    rom?: string;
    imeiOrSerial?: string;
    imei_or_serial?: string;
    qty?: number;
    quantity?: number;
  }>,
  userNotes?: string
): string {
  const cleanUserNote = String(userNotes || '').trim();
  const isUserNoteUseful = cleanUserNote && !isGenericManualSaleNote(cleanUserNote);
  const summaryParts = (items || [])
    .map((it) => {
      const name = String(it?.name || it?.product_name || '').trim();
      if (!name || isGenericSaleItemName(name)) return '';
      const color = String(it?.color || '').trim();
      const spec = [String(it?.ram || '').trim(), String(it?.rom || '').trim()]
        .filter(Boolean)
        .join('/');
      const imei = String(it?.imeiOrSerial || it?.imei_or_serial || '').trim();
      const metaParts = [color, spec, imei ? `IMEI: ${imei}` : ''].filter(Boolean);
      const qtyNum = Number(it?.qty ?? it?.quantity ?? 0);
      const qtyLabel = qtyNum > 0 ? ` × ${qtyNum}` : '';
      return `${name}${metaParts.length > 0 ? ` (${metaParts.join(' · ')})` : ''}${qtyLabel}`;
    })
    .filter(Boolean);
  const summary = summaryParts.join(' | ');
  if (isUserNoteUseful) {
    if (!summary) return cleanUserNote;
    if (cleanUserNote.toLowerCase().includes(String(items[0]?.name || '').trim().toLowerCase())) {
      return cleanUserNote;
    }
    return `${summary} — ${cleanUserNote}`;
  }
  return summary;
}

export function parseSaleItemsFromSummaryText(
  rawNotes: string | undefined | null,
  grandTotal: number,
  invoiceId = 'sale'
): SaleItem[] {
  const text = String(rawNotes || '').trim();
  if (!text || isGenericManualSaleNote(text)) return [];
  // Strip any trailing user memo after " — " while keeping multi-item " | " entries
  const beforeMemo = text.split(/\s+—\s+/)[0].trim();
  if (!beforeMemo || isGenericManualSaleNote(beforeMemo)) return [];
  // Avoid treating pure numeric/invoice-ref notes or stock purchase notes as sale item names
  if (
    /^ম্যানুয়াল বিক্রি ইনভয়েস:/i.test(beforeMemo) ||
    /^auto purchase from manual sale:/i.test(beforeMemo) ||
    /^inv[-_]/i.test(beforeMemo)
  ) {
    return [];
  }
  const chunks = beforeMemo
    .split(/\s*\|\s*/)
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && !isGenericSaleItemName(s) && !isGenericManualSaleNote(s));
  if (chunks.length === 0) return [];

  const parsed = chunks
    .map((chunk, idx): SaleItem | null => {
      let rest = chunk;
      let qty = 1;
      const qtyMatch = rest.match(/\s*[×xX*]\s*([0-9০-৯]+(?:\.[0-9০-৯]+)?)\s*$/);
      if (qtyMatch?.[1]) {
        const qVal = Number(toAsciiDigits(qtyMatch[1]));
        if (Number.isFinite(qVal) && qVal > 0) qty = Math.round(qVal * 1000) / 1000;
        rest = rest.slice(0, qtyMatch.index).trim();
      }
      let color: string | undefined;
      let ram: string | undefined;
      let rom: string | undefined;
      let imeiOrSerial: string | undefined;
      const parenMatch = rest.match(/\(([^()]+)\)\s*$/);
      if (parenMatch?.[1]) {
        const tokens = parenMatch[1]
          .split(/\s*[·,]\s*/)
          .map((t) => t.trim())
          .filter(Boolean);
        rest = rest.slice(0, parenMatch.index).trim();
        for (const tok of tokens) {
          const imeiHit = tok.match(/^IMEI\s*[:#-]?\s*(.+)$/i);
          if (imeiHit?.[1]) {
            imeiOrSerial = imeiHit[1].trim();
            continue;
          }
          const specHit = extractRamRomFromText(tok);
          if (specHit.ram || specHit.rom) {
            if (specHit.ram && !ram) ram = normalizeMemToken(specHit.ram);
            if (specHit.rom && !rom) rom = normalizeMemToken(specHit.rom);
            continue;
          }
          if (!color) color = tok;
        }
      }
      const cleanName = rest.trim();
      if (!cleanName || isGenericSaleItemName(cleanName) || isGenericManualSaleNote(cleanName)) {
        return null;
      }
      const variant = [color, [ram, rom].filter(Boolean).join('/')].filter(Boolean).join(' • ') || undefined;
      return {
        id: `${invoiceId}-parsed-${idx}`,
        productId: '',
        name: cleanName,
        color,
        ram,
        rom,
        variant,
        imeiOrSerial,
        unit: 'piece',
        qty,
        unitPrice: 0,
        purchasePrice: 0,
        totalPrice: 0,
        isManual: true,
      };
    })
    .filter((it): it is SaleItem => Boolean(it));

  if (parsed.length === 1 && grandTotal > 0) {
    const it = parsed[0];
    const safeQty = it.qty > 0 ? it.qty : 1;
    it.totalPrice = Math.round(grandTotal * 100) / 100;
    it.unitPrice = Math.round((grandTotal / safeQty) * 100) / 100;
  }
  return parsed;
}

export function recoverSaleItemsFromLinkedStockInvoices(
  invoice: {
    id?: string;
    invoiceNo?: string;
    grandTotal?: number;
    items?: SaleItem[];
  },
  stockInvoices: StockInvoice[] = []
): SaleItem[] {
  const invNo = String(invoice.invoiceNo || '').trim().toLowerCase();
  if (!invNo || !Array.isArray(stockInvoices) || stockInvoices.length === 0) return [];
  const linked = stockInvoices.filter((si) => {
    const n = String(si.notes || '').toLowerCase();
    return n.includes(invNo);
  });
  if (linked.length === 0) return [];
  const rawRecovered: SaleItem[] = [];
  linked.forEach((si) => {
    (si.items || []).forEach((pi, idx) => {
      const pName = String(pi.productName || '').trim();
      if (!pName || isGenericSaleItemName(pName)) return;
      const qty = Math.max(0.01, Number(pi.qty) || 1);
      const purchasePrice = Math.max(0, Number(pi.unitPrice) || 0);
      const color = String(pi.color || '').trim() || undefined;
      const ram = String(pi.ram || '').trim() || undefined;
      const rom = String(pi.rom || '').trim() || undefined;
      const imeiOrSerial = String(pi.imeiOrSerial || '').trim() || undefined;
      const variant = [color, [ram, rom].filter(Boolean).join('/')].filter(Boolean).join(' • ') || undefined;
      rawRecovered.push({
        id: pi.id || `${invoice.id || 'sale'}-rec-${idx}`,
        productId: pi.productId || '',
        name: pName,
        color,
        ram,
        rom,
        variant,
        imeiOrSerial,
        unit: pi.unit || 'piece',
        qty,
        purchasePrice,
        unitPrice: 0,
        totalPrice: 0,
        isManual: true,
      });
    });
  });
  if (rawRecovered.length === 0) return [];
  const grandTotal = Math.max(0, Number(invoice.grandTotal) || 0);
  if (rawRecovered.length === 1 && grandTotal > 0) {
    const qty = rawRecovered[0].qty > 0 ? rawRecovered[0].qty : 1;
    rawRecovered[0].totalPrice = Math.round(grandTotal * 100) / 100;
    rawRecovered[0].unitPrice = Math.round((grandTotal / qty) * 100) / 100;
  } else if (rawRecovered.length > 1 && grandTotal > 0) {
    const totalBuy = rawRecovered.reduce((s, it) => s + it.purchasePrice * it.qty, 0);
    rawRecovered.forEach((it) => {
      const share = totalBuy > 0 ? (it.purchasePrice * it.qty) / totalBuy : 1 / rawRecovered.length;
      it.totalPrice = Math.round(grandTotal * share * 100) / 100;
      it.unitPrice = Math.round((it.totalPrice / (it.qty || 1)) * 100) / 100;
    });
  }
  return rawRecovered;
}

export function resolveEffectiveSaleItems(
  invoice: Pick<SaleInvoice, 'id' | 'invoiceNo' | 'items' | 'notes' | 'grandTotal'>,
  stockInvoices: StockInvoice[] = []
): SaleItem[] {
  const existing = Array.isArray(invoice.items) ? invoice.items : [];
  const hasNamed = existing.some((it) => !isGenericSaleItemName(it.name));
  if (existing.length > 0 && hasNamed) return existing;
  const fromStock = recoverSaleItemsFromLinkedStockInvoices(invoice, stockInvoices);
  if (fromStock.length > 0) {
    if (existing.length === fromStock.length && existing.length > 0) {
      return existing.map((it, idx) => ({
        ...fromStock[idx],
        ...it,
        name: isGenericSaleItemName(it.name) ? fromStock[idx].name : it.name,
        color: it.color || fromStock[idx].color,
        ram: it.ram || fromStock[idx].ram,
        rom: it.rom || fromStock[idx].rom,
        imeiOrSerial: it.imeiOrSerial || fromStock[idx].imeiOrSerial,
        variant: it.variant || fromStock[idx].variant,
        unitPrice: it.unitPrice > 0 ? it.unitPrice : fromStock[idx].unitPrice,
        totalPrice: it.totalPrice > 0 ? it.totalPrice : fromStock[idx].totalPrice,
        purchasePrice: it.purchasePrice > 0 ? it.purchasePrice : fromStock[idx].purchasePrice,
      }));
    }
    return fromStock;
  }
  const fromNotes = parseSaleItemsFromSummaryText(
    invoice.notes,
    Number(invoice.grandTotal) || 0,
    invoice.id || 'sale'
  );
  if (fromNotes.length > 0) {
    if (existing.length === fromNotes.length && existing.length > 0) {
      return existing.map((it, idx) => ({
        ...fromNotes[idx],
        ...it,
        name: isGenericSaleItemName(it.name) ? fromNotes[idx].name : it.name,
        color: it.color || fromNotes[idx].color,
        ram: it.ram || fromNotes[idx].ram,
        rom: it.rom || fromNotes[idx].rom,
        imeiOrSerial: it.imeiOrSerial || fromNotes[idx].imeiOrSerial,
        variant: it.variant || fromNotes[idx].variant,
      }));
    }
    return fromNotes;
  }
  return existing;
}

export function saveSaleItemMeta(invoice: SaleInvoice, userId?: string): void {
  if (!invoice?.id || !Array.isArray(invoice.items)) return;
  try {
    const invKey = String(invoice.id).trim().toLowerCase();
    const byId: Record<string, StoredSaleItemMeta> = {};
    const byIndex: StoredSaleItemMeta[] = [];
    const items: StoredSaleItemMeta[] = [];
    let hasAny = false;
    for (const it of invoice.items) {
      const color = String(it.color || '').trim() || undefined;
      const variant = String(it.variant || '').trim() || undefined;
      const ram = String(it.ram || '').trim() || undefined;
      const rom = String(it.rom || '').trim() || undefined;
      const imeiOrSerial = String(it.imeiOrSerial || '').trim() || undefined;
      const cleanName = String(it.name || '').trim();
      const validName = cleanName && !isGenericSaleItemName(cleanName) ? cleanName : undefined;
      const isManual = it.isManual ? true : undefined;
      const entry: StoredSaleItemMeta = {
        ...(it.id ? { id: String(it.id) } : {}),
        ...(color ? { color } : {}),
        ...(variant ? { variant } : {}),
        ...(ram ? { ram } : {}),
        ...(rom ? { rom } : {}),
        ...(imeiOrSerial ? { imeiOrSerial } : {}),
        ...(isManual ? { isManual: true } : {}),
        productId: it.productId || null,
        ...(validName ? { name: validName } : {}),
        ...(it.brand ? { brand: it.brand } : {}),
        ...(it.model ? { model: it.model } : {}),
        ...(it.unit ? { unit: it.unit } : {}),
        ...(Number.isFinite(Number(it.qty)) ? { qty: Number(it.qty) } : {}),
        ...(Number.isFinite(Number(it.unitPrice)) ? { unitPrice: Number(it.unitPrice) } : {}),
        ...(Number.isFinite(Number(it.purchasePrice)) ? { purchasePrice: Number(it.purchasePrice) } : {}),
        ...(Number.isFinite(Number(it.totalPrice)) ? { totalPrice: Number(it.totalPrice) } : {}),
      };
      const entryUseful = Boolean(
        color || variant || ram || rom || imeiOrSerial || isManual || validName
      );
      if (entryUseful) hasAny = true;
      const itemIdKey = String(it.id || '').trim().toLowerCase();
      if (itemIdKey && entryUseful) {
        byId[itemIdKey] = entry;
      }
      byIndex.push(entry);
      items.push(entry);
    }
    const current = loadSaleItemMetaMap(userId);
    if (hasAny) {
      current[invKey] = { byId, byIndex, items };
    } else {
      delete current[invKey];
    }
    localStorage.setItem(getSaleItemMetaStorageKey(userId), JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

export function removeSaleItemMeta(invoiceId: string, userId?: string): void {
  if (!invoiceId) return;
  try {
    const invKey = String(invoiceId).trim().toLowerCase();
    const current = loadSaleItemMetaMap(userId);
    if (invKey in current) {
      delete current[invKey];
      localStorage.setItem(getSaleItemMetaStorageKey(userId), JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

export function mergeSaleItemMeta(invoices: SaleInvoice[], userId?: string): SaleInvoice[] {
  const cached = loadSaleItemMetaMap(userId);
  if (!Object.keys(cached).length) return invoices;
  return invoices.map((inv) => {
    const entry = cached[String(inv.id || '').trim().toLowerCase()];
    if (!entry) return inv;
    if (!Array.isArray(inv.items) || inv.items.length === 0) {
      const savedList =
        Array.isArray(entry.items) && entry.items.length > 0
          ? entry.items
          : Array.isArray(entry.byIndex) && entry.byIndex.length > 0
          ? entry.byIndex
          : [];
      const restored: SaleItem[] = savedList
        .filter((s) => Boolean(s?.name && !isGenericSaleItemName(s.name)))
        .map((s, idx) => {
          const qty = Number(s.qty) > 0 ? Number(s.qty) : 1;
          const unitPrice = Number(s.unitPrice) >= 0 ? Number(s.unitPrice) : 0;
          const totalPrice =
            Number(s.totalPrice) > 0
              ? Number(s.totalPrice)
              : Math.round(unitPrice * qty * 100) / 100;
          return {
            id: s.id || `${inv.id}-restored-${idx}`,
            productId: s.productId ?? '',
            name: String(s.name || '').trim(),
            brand: s.brand,
            model: s.model,
            color: s.color,
            ram: s.ram,
            rom: s.rom,
            variant: s.variant,
            imeiOrSerial: s.imeiOrSerial,
            unit: s.unit || 'piece',
            qty,
            unitPrice,
            purchasePrice: Number(s.purchasePrice) >= 0 ? Number(s.purchasePrice) : 0,
            totalPrice,
            ...(s.isManual ? { isManual: true } : {}),
          };
        });
      if (restored.length > 0) {
        if (restored.length === 1 && restored[0].totalPrice <= 0 && inv.grandTotal > 0) {
          restored[0].totalPrice = Math.round(inv.grandTotal * 100) / 100;
          restored[0].unitPrice = Math.round((inv.grandTotal / (restored[0].qty || 1)) * 100) / 100;
        }
        return { ...inv, items: restored };
      }
      return inv;
    }
    let changed = false;
    const nextItems = inv.items.map((it, idx) => {
      const idKey = String(it.id || '').trim().toLowerCase();
      const byIdMatch = idKey ? entry.byId?.[idKey] : undefined;
      let meta = byIdMatch;
      if (!meta && entry.byIndex?.[idx]) {
        const cand = entry.byIndex[idx];
        const sameProd =
          it.productId &&
          cand.productId &&
          String(it.productId).toLowerCase() === String(cand.productId).toLowerCase();
        const sameName =
          it.name &&
          cand.name &&
          String(it.name).trim().toLowerCase() === String(cand.name).trim().toLowerCase();
        if (sameProd || sameName || inv.items.length === entry.byIndex.length) {
          meta = cand;
        }
      }
      if (!meta) return it;
      const nextName =
        isGenericSaleItemName(it.name) && meta.name && !isGenericSaleItemName(meta.name)
          ? meta.name
          : it.name;
      const nextColor = String(it.color || '').trim() || meta.color || undefined;
      const nextVariant = String(it.variant || '').trim() || meta.variant || undefined;
      const nextRam = String(it.ram || '').trim() || meta.ram || undefined;
      const nextRom = String(it.rom || '').trim() || meta.rom || undefined;
      const nextImei = String(it.imeiOrSerial || '').trim() || meta.imeiOrSerial || undefined;
      const nextIsManual = it.isManual || meta.isManual ? true : it.isManual;
      if (
        nextName !== it.name ||
        nextColor !== it.color ||
        nextVariant !== it.variant ||
        nextRam !== it.ram ||
        nextRom !== it.rom ||
        nextImei !== it.imeiOrSerial ||
        nextIsManual !== it.isManual
      ) {
        changed = true;
        return {
          ...it,
          name: nextName,
          color: nextColor,
          variant: nextVariant,
          ram: nextRam,
          rom: nextRom,
          imeiOrSerial: nextImei,
          ...(nextIsManual ? { isManual: true } : {}),
        };
      }
      return it;
    });
    return changed ? { ...inv, items: nextItems } : inv;
  });
}

export interface ProductSupplierMeta {
  supplierName?: string;
  supplierPhone?: string;
}

function getSupplierMetaStorageKey(userId?: string): string {
  return `hisabnexa_product_supplier_meta_${userId || 'default'}`;
}

export function loadProductSupplierMetaMap(userId?: string): Record<string, ProductSupplierMeta> {
  try {
    const raw = localStorage.getItem(getSupplierMetaStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, ProductSupplierMeta> = {};
    for (const [prodId, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const rec = val as Record<string, unknown>;
      const supplierName = String(rec.supplierName ?? '').trim();
      const supplierPhone = String(rec.supplierPhone ?? '').trim();
      if (supplierName || supplierPhone) {
        result[prodId] = {
          supplierName: supplierName || undefined,
          supplierPhone: supplierPhone || undefined,
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveProductSupplierMeta(
  productId: string,
  meta: ProductSupplierMeta,
  userId?: string
): void {
  if (!productId) return;
  try {
    const current = loadProductSupplierMetaMap(userId);
    const supplierName = String(meta.supplierName ?? '').trim();
    const supplierPhone = String(meta.supplierPhone ?? '').trim();
    if (supplierName || supplierPhone) {
      current[productId] = {
        supplierName: supplierName || undefined,
        supplierPhone: supplierPhone || undefined,
      };
    } else {
      delete current[productId];
    }
    localStorage.setItem(getSupplierMetaStorageKey(userId), JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

export function removeProductSupplierMeta(productId: string, userId?: string): void {
  if (!productId) return;
  try {
    const current = loadProductSupplierMetaMap(userId);
    if (productId in current) {
      delete current[productId];
      localStorage.setItem(getSupplierMetaStorageKey(userId), JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

export function mergeProductSupplierMeta(products: Product[], userId?: string): Product[] {
  const cached = loadProductSupplierMetaMap(userId);
  if (!Object.keys(cached).length) return products;
  return products.map((p) => {
    const fromCache = cached[p.id];
    if (!fromCache) return p;
    const nextName = p.supplierName?.trim() || fromCache.supplierName || undefined;
    const nextPhone = p.supplierPhone?.trim() || fromCache.supplierPhone || undefined;
    if (nextName === p.supplierName && nextPhone === p.supplierPhone) return p;
    return {
      ...p,
      supplierName: nextName,
      supplierPhone: nextPhone,
    };
  });
}

export function getColorImeis(
  product: Pick<Product, 'colorImeis'> | null | undefined,
  color: string
): string[] {
  const map = product?.colorImeis;
  if (!map || !color) return [];
  const target = color.trim().toLowerCase();
  for (const [k, v] of Object.entries(map)) {
    if (k.trim().toLowerCase() === target && Array.isArray(v)) {
      return v.map((s) => String(s || '').trim()).filter(Boolean);
    }
  }
  return [];
}

export function isMobileProduct(
  product: Pick<Product, 'category'> | null | undefined
): boolean {
  return product?.category === 'mobile';
}

export function getAllProductImeis(
  product: Pick<Product, 'colorImeis' | 'imeiOrSerial'> | null | undefined
): string[] {
  if (!product) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  const pushUnique = (raw: string) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  if (product.colorImeis) {
    for (const list of Object.values(product.colorImeis)) {
      if (Array.isArray(list)) list.forEach(pushUnique);
    }
  }
  if (product.imeiOrSerial) {
    String(product.imeiOrSerial)
      .split(/[,;\n]+/)
      .forEach(pushUnique);
  }
  return out;
}

export function getAvailableImeisForColor(
  product: Pick<Product, 'colorImeis' | 'imeiOrSerial'> | null | undefined,
  color: string
): string[] {
  if (!product) return [];
  const trimmedColor = String(color || '').trim();
  if (trimmedColor) {
    const forColor = getColorImeis(product, trimmedColor);
    if (forColor.length > 0) return Array.from(new Set(forColor));
  }
  // If no color-specific IMEIs matched this color, fall back only to standalone IMEIs not bound to another color
  const boundToOtherColors = new Set<string>();
  if (product.colorImeis) {
    for (const [k, list] of Object.entries(product.colorImeis)) {
      if (trimmedColor && k.trim().toLowerCase() === trimmedColor.toLowerCase()) continue;
      if (Array.isArray(list)) {
        list.forEach((v) => {
          const clean = String(v || '').trim().toLowerCase();
          if (clean) boundToOtherColors.add(clean);
        });
      }
    }
  }
  const standalone = String(product.imeiOrSerial || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s && !boundToOtherColors.has(s.toLowerCase()));
  return Array.from(new Set(standalone));
}

export function getColorStockQty(
  product: (Pick<Product, 'colorStocks'> & { stockQty?: number }) | null | undefined,
  color: string
): number | undefined {
  const map = product?.colorStocks;
  if (!map || !color) return undefined;
  const target = color.trim().toLowerCase();
  const totalStock = product?.stockQty;
  const hasFiniteTotal = typeof totalStock === 'number' && Number.isFinite(totalStock);
  if (hasFiniteTotal) {
    if (totalStock <= 0) {
      const hasKey = Object.keys(map).some((k) => k.trim().toLowerCase() === target);
      return hasKey ? 0 : undefined;
    }
    // Never display contradictory per-color counts when their sum exceeds total stockQty
    if (sumColorStocksMap(map) > totalStock + 0.001) {
      return undefined;
    }
  }
  for (const [k, v] of Object.entries(map)) {
    if (k.trim().toLowerCase() === target) {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.round(n * 1000) / 1000) : undefined;
    }
  }
  return undefined;
}

export function getEffectiveColorStockQty(
  product:
    | (Pick<Product, 'colorStocks' | 'colorImeis' | 'category'> & { stockQty?: number })
    | null
    | undefined,
  color: string,
  allColors?: string[]
): number | undefined {
  if (!product || !color) return undefined;
  const target = color.trim().toLowerCase();
  if (!target) return undefined;

  const totalStock = Number(product.stockQty);
  const hasFiniteTotal = Number.isFinite(totalStock);
  if (hasFiniteTotal && totalStock <= 0) {
    return 0;
  }

  // 1. Explicit colorStocks map takes priority (except stale 0 when unaccounted stock has IMEIs for this color)
  const explicit = getColorStockQty(product, color);
  const csMap = product.colorStocks;
  const ciMap = product.colorImeis;
  if (explicit !== undefined) {
    if (
      explicit === 0 &&
      hasFiniteTotal &&
      totalStock > 0 &&
      csMap &&
      ciMap &&
      Object.keys(ciMap).length > 0 &&
      (isMobileProduct(product) || Object.keys(ciMap).length > 0)
    ) {
      const csSum = sumColorStocksMap(csMap);
      const matchedImeis = getColorImeis(product, color);
      if (
        matchedImeis.length > 0 &&
        csSum < totalStock - 0.001 &&
        csSum + matchedImeis.length <= totalStock + 0.001
      ) {
        return matchedImeis.length;
      }
    }
    return explicit;
  }

  // 2. If colorStocks exists and already accounts for all stockQty, missing colors have 0 stock
  if (csMap && typeof csMap === 'object' && Object.keys(csMap).length > 0 && hasFiniteTotal) {
    const csSum = sumColorStocksMap(csMap);
    if (csSum >= totalStock - 0.001) {
      return 0;
    }
  }

  // 3. When colorImeis are tracked, infer missing color stock from IMEI count
  if (ciMap && typeof ciMap === 'object' && Object.keys(ciMap).length > 0) {
    const ciKeys = Object.keys(ciMap);
    const matchedImeis = getColorImeis(product, color);
    if (matchedImeis.length > 0) return matchedImeis.length;
    if (isMobileProduct(product)) {
      const totalImeis = ciKeys.reduce(
        (sum, k) => sum + (Array.isArray(ciMap[k]) ? ciMap[k].filter(Boolean).length : 0),
        0
      );
      if (hasFiniteTotal && totalImeis >= totalStock - 0.001) {
        return 0;
      }
      const hasEmptyKey = ciKeys.some((k) => k.trim().toLowerCase() === target);
      if (hasEmptyKey) return 0;
    }
  }

  // 4. Single-color product maps directly to total stockQty
  if (allColors && allColors.length === 1 && hasFiniteTotal) {
    return Math.max(0, Math.round(totalStock * 1000) / 1000);
  }

  return undefined;
}

/**
 * Reconciles missing or zeroed per-color stock entries (such as a skipped first color)
 * using total stockQty and associated per-color IMEI counts without exceeding totalStock
 * or resurrecting sold-out colors.
 */
export function reconcileColorStocksFromMeta(
  colorStocks: Record<string, number> | undefined,
  colors: string[] | undefined,
  totalStockRaw: number,
  colorImeis: Record<string, string[]> | undefined
): Record<string, number> | undefined {
  const totalStock = Number.isFinite(Number(totalStockRaw))
    ? Math.max(0, Math.round(Number(totalStockRaw) * 1000) / 1000)
    : 0;
  const cleanImeis = normalizeColorImeisMap(colorImeis);
  const imeiCountFor = (clr: string): number => {
    if (!cleanImeis) return 0;
    const target = clr.trim().toLowerCase();
    for (const [k, list] of Object.entries(cleanImeis)) {
      if (k.trim().toLowerCase() === target && Array.isArray(list)) {
        return list.filter(Boolean).length;
      }
    }
    return 0;
  };

  // Build ordered unique color list (preserving input order so index-0 color stays first)
  const orderedColors: string[] = [];
  const seenColors = new Set<string>();
  const pushColor = (c: string) => {
    for (const part of splitColorValues(c)) {
      const clean = part.trim();
      if (!clean || isCompositeColorKey(clean)) continue;
      const low = clean.toLowerCase();
      if (seenColors.has(low)) continue;
      seenColors.add(low);
      orderedColors.push(clean);
    }
  };
  (colors || []).forEach(pushColor);
  if (colorStocks) Object.keys(colorStocks).forEach((k) => { if (!isCompositeColorKey(k)) pushColor(k); });
  if (cleanImeis) Object.keys(cleanImeis).forEach((k) => { if (!isCompositeColorKey(k)) pushColor(k); });

  // Case 1: No colorStocks map yet — infer from colorImeis counts if within totalStock
  if (!colorStocks || Object.keys(colorStocks).length === 0) {
    if (cleanImeis && Object.keys(cleanImeis).length > 0) {
      const inferred: Record<string, number> = {};
      let sumInf = 0;
      for (const clr of orderedColors) {
        const cnt = imeiCountFor(clr);
        if (cnt > 0) {
          inferred[clr] = cnt;
          sumInf += cnt;
        }
      }
      if (sumInf > 0 && (totalStock <= 0 || sumInf <= totalStock + 0.001)) {
        return inferred;
      }
    }
    return colorStocks;
  }

  // Never alter counts when total stock is 0 or already fully accounted for
  const baseMap: Record<string, number> = {};
  const keyLookup = new Map<string, string>();
  for (const [k, v] of Object.entries(colorStocks)) {
    const clean = k.trim();
    if (!clean || isCompositeColorKey(clean)) continue;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) continue;
    const low = clean.toLowerCase();
    const rounded = Math.max(0, Math.round(n * 1000) / 1000);
    const existing = keyLookup.get(low);
    if (existing) {
      baseMap[existing] = rounded;
    } else {
      keyLookup.set(low, clean);
      baseMap[clean] = rounded;
    }
  }
  if (Object.keys(baseMap).length === 0) {
    if (cleanImeis && Object.keys(cleanImeis).length > 0) {
      const inferred: Record<string, number> = {};
      let sumInf = 0;
      for (const clr of orderedColors) {
        const cnt = imeiCountFor(clr);
        if (cnt > 0) {
          inferred[clr] = cnt;
          sumInf += cnt;
        }
      }
      if (sumInf > 0 && (totalStock <= 0 || sumInf <= totalStock + 0.001)) {
        return inferred;
      }
    }
    return undefined;
  }
  const knownSum = sumColorStocksMap(baseMap);
  if (totalStock <= 0 || knownSum >= totalStock - 0.001) {
    return baseMap;
  }

  const patched: Record<string, number> = { ...baseMap };
  let remaining = Math.max(0, Math.round((totalStock - knownSum) * 1000) / 1000);
  let changed = false;

  // Step 2a: Restore stale zeroed colors when backed by unsold IMEIs that fit inside remaining stock
  if (cleanImeis) {
    const zeroBacked = Object.keys(patched)
      .filter((k) => (Number(patched[k]) || 0) === 0)
      .map((k) => ({ key: k, count: imeiCountFor(k) }))
      .filter((x) => x.count > 0);
    const zeroSum = zeroBacked.reduce((s, x) => s + x.count, 0);
    if (zeroBacked.length > 0 && zeroSum <= remaining + 0.001) {
      for (const x of zeroBacked) {
        patched[x.key] = x.count;
        remaining = Math.max(0, Math.round((remaining - x.count) * 1000) / 1000);
        changed = true;
      }
    }
  }

  // Step 2b: Fill missing colors whose IMEI counts fit inside remaining stock
  const findExistingKey = (clr: string) => {
    const low = clr.trim().toLowerCase();
    return Object.keys(patched).find((k) => k.trim().toLowerCase() === low);
  };
  let missingColors = orderedColors.filter((c) => !findExistingKey(c));
  if (missingColors.length > 0 && cleanImeis && remaining > 0.001) {
    const missingWithImeis = missingColors
      .map((c) => ({ color: c, count: imeiCountFor(c) }))
      .filter((x) => x.count > 0);
    const missingImeiSum = missingWithImeis.reduce((s, x) => s + x.count, 0);
    if (missingWithImeis.length > 0 && missingImeiSum <= remaining + 0.001) {
      for (const x of missingWithImeis) {
        patched[x.color] = x.count;
        remaining = Math.max(0, Math.round((remaining - x.count) * 1000) / 1000);
        changed = true;
      }
      missingColors = orderedColors.filter((c) => !findExistingKey(c));
    }
  }

  // Step 2c: If exactly one color is still missing, assign the remaining unaccounted quantity
  if (missingColors.length === 1 && remaining >= 0) {
    patched[missingColors[0]] = remaining;
    changed = true;
  }

  if (!changed) return baseMap;

  // Return entries ordered consistently with orderedColors so the first color stays first
  const orderedResult: Record<string, number> = {};
  for (const clr of orderedColors) {
    const k = Object.keys(patched).find((pk) => pk.trim().toLowerCase() === clr.trim().toLowerCase());
    if (k !== undefined && orderedResult[k] === undefined) {
      orderedResult[k] = patched[k];
    }
  }
  for (const [k, v] of Object.entries(patched)) {
    if (orderedResult[k] === undefined) orderedResult[k] = v;
  }
  return orderedResult;
}

export function parseColorStockPairsFromString(
  raw: unknown,
  requireKnownColor = false
): Record<string, number> | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('{') || trimmed.startsWith('[')) return undefined;

  const out: Record<string, number> = {};
  const unitSuffix = '(?:pcs?|pieces?|qty|units?|পিস|টি|টা)?';
  const segments = trimmed.split(/[\n,;|•·]+/).map((s) => s.trim()).filter(Boolean);

  for (const seg of segments) {
    // Strip optional leading list numbering ("1. ", "১) ") and leading label ("Colors: ", "কালার: ")
    const cleanSeg = seg
      .replace(/^[0-9০-৯]+[.)]\s*/, '')
      .replace(/^(?:colors?|colours?|কালারসমূহ|কালার|রঙসমূহ|রঙ|stock|স্টক)\s*[:=\-–—]+\s*/i, '')
      .trim();
    if (!cleanSeg) continue;

    // Pattern A: "Black: 5", "Black - 5 pcs", "Black = 5", "কালো: ৫ পিস"
    let match = cleanSeg.match(
      new RegExp(`^([^:=\\-–—()\\d][^:=\\-–—()]{0,28}?)\\s*[:=\\-–—]+\\s*([0-9০-৯]+(?:\\.[0-9০-৯]+)?)\\s*${unitSuffix}$`, 'i')
    );
    // Pattern B: "Black (5)", "Black (5 pcs)"
    if (!match) {
      match = cleanSeg.match(
        new RegExp(`^([^:=\\-–—()\\d][^:=\\-–—()]{0,28}?)\\s*\\(\\s*([0-9০-৯]+(?:\\.[0-9০-৯]+)?)\\s*${unitSuffix}\\s*\\)$`, 'i')
      );
    }
    // Pattern C: "Black 5 pcs" / "Black 5 পিস" (only when explicit unit suffix is present)
    if (!match) {
      match = cleanSeg.match(
        /^([^:=\-–—()\d][^:=\-–—()]{0,28}?)\s+([0-9০-৯]+(?:\.[0-9০-৯]+)?)\s*(?:pcs?|pieces?|qty|units?|পিস|টি|টা)$/i
      );
    }
    if (!match) continue;

    const rawColor = match[1].replace(/^(?:color|colour|কালার|রঙ)\s*[:=-]?\s*/i, '').trim();
    if (!rawColor || rawColor.length > 28) continue;
    if (/^\d+\s*(?:GB|TB|MB|RAM|ROM)?$/i.test(toAsciiDigits(rawColor))) continue;
    if (requireKnownColor && !isKnownColorToken(rawColor)) continue;
    if (/^(?:ram|rom|storage|qty|quantity|total|price|sku|imei|sn|serial|model|brand|id|sl|no)$/i.test(rawColor)) {
      continue;
    }

    const n = Number(toAsciiDigits(match[2]));
    if (!Number.isFinite(n) || n < 0) continue;
    out[rawColor] = Math.round(n * 1000) / 1000;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

export function extractColorStocksFromRow(row: Record<string, any> | null | undefined): Record<string, number> | undefined {
  if (!row || typeof row !== 'object') return undefined;
  // 1. Direct map columns (JSON object or JSON string)
  const mapKeys = [
    'color_stocks',
    'colorStocks',
    'color_stock',
    'colorStock',
    'colors_stock',
    'colorsStock',
    'variant_stocks',
    'variantStocks',
    'variants_stock',
    'colour_stocks',
    'colourStocks',
    'stock_by_color',
    'stockByColor',
    'stock_by_colour',
    'stockByColour',
    'colour_stock',
    'colourStock',
    'color_stock_map',
    'colorStockMap',
    'colour_stock_map',
    'color_quantities',
    'colorQuantities',
    'color_qty',
    'colorQty',
    'color_counts',
    'colorCounts',
    'color_map',
    'colorMap',
    'color_inventory',
    'colorInventory',
    'stock_details',
    'stockDetails',
    'stock_breakdown',
    'stockBreakdown',
    'variant_quantities',
    'variantQuantities',
  ];
  const candidates: Array<Record<string, number>> = [];
  const countKeys = (m: Record<string, number>) => Object.keys(m).length;
  const sumVals = (m: Record<string, number>) =>
    Object.values(m).reduce((s, v) => s + (Number(v) || 0), 0);

  for (const key of mapKeys) {
    const rawVal = row[key];
    if (!rawVal) continue;
    const parsed = normalizeColorStocksMap(rawVal);
    if (parsed && countKeys(parsed) > 0) {
      candidates.push(parsed);
      continue;
    }
    if (typeof rawVal === 'string') {
      const fromStr = parseColorStockPairsFromString(rawVal, false);
      if (fromStr && countKeys(fromStr) > 0) {
        candidates.push(fromStr);
      }
    }
  }

  // 2. Object arrays or nested maps inside colors / variants / color_variants / options / attributes / meta
  const out: Record<string, number> = {};
  const keyLookup = new Map<string, string>();
  const addQty = (rawColor: unknown, rawQty: unknown) => {
    const color = String(rawColor || '').trim();
    if (!color || isCompositeColorKey(color)) return;
    if (/^\d+\s*(?:GB|TB|MB|RAM|ROM)?$/i.test(toAsciiDigits(color))) return;
    if (rawQty === undefined || rawQty === null || rawQty === '') return;
    const cleanedQtyStr = toAsciiDigits(String(rawQty))
      .replace(/(?:pcs?|pieces?|qty|units?|পিস|টি|টা)\s*$/i, '')
      .trim();
    if (!cleanedQtyStr) return;
    const n = Number(cleanedQtyStr);
    if (!Number.isFinite(n) || n < 0) return;
    const low = color.toLowerCase();
    const existingKey = keyLookup.get(low);
    if (existingKey) {
      out[existingKey] = Math.round((out[existingKey] + n) * 1000) / 1000;
    } else {
      keyLookup.set(low, color);
      out[color] = Math.round(n * 1000) / 1000;
    }
  };
  const addEntry = (entry: any) => {
    if (typeof entry === 'string') {
      const pair = parseColorStockPairsFromString(entry, false);
      if (pair) {
        Object.entries(pair).forEach(([k, v]) => addQty(k, v));
      }
      return;
    }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
    const rawColor =
      entry.color ??
      entry.colour ??
      entry.primary_color ??
      entry.primaryColor ??
      entry.primary_colour ??
      entry.main_color ??
      entry.mainColor ??
      entry.first_color ??
      entry.firstColor ??
      entry.default_color ??
      entry.defaultColor ??
      entry.base_color ??
      entry.baseColor ??
      entry.selected_color ??
      entry.selectedColor ??
      entry.device_color ??
      entry.deviceColor ??
      entry.body_color ??
      entry.bodyColor ??
      entry.product_color ??
      entry.productColor ??
      entry.item_color ??
      entry.itemColor ??
      entry.color_name ??
      entry.colorName ??
      entry.colour_name ??
      entry.variant_color ??
      entry.variantColor ??
      entry.color_label ??
      entry.colour_label ??
      entry.color_value ??
      entry.colorValue ??
      entry.stock_color ??
      entry.stockColor ??
      entry.option_value ??
      entry.optionValue ??
      entry.attribute_value ??
      entry.variant_name ??
      entry.variantName ??
      entry.name ??
      entry.label ??
      entry.title ??
      entry.value ??
      '';
    const rawQty =
      entry.stock ??
      entry.stock_qty ??
      entry.stockQty ??
      entry.current_stock ??
      entry.currentStock ??
      entry.current_qty ??
      entry.remaining_stock ??
      entry.remaining_qty ??
      entry.remaining ??
      entry.qty ??
      entry.quantity ??
      entry.variant_qty ??
      entry.variant_stock ??
      entry.color_qty ??
      entry.color_stock ??
      entry.available_qty ??
      entry.availableQty ??
      entry.in_stock ??
      entry.inStock ??
      entry.on_hand ??
      entry.total_stock ??
      entry.stock_count ??
      entry.initial_stock ??
      entry.opening_stock ??
      entry.purchased_qty ??
      entry.purchase_qty ??
      entry.pcs ??
      entry.pieces ??
      entry.piece ??
      entry.count ??
      entry.balance ??
      entry.amount;
    addQty(rawColor, rawQty);
  };

  for (const arrKey of [
    'primary_color',
    'primaryColor',
    'main_color',
    'mainColor',
    'first_color',
    'firstColor',
    'default_color',
    'defaultColor',
    'base_color',
    'baseColor',
    'selected_color',
    'selectedColor',
    'color_name',
    'colorName',
    'colour_name',
    'colourName',
    'device_color',
    'deviceColor',
    'body_color',
    'bodyColor',
    'product_color',
    'productColor',
    'item_color',
    'itemColor',
    'stock_color',
    'stockColor',
    'color_variant',
    'colorVariant',
    'colors',
    'colours',
    'color',
    'colour',
    'variants',
    'product_variants',
    'color_variants',
    'colorVariants',
    'colour_variants',
    'colourVariants',
    'available_colors',
    'selected_colors',
    'color_options',
    'product_colors',
    'variant_colors',
    'stock_variants',
    'stock_items',
    'stock_entries',
    'color_list',
    'colorList',
    'variant_list',
    'options',
    'attributes',
    'specs',
    'specifications',
    'details',
    'extra',
    'extras',
    'custom_fields',
    'info',
    'properties',
    'meta',
    'metadata',
  ]) {
    let val = row[arrKey];
    if (!val) continue;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        try {
          val = JSON.parse(trimmed);
          if (typeof val === 'string' && (val.trim().startsWith('[') || val.trim().startsWith('{'))) {
            val = JSON.parse(val.trim());
          }
        } catch {
          val = null;
        }
      } else {
        const isColorField = /color|colour/i.test(arrKey);
        const fromStr = parseColorStockPairsFromString(trimmed, !isColorField);
        if (fromStr) {
          Object.entries(fromStr).forEach(([k, v]) => addQty(k, v));
        }
        val = null;
      }
    }
    if (Array.isArray(val)) {
      const prevKeys = Object.keys(out).length;
      val.forEach(addEntry);
      if (Object.keys(out).length > prevKeys) {
        // Keep collecting so richer sibling columns are also inspected
      }
    } else if (val && typeof val === 'object') {
      // Check if meta/details wraps color_stocks OR variant arrays inside
      const valRec = val as Record<string, any>;
      for (const mk of mapKeys) {
        if (valRec[mk]) {
          const inner = normalizeColorStocksMap(valRec[mk]);
          if (inner && countKeys(inner) > 0) {
            candidates.push(inner);
          }
        }
      }
      for (const nestedArrKey of [
        'variants',
        'product_variants',
        'color_variants',
        'colorVariants',
        'colour_variants',
        'colourVariants',
        'stock_variants',
        'stock_items',
        'stock_entries',
        'colors',
        'colours',
        'color_list',
        'colorList',
        'variant_list',
      ]) {
        let nv = valRec[nestedArrKey];
        if (!nv) continue;
        if (typeof nv === 'string') {
          const nt = nv.trim();
          if (nt.startsWith('[') || nt.startsWith('{')) {
            try {
              nv = JSON.parse(nt);
            } catch {
              nv = null;
            }
          } else {
            nv = null;
          }
        }
        if (Array.isArray(nv)) {
          nv.forEach(addEntry);
        } else if (nv && typeof nv === 'object') {
          const nested = normalizeColorStocksMap(nv);
          if (nested && countKeys(nested) > 0) candidates.push(nested);
        }
      }
      if (Object.keys(out).length === 0) {
        const nestedMap = normalizeColorStocksMap(val);
        if (nestedMap && countKeys(nestedMap) > 0) {
          candidates.push(nestedMap);
        }
      }
    }
  }

  // Also check primary/main/first color with matching qty column if present
  const primaryColorPairs: Array<[string[], string[]]> = [
    [
      ['primary_color', 'primaryColor', 'primary_colour'],
      ['primary_color_qty', 'primary_color_stock', 'primaryColorQty', 'primary_qty'],
    ],
    [
      ['main_color', 'mainColor', 'main_colour'],
      ['main_color_qty', 'main_color_stock', 'mainColorQty', 'main_qty'],
    ],
    [
      ['first_color', 'firstColor', 'first_colour'],
      ['first_color_qty', 'first_color_stock', 'firstColorQty', 'first_qty'],
    ],
    [
      ['default_color', 'defaultColor', 'default_colour'],
      ['default_color_qty', 'default_color_stock', 'defaultColorQty'],
    ],
    [
      ['color', 'colour', 'selected_color', 'selectedColor', 'device_color', 'product_color', 'base_color'],
      ['color_qty', 'color_stock', 'colorQty', 'colorStock', 'colour_qty', 'colour_stock', 'first_qty', 'qty_0', 'stock_0'],
    ],
  ];
  for (const [cKeys, qKeys] of primaryColorPairs) {
    const cVal = cKeys.map((k) => row[k]).find((v) => typeof v === 'string' && v.trim());
    const qVal = qKeys.map((k) => row[k]).find((v) => v !== undefined && v !== null && v !== '');
    if (cVal && qVal !== undefined) {
      addQty(cVal, qVal);
    }
  }

  // Also check numbered color/qty columns (0-indexed & 1-indexed: color_0 / color_1 / color0 / color1)
  for (let i = 0; i <= 6; i++) {
    const cVal = row[`color_${i}`] ?? row[`color${i}`] ?? row[`colour_${i}`] ?? row[`colour${i}`];
    const qVal =
      row[`color_${i}_qty`] ??
      row[`color_${i}_stock`] ??
      row[`color${i}_qty`] ??
      row[`color${i}Qty`] ??
      row[`qty_${i}`] ??
      row[`stock_${i}`];
    if (cVal && qVal !== undefined && qVal !== null && qVal !== '') {
      addQty(cVal, qVal);
    }
  }

  if (countKeys(out) > 0) {
    candidates.push(out);
  }

  // 3. Conservative fallback: explicit "Black: 5" / "Blue - 3 pcs" lines inside notes or description
  // Also include in candidate pool so a richer notes breakdown can fill a color missing from color_stocks.
  for (const textKey of ['notes', 'note', 'description', 'remark', 'remarks']) {
    const parsed = parseColorStockPairsFromString(row[textKey], true);
    if (parsed && countKeys(parsed) > 0) {
      candidates.push(parsed);
    }
  }

  if (candidates.length > 0) {
    // Pick the candidate with the most unique color keys (tie-break by highest total qty)
    candidates.sort((a, b) => {
      const diff = countKeys(b) - countKeys(a);
      if (diff !== 0) return diff;
      return sumVals(b) - sumVals(a);
    });
    const best: Record<string, number> = { ...candidates[0] };
    const seen = new Set(Object.keys(best).map((k) => k.trim().toLowerCase()));
    // Merge any disjoint color keys from secondary candidate maps without double-counting duplicates
    for (let i = 1; i < candidates.length; i++) {
      for (const [k, v] of Object.entries(candidates[i])) {
        const clean = k.trim();
        const low = clean.toLowerCase();
        if (!clean || seen.has(low)) continue;
        seen.add(low);
        best[clean] = Math.round((Number(v) || 0) * 1000) / 1000;
      }
    }
    return best;
  }

  return undefined;
}

export function getMergedProductColors(
  product: Pick<Product, 'name' | 'ram' | 'rom' | 'colors' | 'colorStocks' | 'colorImeis'> | null | undefined
): string[] {
  if (!product) return [];
  const parsed = parseProductDisplay(product).colors;
  const seen = new Set(parsed.map((c) => c.trim().toLowerCase()));
  const out = [...parsed];
  const pushKey = (k: string) => {
    for (const part of splitColorValues(k)) {
      const clean = part.trim();
      if (!clean || isCompositeColorKey(clean)) continue;
      const low = clean.toLowerCase();
      if (seen.has(low)) continue;
      seen.add(low);
      out.push(clean);
    }
  };
  if (product.colorStocks && typeof product.colorStocks === 'object') {
    for (const k of Object.keys(product.colorStocks)) pushKey(k);
  }
  if (product.colorImeis && typeof product.colorImeis === 'object') {
    for (const k of Object.keys(product.colorImeis)) pushKey(k);
  }
  return out;
}

export function extractColorFromVariant(variant: string | undefined, knownColors: string[] = []): string {
  const raw = String(variant || '').trim();
  if (!raw) return '';

  // Remove RAM/ROM and embedded IMEI/Serial segments from variant text so only color remains
  const stripped = extractRamRomFromText(raw)
    .cleaned.replace(/\b(?:IMEI|S\/?N|SERIAL(?:\s*NO)?)\s*[:#-]?\s*[A-Za-z0-9\-/]+/gi, '')
    .trim();
  const tokens = stripped
    .split(/[,;|•·/\n&]+|\s+-\s+/)
    .map((t) => t.replace(/^(?:color|colour|কালার|রঙ)\s*[:=-]?\s*/i, '').trim())
    .filter((t) => t && !/^(?:imei|s\/?n|serial)$/i.test(t));

  const knownLower = new Set(knownColors.map((c) => c.trim().toLowerCase()));
  const matched = tokens.filter((t) => isKnownColorToken(t) || knownLower.has(t.toLowerCase()));
  if (matched.length > 0) return matched.join(', ');

  // Fallback: return non-empty leftover tokens that don't look like pure numbers/RAM/ROM
  const fallback = tokens.filter((t) => !/^\d+\s*(?:GB|TB|MB|RAM|ROM)?$/i.test(toAsciiDigits(t)));
  return fallback.join(', ');
}

export function adjustProductColorStocks(
  colorStocks: Record<string, number> | undefined,
  variantOrColor: string | undefined,
  deltaQty: number
): Record<string, number> | undefined {
  if (!colorStocks || !Object.keys(colorStocks).length || !variantOrColor || !deltaQty) {
    return colorStocks;
  }
  const colorKeys = Object.keys(colorStocks);
  const targetColor = extractColorFromVariant(variantOrColor, colorKeys)
    .split(/[,]+/)[0]
    ?.trim()
    .toLowerCase();
  if (!targetColor) return colorStocks;

  const matchedKey = colorKeys.find((k) => k.trim().toLowerCase() === targetColor);
  if (!matchedKey) return colorStocks;

  const nextVal = Math.max(0, Math.round(((Number(colorStocks[matchedKey]) || 0) + deltaQty) * 1000) / 1000);
  return { ...colorStocks, [matchedKey]: nextVal };
}

export function findLinkedProductForItem(
  item: {
    productId?: string | null;
    name?: string;
    productName?: string;
    sku?: string;
    imeiOrSerial?: string;
  },
  products: Product[] = []
): Product | null {
  if (!products.length) return null;
  const pid = String(item.productId || '').trim().toLowerCase();
  if (pid) {
    const byId = products.find((p) => String(p.id || '').trim().toLowerCase() === pid);
    if (byId) return byId;
  }
  const imei = String(item.imeiOrSerial || '').trim().toLowerCase();
  if (imei) {
    const byImei = products.find(
      (p) => String(p.imeiOrSerial || '').trim().toLowerCase() === imei
    );
    if (byImei) return byImei;
  }
  const sku = String(item.sku || '').trim().toLowerCase();
  if (sku) {
    const bySku = products.find((p) => String(p.sku || '').trim().toLowerCase() === sku);
    if (bySku) return bySku;
  }
  const rawName = String(item.name || item.productName || '').trim().toLowerCase();
  if (
    rawName &&
    rawName !== 'item' &&
    rawName !== 'product' &&
    rawName !== 'unnamed product' &&
    rawName !== 'পণ্য'
  ) {
    const byExactName = products.find((p) => String(p.name || '').trim().toLowerCase() === rawName);
    if (byExactName) return byExactName;
    const cleanTarget = parseProductDisplay({
      name: item.name || item.productName || '',
      ram: '',
      rom: '',
      colors: [],
    })
      .displayName.trim()
      .toLowerCase();
    if (cleanTarget) {
      const byCleanName = products.find(
        (p) =>
          parseProductDisplay({ name: p.name, ram: p.ram || '', rom: p.rom || '', colors: p.colors || [] })
            .displayName.trim()
            .toLowerCase() === cleanTarget
      );
      if (byCleanName) return byCleanName;
    }
  }
  return null;
}

export interface InvoiceItemDisplayDetails {
  displayName: string;
  ramLabel: string;
  romLabel: string;
  colorLabel: string;
  extraMeta: string[];
}

export function extractInvoiceItemDetails(
  item: {
    name?: string;
    productName?: string;
    brand?: string;
    model?: string;
    variant?: string;
    color?: string;
    ram?: string;
    rom?: string;
    qty?: number;
    imeiOrSerial?: string;
    sku?: string;
  },
  linkedProduct?: Product | null
): InvoiceItemDisplayDetails {
  const initialName = String(item.name || item.productName || '').trim();
  const brandModelFallback = [
    String(item.brand || linkedProduct?.brand || '').trim(),
    String(item.model || linkedProduct?.model || '').trim(),
  ]
    .filter(Boolean)
    .join(' ')
    .trim();
  const rawName = !isGenericSaleItemName(initialName)
    ? initialName
    : linkedProduct?.name && !isGenericSaleItemName(linkedProduct.name)
    ? String(linkedProduct.name).trim()
    : brandModelFallback || initialName;
  const linkedColors = linkedProduct ? getMergedProductColors(linkedProduct) : [];
  const linkedColorSet = new Set(linkedColors.map((c) => c.trim().toLowerCase()));
  const itemColors = item.color ? splitColorValues(item.color) : [];
  const mergedKnownColors = itemColors.length > 0 ? itemColors : linkedColors;
  const parsedName = parseProductDisplay({
    name: rawName,
    ram: item.ram || linkedProduct?.ram || '',
    rom: item.rom || linkedProduct?.rom || '',
    model: item.model || linkedProduct?.model || '',
    notes: linkedProduct?.notes || '',
    colors: mergedKnownColors,
  });

  const isCatalogDumpForSingleUnit = (candidate: string): boolean => {
    const tokens = splitColorValues(candidate);
    if (tokens.length < 2) return false;
    const isSingleUnit = item.qty === undefined || Number(item.qty) <= 1;
    if (
      linkedColors.length >= 2 &&
      tokens.length >= linkedColors.length &&
      tokens.every((t) => linkedColorSet.has(t.trim().toLowerCase())) &&
      isSingleUnit
    ) {
      return true;
    }
    return false;
  };

  // Also parse variant field for RAM/ROM/color if present (common on sale invoices)
  let ramLabel = parsedName.ramLabel;
  let romLabel = parsedName.romLabel;
  let colorLabel = '';

  // Prefer explicit item.color first when valid (not a multi-color catalog dump)
  if (item.color) {
    const cleaned = splitColorValues(item.color);
    const joined = cleaned.join(', ');
    if (cleaned.length > 0 && !isCatalogDumpForSingleUnit(joined)) {
      colorLabel = joined;
    }
  }

  const variantStr = String(item.variant || '').trim();
  if (variantStr) {
    const variantSpec = extractRamRomFromText(variantStr);
    if (variantSpec.ram && !ramLabel) ramLabel = normalizeMemToken(variantSpec.ram);
    if (variantSpec.rom && !romLabel) romLabel = normalizeMemToken(variantSpec.rom);
    if (!colorLabel) {
      const extracted = extractColorFromVariant(
        variantStr,
        linkedColors.length > 0 ? linkedColors : mergedKnownColors
      );
      if (extracted && !isCatalogDumpForSingleUnit(extracted)) {
        colorLabel = extracted;
      }
    }
  }

  // Exact IMEI/serial lookup against product colorImeis if present
  if (!colorLabel && item.imeiOrSerial && linkedProduct?.colorImeis) {
    const targetImei = String(item.imeiOrSerial).trim().toLowerCase();
    if (targetImei) {
      const matchedKeys: string[] = [];
      for (const [colorName, list] of Object.entries(linkedProduct.colorImeis)) {
        if (
          Array.isArray(list) &&
          list.some((entry) => String(entry || '').trim().toLowerCase() === targetImei)
        ) {
          matchedKeys.push(colorName.trim());
        }
      }
      if (matchedKeys.length === 1 && matchedKeys[0]) {
        colorLabel = matchedKeys[0];
      }
    }
  }

  // If name itself contained a single unambiguous color token, extract it
  if (!colorLabel) {
    const ownColors = parseProductDisplay({
      name: rawName,
      ram: '',
      rom: '',
      colors: [],
    }).colors;
    if (ownColors.length === 1) {
      colorLabel = ownColors[0];
    }
  }

  // Only fall back to the linked product's color when the product has strictly ONE color.
  // Never dump all colors of a multi-color product onto a sales invoice.
  if (!colorLabel && linkedColors.length === 1) {
    colorLabel = linkedColors[0];
  }

  const extraMeta: string[] = [];
  if (item.imeiOrSerial) extraMeta.push(`IMEI/SN: ${item.imeiOrSerial}`);
  if (item.sku) extraMeta.push(`SKU: ${item.sku}`);

  return {
    displayName: parsedName.displayName,
    ramLabel,
    romLabel,
    colorLabel,
    extraMeta,
  };
}

export interface ColorStockEntry {
  color: string;
  qty?: number;
  imeis?: string[];
}

export function getStockItemColorEntries(
  item: Pick<StockPurchaseItem, 'color' | 'colorStocks' | 'colorImeis' | 'qty' | 'productName' | 'ram' | 'rom'>,
  linkedProduct?: Product | null
): ColorStockEntry[] {
  const itemPairs =
    normalizeColorStocksMap(item.colorStocks) ??
    parseColorStockPairsFromString(item.color, false);
  const itemImeisMap = normalizeColorImeisMap(item.colorImeis);
  const prodStocks = normalizeColorStocksMap(linkedProduct?.colorStocks);

  const mergedColors: string[] = [];
  const seen = new Set<string>();
  const addColor = (raw: string) => {
    for (const part of splitColorValues(raw)) {
      // Strip trailing ": 5" / "- 5 pcs" / "(5)" if present when adding display label
      const clean = String(part || '')
        .replace(/^[0-9০-৯]+[.)]\s*/, '')
        .replace(/^(?:colors?|colours?|কালারসমূহ|কালার|রঙসমূহ|রঙ)\s*[:=\-–—]+\s*/i, '')
        .replace(/\s*(?:[:=\-–—]+\s*[0-9০-৯]+.*|\(\s*[0-9০-৯]+.*\))$/, '')
        .trim();
      if (!clean || isCompositeColorKey(clean)) continue;
      const low = clean.toLowerCase();
      if (seen.has(low)) continue;
      seen.add(low);
      mergedColors.push(clean);
    }
  };

  if (itemPairs) {
    Object.keys(itemPairs).forEach((k) => { if (!isCompositeColorKey(k)) addColor(k); });
  }
  if (itemImeisMap) {
    Object.keys(itemImeisMap).forEach((k) => { if (!isCompositeColorKey(k)) addColor(k); });
  }
  if (item.color) {
    splitColorValues(item.color).forEach(addColor);
  }
  if (prodStocks && mergedColors.length === 0) {
    Object.keys(prodStocks).forEach((k) => { if (!isCompositeColorKey(k)) addColor(k); });
  }
  if (mergedColors.length === 0 && linkedProduct) {
    getMergedProductColors(linkedProduct).forEach(addColor);
  }
  if (mergedColors.length === 0 && item.productName) {
    parseProductDisplay({ name: item.productName, ram: '', rom: '', colors: [] }).colors.forEach(addColor);
  }

  const lookupQty = (map: Record<string, number> | undefined, color: string): number | undefined => {
    if (!map) return undefined;
    const target = color.trim().toLowerCase();
    for (const [k, v] of Object.entries(map)) {
      if (k.trim().toLowerCase() === target) {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(0, Math.round(n * 1000) / 1000) : undefined;
      }
    }
    return undefined;
  };
  const lookupImeis = (map: Record<string, string[]> | undefined, color: string): string[] => {
    if (!map) return [];
    const target = color.trim().toLowerCase();
    for (const [k, v] of Object.entries(map)) {
      if (k.trim().toLowerCase() === target && Array.isArray(v)) {
        return v.map((s) => String(s || '').trim()).filter(Boolean);
      }
    }
    return [];
  };

  return mergedColors.map((color) => {
    const qFromItem = lookupQty(itemPairs, color);
    const qFromProd = lookupQty(prodStocks, color);
    const imeisFromItem = lookupImeis(itemImeisMap, color);
    const imeisFromProd = imeisFromItem.length === 0 ? lookupImeis(linkedProduct?.colorImeis, color) : [];
    const colorImeisList = imeisFromItem.length > 0 ? imeisFromItem : imeisFromProd;
    const fallbackSingle =
      qFromItem === undefined &&
      qFromProd === undefined &&
      mergedColors.length === 1 &&
      Number(item.qty) > 0
        ? Math.round(Number(item.qty) * 1000) / 1000
        : undefined;
    return {
      color,
      qty: qFromItem ?? qFromProd ?? (colorImeisList.length > 0 && isMobileProduct(linkedProduct) ? colorImeisList.length : fallbackSingle),
      imeis: colorImeisList.length > 0 ? colorImeisList : undefined,
    };
  });
}

export function getStockInvoiceCornerSkus(
  invoice: Pick<StockInvoice, 'items'>,
  products: Product[] = []
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of invoice.items || []) {
    const linked = it.productId ? products.find((p) => p.id === it.productId) : undefined;
    const raw = String(it.sku || linked?.sku || '').trim();
    if (!raw) continue;
    const key = raw.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(raw);
  }
  return out;
}


