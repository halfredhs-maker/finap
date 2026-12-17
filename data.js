// Care Finances Web/PWA — Data Layer, Salted SHA-256 Hashing, Catalogs & Sample Data
window.CareData = (() => {
  const STORAGE_KEY = 'care_finances_web_v1';

  // --- Safe HTML Escaping ---
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // --- Salted SHA-256 Hashing (Web Crypto API + pure-JS fallback for file://) ---
  function randomSaltHex(bytes = 16) {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function sha256FallbackHex(ascii) {
    const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
    const maxWord = Math.pow(2, 32);
    let result = '';
    const words = [];
    const asciiBitLength = ascii.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while ((ascii.length % 64) - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  async function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(text);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256FallbackHex(unescape(encodeURIComponent(text)));
  }

  async function hashSecret(secret, salt = randomSaltHex()) {
    const digest = await sha256Hex(`${salt}:${secret}`);
    return `${salt}:${digest}`;
  }

  async function verifySecret(secret, storedHash) {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, expected] = storedHash.split(':');
    const actual = await sha256Hex(`${salt}:${secret}`);
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  }

  function generateSixDigitCode() {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(arr[0] % 1000000).padStart(6, '0');
  }

  // --- Formatters (PT-BR / BRL) ---
  const MONTHS = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  function formatBrl(cents, { showSign = false, dropZeroCents = false } = {}) {
    const neg = cents < 0;
    const abs = Math.abs(cents);
    const decimals = dropZeroCents && abs % 100 === 0 ? 0 : 2;
    const num = (abs / 100).toLocaleString('pt-BR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    const prefix = neg ? '-R$ ' : showSign && cents > 0 ? '+R$ ' : 'R$ ';
    return prefix + num;
  }

  function parseBrlToCents(raw) {
    const cleaned = String(raw || '').trim().replace(/R\$/gi, '').replace(/\s/g, '');
    if (!cleaned) return null;
    const norm = cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(',', '.');
    const val = Number(norm);
    if (!Number.isFinite(val) || val < 0) return null;
    return Math.round(val * 100);
  }

  function formatDateBr(y, m, d) {
    return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  }

  function todayMidnight() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function formatRelativeDate(y, m, d) {
    const ref = todayMidnight();
    const cur = new Date(y, m - 1, d);
    const diff = Math.round((ref - cur) / 86400000);
    if (diff === 0) return 'Hoje';
    if (diff === 1) return 'Ontem';
    return `${d} de ${MONTHS_SHORT[m - 1].toLowerCase()}`;
  }

  function formatGroupHeader(y, m, d) {
    const ref = todayMidnight();
    const cur = new Date(y, m - 1, d);
    const diff = Math.round((ref - cur) / 86400000);
    if (diff === 0) return 'HOJE';
    if (diff === 1) return 'ONTEM';
    return `${d} DE ${MONTHS_SHORT[m - 1].toUpperCase()}`;
  }

  function initialsFor(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'CF';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function shiftMonth(ym, delta) {
    const total = ym.year * 12 + (ym.month - 1) + delta;
    const year = Math.floor(total / 12);
    const month = ((total % 12) + 12) % 12 + 1;
    return { year, month };
  }

  // --- 29 Category Icons (clean inline SVG) ---
  const ICONS = [
    { key: 'restaurant', label: 'Alimentação', p: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7' },
    { key: 'bus', label: 'Transporte', p: 'M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3M7 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0' },
    { key: 'home', label: 'Moradia', p: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
    { key: 'clothes', label: 'Roupas', p: 'M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z' },
    { key: 'ticket', label: 'Lazer', p: 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z' },
    { key: 'health', label: 'Saúde', p: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z' },
    { key: 'school', label: 'Educação', p: 'M22 10v6M2 10l10-5 10 5-10 5zM6 12v5c3 3 9 3 12 0v-5' },
    { key: 'bag', label: 'Compras', p: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0' },
    { key: 'bolt', label: 'Internet', p: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z' },
    { key: 'wallet', label: 'Salário', p: 'M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4Z' },
    { key: 'work', label: 'Freelance', p: 'M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16M2 9a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z' },
    { key: 'category', label: 'Outros', p: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 17m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0' },
    { key: 'cart', label: 'Mercado', p: 'M6 6h15l-1.5 9h-12zM6 6 5 3H2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2M18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2' },
    { key: 'car', label: 'Veículo', p: 'M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10l-2-3H6L4 10s-2 .6-2 2v4c0 .6.4 1 1 1h2M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0' },
    { key: 'cafe', label: 'Café', p: 'M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM6 2v3M10 2v3M14 2v3' },
    { key: 'hospital', label: 'Farmácia', p: 'M12 6v12M6 12h12M4 4h16v16H4z' },
    { key: 'book', label: 'Leitura', p: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5z' },
    { key: 'gift', label: 'Presentes', p: 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z' },
    { key: 'pets', label: 'Pets', p: 'M11 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4M17 6a2 2 0 1 0 0 4 2 2 0 1 0 0-4M6 7a2 2 0 1 0 0 4 2 2 0 1 0 0-4M9 14c-2.5 0-4 2-4 4s1.5 3 4 3h6c2.5 0 4-1 4-3s-1.5-4-4-4c-1.5 0-2-2-3-2s-1.5 2-3 2z' },
    { key: 'fitness', label: 'Academia', p: 'M6 5v14M18 5v14M2 9v6M22 9v6M6 12h12' },
    { key: 'music', label: 'Música', p: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0' },
    { key: 'games', label: 'Jogos', p: 'M6 12h4M8 10v4M15 13h.01M18 11h.01M4 7h16a2 2 0 0 1 2 2v6a4 4 0 0 1-4 4l-3-2H9l-3 2a4 4 0 0 1-4-4V9a2 2 0 0 1 2-2z' },
    { key: 'flight', label: 'Viagens', p: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z' },
    { key: 'phone', label: 'Celular', p: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01' },
    { key: 'receipt', label: 'Contas', p: 'M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1ZM8 7h8M8 11h8M8 15h5' },
    { key: 'card', label: 'Cartão', p: 'M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20' },
    { key: 'bank', label: 'Banco', p: 'M3 10h18M5 6l7-3 7 3M4 10v8M10 10v8M14 10v8M20 10v8M2 18h20' },
    { key: 'savings', label: 'Poupança', p: 'M19 11c0-3.87-3.13-7-7-7s-7 3.13-7 7c0 2.38 1.19 4.47 3 5.74V19a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26c1.81-1.27 3-3.36 3-5.74zM9 11h6' },
    { key: 'tools', label: 'Serviços', p: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z' }
  ];

  // 14 preset colors
  const PRESET_COLORS = [
    '#E55353', '#F08C34', '#2855C7', '#8B5CF6', '#EC4899', '#16A34A', '#0EA5E9',
    '#EAB308', '#14B8A6', '#6366F1', '#D97706', '#EF4444', '#84CC16', '#64748B'
  ];

  function renderIconSvg(key, size = 18, color = 'currentColor') {
    const found = ICONS.find((i) => i.key === key) || ICONS[11];
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${esc(color)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${found.p}"/></svg>`;
  }

  function defaultCategories() {
    return [
      { id: 1, name: 'Comida', type: 'EXPENSE', iconKey: 'restaurant', color: '#E55353' },
      { id: 2, name: 'Transporte', type: 'EXPENSE', iconKey: 'bus', color: '#F08C34' },
      { id: 3, name: 'Moradia', type: 'EXPENSE', iconKey: 'home', color: '#8B5CF6' },
      { id: 4, name: 'Roupas', type: 'EXPENSE', iconKey: 'clothes', color: '#0EA5E9' },
      { id: 5, name: 'Lazer', type: 'EXPENSE', iconKey: 'ticket', color: '#EC4899' },
      { id: 6, name: 'Saúde', type: 'EXPENSE', iconKey: 'health', color: '#14B8A6' },
      { id: 7, name: 'Educação', type: 'EXPENSE', iconKey: 'school', color: '#6366F1' },
      { id: 8, name: 'Compras', type: 'EXPENSE', iconKey: 'bag', color: '#D97706' },
      { id: 9, name: 'Internet', type: 'EXPENSE', iconKey: 'bolt', color: '#2855C7' },
      { id: 10, name: 'Salário', type: 'INCOME', iconKey: 'wallet', color: '#16A34A' },
      { id: 11, name: 'Freelance', type: 'INCOME', iconKey: 'work', color: '#22C55E' },
      { id: 12, name: 'Outros', type: 'BOTH', iconKey: 'category', color: '#64748B' }
    ];
  }

  function defaultLimits() {
    return [
      { categoryId: 1, limitCents: 120000 },
      { categoryId: 9, limitCents: 13000 },
      { categoryId: 5, limitCents: 30000 },
      { categoryId: 4, limitCents: 40000 },
      { categoryId: 2, limitCents: 40000 }
    ];
  }

  function defaultTransactions() {
    let id = 1;
    const tx = (type, amountCents, categoryId, note, year, month, day, isPending = false, isRecurring = false) => ({
      id: id++, type, amountCents, categoryId, note, year, month, day, isPending, isRecurring
    });
    return [
      // Dezembro 2026: Ganhos 5.600, Despesas 3.089, Saldo 2.511, A receber 3.000, A pagar 1.576, Saldo previsto 3.935
      tx('EXPENSE', 130000, 2, 'Aluguel veículo viagem', 2026, 12, 24, true),
      tx('INCOME', 300000, 11, 'Platecon', 2026, 12, 10, true),
      tx('EXPENSE', 1220, 2, 'Transporte urbano', 2026, 12, 10, false),
      tx('EXPENSE', 3600, 1, 'Jantar com amigos', 2026, 12, 10, true),
      tx('INCOME', 560000, 10, 'Salário mensal', 2026, 12, 9, false, true),
      tx('EXPENSE', 17000, 1, 'Padaria e feira', 2026, 12, 8, false),
      tx('EXPENSE', 36000, 4, 'Camisa e calça', 2026, 12, 7, false),
      tx('EXPENSE', 6000, 2, 'Combustível', 2026, 12, 6, false),
      tx('EXPENSE', 18000, 5, 'Show', 2026, 12, 6, false),
      tx('EXPENSE', 120000, 3, 'Aluguel', 2026, 12, 6, false, true),
      tx('EXPENSE', 15000, 6, 'Farmácia', 2026, 12, 5, false),
      tx('EXPENSE', 24000, 2, 'Viagem curta', 2026, 12, 5, true),
      tx('EXPENSE', 24500, 1, 'Almoços da semana', 2026, 12, 5, false),
      tx('EXPENSE', 8990, 5, 'Cinema', 2026, 12, 4, false),
      tx('EXPENSE', 32700, 1, 'Mercado do mês', 2026, 12, 3, false),
      tx('EXPENSE', 29490, 1, 'Supermercado semanal', 2026, 12, 2, false),
      // Nov 2026
      tx('INCOME', 560000, 10, 'Salário mensal', 2026, 11, 5, false, true),
      tx('EXPENSE', 120000, 3, 'Aluguel', 2026, 11, 6, false, true),
      tx('EXPENSE', 89500, 1, 'Supermercado e restaurantes', 2026, 11, 14),
      tx('EXPENSE', 21000, 2, 'Combustível e metrô', 2026, 11, 18),
      tx('EXPENSE', 13000, 9, 'Internet fibra', 2026, 11, 20, false, true),
      tx('EXPENSE', 19500, 5, 'Passeio de fim de semana', 2026, 11, 24),
      // Out 2026
      tx('INCOME', 560000, 10, 'Salário mensal', 2026, 10, 5, false, true),
      tx('INCOME', 85000, 11, 'Consultoria UI', 2026, 10, 19),
      tx('EXPENSE', 120000, 3, 'Aluguel', 2026, 10, 6, false, true),
      tx('EXPENSE', 94000, 1, 'Mercado mensal', 2026, 10, 12),
      tx('EXPENSE', 42000, 7, 'Curso online', 2026, 10, 15),
      tx('EXPENSE', 28000, 8, 'Itens para casa', 2026, 10, 22),
      tx('EXPENSE', 13000, 9, 'Internet fibra', 2026, 10, 20, false, true),
      // Set 2026
      tx('INCOME', 560000, 10, 'Salário mensal', 2026, 9, 5, false, true),
      tx('EXPENSE', 120000, 3, 'Aluguel', 2026, 9, 6, false, true),
      tx('EXPENSE', 84000, 1, 'Alimentação do mês', 2026, 9, 11),
      tx('EXPENSE', 31000, 4, 'Tênis esportivo', 2026, 9, 17),
      tx('EXPENSE', 13000, 9, 'Internet fibra', 2026, 9, 20, false, true),
      tx('EXPENSE', 18500, 6, 'Consulta e exames', 2026, 9, 23),
      // Ago 2026
      tx('INCOME', 560000, 10, 'Salário mensal', 2026, 8, 5, false, true),
      tx('INCOME', 45000, 11, 'Landing page', 2026, 8, 16),
      tx('EXPENSE', 120000, 3, 'Aluguel', 2026, 8, 6, false, true),
      tx('EXPENSE', 91000, 1, 'Mercado e feiras', 2026, 8, 14),
      tx('EXPENSE', 26000, 2, 'Transporte e revisões', 2026, 8, 19),
      tx('EXPENSE', 13000, 9, 'Internet fibra', 2026, 8, 20, false, true),
      tx('EXPENSE', 22000, 5, 'Teatro e jantar', 2026, 8, 27),
      // Jul 2026
      tx('INCOME', 560000, 10, 'Salário mensal', 2026, 7, 5, false, true),
      tx('EXPENSE', 120000, 3, 'Aluguel', 2026, 7, 6, false, true),
      tx('EXPENSE', 82000, 1, 'Supermercado', 2026, 7, 13),
      tx('EXPENSE', 24000, 5, 'Viagem de férias', 2026, 7, 18),
      tx('EXPENSE', 13000, 9, 'Internet fibra', 2026, 7, 20, false, true),
      tx('EXPENSE', 16000, 2, 'Combustível', 2026, 7, 24)
    ];
  }

  async function buildDefaultStore(isLoggedIn = false) {
    return {
      user: {
        name: 'Laura Silva',
        email: 'joao.silva@email.com',
        passwordHash: await hashSecret('123456'),
        photoDataUrl: null,
        isLoggedIn
      },
      categories: defaultCategories(),
      transactions: defaultTransactions(),
      limits: defaultLimits(),
      nextCategoryId: 13,
      nextTransactionId: 100
    };
  }

  function buildEmptyStore() {
    return {
      user: {
        id: null,
        name: '',
        email: '',
        photoPath: null,
        photoDataUrl: null,
        isLoggedIn: false
      },
      categories: [],
      transactions: [],
      limits: [],
      notifications: []
    };
  }

  async function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.user && Array.isArray(parsed.categories)) {
          return {
            user: {
              id: parsed.user.id || null,
              name: parsed.user.name || '',
              email: parsed.user.email || '',
              photoPath: parsed.user.photoPath || null,
              photoDataUrl: parsed.user.photoDataUrl || null,
              isLoggedIn: Boolean(parsed.user.isLoggedIn)
            },
            categories: Array.isArray(parsed.categories) ? parsed.categories : [],
            transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
            limits: Array.isArray(parsed.limits) ? parsed.limits : [],
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : []
          };
        }
      }
    } catch (_) {}
    const fresh = buildEmptyStore();
    saveStore(fresh);
    return fresh;
  }

  function saveStore(store) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }

  // --- Unified Financial & Credit Engine (V1.1) ---
  function ymIndex(y, m) {
    return Number(y) * 12 + (Number(m) - 1);
  }

  function isCreditPaymentCategory(cat) {
    return Boolean(cat && (cat.systemCode === 'CREDIT_PAYMENT' || (cat.isSystem && cat.systemCode)));
  }

  function getCreditPaymentCategory(categories) {
    return (categories || []).find((c) => c.systemCode === 'CREDIT_PAYMENT') || null;
  }

  function formatInstallmentTag(tx) {
    if (!tx || !tx.installmentNumber || !tx.totalInstallments || tx.totalInstallments <= 1) return '';
    return `Parcela ${String(tx.installmentNumber).padStart(2, '0')}/${String(tx.totalInstallments).padStart(2, '0')}`;
  }

  function computeFinancialSnapshot(transactions, categories, ym) {
    const txs = transactions || [];
    const creditCat = getCreditPaymentCategory(categories);
    const creditCatId = creditCat ? creditCat.id : null;
    const targetIdx = ymIndex(ym.year, ym.month);

    let creditPrevCredits = 0;
    let creditPrevPaid = 0;
    let creditMonthNew = 0;
    let creditMonthPaid = 0;
    let creditFutureInstallments = 0;

    const monthTxs = [];

    for (const t of txs) {
      const idx = ymIndex(t.year, t.month);
      const isCreditTx = Boolean(t.isCredit);
      const isCreditPayTx = Boolean(creditCatId && t.categoryId === creditCatId && !isCreditTx && !t.isPending);

      if (isCreditTx) {
        if (idx < targetIdx) creditPrevCredits += t.amountCents;
        else if (idx === targetIdx) creditMonthNew += t.amountCents;
        else creditFutureInstallments += t.amountCents;
      } else if (isCreditPayTx) {
        if (idx < targetIdx) creditPrevPaid += t.amountCents;
        else if (idx === targetIdx) creditMonthPaid += t.amountCents;
      }

      if (idx === targetIdx) {
        monthTxs.push(t);
      }
    }

    const creditPreviousBalance = Math.max(0, creditPrevCredits - creditPrevPaid);
    const creditDebt = Math.max(0, (creditPrevCredits + creditMonthNew) - (creditPrevPaid + creditMonthPaid));
    const creditTotalCommitments = creditDebt + creditFutureInstallments;

    const realizedIncome = monthTxs
      .filter((t) => t.type === 'INCOME' && !t.isPending)
      .reduce((s, t) => s + t.amountCents, 0);

    // Cash outflow of the month: realized non-credit expenses (includes confirmed CREDIT_PAYMENT)
    const realizedExpense = monthTxs
      .filter((t) => t.type === 'EXPENSE' && !t.isPending && !t.isCredit)
      .reduce((s, t) => s + t.amountCents, 0);

    const balance = realizedIncome - realizedExpense;

    const pendingReceivable = monthTxs
      .filter((t) => t.type === 'INCOME' && t.isPending)
      .reduce((s, t) => s + t.amountCents, 0);

    const normalPendingPayable = monthTxs
      .filter((t) => t.type === 'EXPENSE' && t.isPending && !t.isCredit && t.categoryId !== creditCatId)
      .reduce((s, t) => s + t.amountCents, 0);

    // A pagar = normal pending expenses of the month + accumulated credit debt up to selected month
    const pendingPayable = normalPendingPayable + creditDebt;
    const projectedBalance = balance + pendingReceivable - pendingPayable;
    const savingsPercent = realizedIncome > 0 ? Math.round((balance / realizedIncome) * 100) : 0;

    // Consumption by original category (realized normal expenses + credit purchases of the month; excludes CREDIT_PAYMENT)
    const consumptionByCat = new Map();
    for (const t of monthTxs) {
      if (t.type !== 'EXPENSE' || t.isPending) continue;
      if (creditCatId && t.categoryId === creditCatId) continue;
      const cur = consumptionByCat.get(t.categoryId) || { paidCents: 0, creditCents: 0, totalCents: 0 };
      if (t.isCredit) cur.creditCents += t.amountCents;
      else cur.paidCents += t.amountCents;
      cur.totalCents += t.amountCents;
      consumptionByCat.set(t.categoryId, cur);
    }

    let totalConsumption = 0;
    let totalMonthPaidNormal = 0;
    consumptionByCat.forEach((v) => {
      totalConsumption += v.totalCents;
      totalMonthPaidNormal += v.paidCents;
    });

    return {
      monthTxs,
      creditCatId,
      realizedIncome,
      realizedExpense,
      balance,
      pendingReceivable,
      normalPendingPayable,
      pendingPayable,
      projectedBalance,
      savingsPercent,
      creditPreviousBalance,
      creditMonthNew,
      creditMonthPaid,
      creditDebt,
      creditFutureInstallments,
      creditTotalCommitments,
      consumptionByCat,
      totalConsumption,
      totalMonthPaidNormal
    };
  }

  function computeMonthSummary(transactions, ym, categories = []) {
    return computeFinancialSnapshot(transactions, categories, ym);
  }

  function computeCreditStatement(transactions, categories, upToYm, monthsCount = 6) {
    const rows = [];
    for (let offset = -(monthsCount - 1); offset <= 0; offset++) {
      const ym = shiftMonth(upToYm, offset);
      const snap = computeFinancialSnapshot(transactions, categories, ym);
      rows.push({
        ym,
        prevDebt: snap.creditPreviousBalance,
        newCredit: snap.creditMonthNew,
        paid: snap.creditMonthPaid,
        endDebt: snap.creditDebt
      });
    }
    return rows;
  }

  function computeFutureInstallmentsByMonth(transactions, ym) {
    const targetIdx = ymIndex(ym.year, ym.month);
    const map = new Map();
    for (const t of transactions || []) {
      if (!t.isCredit) continue;
      const idx = ymIndex(t.year, t.month);
      if (idx <= targetIdx) continue;
      const key = `${t.year}-${String(t.month).padStart(2, '0')}`;
      if (!map.has(key)) {
        map.set(key, { key, ym: { year: t.year, month: t.month }, totalCents: 0, items: [] });
      }
      const g = map.get(key);
      g.totalCents += t.amountCents;
      g.items.push(t);
    }
    return Array.from(map.values()).sort((a, b) => ymIndex(a.ym.year, a.ym.month) - ymIndex(b.ym.year, b.ym.month));
  }

  function isFutureCredit(tx, refYm) {
    if (!tx || !tx.isCredit) return false;
    const ref = refYm || { year: new Date().getFullYear(), month: new Date().getMonth() + 1 };
    return ymIndex(tx.year, tx.month) > ymIndex(ref.year, ref.month);
  }

  function generateUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  return {
    esc,
    hashSecret,
    verifySecret,
    generateSixDigitCode,
    generateUuid,
    MONTHS,
    MONTHS_SHORT,
    ICONS,
    PRESET_COLORS,
    renderIconSvg,
    formatBrl,
    parseBrlToCents,
    formatDateBr,
    formatRelativeDate,
    formatGroupHeader,
    initialsFor,
    shiftMonth,
    ymIndex,
    isCreditPaymentCategory,
    getCreditPaymentCategory,
    formatInstallmentTag,
    isFutureCredit,
    buildDefaultStore,
    loadStore,
    saveStore,
    computeFinancialSnapshot,
    computeMonthSummary,
    computeCreditStatement,
    computeFutureInstallmentsByMonth
  };
})();
