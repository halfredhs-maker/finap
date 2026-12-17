// Care Finances — Full Layout WebPC Renderer & Controllers (9 PDF Screens)
window.CareWebPC = (() => {
  const wpState = {
    // Page 2: Transactions table filters, sort & pagination
    txFilterOpen: true,
    txDate: '',
    txType: 'ALL',
    txStatus: 'ALL',
    txCategoryId: 'ALL',
    txNote: '',
    txAmount: '',
    txSortDir: 'desc', // 'desc' | 'asc'
    txPage: 1,
    txPageSize: 10,

    // Page 4: Calendar state
    calView: 'month', // 'month' | 'week' | 'day' | 'list'
    calSelectedDay: new Date().getDate(),

    // Page 5 & 6: Categories table & form state
    catSearch: '',
    catTypeFilter: 'ALL',
    catSortCol: 'sortOrder', // 'sortOrder' | 'type' | 'name'
    catSortDir: 'asc',
    catPage: 1,
    catPageSize: 10,
    editCatId: null,
    catForm: {
      name: '',
      type: 'EXPENSE',
      iconKey: 'restaurant',
      color: '#E55353',
      description: '',
      isActive: true,
      error: '',
      saving: false
    },

    // Notifications, Sticky Notes, Tasks & Reminders Drawer state
    notifTab: 'ALL', // 'ALL' | 'OPEN' | 'ALERTS' | 'NOTES' | 'DONE'
    notifSearch: '',
    notifComposerOpen: false,
    notifEditId: null,
    notifForm: {
      kind: 'NOTE',
      title: '',
      content: '',
      color: 'yellow',
      dueDate: '',
      saving: false,
      error: ''
    }
  };

  const NOTE_COLORS = [
    { key: 'yellow', label: 'Amarelo', dot: '#EAB308' },
    { key: 'pink', label: 'Rosa', dot: '#EC4899' },
    { key: 'green', label: 'Verde', dot: '#22C55E' },
    { key: 'blue', label: 'Azul', dot: '#3B82F6' },
    { key: 'purple', label: 'Roxo', dot: '#A855F7' },
    { key: 'orange', label: 'Laranja', dot: '#F97316' },
    { key: 'red', label: 'Vermelho', dot: '#EF4444' }
  ];

  const ALERT_KINDS = new Set(['PAYMENT_OVERDUE', 'PAYMENT_DUE', 'LIMIT_WARNING', 'LIMIT_EXCEEDED']);

  // --- SVG Icons for WebPC Chrome ---
  const I = {
    plus: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
    home: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`,
    tx: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h6M7 17h4"/></svg>`,
    cal: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
    rep: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>`,
    lim: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
    cat: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5"/></svg>`,
    user: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    install: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`,
    bell: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    edit: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    trash: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`,
    left: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>`,
    right: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>`,
    filter: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>`,
    download: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>`,
    print: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    camera: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
    save: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>`,
    eye: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`
  };

  // --- Utilities ---
  function dateKey(t) {
    return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportTransactionsCsv(ctx, list, filename = 'care-finances-transacoes.csv') {
    const { D, catById } = ctx;
    const header = ['Data', 'Tipo', 'Status', 'Crédito', 'Parcela', 'Categoria', 'Nota', 'Valor (R$)'];
    const rows = list.map((t) => {
      const cat = catById(t.categoryId);
      const val = ((t.type === 'EXPENSE' ? -t.amountCents : t.amountCents) / 100).toFixed(2).replace('.', ',');
      const statusLabel = t.isCredit
        ? (D.isFutureCredit(t) ? 'Crédito futuro' : 'Crédito')
        : (t.isPending ? 'Pendente' : 'Realizado');
      return [
        D.formatDateBr(t.year, t.month, t.day),
        t.type === 'INCOME' ? 'Receita' : 'Despesa',
        statusLabel,
        t.isCredit ? 'Sim' : 'Não',
        D.formatInstallmentTag(t) || '',
        cat.name,
        t.note || '',
        val
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';');
    });
    downloadFile(filename, '\uFEFF' + [header.join(';'), ...rows].join('\r\n'), 'text/csv;charset=utf-8');
    ctx.showToast(`CSV exportado (${list.length} registros).`);
  }

  function exportTransactionsJson(ctx, list, filename = 'care-finances-transacoes.json') {
    const { D, catById } = ctx;
    const payload = list.map((t) => ({
      id: t.id,
      data: D.formatDateBr(t.year, t.month, t.day),
      tipo: t.type,
      status: t.isCredit ? (D.isFutureCredit(t) ? 'CREDITO_FUTURO' : 'CREDITO') : (t.isPending ? 'PENDENTE' : 'REALIZADO'),
      is_credit: Boolean(t.isCredit),
      parcela: D.formatInstallmentTag(t) || null,
      categoria: catById(t.categoryId).name,
      nota: t.note || '',
      valor_centavos: t.amountCents,
      recorrente: Boolean(t.isRecurring)
    }));
    downloadFile(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    ctx.showToast(`JSON exportado (${list.length} registros).`);
  }

  function computeAlerts(ctx) {
    const { D, store, ui, catById } = ctx;
    const sum = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const alerts = [];
    const pendingCount = sum.monthTxs.filter((t) => t.isPending).length;
    if (pendingCount > 0 || sum.creditDebt > 0) {
      alerts.push({
        kind: 'pending',
        title: `${pendingCount} lançamento(s) pendente(s) em ${D.MONTHS[ui.selectedMonth.month - 1]}`,
        detail: `A receber: ${D.formatBrl(sum.pendingReceivable)} · A pagar: ${D.formatBrl(sum.pendingPayable)}`
      });
    }
    store.limits.forEach((l) => {
      const cat = catById(l.categoryId);
      const isCreditCat = D.isCreditPaymentCategory(cat);
      const spent = isCreditCat ? sum.creditDebt : (sum.consumptionByCat.get(l.categoryId)?.totalCents || 0);
      const pct = l.limitCents > 0 ? Math.round((spent / l.limitCents) * 100) : 0;
      if (pct >= 80) {
        alerts.push({
          kind: pct >= 100 ? 'danger' : 'warn',
          title: `Limite de ${cat.name} em ${pct}%`,
          detail: `${D.formatBrl(spent)} de ${D.formatBrl(l.limitCents)}`
        });
      }
    });
    return alerts;
  }

  function buildMonthOptions(selectedMonth, D) {
    const opts = [];
    for (let delta = -6; delta <= 6; delta++) {
      const ym = D.shiftMonth(selectedMonth, delta);
      const val = `${ym.year}-${String(ym.month).padStart(2, '0')}`;
      const lbl = `${D.MONTHS[ym.month - 1]} ${ym.year}`;
      opts.push(`<option value="${val}" ${delta === 0 ? 'selected' : ''}>${lbl}</option>`);
    }
    return opts.join('');
  }

  // --- Shared SVG Charts (Page 1 & Page 9) ---
  function renderSixMonthBarsSvg(ctx, { compact = false } = {}) {
    const { D, store, ui } = ctx;
    const series = [];
    for (let offset = -5; offset <= 0; offset++) {
      const ym = D.shiftMonth(ui.selectedMonth, offset);
      const s = D.computeFinancialSnapshot(store.transactions, store.categories, ym);
      series.push({ ym, income: s.realizedIncome, expense: s.realizedExpense });
    }
    const maxCentsRaw = Math.max(0, ...series.map((p) => Math.max(p.income, p.expense)));
    const stepR = maxCentsRaw <= 200000 ? 500 : maxCentsRaw <= 400000 ? 1000 : 1875;
    const maxR = Math.max(stepR * 4, Math.ceil((maxCentsRaw / 100) / stepR) * stepR);
    const maxC = maxR * 100;

    const svgW = compact ? 250 : 420;
    const svgH = compact ? 132 : 186;
    const padL = compact ? 34 : 42;
    const padB = 24;
    const padT = 10;
    const plotW = svgW - padL - 8;
    const plotH = svgH - padB - padT;
    const colW = plotW / series.length;
    const barW = Math.min(compact ? 11 : 18, colW * 0.34);

    return `
      <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%;height:auto;display:block">
        ${[0, 1, 2, 3, 4].map((i) => {
          const y = padT + plotH * (1 - i / 4);
          const v = Math.round((maxR * i) / 4);
          return `
            <line x1="${padL}" y1="${y}" x2="${svgW - 4}" y2="${y}" stroke="#E6ECF5" stroke-width="1"/>
            <text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="${compact ? 8 : 9.5}" fill="#64748B">${v}</text>
          `;
        }).join('')}
        ${series.map((p, idx) => {
          const cx = padL + idx * colW + colW / 2;
          const incH = Math.max(0, (p.income / maxC) * plotH);
          const expH = Math.max(0, (p.expense / maxC) * plotH);
          return `
            <rect x="${cx - barW - 2}" y="${padT + plotH - incH}" width="${barW}" height="${incH}" rx="4" fill="#16A34A"/>
            <rect x="${cx + 2}" y="${padT + plotH - expH}" width="${barW}" height="${expH}" rx="4" fill="#E04848"/>
            <text x="${cx}" y="${svgH - 6}" text-anchor="middle" font-size="${compact ? 8.5 : 10}" fill="#475569" font-weight="600">${D.MONTHS_SHORT[p.ym.month - 1]}</text>
          `;
        }).join('')}
      </svg>
      <div style="display:flex;justify-content:center;gap:18px;font-size:12px;color:#475569;margin-top:6px">
        <span style="display:inline-flex;align-items:center;gap:6px"><span style="width:9px;height:9px;border-radius:50%;background:#16A34A"></span>Receitas</span>
        <span style="display:inline-flex;align-items:center;gap:6px"><span style="width:9px;height:9px;border-radius:50%;background:#E04848"></span>Despesas</span>
      </div>
    `;
  }

  function renderCategoryDonutBlock(ctx, { compact = false } = {}) {
    const { D, store, ui, esc, catById } = ctx;
    const sum = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const slices = Array.from(sum.consumptionByCat.entries())
      .map(([catId, c]) => ({
        cat: catById(catId),
        amountCents: c.totalCents,
        paidCents: c.paidCents,
        creditCents: c.creditCents
      }))
      .sort((a, b) => b.amountCents - a.amountCents);

    const total = sum.totalConsumption;
    const size = compact ? 108 : 158;
    const r = compact ? 38 : 54;
    const sw = compact ? 16 : 22;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    if (!slices.length) {
      return `<div class="text-sec" style="font-size:13px;padding:18px 0;text-align:center">Nenhuma despesa registrada neste mês.</div>`;
    }

    const shownSlices = compact ? slices.slice(0, 5) : slices.slice(0, 7);
    return `
      <div style="display:flex;align-items:center;gap:${compact ? 12 : 20}px;flex-wrap:wrap">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0">
          ${slices.map((s) => {
            const frac = total > 0 ? s.amountCents / total : 0;
            const dash = frac * circ;
            const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${esc(s.cat.color)}" stroke-width="${sw}"
              stroke-dasharray="${dash} ${circ - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
            offset += dash;
            return el;
          }).join('')}
          <text x="${size / 2}" y="${size / 2 - 4}" text-anchor="middle" font-size="${compact ? 8 : 9.5}" font-weight="700" fill="#64748B">CONSUMO</text>
          <text x="${size / 2}" y="${size / 2 + (compact ? 10 : 14)}" text-anchor="middle" font-size="${compact ? 11 : 14}" font-weight="800" fill="#162033">${esc(D.formatBrl(total, { dropZeroCents: true }))}</text>
        </svg>
        <div style="flex:1;min-width:${compact ? 110 : 170}px;display:flex;flex-direction:column;gap:${compact ? 5 : 8}px">
          ${shownSlices.map((s) => {
            const pct = total > 0 ? Math.round((s.amountCents / total) * 100) : 0;
            return `
              <div style="display:flex;align-items:center;gap:8px;font-size:${compact ? 11.5 : 13}px">
                <span style="width:9px;height:9px;border-radius:50%;background:${esc(s.cat.color)};flex-shrink:0"></span>
                <span style="font-weight:700;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.cat.name)}${!compact && s.creditCents > 0 ? ` <span style="font-size:10.5px;color:#1D4ED8;font-weight:600">(💳 ${esc(D.formatBrl(s.creditCents, { dropZeroCents: true }))})</span>` : ''}</span>
                <span style="color:#64748B;min-width:28px;text-align:right">${pct}%</span>
                ${compact ? '' : `<span style="font-weight:700;min-width:78px;text-align:right">${esc(D.formatBrl(s.amountCents))}</span>`}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // --- Sidebar + Topbar Shell ---
  function renderSidebar(ctx) {
    const { ui, logoHtml } = ctx;
    const r = ui.route;
    const navMain = [
      ['home', 'Início', I.home],
      ['transactions', 'Transações', I.tx],
      ['calendar', 'Calendário', I.cal],
      ['reports', 'Relatórios', I.rep]
    ];
    const navSec = [
      ['limits', 'Limites de despesas', I.lim],
      ['categories', 'Categorias', I.cat],
      ['edit_profile', 'Editar meus dados', I.user],
      ['install', 'Instalar o app', I.install]
    ];
    const isCatRoute = r === 'categories' || r === 'new_category' || r === 'edit_category';
    return `
      <aside class="wp-sidebar" aria-label="Menu WebPC">
        <div class="wp-brand-pill">${logoHtml(18)}</div>
        <button type="button" class="wp-add-btn" id="wp-open-add-tx">${I.plus}<span>Adicionar</span></button>
        <div class="wp-nav-group">
          ${navMain.map(([key, lbl, icon]) => `
            <button type="button" class="wp-nav-item ${r === key ? 'active' : ''}" data-wp-nav="${key}">${icon}<span>${lbl}</span></button>
          `).join('')}
        </div>
        <div class="wp-nav-divider"></div>
        <div class="wp-nav-group">
          ${navSec.map(([key, lbl, icon]) => {
            const active = key === 'categories' ? isCatRoute : r === key;
            return `<button type="button" class="wp-nav-item ${active ? 'active' : ''}" data-wp-nav="${key}">${icon}<span>${lbl}</span></button>`;
          }).join('')}
        </div>
        <div class="wp-sidebar-footer">
          <button type="button" class="wp-profile-foot-btn ${r === 'profile' ? 'active' : ''}" data-wp-nav="profile">${I.user}<span>Perfil</span></button>
        </div>
      </aside>
    `;
  }

  function renderTopbarRight(ctx) {
    const { store, esc, avatarHtml } = ctx;
    const openCount = (store.notifications || []).filter((n) => n.status === 'OPEN').length;
    const firstName = String(store.user.name || 'Usuário').trim().split(/\s+/)[0];
    return `
      <div class="wp-topbar-right">
        <button type="button" class="wp-bell-btn" id="wp-bell-btn" aria-label="Notificações e Notas (${openCount} abertas)">
          ${I.bell}
          ${openCount > 0 ? `<span class="wp-bell-count">${openCount > 99 ? '99+' : openCount}</span>` : ''}
        </button>
        <button type="button" class="wp-user-btn" data-wp-nav="profile">
          <span>${esc(firstName)}</span>
          ${avatarHtml(32)}
        </button>
      </div>
    `;
  }

  function renderStandardTopbar(ctx, iconHtml, title, subtitle = '') {
    const { esc } = ctx;
    return `
      <header class="wp-topbar compact">
        <div class="wp-topbar-row">
          <div class="wp-topbar-title-wrap">
            <span class="wp-topbar-icon">${iconHtml}</span>
            <div>
              <h1 class="wp-topbar-title">${esc(title)}</h1>
              ${subtitle ? `<p class="wp-topbar-sub">${esc(subtitle)}</p>` : ''}
            </div>
          </div>
          ${renderTopbarRight(ctx)}
        </div>
      </header>
    `;
  }

  // ===== PAGE 1: Início (Dashboard) =====
  function renderDashboard(ctx) {
    const { D, store, ui, esc, catById } = ctx;
    const sum = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const recent = [...sum.monthTxs]
      .sort((a, b) => (b.year - a.year) || (b.month - a.month) || (b.day - a.day) || (b.id - a.id))
      .slice(0, 6);
    const creditLim = sum.creditCatId
      ? store.limits.find((l) => l.categoryId === sum.creditCatId)
      : null;
    const creditLimPct = creditLim && creditLim.limitCents > 0
      ? Math.round((sum.creditDebt / creditLim.limitCents) * 100)
      : 0;
    const creditBarColor = creditLimPct > 100 ? '#FCA5A5' : creditLimPct >= 80 ? '#FDE047' : '#86EFAC';
    const monthTitle = `${D.MONTHS[ui.selectedMonth.month - 1]} ${ui.selectedMonth.year}`;

    return `
      <header class="wp-topbar">
        <div class="wp-topbar-row">
          <div class="wp-month-nav">
            <button type="button" class="wp-month-btn" data-month-delta="-1" aria-label="Mês anterior">${I.left}</button>
            <span class="wp-month-title">${esc(monthTitle)}</span>
            <button type="button" class="wp-month-btn" data-month-delta="1" aria-label="Próximo mês">${I.right}</button>
          </div>
          ${renderTopbarRight(ctx)}
        </div>
        <div class="wp-kpi-5">
          <div class="wp-kpi-white">
            <div class="wp-kpi-lbl" style="color:#475569">Ganhos</div>
            <div class="wp-kpi-val text-green">${esc(D.formatBrl(sum.realizedIncome, { dropZeroCents: true }))}</div>
          </div>
          <div class="wp-kpi-white">
            <div class="wp-kpi-lbl" style="color:#475569">Despesas</div>
            <div class="wp-kpi-val text-red">${esc(D.formatBrl(sum.realizedExpense, { dropZeroCents: true }))}</div>
          </div>
          <div class="wp-kpi-trans">
            <div style="flex:1">
              <div class="wp-kpi-lbl">A receber</div>
              <div class="wp-kpi-val">${esc(D.formatBrl(sum.pendingReceivable))}</div>
            </div>
          </div>
          <div class="wp-kpi-trans">
            <div style="flex:1">
              <div class="wp-kpi-lbl">A pagar</div>
              <div class="wp-kpi-val">${esc(D.formatBrl(sum.pendingPayable))}</div>
              ${sum.creditDebt > 0 ? `<div style="font-size:10.5px;color:rgba(255,255,255,0.78);margin-top:2px">incl. ${esc(D.formatBrl(sum.creditDebt, { dropZeroCents: true }))} crédito</div>` : ''}
            </div>
          </div>
          <div class="wp-kpi-balance">
            <div style="width:36px;height:36px;border-radius:10px;background:rgba(244,196,36,0.2);color:#F4C424;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px">$</div>
            <div>
              <div class="wp-kpi-lbl">Saldo do mês</div>
              <div class="wp-kpi-val">${esc(D.formatBrl(sum.balance))}</div>
            </div>
          </div>
        </div>
      </header>

      <div class="wp-canvas">
        <!-- Dedicated Credit Control Summary Card -->
        <section class="wp-credit-card">
          <div class="wp-credit-card-top">
            <div>
              <div style="font-size:12.5px;font-weight:700;color:rgba(255,255,255,0.88)">💳 Despesas no Crédito · ${esc(monthTitle)}</div>
              <div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin-top:2px">
                <span class="display-font" style="font-size:28px;font-weight:800;letter-spacing:-0.4px">${esc(D.formatBrl(sum.creditDebt))}</span>
                <span style="font-size:12px;color:rgba(255,255,255,0.78)">Dívida acumulada até o mês · já incluso em A pagar</span>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <button type="button" style="height:38px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.3);color:#fff;font-weight:700;font-size:12.5px;background:rgba(255,255,255,0.12)" data-wp-report="credit_statement">Ver extrato</button>
              <button type="button" class="wp-credit-pay-btn" id="wp-dash-pay-credit">+ Registrar pagamento</button>
            </div>
          </div>
          ${creditLim ? `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:12px;color:rgba(255,255,255,0.88);margin-bottom:5px">
                <span>Teto da dívida no crédito: ${esc(D.formatBrl(creditLim.limitCents))}</span>
                <b>${creditLimPct}%</b>
              </div>
              <div class="progress-track" style="background:rgba(255,255,255,0.2)">
                <div class="progress-fill" style="width:${Math.min(100, creditLimPct)}%;background:${creditBarColor}"></div>
              </div>
            </div>
          ` : ''}
          <div class="wp-credit-metrics">
            <div class="wp-credit-metric">
              <div class="wp-credit-metric-lbl">Saldo anterior</div>
              <div class="wp-credit-metric-val">${esc(D.formatBrl(sum.creditPreviousBalance, { dropZeroCents: true }))}</div>
            </div>
            <div class="wp-credit-metric">
              <div class="wp-credit-metric-lbl">Crédito do mês</div>
              <div class="wp-credit-metric-val">${esc(D.formatBrl(sum.creditMonthNew, { dropZeroCents: true }))}</div>
            </div>
            <div class="wp-credit-metric">
              <div class="wp-credit-metric-lbl">Pagamentos do mês</div>
              <div class="wp-credit-metric-val" style="color:#86EFAC">${esc(D.formatBrl(sum.creditMonthPaid, { dropZeroCents: true }))}</div>
            </div>
            <div class="wp-credit-metric">
              <div class="wp-credit-metric-lbl">Parcelas futuras</div>
              <div class="wp-credit-metric-val">${esc(D.formatBrl(sum.creditFutureInstallments, { dropZeroCents: true }))}</div>
            </div>
            <div class="wp-credit-metric total">
              <div class="wp-credit-metric-lbl">Total de compromissos</div>
              <div class="wp-credit-metric-val" style="color:#FDE047">${esc(D.formatBrl(sum.creditTotalCommitments, { dropZeroCents: true }))}</div>
            </div>
          </div>
        </section>

        <div class="wp-dash-grid">
          <!-- Card 1: Transações recentes -->
          <section class="wp-card">
            <div class="wp-card-head">
              <h2 class="wp-card-title">Transações recentes</h2>
              <button type="button" style="color:#1B41C4;font-weight:700;font-size:13px" data-wp-nav="transactions">Ver tudo</button>
            </div>
            <div class="wp-tx-mini-list">
              ${recent.length ? recent.map((tx) => {
                const cat = catById(tx.categoryId);
                const isInc = tx.type === 'INCOME';
                const isCred = Boolean(tx.isCredit);
                const isFuture = isCred && D.isFutureCredit(tx);
                const instTag = D.formatInstallmentTag(tx);
                const signed = isInc ? tx.amountCents : -tx.amountCents;
                const dateStr = D.formatRelativeDate(tx.year, tx.month, tx.day);
                const subParts = [];
                if (tx.note) subParts.push(tx.note);
                if (instTag && !String(tx.note || '').includes(instTag)) subParts.push(instTag);
                subParts.push(dateStr);
                const badgeHtml = isFuture
                  ? '<span class="credit-future-chip">💳 Crédito futuro</span>'
                  : isCred
                    ? '<span class="credit-chip">💳 Crédito</span>'
                    : tx.isPending
                      ? '<span class="pending-chip">Pendente</span>'
                      : '';
                return `
                  <button type="button" class="wp-tx-mini-row" data-wp-edit-tx="${tx.id}">
                    <span class="cat-badge" style="width:38px;height:38px;background:${esc(cat.color)}22;color:${esc(cat.color)}">
                      ${D.renderIconSvg(cat.iconKey, 18, cat.color)}
                    </span>
                    <span style="flex:1;min-width:0">
                      <span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                        <span style="font-weight:700;font-size:13.5px;color:#162033">${esc(cat.name)}</span>
                        ${badgeHtml}
                      </span>
                      <div style="font-size:12px;color:#64748B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(subParts.join(' · '))}</div>
                    </span>
                    <span style="font-weight:800;font-size:13.5px;color:${isInc ? '#16A34A' : (isCred ? '#1D4ED8' : '#DC2626')}">${esc(D.formatBrl(signed, { showSign: isInc, dropZeroCents: true }))}</span>
                    <span style="color:#94A3B8">${I.right}</span>
                  </button>
                `;
              }).join('') : `<div class="text-sec" style="font-size:13px;padding:20px 0;text-align:center">Nenhum lançamento em ${esc(monthTitle)}.</div>`}
            </div>
          </section>

          <!-- Card 2: Últimos 6 meses -->
          <section class="wp-card">
            <div class="wp-card-head">
              <h2 class="wp-card-title">Últimos 6 meses</h2>
              <button type="button" style="color:#1B41C4;font-weight:700;font-size:13px" data-wp-nav="reports">Relatórios</button>
            </div>
            ${renderSixMonthBarsSvg(ctx)}
          </section>

          <!-- Card 3: Limites de despesas -->
          <section class="wp-card">
            <div class="wp-card-head">
              <h2 class="wp-card-title">Limites de despesas</h2>
              <button type="button" style="color:#1B41C4;font-weight:700;font-size:13px" data-wp-nav="limits">Gerenciar</button>
            </div>
            ${store.limits.length ? `<div style="display:flex;flex-direction:column;gap:12px">${store.limits.slice(0, 5).map((lim) => {
              const cat = catById(lim.categoryId);
              const isCreditCat = D.isCreditPaymentCategory(cat);
              const c = sum.consumptionByCat.get(lim.categoryId) || { paidCents: 0, creditCents: 0, totalCents: 0 };
              const spent = isCreditCat ? sum.creditDebt : c.totalCents;
              const pct = lim.limitCents > 0 ? Math.round((spent / lim.limitCents) * 100) : 0;
              const warn = pct >= 80;
              const barColor = pct >= 100 ? '#DC2626' : warn ? '#EA580C' : (isCreditCat ? '#2455D6' : '#16A34A');
              const paidPct = !isCreditCat && lim.limitCents > 0 ? Math.min(100, (c.paidCents / lim.limitCents) * 100) : 0;
              const credPct = !isCreditCat && lim.limitCents > 0 ? Math.min(100 - paidPct, (c.creditCents / lim.limitCents) * 100) : 0;
              const showDual = !isCreditCat && c.creditCents > 0 && !warn;
              return `
                <div style="display:flex;flex-direction:column;gap:6px">
                  <div style="display:flex;align-items:center;gap:10px">
                    <span class="cat-badge" style="width:36px;height:36px;background:${esc(cat.color)}22;color:${esc(cat.color)}">
                      ${D.renderIconSvg(cat.iconKey, 17, cat.color)}
                    </span>
                    <div style="flex:1;min-width:0">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                        <span style="font-weight:700;font-size:13.5px">${esc(cat.name)}${isCreditCat ? ' <span class="credit-chip" style="font-size:10px">Dívida</span>' : ''}</span>
                        <span style="font-weight:800;font-size:13px;color:${barColor}">${pct}%</span>
                      </div>
                      <div style="font-size:12px;color:#64748B">
                        ${esc(D.formatBrl(spent))} de ${esc(D.formatBrl(lim.limitCents))}
                        ${!isCreditCat && c.creditCents > 0 ? ` · <span style="color:#1D4ED8">Crédito: ${esc(D.formatBrl(c.creditCents, { dropZeroCents: true }))}</span>` : ''}
                      </div>
                      ${showDual ? `
                        <div class="progress-track dual" style="margin-top:5px">
                          <div class="progress-fill" style="width:${paidPct}%;background:#16A34A;border-radius:999px 0 0 999px"></div>
                          <div class="progress-fill-credit" style="width:${credPct}%;border-radius:0 999px 999px 0"></div>
                        </div>
                      ` : `<div class="progress-track" style="margin-top:5px"><div class="progress-fill" style="width:${Math.min(100, pct)}%;background:${barColor}"></div></div>`}
                    </div>
                    <button type="button" class="wp-icon-action" data-wp-edit-limit="${lim.categoryId}" aria-label="Editar limite">${I.edit}</button>
                    <button type="button" class="wp-icon-action danger" data-wp-del-limit="${lim.categoryId}" aria-label="Excluir limite">${I.trash}</button>
                  </div>
                  ${warn ? `<div class="amber-banner" style="padding:7px 10px;font-size:11.5px"><span style="color:#D97706;font-weight:800">⚠</span><span>${pct >= 100 ? `Você ultrapassou o limite desta categoria (${pct}%).` : `Você já usou ${pct}% do limite desta categoria.`}</span></div>` : ''}
                </div>
              `;
            }).join('')}</div>` : `<div class="text-sec" style="font-size:13px;padding:18px 0;text-align:center">Nenhum limite configurado ainda.</div>`}
          </section>

          <!-- Card 4: Despesas por categoria -->
          <section class="wp-card" style="display:flex;flex-direction:column;justify-content:space-between">
            <div>
              <div class="wp-card-head">
                <div>
                  <h2 class="wp-card-title">Consumo por categoria</h2>
                  <div style="font-size:11.5px;color:#64748B;margin-top:2px">Despesas pagas + compras no crédito na categoria original</div>
                </div>
              </div>
              ${renderCategoryDonutBlock(ctx)}
            </div>
            <div class="wp-projected-bar">
              <span>Saldo previsto se tudo se realizar:</span>
              <span style="color:${sum.projectedBalance >= 0 ? '#1335A8' : '#DC2626'};font-family:'Outfit',sans-serif;font-size:16px">${esc(D.formatBrl(sum.projectedBalance))}</span>
            </div>
          </section>
        </div>
      </div>
    `;
  }

  // ===== PAGE 2: Transações (Full Table + Filters + Export/Print) =====
  function getFilteredTransactions(ctx) {
    const { D, store, catById, normalizeSearchText } = ctx;
    const qNote = normalizeSearchText(wpState.txNote);
    const amountCentsFilter = wpState.txAmount.trim() ? D.parseBrlToCents(wpState.txAmount) : null;

    const list = store.transactions.filter((t) => {
      if (wpState.txDate && dateKey(t) !== wpState.txDate) return false;
      if (wpState.txType !== 'ALL' && t.type !== wpState.txType) return false;
      if (wpState.txStatus === 'PENDING' && !t.isPending) return false;
      if (wpState.txStatus === 'DONE' && (t.isPending || t.isCredit)) return false;
      if (wpState.txStatus === 'CREDIT' && !t.isCredit) return false;
      if (wpState.txStatus === 'CREDIT_FUTURE' && (!t.isCredit || !D.isFutureCredit(t))) return false;
      if (wpState.txCategoryId !== 'ALL' && t.categoryId !== Number(wpState.txCategoryId)) return false;
      if (qNote) {
        const noteNorm = normalizeSearchText(t.note);
        const catNorm = normalizeSearchText(catById(t.categoryId).name);
        if (!noteNorm.includes(qNote) && !catNorm.includes(qNote)) return false;
      }
      if (amountCentsFilter !== null && amountCentsFilter > 0 && t.amountCents !== amountCentsFilter) return false;
      return true;
    });

    list.sort((a, b) => {
      const cmp = (a.year - b.year) || (a.month - b.month) || (a.day - b.day) || (a.id - b.id);
      return wpState.txSortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }

  function renderTransactionsTable(ctx) {
    const { D, store, esc, catById } = ctx;
    const filtered = getFilteredTransactions(ctx);
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / wpState.txPageSize));
    if (wpState.txPage > totalPages) wpState.txPage = totalPages;
    const startIdx = (wpState.txPage - 1) * wpState.txPageSize;
    const pageRows = filtered.slice(startIdx, startIdx + wpState.txPageSize);
    const hasFilter = Boolean(wpState.txDate || wpState.txType !== 'ALL' || wpState.txStatus !== 'ALL' || wpState.txCategoryId !== 'ALL' || wpState.txNote || wpState.txAmount);

    return `
      ${renderStandardTopbar(ctx, I.tx, 'Transações', 'Consulte, filtre, exporte e gerencie todos os seus lançamentos.')}
      <div class="wp-canvas">
        <section class="wp-card">
          <div class="wp-table-toolbar">
            <div style="display:flex;align-items:center;gap:8px">
              <button type="button" class="wp-btn-outline" id="wp-toggle-tx-filter">
                ${I.filter}
                <span>Filtrar ${wpState.txFilterOpen ? '▲' : '▼'}</span>
              </button>
              ${hasFilter ? `<button type="button" class="wp-btn-outline" id="wp-clear-tx-filter" style="color:#1B41C4">Limpar filtros</button>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <button type="button" class="wp-btn-outline" id="wp-export-csv">${I.download}<span>Export CSV</span></button>
              <button type="button" class="wp-btn-outline" id="wp-export-json">${I.download}<span>Export JSON</span></button>
              <button type="button" class="wp-btn-outline" id="wp-print-tx">${I.print}<span>Imprimir</span></button>
            </div>
          </div>

          ${wpState.txFilterOpen ? `
            <div class="wp-filter-panel">
              <div class="wp-filter-grid">
                <div class="wp-filter-field">
                  <label for="wp-f-date">Data</label>
                  <input id="wp-f-date" class="wp-input-sm" type="date" value="${esc(wpState.txDate)}" />
                </div>
                <div class="wp-filter-field">
                  <label for="wp-f-type">Tipo</label>
                  <select id="wp-f-type" class="wp-input-sm">
                    <option value="ALL" ${wpState.txType === 'ALL' ? 'selected' : ''}>Todos</option>
                    <option value="EXPENSE" ${wpState.txType === 'EXPENSE' ? 'selected' : ''}>Despesa</option>
                    <option value="INCOME" ${wpState.txType === 'INCOME' ? 'selected' : ''}>Receita</option>
                  </select>
                </div>
                <div class="wp-filter-field">
                  <label for="wp-f-status">Status</label>
                  <select id="wp-f-status" class="wp-input-sm">
                    <option value="ALL" ${wpState.txStatus === 'ALL' ? 'selected' : ''}>Todos</option>
                    <option value="PENDING" ${wpState.txStatus === 'PENDING' ? 'selected' : ''}>Pendente</option>
                    <option value="DONE" ${wpState.txStatus === 'DONE' ? 'selected' : ''}>Realizado</option>
                    <option value="CREDIT" ${wpState.txStatus === 'CREDIT' ? 'selected' : ''}>💳 Crédito</option>
                    <option value="CREDIT_FUTURE" ${wpState.txStatus === 'CREDIT_FUTURE' ? 'selected' : ''}>💳 Crédito futuro</option>
                  </select>
                </div>
                <div class="wp-filter-field">
                  <label for="wp-f-cat">Categoria</label>
                  <select id="wp-f-cat" class="wp-input-sm">
                    <option value="ALL">Todas</option>
                    ${store.categories.map((c) => `<option value="${c.id}" ${String(wpState.txCategoryId) === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="wp-filter-field">
                  <label for="wp-f-note">Nota</label>
                  <input id="wp-f-note" class="wp-input-sm" type="search" value="${esc(wpState.txNote)}" placeholder="Buscar por nota..." />
                </div>
                <div class="wp-filter-field">
                  <label for="wp-f-val">Valor</label>
                  <input id="wp-f-val" class="wp-input-sm" inputmode="decimal" value="${esc(wpState.txAmount)}" placeholder="R$ 0,00" />
                </div>
                <button type="button" class="wp-btn-primary" id="wp-quick-add-tx" style="width:42px;height:38px;padding:0" title="Nova transação">${I.plus}</button>
              </div>
            </div>
          ` : ''}

          <div class="wp-table-wrap">
            <table class="wp-table">
              <thead>
                <tr>
                  <th class="sortable" id="wp-sort-tx-date">Data ${wpState.txSortDir === 'desc' ? '↓' : '↑'}</th>
                  <th>Tipo</th>
                  <th>Status</th>
                  <th>Categoria</th>
                  <th>Nota</th>
                  <th style="text-align:right">Valor</th>
                  <th style="text-align:center">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${pageRows.length ? pageRows.map((tx) => {
                  const cat = catById(tx.categoryId);
                  const isInc = tx.type === 'INCOME';
                  const isCred = Boolean(tx.isCredit);
                  const isFuture = isCred && D.isFutureCredit(tx);
                  const instTag = D.formatInstallmentTag(tx);
                  const signed = isInc ? tx.amountCents : -tx.amountCents;
                  const rowCls = isCred ? 'wp-row-credit' : (isInc ? 'wp-row-income' : 'wp-row-expense');
                  const statusBadge = isFuture
                    ? '<span class="wp-badge wp-badge-credit-future">💳 Crédito futuro</span>'
                    : isCred
                      ? '<span class="wp-badge wp-badge-credit">💳 Crédito</span>'
                      : tx.isPending
                        ? '<span class="wp-badge wp-badge-pending">⏱ Pendente</span>'
                        : '<span class="wp-badge wp-badge-done">✓ Realizado</span>';
                  return `
                    <tr class="${rowCls}">
                      <td style="font-weight:600;white-space:nowrap">${esc(D.formatDateBr(tx.year, tx.month, tx.day))}</td>
                      <td>
                        <span style="font-weight:700;color:${isInc ? '#16A34A' : (isCred ? '#1D4ED8' : '#DC2626')}">${isInc ? '↑ Receita' : '↓ Despesa'}</span>
                      </td>
                      <td>${statusBadge}</td>
                      <td>
                        <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600">
                          <span class="cat-badge" style="width:28px;height:28px;border-radius:8px;background:${esc(cat.color)}22;color:${esc(cat.color)}">
                            ${D.renderIconSvg(cat.iconKey, 15, cat.color)}
                          </span>
                          <span>${esc(cat.name)}</span>
                        </span>
                      </td>
                      <td style="color:#475569">
                        <span>${esc(tx.note || '—')}</span>
                        ${instTag && !String(tx.note || '').includes(instTag) ? `<span class="wp-badge wp-badge-system" style="margin-left:6px">${esc(instTag)}</span>` : ''}
                      </td>
                      <td style="text-align:right;font-weight:800;white-space:nowrap;color:${isInc ? '#16A34A' : (isCred ? '#1D4ED8' : '#DC2626')}">
                        ${esc(D.formatBrl(signed, { showSign: isInc }))}
                      </td>
                      <td style="text-align:center;white-space:nowrap">
                        <div style="display:inline-flex;gap:6px">
                          <button type="button" class="wp-icon-action" data-wp-edit-tx="${tx.id}" aria-label="Editar">${I.edit}</button>
                          <button type="button" class="wp-icon-action danger" data-wp-del-tx="${tx.id}" aria-label="Excluir">${I.trash}</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('') : `
                  <tr>
                    <td colspan="7" style="text-align:center;padding:34px;color:#64748B">
                      Nenhuma transação encontrada com os filtros atuais.
                    </td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>

          <div class="wp-pagination">
            <span>Mostrando ${total ? startIdx + 1 : 0} a ${Math.min(startIdx + wpState.txPageSize, total)} de ${total} transações</span>
            <div style="display:flex;align-items:center;gap:10px">
              <div class="wp-page-btns">
                <button type="button" class="wp-page-btn" data-wp-tx-page="${wpState.txPage - 1}" ${wpState.txPage <= 1 ? 'disabled' : ''}>‹</button>
                ${Array.from({ length: totalPages }, (_, idx) => idx + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - wpState.txPage) <= 1)
                  .map((p) => `<button type="button" class="wp-page-btn ${p === wpState.txPage ? 'active' : ''}" data-wp-tx-page="${p}">${p}</button>`)
                  .join('')}
                <button type="button" class="wp-page-btn" data-wp-tx-page="${wpState.txPage + 1}" ${wpState.txPage >= totalPages ? 'disabled' : ''}>›</button>
              </div>
              <select id="wp-tx-pagesize" class="wp-input-sm" style="width:auto;height:32px;font-size:12px">
                ${[10, 25, 50].map((n) => `<option value="${n}" ${wpState.txPageSize === n ? 'selected' : ''}>${n} por página</option>`).join('')}
              </select>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // ===== PAGE 3: Modal Adicionar / Editar Transação =====
  function openTxModal(ctx, { txId = null, defaultDateIso = null, presetCreditPayment = false } = {}) {
    const { D, SB, store, ui, esc, closeModal, getActiveUserId, showToast, render, catById } = ctx;
    const existing = txId ? store.transactions.find((t) => t.id === txId) : null;
    const today = new Date();
    const fallbackIso = defaultDateIso ||
      `${ui.selectedMonth.year}-${String(ui.selectedMonth.month).padStart(2, '0')}-${String(
        ui.selectedMonth.year === today.getFullYear() && ui.selectedMonth.month === today.getMonth() + 1
          ? today.getDate()
          : 1
      ).padStart(2, '0')}`;

    const creditCat = D.getCreditPaymentCategory(store.categories);
    const firstExp = store.categories.find((c) => c.isActive !== false && !D.isCreditPaymentCategory(c) && (c.type === 'EXPENSE' || c.type === 'BOTH'))
      || store.categories.find((c) => c.isActive !== false && (c.type === 'EXPENSE' || c.type === 'BOTH'));
    const useCreditPay = Boolean(!existing && presetCreditPayment && creditCat);
    const draft = existing
      ? {
          id: existing.id,
          type: existing.type,
          dateIso: dateKey(existing),
          amountText: (existing.amountCents / 100).toFixed(2).replace('.', ','),
          categoryId: existing.categoryId,
          note: existing.note || '',
          isCredit: Boolean(existing.isCredit),
          repeatMode: existing.isRecurring ? 'MONTHLY' : 'NONE',
          repeatMonths: Math.max(1, Number(existing.totalInstallments || 1)),
          confirmed: !existing.isPending,
          error: '',
          saving: false
        }
      : {
          id: null,
          type: 'EXPENSE',
          dateIso: fallbackIso,
          amountText: '',
          categoryId: useCreditPay ? creditCat.id : (firstExp ? firstExp.id : store.categories[0]?.id || 0),
          note: useCreditPay ? 'Pagamento fatura crédito' : '',
          isCredit: false,
          repeatMode: 'NONE',
          repeatMonths: 1,
          confirmed: true,
          error: '',
          saving: false
        };

    const paint = () => {
      const eligible = store.categories.filter(
        (c) => (c.isActive !== false || c.id === draft.categoryId) && (c.type === 'BOTH' || c.type === draft.type)
      );
      if (eligible.length && !eligible.some((c) => c.id === draft.categoryId)) {
        const nonSys = eligible.find((c) => !D.isCreditPaymentCategory(c));
        draft.categoryId = (nonSys || eligible[0]).id;
      }

      const selectedCat = catById(draft.categoryId);
      const isCreditPayCat = D.isCreditPaymentCategory(selectedCat);
      if (draft.type === 'INCOME') draft.isCredit = false;
      if (isCreditPayCat) {
        draft.isCredit = false;
        draft.confirmed = true;
        draft.repeatMode = 'NONE';
        draft.repeatMonths = 1;
      } else if (draft.isCredit) {
        draft.confirmed = true;
      }

      const [dy, dm] = (draft.dateIso || fallbackIso).split('-').map(Number);
      const dateYm = { year: dy || ui.selectedMonth.year, month: dm || ui.selectedMonth.month };
      const txsForDebt = draft.id ? store.transactions.filter((t) => t.id !== draft.id) : store.transactions;
      const availableDebt = D.computeFinancialSnapshot(txsForDebt, store.categories, dateYm).creditDebt;
      const previewCents = D.parseBrlToCents(draft.amountText) || 0;
      const repeatCount = Math.max(1, Math.min(24, Number(draft.repeatMonths) || 1));

      const root = document.getElementById('modal-root');
      root.innerHTML = `
        <div class="modal-backdrop" data-close-modal="1">
          <div class="modal-card wp-tx-modal">
            <div class="wp-modal-head">
              <div style="display:flex;align-items:center;gap:12px">
                <span class="wp-topbar-icon" style="width:36px;height:36px">${draft.id ? I.edit : I.plus}</span>
                <div>
                  <h3 style="margin:0;font-size:18px;color:#fff">${draft.id ? 'Editar Transação' : (isCreditPayCat ? 'Registrar Pagamento de Crédito' : 'Adicionar Transação')}</h3>
                  <div style="font-size:12px;color:rgba(255,255,255,0.82)">Preencha as informações financeiras</div>
                </div>
              </div>
              <button type="button" id="wpm-close" style="width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,0.16);color:#fff;font-size:18px">×</button>
            </div>
            <form class="wp-modal-body" id="wpm-tx-form">
              <div class="wp-type-toggle">
                <button type="button" class="wp-type-btn ${draft.type === 'EXPENSE' ? 'expense-active' : ''}" data-wpm-type="EXPENSE">↓ Despesa</button>
                <button type="button" class="wp-type-btn ${draft.type === 'INCOME' ? 'income-active' : ''}" data-wpm-type="INCOME">↑ Receita</button>
              </div>

              ${isCreditPayCat ? `
                <div class="${availableDebt > 0 ? 'info-banner-blue' : 'amber-banner'}" style="flex-direction:column;align-items:stretch">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                    <b>💳 Pagamento de Despesas no Crédito</b>
                    ${availableDebt > 0 ? `<button type="button" id="wpm-fill-debt" style="background:#1D4ED8;color:#fff;padding:4px 10px;border-radius:8px;font-size:11.5px;font-weight:700">Usar total (${esc(D.formatBrl(availableDebt))})</button>` : ''}
                  </div>
                  <div style="font-size:12px">
                    Dívida acumulada disponível até <b>${esc(D.MONTHS[dateYm.month - 1])}/${dateYm.year}</b>: <b>${esc(D.formatBrl(availableDebt))}</b>.
                    ${availableDebt <= 0 ? ' Não há saldo devedor no crédito para abater neste mês.' : ' Será registrado como confirmado automaticamente (sem opção pendente).'}
                  </div>
                </div>
              ` : ''}

              <div class="grid-2">
                <div class="field-group">
                  <label class="field-label" for="wpm-date">Data <span style="color:#DC2626">*</span></label>
                  <input id="wpm-date" class="input-control" style="height:44px;background:#fff" type="date" value="${esc(draft.dateIso)}" required />
                </div>
                <div class="field-group">
                  <label class="field-label" for="wpm-amount">${!draft.id && draft.repeatMode === 'MONTHLY' && draft.isCredit ? 'Valor da parcela' : 'Valor'} <span style="color:#DC2626">*</span></label>
                  <div class="input-wrap">
                    <span class="amount-prefix" style="font-size:14px">R$</span>
                    <input id="wpm-amount" class="input-control" style="height:44px;background:#fff;padding-left:44px;font-weight:700" inputmode="decimal" value="${esc(draft.amountText)}" placeholder="0,00" required />
                  </div>
                </div>
              </div>

              <div class="field-group">
                <label class="field-label" for="wpm-cat">Categoria <span style="color:#DC2626">*</span></label>
                <select id="wpm-cat" class="input-control" style="height:44px;background:#fff">
                  ${eligible.map((c) => `<option value="${c.id}" ${c.id === draft.categoryId ? 'selected' : ''}>${esc(c.name)}${D.isCreditPaymentCategory(c) ? ' (Pagamento de crédito)' : ''}${c.isActive === false ? ' (inativa)' : ''}</option>`).join('')}
                </select>
              </div>

              ${draft.type === 'EXPENSE' && !isCreditPayCat ? `
                <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border-radius:12px;background:${draft.isCredit ? '#EFF4FF' : '#F8FAFD'};border:1px solid ${draft.isCredit ? '#2455D6' : '#E2E9F4'};cursor:pointer">
                  <div>
                    <div style="font-size:13.5px;font-weight:700;color:${draft.isCredit ? '#1D4ED8' : '#1F2D49'}">💳 Despesa no crédito</div>
                    <div style="font-size:11.5px;color:#64748B">Não sai do caixa agora; soma em Despesas no Crédito e em A pagar.</div>
                  </div>
                  <input id="wpm-credit" type="checkbox" ${draft.isCredit ? 'checked' : ''} style="width:18px;height:18px;accent-color:#1D4ED8" />
                </label>
              ` : ''}

              <div class="field-group">
                <label class="field-label" for="wpm-note">Nota / Descrição</label>
                <textarea id="wpm-note" class="input-control" style="height:70px;padding:10px 14px;background:#fff;resize:vertical" placeholder="${isCreditPayCat ? 'Ex.: Pagamento fatura cartão' : 'Adicionar uma nota...'}">${esc(draft.note)}</textarea>
              </div>

              <div class="grid-2">
                <div class="field-group">
                  <label class="field-label" for="wpm-repeat">${draft.isCredit ? 'Parcelamento / Repetir' : 'Repetir'}</label>
                  <select id="wpm-repeat" class="input-control" style="height:44px;background:#fff" ${draft.id || isCreditPayCat ? 'disabled' : ''}>
                    <option value="NONE" ${draft.repeatMode === 'NONE' ? 'selected' : ''}>Não repetir</option>
                    <option value="MONTHLY" ${draft.repeatMode === 'MONTHLY' ? 'selected' : ''}>${draft.isCredit ? 'Parcelado mensal' : 'Mensal'}</option>
                  </select>
                </div>
                <div class="field-group">
                  <label class="field-label" for="wpm-months">${draft.isCredit ? 'Quantidade de parcelas' : 'Quantidade de meses'}</label>
                  <input id="wpm-months" class="input-control" style="height:44px;background:#fff" type="number" min="1" max="24" value="${draft.repeatMonths}" ${draft.id || isCreditPayCat || draft.repeatMode === 'NONE' ? 'disabled' : ''} />
                </div>
              </div>

              ${!draft.id && draft.repeatMode === 'MONTHLY' && repeatCount > 1 && previewCents > 0 ? `
                <div style="font-size:12px;font-weight:700;color:${draft.isCredit ? '#1D4ED8' : '#475569'};background:#F4F7FC;padding:8px 12px;border-radius:10px">
                  ${repeatCount}x de ${esc(D.formatBrl(previewCents))} · Total: ${esc(D.formatBrl(previewCents * repeatCount))}
                </div>
              ` : ''}

              <label style="display:flex;align-items:center;gap:10px;padding:11px 14px;border-radius:12px;background:#F4F7FC;border:1px solid #E2E9F4;${isCreditPayCat || draft.isCredit ? 'opacity:0.72;cursor:not-allowed' : 'cursor:pointer'}">
                <input id="wpm-confirmed" type="checkbox" ${draft.confirmed ? 'checked' : ''} ${isCreditPayCat || draft.isCredit ? 'disabled' : ''} style="width:18px;height:18px;accent-color:#1B41C4" />
                <span style="font-size:13px;font-weight:600;color:#1F2D49">
                  ${isCreditPayCat
                    ? 'Pagamento confirmado automaticamente (sem opção pendente)'
                    : draft.isCredit
                      ? 'Realizado no crédito — bloqueado (sem saída de caixa)'
                      : 'Pagamento confirmado (realizado)'}
                </span>
              </label>

              ${draft.error ? `<div class="error-banner">${esc(draft.error)}</div>` : ''}

              <div class="grid-2" style="margin-top:4px">
                <button type="button" class="btn-outline" id="wpm-cancel">✕ Cancelar</button>
                <button type="submit" class="wp-btn-primary" style="height:46px;border-radius:12px" ${draft.saving ? 'disabled' : ''}>
                  ${I.save}<span>${draft.saving ? 'Salvando...' : (isCreditPayCat ? 'Confirmar Pagamento' : 'Salvar Registro')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      `;

      const sync = () => {
        draft.dateIso = document.getElementById('wpm-date').value;
        draft.amountText = document.getElementById('wpm-amount').value;
        draft.categoryId = Number(document.getElementById('wpm-cat').value);
        draft.note = document.getElementById('wpm-note').value;
        draft.repeatMode = document.getElementById('wpm-repeat').value;
        draft.repeatMonths = Math.max(1, Math.min(24, Number(document.getElementById('wpm-months').value) || 1));
        const credEl = document.getElementById('wpm-credit');
        if (credEl) draft.isCredit = credEl.checked;
        const confEl = document.getElementById('wpm-confirmed');
        if (confEl && !confEl.disabled) draft.confirmed = confEl.checked;
      };

      root.querySelector('.modal-backdrop').addEventListener('click', (e) => {
        if (e.target.dataset.closeModal) closeModal();
      });
      document.getElementById('wpm-close').addEventListener('click', closeModal);
      document.getElementById('wpm-cancel').addEventListener('click', closeModal);
      document.querySelectorAll('[data-wpm-type]').forEach((b) => {
        b.addEventListener('click', () => {
          sync();
          draft.type = b.dataset.wpmType;
          if (draft.type === 'INCOME') draft.isCredit = false;
          draft.error = '';
          paint();
        });
      });
      document.getElementById('wpm-cat').addEventListener('change', () => {
        sync();
        if (D.isCreditPaymentCategory(catById(draft.categoryId))) {
          draft.isCredit = false;
          draft.confirmed = true;
          draft.repeatMode = 'NONE';
          draft.repeatMonths = 1;
        }
        draft.error = '';
        paint();
      });
      document.getElementById('wpm-date').addEventListener('change', () => {
        sync();
        if (D.isCreditPaymentCategory(catById(draft.categoryId))) paint();
      });
      const wpmCreditEl = document.getElementById('wpm-credit');
      if (wpmCreditEl) {
        wpmCreditEl.addEventListener('change', () => {
          sync();
          if (draft.isCredit) draft.confirmed = true;
          draft.error = '';
          paint();
        });
      }
      document.getElementById('wpm-repeat').addEventListener('change', () => {
        sync();
        if (draft.repeatMode === 'MONTHLY' && draft.repeatMonths < 2) draft.repeatMonths = 3;
        paint();
      });
      document.getElementById('wpm-months').addEventListener('change', () => { sync(); paint(); });
      const wpmFillDebt = document.getElementById('wpm-fill-debt');
      if (wpmFillDebt) {
        wpmFillDebt.addEventListener('click', () => {
          sync();
          draft.amountText = (availableDebt / 100).toFixed(2).replace('.', ',');
          draft.error = '';
          paint();
        });
      }

      document.getElementById('wpm-tx-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (draft.saving) return;
        sync();
        const cents = D.parseBrlToCents(draft.amountText);
        if (!cents || cents <= 0) { draft.error = 'Informe um valor válido maior que R$ 0,00.'; paint(); return; }
        if (!draft.categoryId) { draft.error = 'Selecione uma categoria válida.'; paint(); return; }

        const pickedCat = catById(draft.categoryId);
        const isPayCat = D.isCreditPaymentCategory(pickedCat);
        const [y, m, d] = draft.dateIso.split('-').map(Number);

        if (draft.type === 'INCOME') draft.isCredit = false;
        if (isPayCat) {
          draft.isCredit = false;
          draft.confirmed = true;
          draft.repeatMode = 'NONE';
          draft.repeatMonths = 1;
          const txsCheck = draft.id ? store.transactions.filter((t) => t.id !== draft.id) : store.transactions;
          const debtAtMonth = D.computeFinancialSnapshot(txsCheck, store.categories, { year: y, month: m }).creditDebt;
          if (cents > debtAtMonth) {
            draft.error = `O pagamento (${D.formatBrl(cents)}) excede a dívida acumulada no crédito até ${D.MONTHS[m - 1]}/${y} (${D.formatBrl(debtAtMonth)}).`;
            paint();
            return;
          }
        } else if (draft.isCredit) {
          draft.confirmed = true;
        }

        const userId = await getActiveUserId();
        if (!userId) { closeModal(); return; }

        const isPending = draft.isCredit || isPayCat ? false : !draft.confirmed;
        const isRecurring = !isPayCat && draft.repeatMode === 'MONTHLY';
        draft.saving = true;
        draft.error = '';
        paint();

        try {
          if (draft.id) {
            const { data: updated, error } = await SB.updateTransaction(draft.id, {
              type: draft.type,
              amountCents: cents,
              categoryId: draft.categoryId,
              note: draft.note.trim(),
              year: y, month: m, day: d,
              isPending,
              isCredit: Boolean(draft.isCredit),
              isRecurring
            });
            if (error) { draft.saving = false; draft.error = error; paint(); return; }
            const idx = store.transactions.findIndex((t) => t.id === draft.id);
            if (idx >= 0) store.transactions[idx] = updated;
            showToast('Transação atualizada.');
          } else {
            const totalMonths = isRecurring ? Math.max(1, draft.repeatMonths) : 1;
            const groupId = totalMonths > 1 ? D.generateUuid() : null;
            const items = [];
            for (let off = 0; off < totalMonths; off++) {
              const ym = D.shiftMonth({ year: y, month: m }, off);
              const maxDay = new Date(ym.year, ym.month, 0).getDate();
              items.push({
                type: draft.type,
                amountCents: cents,
                categoryId: draft.categoryId,
                note: draft.note.trim(),
                year: ym.year,
                month: ym.month,
                day: Math.min(d, maxDay),
                isPending: draft.isCredit ? false : (off === 0 ? isPending : true),
                isCredit: Boolean(draft.isCredit),
                isRecurring: totalMonths > 1 || isRecurring,
                recurrenceGroupId: groupId,
                installmentNumber: totalMonths > 1 ? off + 1 : null,
                totalInstallments: totalMonths > 1 ? totalMonths : null
              });
            }
            const { data: inserted, error } = await SB.createTransactions(userId, items);
            if (error) { draft.saving = false; draft.error = error; paint(); return; }
            store.transactions.unshift(...inserted);
            showToast(
              isPayCat
                ? 'Pagamento de crédito confirmado.'
                : draft.isCredit
                  ? (totalMonths > 1 ? `Compra parcelada em ${totalMonths}x no crédito adicionada.` : 'Despesa no crédito adicionada.')
                  : (totalMonths > 1 ? `${totalMonths} lançamentos recorrentes adicionados.` : (draft.type === 'EXPENSE' ? 'Despesa adicionada.' : 'Receita adicionada.'))
            );
          }
          ui.selectedMonth = { year: y, month: m };
          D.saveStore(store);
          closeModal();
          await ctx.refreshAutoNotifications();
          render();
        } catch (ex) {
          draft.saving = false;
          draft.error = ex.message || 'Erro ao salvar transação.';
          paint();
        }
      });
    };

    paint();
  }

  // ===== PAGE 4: Calendário de Transações =====
  function txCalKind(tx) {
    if (tx.type === 'INCOME') return tx.isPending ? 'rec' : 'inc';
    if (tx.isCredit) return 'pay';
    return tx.isPending ? 'pay' : 'exp';
  }

  function renderCalendar(ctx) {
    const { D, store, ui, esc, catById } = ctx;
    const { year, month } = ui.selectedMonth;
    const sum = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstDow = new Date(year, month - 1, 1).getDay();
    const today = new Date();
    const isThisMonth = today.getFullYear() === year && today.getMonth() + 1 === month;
    if (wpState.calSelectedDay > daysInMonth) wpState.calSelectedDay = daysInMonth;

    const byDay = new Map();
    sum.monthTxs.forEach((t) => {
      if (!byDay.has(t.day)) byDay.set(t.day, []);
      byDay.get(t.day).push(t);
    });

    const chipLabel = (tx) => {
      const base = tx.note || catById(tx.categoryId).name;
      return tx.isCredit ? `💳 ${base}` : base;
    };

    let bodyHtml = '';
    if (wpState.calView === 'month') {
      const cells = [];
      for (let i = 0; i < firstDow; i++) cells.push('<div class="wp-cal-cell empty"></div>');
      for (let day = 1; day <= daysInMonth; day++) {
        const dayIso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const items = byDay.get(day) || [];
        const isToday = isThisMonth && today.getDate() === day;
        cells.push(`
          <div class="wp-cal-cell ${isToday ? 'today' : ''}" data-wp-cal-day="${dayIso}">
            <div class="wp-cal-day-num">${day}</div>
            ${items.slice(0, 4).map((tx) => {
              const kind = txCalKind(tx);
              const label = chipLabel(tx);
              const signed = tx.type === 'INCOME' ? tx.amountCents : -tx.amountCents;
              return `
                <button type="button" class="wp-cal-chip ${kind}" data-wp-edit-tx="${tx.id}" title="${esc(label)} · ${esc(D.formatBrl(signed, { showSign: tx.type === 'INCOME' }))}">
                  <span>${esc(label)}</span>
                  <span>${esc(D.formatBrl(signed, { showSign: tx.type === 'INCOME', dropZeroCents: true }))}</span>
                </button>
              `;
            }).join('')}
            ${items.length > 4 ? `<div style="font-size:10.5px;font-weight:700;color:#1B41C4">+${items.length - 4} mais</div>` : ''}
          </div>
        `);
      }
      const rem = (7 - (cells.length % 7)) % 7;
      for (let i = 0; i < rem; i++) cells.push('<div class="wp-cal-cell empty"></div>');

      bodyHtml = `
        <div class="wp-cal-grid">
          ${['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map((d) => `<div class="wp-cal-dow">${d}</div>`).join('')}
          ${cells.join('')}
        </div>
      `;
    } else if (wpState.calView === 'week') {
      const selDate = new Date(year, month - 1, wpState.calSelectedDay);
      const startOfWeek = new Date(selDate);
      startOfWeek.setDate(selDate.getDate() - selDate.getDay());
      const weekDays = Array.from({ length: 7 }, (_, i) => {
        const dt = new Date(startOfWeek);
        dt.setDate(startOfWeek.getDate() + i);
        return dt;
      });
      bodyHtml = `
        <div class="wp-cal-grid">
          ${weekDays.map((dt) => `<div class="wp-cal-dow">${['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'][dt.getDay()]} · ${dt.getDate()}/${dt.getMonth() + 1}</div>`).join('')}
          ${weekDays.map((dt) => {
            const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
            const items = store.transactions.filter((t) => dateKey(t) === iso);
            return `
              <div class="wp-cal-cell" style="min-height:220px" data-wp-cal-day="${iso}">
                ${items.map((tx) => {
                  const kind = txCalKind(tx);
                  const signed = tx.type === 'INCOME' ? tx.amountCents : -tx.amountCents;
                  return `<button type="button" class="wp-cal-chip ${kind}" data-wp-edit-tx="${tx.id}"><span>${esc(chipLabel(tx))}</span><span>${esc(D.formatBrl(signed, { showSign: tx.type === 'INCOME', dropZeroCents: true }))}</span></button>`;
                }).join('') || '<div style="font-size:11px;color:#94A3B8">Sem lançamentos</div>'}
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (wpState.calView === 'day') {
      const dayIso = `${year}-${String(month).padStart(2, '0')}-${String(wpState.calSelectedDay).padStart(2, '0')}`;
      const items = byDay.get(wpState.calSelectedDay) || [];
      bodyHtml = `
        <section class="wp-card">
          <div class="wp-card-head">
            <div style="display:flex;align-items:center;gap:10px">
              <button type="button" class="wp-btn-outline" id="wp-cal-prev-day">${I.left}</button>
              <h2 class="wp-card-title">${esc(D.formatDateBr(year, month, wpState.calSelectedDay))}</h2>
              <button type="button" class="wp-btn-outline" id="wp-cal-next-day">${I.right}</button>
            </div>
            <button type="button" class="wp-btn-primary" data-wp-cal-day="${dayIso}">${I.plus}<span>Adicionar neste dia</span></button>
          </div>
          ${items.length ? items.map((tx) => {
            const cat = catById(tx.categoryId);
            const isInc = tx.type === 'INCOME';
            const signed = isInc ? tx.amountCents : -tx.amountCents;
            const badge = tx.isCredit
              ? (D.isFutureCredit(tx) ? '<span class="credit-future-chip">💳 Crédito futuro</span>' : '<span class="credit-chip">💳 Crédito</span>')
              : (tx.isPending ? '<span class="pending-chip">Pendente</span>' : '');
            return `
              <button type="button" class="wp-tx-mini-row" data-wp-edit-tx="${tx.id}">
                <span class="cat-badge" style="width:36px;height:36px;background:${esc(cat.color)}22;color:${esc(cat.color)}">${D.renderIconSvg(cat.iconKey, 17, cat.color)}</span>
                <span style="flex:1"><div style="font-weight:700">${esc(cat.name)} ${badge}</div><div class="text-sec" style="font-size:12px">${esc(tx.note || 'Sem nota')}</div></span>
                <span style="font-weight:800;color:${isInc ? '#16A34A' : (tx.isCredit ? '#1D4ED8' : '#DC2626')}">${esc(D.formatBrl(signed, { showSign: isInc }))}</span>
              </button>
            `;
          }).join('') : '<div class="text-sec" style="padding:20px;text-align:center">Nenhum lançamento neste dia.</div>'}
        </section>
      `;
    } else {
      const sorted = [...sum.monthTxs].sort((a, b) => (a.day - b.day) || (a.id - b.id));
      bodyHtml = `
        <section class="wp-card">
          ${sorted.length ? sorted.map((tx) => {
            const cat = catById(tx.categoryId);
            const isInc = tx.type === 'INCOME';
            const signed = isInc ? tx.amountCents : -tx.amountCents;
            const badge = tx.isCredit
              ? (D.isFutureCredit(tx) ? '<span class="credit-future-chip">💳 Crédito futuro</span>' : '<span class="credit-chip">💳 Crédito</span>')
              : (tx.isPending ? '<span class="pending-chip">Pendente</span>' : '');
            return `
              <button type="button" class="wp-tx-mini-row" data-wp-edit-tx="${tx.id}">
                <span style="min-width:86px;font-weight:700;font-size:12.5px;color:#475569">${esc(D.formatDateBr(tx.year, tx.month, tx.day))}</span>
                <span class="cat-badge" style="width:32px;height:32px;background:${esc(cat.color)}22;color:${esc(cat.color)}">${D.renderIconSvg(cat.iconKey, 15, cat.color)}</span>
                <span style="flex:1"><b>${esc(cat.name)}</b> ${badge} <span class="text-sec" style="font-size:12px">${tx.note ? '· ' + esc(tx.note) : ''}</span></span>
                <span style="font-weight:800;color:${isInc ? '#16A34A' : (tx.isCredit ? '#1D4ED8' : '#DC2626')}">${esc(D.formatBrl(signed, { showSign: isInc }))}</span>
              </button>
            `;
          }).join('') : '<div class="text-sec" style="padding:20px;text-align:center">Nenhum lançamento neste mês.</div>'}
        </section>
      `;
    }

    return `
      ${renderStandardTopbar(ctx, I.cal, 'Calendário de Transações')}
      <div class="wp-canvas">
        <div class="wp-cal-bar">
          <div style="display:flex;align-items:center;gap:10px">
            <button type="button" class="wp-btn-outline" style="padding:0 10px" data-month-delta="-1">${I.left}</button>
            <button type="button" class="wp-btn-outline" style="padding:0 10px" data-month-delta="1">${I.right}</button>
            <span style="font-family:'Outfit',sans-serif;font-weight:700;font-size:16px;margin-left:4px">${esc(D.MONTHS[month - 1])} ${year}</span>
          </div>
          <div class="wp-cal-legend">
            <span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#16A34A;margin-right:5px"></span>Receitas</span>
            <span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#DC2626;margin-right:5px"></span>Despesas</span>
            <span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#2563EB;margin-right:5px"></span>A Receber</span>
            <span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#D97706;margin-right:5px"></span>A Pagar</span>
          </div>
          <div class="wp-cal-views">
            ${[['month', 'Mês'], ['week', 'Semana'], ['day', 'Dia'], ['list', 'Lista']].map(([k, lbl]) => `
              <button type="button" class="wp-cal-view-btn ${wpState.calView === k ? 'active' : ''}" data-wp-cal-view="${k}">${lbl}</button>
            `).join('')}
          </div>
        </div>

        <div class="wp-cal-kpis">
          <div class="wp-cal-kpi inc"><div class="wp-kpi-lbl" style="color:#15803D">Receitas no mês</div><div class="wp-kpi-val" style="font-size:18px;color:#15803D">${esc(D.formatBrl(sum.realizedIncome))}</div></div>
          <div class="wp-cal-kpi exp"><div class="wp-kpi-lbl" style="color:#DC2626">Despesas no mês</div><div class="wp-kpi-val" style="font-size:18px;color:#DC2626">${esc(D.formatBrl(sum.realizedExpense))}</div></div>
          <div class="wp-cal-kpi rec"><div class="wp-kpi-lbl" style="color:#1D4ED8">A Receber</div><div class="wp-kpi-val" style="font-size:18px;color:#1D4ED8">${esc(D.formatBrl(sum.pendingReceivable))}</div></div>
          <div class="wp-cal-kpi pay"><div class="wp-kpi-lbl" style="color:#B45309">A Pagar</div><div class="wp-kpi-val" style="font-size:18px;color:#B45309">${esc(D.formatBrl(sum.pendingPayable))}</div></div>
          <div class="wp-cal-kpi bal"><div class="wp-kpi-lbl">Saldo do mês</div><div class="wp-kpi-val" style="font-size:18px">${esc(D.formatBrl(sum.balance))}</div></div>
        </div>

        ${bodyHtml}
      </div>
    `;
  }

  // ===== PAGE 5: Categorias (Tabela Configuração de Categorias) =====
  function renderCategoriesTable(ctx) {
    const { D, store, esc, normalizeSearchText } = ctx;
    const q = normalizeSearchText(wpState.catSearch);
    const filtered = store.categories.filter((c) => {
      if (wpState.catTypeFilter !== 'ALL' && c.type !== wpState.catTypeFilter) return false;
      if (q && !normalizeSearchText(c.name).includes(q) && !normalizeSearchText(c.description).includes(q)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      let cmp = 0;
      if (wpState.catSortCol === 'name') cmp = a.name.localeCompare(b.name, 'pt-BR');
      else if (wpState.catSortCol === 'type') cmp = a.type.localeCompare(b.type);
      else cmp = (Number(a.sortOrder || 0) - Number(b.sortOrder || 0)) || (a.id - b.id);
      return wpState.catSortDir === 'asc' ? cmp : -cmp;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / wpState.catPageSize));
    if (wpState.catPage > totalPages) wpState.catPage = totalPages;
    const startIdx = (wpState.catPage - 1) * wpState.catPageSize;
    const pageRows = filtered.slice(startIdx, startIdx + wpState.catPageSize);

    return `
      ${renderStandardTopbar(ctx, I.cat, 'Categorias', 'Gerencie as categorias de receitas, despesas e ambos os tipos.')}
      <div class="wp-canvas">
        <section class="wp-card">
          <div class="wp-table-toolbar">
            <h2 class="wp-card-title">${I.cat}<span>Configuração de Categorias</span></h2>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <input id="wp-cat-search" class="wp-input-sm" style="width:220px" type="search" value="${esc(wpState.catSearch)}" placeholder="Buscar categoria..." />
              <select id="wp-cat-type-filter" class="wp-input-sm" style="width:140px">
                <option value="ALL" ${wpState.catTypeFilter === 'ALL' ? 'selected' : ''}>Todos os tipos</option>
                <option value="EXPENSE" ${wpState.catTypeFilter === 'EXPENSE' ? 'selected' : ''}>Despesa</option>
                <option value="INCOME" ${wpState.catTypeFilter === 'INCOME' ? 'selected' : ''}>Receita</option>
                <option value="BOTH" ${wpState.catTypeFilter === 'BOTH' ? 'selected' : ''}>Ambas</option>
              </select>
              <button type="button" class="wp-btn-primary" id="wp-open-new-cat">${I.plus}<span>Nova Categoria</span></button>
            </div>
          </div>

          <div class="wp-table-wrap">
            <table class="wp-table">
              <thead>
                <tr>
                  <th class="sortable" data-wp-cat-sort="type">Tipo ↕</th>
                  <th>Ícone</th>
                  <th>Cor</th>
                  <th class="sortable" data-wp-cat-sort="name">Nome ↕</th>
                  <th>Descrição</th>
                  <th style="text-align:center">Ativa</th>
                  <th style="text-align:center">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${pageRows.length ? pageRows.map((cat) => {
                  const inUse = store.transactions.filter((t) => t.categoryId === cat.id).length;
                  const isSys = Boolean(cat.isSystem);
                  const typeBadge = cat.type === 'EXPENSE'
                    ? '<span class="wp-badge wp-badge-expense">↓ Despesa</span>'
                    : cat.type === 'INCOME'
                      ? '<span class="wp-badge wp-badge-income">↑ Receita</span>'
                      : '<span class="wp-badge wp-badge-both">⇄ Ambas</span>';
                  return `
                    <tr style="${cat.isActive === false ? 'opacity:0.62' : ''}">
                      <td>${typeBadge}</td>
                      <td>
                        <span class="cat-badge" style="width:34px;height:34px;border-radius:10px;background:${esc(cat.color)}20;color:${esc(cat.color)}">
                          ${D.renderIconSvg(cat.iconKey, 17, cat.color)}
                        </span>
                      </td>
                      <td><span class="wp-color-swatch" style="background:${esc(cat.color)}" title="${esc(cat.color)}"></span></td>
                      <td style="font-weight:700">
                        <span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">
                          <span>${esc(cat.name)}</span>
                          ${isSys ? '<span class="wp-badge wp-badge-system">🔒 Sistema</span>' : ''}
                        </span>
                      </td>
                      <td style="color:#475569">${esc(cat.description || (isSys ? 'Categoria especial do sistema (pagamento de crédito)' : '—'))}</td>
                      <td style="text-align:center">
                        <label class="cf-switch" title="${isSys ? 'Categoria protegida do sistema (sempre ativa)' : (cat.isActive !== false ? 'Categoria ativa' : 'Categoria inativa')}" style="${isSys ? 'opacity:0.6;cursor:not-allowed' : ''}">
                          <input type="checkbox" data-wp-cat-active="${cat.id}" ${cat.isActive !== false ? 'checked' : ''} ${isSys ? 'disabled' : ''} />
                          <span class="cf-switch-slider"></span>
                        </label>
                      </td>
                      <td style="text-align:center;white-space:nowrap">
                        <div style="display:inline-flex;gap:6px">
                          <button type="button" class="wp-icon-action" data-wp-edit-cat="${cat.id}" aria-label="Editar">${I.edit}</button>
                          ${isSys
                            ? `<button type="button" class="wp-icon-action" disabled title="Categoria protegida do sistema" aria-label="Protegida">🔒</button>`
                            : `<button type="button" class="wp-icon-action danger" data-wp-del-cat="${cat.id}" ${inUse > 0 ? `title="Em uso por ${inUse} lançamento(s)"` : ''} aria-label="Excluir">${I.trash}</button>`}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('') : `
                  <tr><td colspan="7" style="text-align:center;padding:30px;color:#64748B">Nenhuma categoria encontrada.</td></tr>
                `}
              </tbody>
            </table>
          </div>

          <div class="wp-pagination">
            <span>Mostrando ${total ? startIdx + 1 : 0} a ${Math.min(startIdx + wpState.catPageSize, total)} de ${total} categorias</span>
            <div style="display:flex;align-items:center;gap:10px">
              <div class="wp-page-btns">
                <button type="button" class="wp-page-btn" data-wp-cat-page="${wpState.catPage - 1}" ${wpState.catPage <= 1 ? 'disabled' : ''}>‹</button>
                ${Array.from({ length: totalPages }, (_, idx) => idx + 1)
                  .map((p) => `<button type="button" class="wp-page-btn ${p === wpState.catPage ? 'active' : ''}" data-wp-cat-page="${p}">${p}</button>`)
                  .join('')}
                <button type="button" class="wp-page-btn" data-wp-cat-page="${wpState.catPage + 1}" ${wpState.catPage >= totalPages ? 'disabled' : ''}>›</button>
              </div>
              <select id="wp-cat-pagesize" class="wp-input-sm" style="width:auto;height:32px;font-size:12px">
                ${[10, 25, 50].map((n) => `<option value="${n}" ${wpState.catPageSize === n ? 'selected' : ''}>${n} por página</option>`).join('')}
              </select>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // ===== PAGE 6: Nova / Editar Categoria (2-Column Form) =====
  function renderCategoryFormPage(ctx) {
    const { D, esc } = ctx;
    const f = wpState.catForm;
    const isEdit = Boolean(wpState.editCatId);
    const isSys = Boolean(f.isSystem);
    return `
      ${renderStandardTopbar(ctx, I.cat, 'Categorias', 'Gerencie as categorias de receitas, despesas e ambos os tipos.')}
      <div class="wp-canvas">
        <form class="wp-card" id="wp-cat-form" style="display:flex;flex-direction:column;gap:18px">
          <div style="display:flex;align-items:center;gap:12px;padding-bottom:14px;border-bottom:1px solid #EEF2F8">
            <button type="button" class="wp-btn-primary" style="width:40px;height:36px;padding:0;border-radius:10px" data-wp-nav="categories" aria-label="Voltar">${I.left}</button>
            <div>
              <h2 class="wp-card-title">${isEdit ? 'Editar Categoria' : 'Nova Categoria'} ${isSys ? '<span class="wp-badge wp-badge-system">🔒 Sistema</span>' : ''}</h2>
              <div class="text-sec" style="font-size:12.5px">${isSys ? 'Categoria especial do sistema: nome, ícone, cor e descrição podem ser personalizados; tipo e ativação são protegidos.' : 'Defina as informações da categoria.'}</div>
            </div>
          </div>

          <div class="wp-cat-form-grid">
            <div style="display:flex;flex-direction:column;gap:16px">
              <div class="field-group">
                <label class="field-label" for="wpcf-name">Nome da categoria <span style="color:#DC2626">*</span></label>
                <input id="wpcf-name" class="input-control" style="background:#fff;height:44px" value="${esc(f.name)}" placeholder="Ex.: Comida, Salário, Transporte" required />
              </div>

              <div class="field-group">
                <label class="field-label">Tipo da categoria <span style="color:#DC2626">*</span> ${isSys ? '<span class="wp-badge wp-badge-system">Fixo em Despesa</span>' : ''}</label>
                <div class="wp-cat-type-cards" style="${isSys ? 'opacity:0.6' : ''}">
                  <button type="button" class="wp-cat-type-card exp ${f.type === 'EXPENSE' ? 'active' : ''}" data-wpcf-type="EXPENSE" ${isSys ? 'disabled' : ''}>↓ Despesa</button>
                  <button type="button" class="wp-cat-type-card inc ${f.type === 'INCOME' ? 'active' : ''}" data-wpcf-type="INCOME" ${isSys ? 'disabled' : ''}>↑ Receita</button>
                  <button type="button" class="wp-cat-type-card both ${f.type === 'BOTH' ? 'active' : ''}" data-wpcf-type="BOTH" ${isSys ? 'disabled' : ''}>⇄ Ambas</button>
                </div>
              </div>

              <div class="field-group">
                <label class="field-label" for="wpcf-desc">Descrição</label>
                <textarea id="wpcf-desc" class="input-control" style="height:86px;padding:10px 14px;background:#fff;resize:vertical" placeholder="Descreva a finalidade da categoria...">${esc(f.description)}</textarea>
              </div>

              <div class="field-group">
                <label class="field-label">Status da categoria</label>
                <div style="padding:12px 14px;border-radius:12px;background:#ECFDF5;border:1px solid #BBF7D0;display:flex;align-items:center;gap:14px;${isSys ? 'opacity:0.7' : ''}">
                  <label class="cf-switch">
                    <input type="checkbox" id="wpcf-active" ${f.isActive ? 'checked' : ''} ${isSys ? 'disabled' : ''} />
                    <span class="cf-switch-slider"></span>
                  </label>
                  <div>
                    <div style="font-weight:700;font-size:13.5px;color:#162033">${f.isActive ? 'Ativa' : 'Inativa'}</div>
                    <div style="font-size:12px;color:#475569">${isSys ? 'Categoria especial do sistema permanece sempre ativa.' : (f.isActive ? 'A categoria estará disponível para uso nos registros.' : 'Oculta para novos lançamentos (histórico preservado).')}</div>
                  </div>
                </div>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:16px">
              <div class="field-group">
                <label class="field-label">Ícone da categoria <span style="color:#DC2626">*</span></label>
                <div class="wp-icon-tile-grid">
                  ${D.ICONS.map((ic) => {
                    const sel = f.iconKey === ic.key;
                    return `
                      <button type="button" class="wp-icon-tile" data-wpcf-icon="${ic.key}"
                        style="${sel ? `background:${esc(f.color)}18;border-color:${esc(f.color)};color:${esc(f.color)}` : ''}">
                        ${D.renderIconSvg(ic.key, 19, sel ? f.color : '#334155')}
                        <span>${esc(ic.label)}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <div class="field-group">
                <label class="field-label">Cor da categoria <span style="color:#DC2626">*</span></label>
                <div style="display:flex;flex-wrap:wrap;gap:9px">
                  ${D.PRESET_COLORS.map((hex) => `
                    <button type="button" class="color-dot ${f.color.toLowerCase() === hex.toLowerCase() ? 'selected' : ''}"
                      style="width:32px;height:32px;background:${hex}" data-wpcf-color="${hex}" aria-label="Cor ${hex}">
                      ${f.color.toLowerCase() === hex.toLowerCase() ? '✓' : ''}
                    </button>
                  `).join('')}
                </div>
                <label class="btn-outline" style="margin-top:8px;height:40px;cursor:pointer">
                  Outra cor:
                  <input type="color" id="wpcf-custom-color" value="${esc(f.color)}" style="width:28px;height:22px;border:none;background:none;cursor:pointer" />
                </label>
              </div>
            </div>
          </div>

          ${f.error ? `<div class="error-banner">${esc(f.error)}</div>` : ''}

          <div class="grid-2" style="padding-top:8px;border-top:1px solid #EEF2F8">
            <button type="button" class="btn-outline" data-wp-nav="categories">✕ Cancelar</button>
            <button type="submit" class="wp-btn-primary" style="height:46px;border-radius:12px" ${f.saving ? 'disabled' : ''}>
              ${I.save}<span>${f.saving ? 'Salvando...' : 'Salvar Categoria'}</span>
            </button>
          </div>
        </form>
      </div>
    `;
  }

  // ===== PAGE 7: Limites de Despesas =====
  function renderLimitsPage(ctx) {
    const { D, store, ui, esc, catById } = ctx;
    const snap = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const expCats = store.categories.filter((c) => c.isActive !== false && (c.type === 'EXPENSE' || c.type === 'BOTH'));
    const usedIds = new Set(store.limits.map((l) => l.categoryId));
    const availableCats = expCats.filter((c) => !usedIds.has(c.id));
    const dropdownCats = availableCats.length ? availableCats : expCats;
    const monthLabel = `${D.MONTHS[ui.selectedMonth.month - 1]} ${ui.selectedMonth.year}`;

    return `
      ${renderStandardTopbar(ctx, I.lim, 'Limites de Despesas', `Controle o consumo em ${monthLabel} (pagas + crédito). Para Despesas no Crédito, o limite acompanha a dívida acumulada.`)}
      <div class="wp-canvas wp-canvas-narrow">
        <section class="wp-card">
          <div class="wp-card-head">
            <div style="display:flex;align-items:center;gap:12px">
              <button type="button" class="wp-btn-primary" style="width:38px;height:34px;padding:0;border-radius:9px" data-wp-nav="home">${I.left}</button>
              <div>
                <h2 class="wp-card-title">Limites por Categoria</h2>
                <div class="text-sec" style="font-size:12px">Categorias comuns somam pagas + compras no crédito. Despesas no Crédito define teto sobre a dívida acumulada.</div>
              </div>
            </div>
            <select id="wp-month-select" class="wp-input-sm" style="width:auto;font-weight:700">${buildMonthOptions(ui.selectedMonth, D)}</select>
          </div>

          <div style="display:flex;flex-direction:column;gap:12px">
            ${store.limits.length ? store.limits.map((lim) => {
              const cat = catById(lim.categoryId);
              const isCreditCat = D.isCreditPaymentCategory(cat);
              const c = snap.consumptionByCat.get(lim.categoryId) || { paidCents: 0, creditCents: 0, totalCents: 0 };
              const spent = isCreditCat ? snap.creditDebt : c.totalCents;
              const avail = Math.max(0, lim.limitCents - spent);
              const pct = lim.limitCents > 0 ? Math.round((spent / lim.limitCents) * 100) : 0;
              const warn = pct >= 80;
              const barColor = pct >= 100 ? '#DC2626' : warn ? '#EA580C' : (isCreditCat ? '#2455D6' : '#16A34A');
              const paidPct = !isCreditCat && lim.limitCents > 0 ? Math.min(100, (c.paidCents / lim.limitCents) * 100) : 0;
              const credPct = !isCreditCat && lim.limitCents > 0 ? Math.min(100 - paidPct, (c.creditCents / lim.limitCents) * 100) : 0;
              const showDual = !isCreditCat && c.creditCents > 0 && !warn;
              return `
                <div style="border:1px solid #E2E9F4;border-radius:14px;padding:14px 16px;background:#FAFBFD">
                  <div style="display:flex;align-items:center;gap:12px">
                    <span class="cat-badge" style="width:40px;height:40px;background:${esc(cat.color)}22;color:${esc(cat.color)}">${D.renderIconSvg(cat.iconKey, 19, cat.color)}</span>
                    <div style="flex:1;min-width:0">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                        <span style="font-weight:700;font-size:14.5px;display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">
                          <span>${esc(cat.name)}</span>
                          ${isCreditCat ? '<span class="wp-badge wp-badge-credit" style="font-size:10.5px;padding:2px 8px">Dívida acumulada</span>' : ''}
                        </span>
                        <span style="font-weight:800;font-size:14px;color:${barColor}">${pct}%</span>
                      </div>
                      <div style="font-size:12.5px;color:#64748B">${esc(D.formatBrl(spent))} de ${esc(D.formatBrl(lim.limitCents))}</div>
                      ${showDual ? `
                        <div class="progress-track dual" style="margin-top:8px">
                          <div class="progress-fill" style="width:${paidPct}%;background:#16A34A;border-radius:999px 0 0 999px"></div>
                          <div class="progress-fill-credit" style="width:${credPct}%;border-radius:0 999px 999px 0"></div>
                        </div>
                      ` : `<div class="progress-track" style="margin-top:8px"><div class="progress-fill" style="width:${Math.min(100, pct)}%;background:${barColor}"></div></div>`}
                      <div style="font-size:11.5px;color:#475569;margin-top:6px">
                        ${isCreditCat
                          ? `Teto pessoal da dívida no crédito · Disponível: <b>${esc(D.formatBrl(avail))}</b>`
                          : `Realizadas: <b>${esc(D.formatBrl(c.paidCents, { dropZeroCents: true }))}</b> · No crédito: <b style="color:#1D4ED8">${esc(D.formatBrl(c.creditCents, { dropZeroCents: true }))}</b> · Disponível: <b>${esc(D.formatBrl(avail, { dropZeroCents: true }))}</b>`}
                      </div>
                    </div>
                    <button type="button" class="wp-icon-action" data-wp-edit-limit="${lim.categoryId}" aria-label="Editar limite">${I.edit}</button>
                    <button type="button" class="wp-icon-action danger" data-wp-del-limit="${lim.categoryId}" aria-label="Excluir limite">${I.trash}</button>
                  </div>
                  ${warn ? `<div class="amber-banner" style="margin-top:10px"><span style="color:#D97706;font-weight:800">⚠</span><span>${pct >= 100 ? (isCreditCat ? `Sua dívida no crédito ultrapassou o limite definido (${pct}%).` : `Você ultrapassou o limite desta categoria (${pct}%).`) : (isCreditCat ? `Sua dívida no crédito já atingiu ${pct}% do limite.` : `Você já usou ${pct}% do limite desta categoria.`)}</span></div>` : ''}
                </div>
              `;
            }).join('') : '<div class="text-sec" style="padding:20px;text-align:center">Nenhum limite cadastrado. Adicione seu primeiro limite abaixo.</div>'}
          </div>
        </section>

        <form class="wp-card" id="wp-new-limit-form" style="display:flex;flex-direction:column;gap:14px">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="wp-btn-primary" style="width:32px;height:32px;padding:0;border-radius:9px">${I.plus}</span>
            <div>
              <h2 class="wp-card-title" style="font-size:16px">Novo Limite</h2>
              <div class="text-sec" style="font-size:12px">Defina um limite de gastos por categoria ou um teto para a dívida no crédito.</div>
            </div>
          </div>
          <div class="grid-2">
            <div class="field-group">
              <label class="field-label" for="wp-lim-cat">Categoria <span style="color:#DC2626">*</span></label>
              <select id="wp-lim-cat" class="input-control" style="background:#fff;height:44px">
                ${dropdownCats.map((c) => `<option value="${c.id}">${esc(c.name)}${D.isCreditPaymentCategory(c) ? ' (Dívida acumulada)' : ''}</option>`).join('')}
              </select>
            </div>
            <div class="field-group">
              <label class="field-label" for="wp-lim-val">Limite (R$) <span style="color:#DC2626">*</span></label>
              <input id="wp-lim-val" class="input-control" style="background:#fff;height:44px" inputmode="decimal" placeholder="0,00" required />
            </div>
          </div>
          <button type="submit" class="wp-btn-primary" style="width:100%;height:44px;border-radius:12px">${I.plus}<span>Adicionar Limite</span></button>
        </form>
      </div>
    `;
  }

  // ===== PAGE 8: Perfil do Usuário (Editar meus dados) + Hub Perfil =====
  function renderEditProfilePage(ctx) {
    const { store, esc, avatarHtml } = ctx;
    const u = store.user;
    return `
      ${renderStandardTopbar(ctx, I.user, 'Perfil do Usuário', 'Gerencie suas informações pessoais, foto e senha.')}
      <div class="wp-canvas wp-canvas-narrow">
        <section class="wp-card">
          <div style="margin-bottom:14px">
            <h2 class="wp-card-title">${I.camera}<span>Foto do perfil</span></h2>
            <div class="text-sec" style="font-size:12px;margin-top:2px">Sua foto será exibida no menu e em outras áreas do sistema.</div>
          </div>
          <div class="wp-avatar-edit-row">
            <div class="wp-avatar-wrap">
              ${avatarHtml(92)}
              <label class="wp-avatar-cam" title="Trocar foto">
                ${I.camera}
                <input type="file" id="wp-photo-input" accept="image/*" hidden />
              </label>
            </div>
            <div style="flex:1;display:flex;flex-direction:column;gap:9px">
              <label class="btn-outline" style="height:40px;cursor:pointer">
                ↑ Trocar foto
                <input type="file" id="wp-photo-input-btn" accept="image/*" hidden />
              </label>
              <button type="button" class="btn-outline-red" style="height:40px" id="wp-remove-photo-btn" ${u.photoDataUrl ? '' : 'disabled'}>Remover foto</button>
              <div class="text-sec" style="font-size:12px">A foto é redimensionada antes de salvar e substituirá a atual no perfil e no início.</div>
            </div>
          </div>
        </section>

        <form class="wp-card" id="wp-edit-identity-form" style="display:flex;flex-direction:column;gap:14px">
          <div>
            <h2 class="wp-card-title">${I.user}<span>Dados pessoais</span></h2>
            <div class="text-sec" style="font-size:12px;margin-top:2px">Atualize suas informações de identificação e contato.</div>
          </div>
          <div class="grid-2">
            <div class="field-group">
              <label class="field-label" for="wpep-name">Nome completo <span style="color:#DC2626">*</span></label>
              <input id="wpep-name" class="input-control" style="background:#fff;height:44px" value="${esc(u.name)}" required />
            </div>
            <div class="field-group">
              <label class="field-label" for="wpep-email">E-mail <span style="color:#DC2626">*</span></label>
              <input id="wpep-email" class="input-control" style="background:#fff;height:44px" type="email" value="${esc(u.email)}" required />
            </div>
          </div>
          <div id="wpep-id-err"></div>
          <button type="submit" class="wp-btn-primary" style="width:100%;height:44px;border-radius:12px">${I.save}<span>Salvar alterações</span></button>
        </form>

        <form class="wp-card" id="wp-change-pass-form" style="display:flex;flex-direction:column;gap:13px">
          <div>
            <h2 class="wp-card-title">Alterar senha</h2>
            <div class="text-sec" style="font-size:12px;margin-top:2px">Defina uma nova senha de acesso ao sistema.</div>
          </div>
          <div class="field-group">
            <label class="field-label" for="wpcp-curr">Senha atual <span style="color:#DC2626">*</span></label>
            <div class="input-wrap">
              <input id="wpcp-curr" class="input-control with-right-btn" style="background:#fff;height:44px" type="password" placeholder="Digite sua senha atual" required />
              <button type="button" class="input-eye-btn" data-toggle-eye="wpcp-curr">${I.eye}</button>
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="wpcp-new">Nova senha <span style="color:#DC2626">*</span></label>
            <div class="input-wrap">
              <input id="wpcp-new" class="input-control with-right-btn" style="background:#fff;height:44px" type="password" placeholder="Pelo menos 6 caracteres" required />
              <button type="button" class="input-eye-btn" data-toggle-eye="wpcp-new">${I.eye}</button>
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="wpcp-conf">Confirmar nova senha <span style="color:#DC2626">*</span></label>
            <div class="input-wrap">
              <input id="wpcp-conf" class="input-control with-right-btn" style="background:#fff;height:44px" type="password" placeholder="Repita a nova senha" required />
              <button type="button" class="input-eye-btn" data-toggle-eye="wpcp-conf">${I.eye}</button>
            </div>
          </div>
          <div id="wpcp-err"></div>
          <button type="submit" class="wp-btn-primary" style="width:100%;height:44px;border-radius:12px">Alterar senha</button>
        </form>
      </div>
    `;
  }

  function renderProfileHub(ctx) {
    const { store, ui, esc, avatarHtml, APP_VERSION, APP_BUILD_DATE } = ctx;
    const u = store.user;
    return `
      ${renderStandardTopbar(ctx, I.user, 'Perfil e Preferências', 'Controle o modo de exibição, sincronização e acesso da sua conta.')}
      <div class="wp-canvas wp-canvas-narrow">
        <section class="wp-card" style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:14px">
            ${avatarHtml(60)}
            <div>
              <div class="display-font" style="font-size:20px;font-weight:700">${esc(u.name)}</div>
              <div class="text-sec" style="font-size:13px">${esc(u.email)}</div>
            </div>
          </div>
          <button type="button" class="wp-btn-primary" data-wp-nav="edit_profile">Editar meus dados</button>
        </section>

        <section class="wp-card">
          <div class="cf-switch-row">
            <div>
              <div style="font-weight:700;font-size:15px">Full Layout WebPC</div>
              <div class="text-sec" style="font-size:12.5px;margin-top:2px">
                Ative para usar o layout completo de computador (sidebar, tabelas, calendário e relatórios). Desative para voltar ao modo WebApp celular.
              </div>
            </div>
            <label class="cf-switch" aria-label="Alternar Full Layout WebPC">
              <input type="checkbox" id="full-layout-webpc-toggle" ${ui.fullLayoutWebPc ? 'checked' : ''} />
              <span class="cf-switch-slider"></span>
            </label>
          </div>
        </section>

        <section class="wp-card" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap">
          <div>
            <div style="font-weight:700;font-size:15px">Sincronização na nuvem</div>
            <div class="text-sec" style="font-size:12.5px;margin-top:2px">Seu perfil, categorias, transações e limites estão conectados ao Supabase.</div>
          </div>
          <button type="button" class="wp-btn-outline" id="wp-sync-cloud-btn" style="height:40px">↻ Sincronizar agora</button>
        </section>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <button type="button" class="btn-outline-red" id="wp-signout-btn" style="width:auto;padding:0 24px">Sair da conta</button>
          <div class="app-version-footer" style="padding:0">
            <span class="app-version-pill">Versão ${esc(APP_VERSION)}</span>
            <span>Build ${esc(APP_BUILD_DATE)}</span>
            <span>· Modo WebPC</span>
          </div>
        </div>
      </div>
    `;
  }

  // ===== PAGE 9: Relatórios Hub =====
  function renderReportsHub(ctx) {
    const { D, store, ui, esc, catById } = ctx;
    const sum = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);

    const otherReports = [
      ['credit_statement', 'Extrato do crédito', 'Saldo anterior, novos créditos, pagamentos e dívida acumulada mês a mês.', '#DBEAFE', '#1D4ED8', '💳'],
      ['future_installments', 'Parcelas futuras', 'Compromissos de compras no crédito nos próximos meses.', '#EEF2FF', '#4338CA', '📅'],
      ['credit_by_cat', 'Crédito por categoria', 'Distribuição das compras no crédito por categoria original no mês.', '#E0E7FF', '#2455D6', '◔'],
      ['consumption_vs_cash', 'Consumo × desembolso', 'Compare o consumo total do mês com o que realmente saiu do caixa.', '#FEF3C7', '#B45309', '⚖'],
      ['income_by_cat', 'Receitas por categoria', 'Detalhamento de todas as receitas por categoria.', '#DCFCE7', '#16A34A', '↗'],
      ['expense_by_period', 'Despesas por período', 'Total de gastos em um período personalizado.', '#FEE2E2', '#DC2626', '▦'],
      ['receivable', 'A receber', 'Lista e totais de valores que você tem a receber.', '#DBEAFE', '#2563EB', '◷'],
      ['payable', 'A pagar', 'Lista de pendentes + dívida acumulada no crédito.', '#FEF3C7', '#D97706', '◷'],
      ['cashflow', 'Fluxo de caixa', 'Entradas e saídas reais de dinheiro dia a dia.', '#F3E8FF', '#7C3AED', '⇄'],
      ['compare', 'Comparativo de períodos', 'Compare receitas e despesas entre meses.', '#DBEAFE', '#1D4ED8', '▮'],
      ['top_expenses', 'Top despesas', 'As maiores despesas registradas no mês.', '#FEF3C7', '#D97706', '★'],
      ['export_all', 'Exportar dados', 'Gere um relatório em CSV, JSON ou impressão.', '#E0E7FF', '#1D35A8', '↓']
    ];

    return `
      ${renderStandardTopbar(ctx, I.rep, 'Relatórios', 'Acompanhe sua vida financeira com relatórios e análises completas.')}
      <div class="wp-canvas">
        <section class="wp-card">
          <div class="wp-card-head">
            <div>
              <h2 class="wp-card-title">${I.rep}<span>Relatórios principais</span></h2>
              <div class="text-sec" style="font-size:12px;margin-top:2px">Visões resumidas e gráficas da sua vida financeira.</div>
            </div>
            <select id="wp-month-select" class="wp-input-sm" style="width:auto;font-weight:700">${buildMonthOptions(ui.selectedMonth, D)}</select>
          </div>

          <div class="wp-rep-main-grid">
            <button type="button" class="wp-rep-card" data-wp-report="summary">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span style="font-weight:700;font-size:14px">Resumo financeiro</span>
                <span class="text-muted">${I.right}</span>
              </div>
              <div class="text-sec" style="font-size:11.5px">Visão geral de receitas, despesas e crédito do período.</div>
              <div style="display:flex;flex-direction:column;gap:7px;margin-top:6px;font-size:13px">
                <div style="display:flex;justify-content:space-between"><span class="text-sec">Receitas</span><b class="text-green">${esc(D.formatBrl(sum.realizedIncome))}</b></div>
                <div style="display:flex;justify-content:space-between"><span class="text-sec">Despesas (caixa)</span><b class="text-red">${esc(D.formatBrl(sum.realizedExpense))}</b></div>
                <div style="display:flex;justify-content:space-between"><span class="text-sec">Crédito acumulado</span><b style="color:#1D4ED8">${esc(D.formatBrl(sum.creditDebt))}</b></div>
                <div style="border-top:1px solid #EEF2F8;padding-top:7px;display:flex;justify-content:space-between"><b>Saldo</b><b style="color:#1B41C4">${esc(D.formatBrl(sum.balance))}</b></div>
              </div>
            </button>

            <button type="button" class="wp-rep-card" data-wp-report="expense_by_cat">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span style="font-weight:700;font-size:14px">Consumo por categoria</span>
                <span class="text-muted">${I.right}</span>
              </div>
              <div class="text-sec" style="font-size:11.5px">Despesas pagas + compras no crédito.</div>
              ${renderCategoryDonutBlock(ctx, { compact: true })}
            </button>

            <button type="button" class="wp-rep-card" data-wp-report="compare">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span style="font-weight:700;font-size:14px">Evolução mensal</span>
                <span class="text-muted">${I.right}</span>
              </div>
              <div class="text-sec" style="font-size:11.5px">Compare receitas e desembolsos ao longo dos meses.</div>
              ${renderSixMonthBarsSvg(ctx, { compact: true })}
            </button>

            <button type="button" class="wp-rep-card" data-wp-nav="limits">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span style="font-weight:700;font-size:14px">Limites de despesas</span>
                <span class="text-muted">${I.right}</span>
              </div>
              <div class="text-sec" style="font-size:11.5px">Acompanhe o uso dos limites por categoria.</div>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">
                ${store.limits.length ? store.limits.slice(0, 4).map((l) => {
                  const cat = catById(l.categoryId);
                  const isCreditCat = D.isCreditPaymentCategory(cat);
                  const spent = isCreditCat ? sum.creditDebt : (sum.consumptionByCat.get(l.categoryId)?.totalCents || 0);
                  const pct = l.limitCents > 0 ? Math.round((spent / l.limitCents) * 100) : 0;
                  const col = pct >= 100 ? '#DC2626' : pct >= 80 ? '#EA580C' : (isCreditCat ? '#2455D6' : '#16A34A');
                  return `
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:12px">
                        <span style="font-weight:700">${esc(cat.name)}</span>
                        <span style="font-weight:800;color:${col}">${pct}%</span>
                      </div>
                      <div class="progress-track" style="height:6px;margin-top:3px"><div class="progress-fill" style="width:${Math.min(100, pct)}%;background:${col}"></div></div>
                    </div>
                  `;
                }).join('') : '<div class="text-sec" style="font-size:12px">Sem limites configurados.</div>'}
              </div>
            </button>
          </div>
        </section>

        <section class="wp-card">
          <div style="margin-bottom:14px">
            <h2 class="wp-card-title">Outros relatórios</h2>
            <div class="text-sec" style="font-size:12px;margin-top:2px">Relatórios específicos de crédito, consumo e fluxo de caixa.</div>
          </div>
          <div class="wp-rep-other-grid">
            ${otherReports.map(([key, title, sub, bg, fg, sym]) => `
              <button type="button" class="wp-rep-other-card" data-wp-report="${key}">
                <span style="width:38px;height:38px;border-radius:11px;background:${bg};color:${fg};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;flex-shrink:0">${sym}</span>
                <div style="flex:1;min-width:0">
                  <div style="font-weight:700;font-size:13.5px;color:#162033">${title}</div>
                  <div class="text-sec" style="font-size:11.5px;margin-top:2px;line-height:1.35">${sub}</div>
                </div>
                <span class="text-muted">${I.right}</span>
              </button>
            `).join('')}
          </div>
        </section>

        <section class="wp-rep-custom-banner">
          <div>
            <h2 class="wp-card-title">Relatório personalizado</h2>
            <div class="text-sec" style="font-size:12.5px;margin-top:3px">Escolha os filtros, categorias e período para gerar um relatório do seu jeito.</div>
          </div>
          <button type="button" class="wp-btn-primary" id="wp-open-custom-report">${I.plus}<span>Criar relatório</span></button>
        </section>
      </div>
    `;
  }

  function openReportDetailModal(ctx, reportKey) {
    const { D, store, ui, esc, catById, openModal, closeModal } = ctx;
    const sum = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const monthLabel = `${D.MONTHS[ui.selectedMonth.month - 1]} ${ui.selectedMonth.year}`;

    if (reportKey === 'export_all') {
      openModal(`
        <h3>Exportar dados</h3>
        <p class="text-sec" style="font-size:13px;margin:0">Exporte todos os lançamentos (${store.transactions.length}) ou apenas ${esc(monthLabel)} (${sum.monthTxs.length}).</p>
        <div class="grid-2">
          <button type="button" class="wp-btn-outline" id="wpr-exp-month-csv" style="height:42px">CSV (${esc(monthLabel)})</button>
          <button type="button" class="wp-btn-outline" id="wpr-exp-all-csv" style="height:42px">CSV (Todos)</button>
          <button type="button" class="wp-btn-outline" id="wpr-exp-all-json" style="height:42px">JSON (Todos)</button>
          <button type="button" class="wp-btn-primary" id="wpr-exp-print" style="height:42px">Imprimir / PDF</button>
        </div>
        <button type="button" class="btn-outline" id="wpr-close">Fechar</button>
      `);
      document.getElementById('wpr-exp-month-csv').addEventListener('click', () => exportTransactionsCsv(ctx, sum.monthTxs));
      document.getElementById('wpr-exp-all-csv').addEventListener('click', () => exportTransactionsCsv(ctx, store.transactions));
      document.getElementById('wpr-exp-all-json').addEventListener('click', () => exportTransactionsJson(ctx, store.transactions));
      document.getElementById('wpr-exp-print').addEventListener('click', () => { closeModal(); window.print(); });
      document.getElementById('wpr-close').addEventListener('click', closeModal);
      return;
    }

    let title = 'Relatório';
    let rowsHtml = '';
    let exportList = sum.monthTxs;
    let customCsvHandler = null;

    if (reportKey === 'credit_statement') {
      title = `Extrato do crédito · últimos 6 meses até ${monthLabel}`;
      const stmt = D.computeCreditStatement(store.transactions, store.categories, ui.selectedMonth, 6);
      rowsHtml = `
        <div style="display:grid;grid-template-columns:82px 1fr 1fr 1fr 1fr;gap:6px;font-size:11px;color:#64748B;font-weight:700;padding-bottom:6px;border-bottom:1px solid #E2E9F4">
          <span>Mês</span><span style="text-align:right">Anterior</span><span style="text-align:right">Novo crédito</span><span style="text-align:right">Pagamento</span><span style="text-align:right">Dívida final</span>
        </div>
        ${stmt.map((r) => `
          <div style="display:grid;grid-template-columns:82px 1fr 1fr 1fr 1fr;gap:6px;padding:8px 0;border-bottom:1px solid #EEF2F8;font-size:12px;align-items:center">
            <b>${esc(D.MONTHS_SHORT[r.ym.month - 1])}/${r.ym.year}</b>
            <span style="text-align:right;color:#475569">${esc(D.formatBrl(r.prevDebt, { dropZeroCents: true }))}</span>
            <span style="text-align:right;color:#1D4ED8;font-weight:700">${esc(D.formatBrl(r.newCredit, { dropZeroCents: true }))}</span>
            <span style="text-align:right;color:#16A34A;font-weight:700">${esc(D.formatBrl(r.paid, { dropZeroCents: true }))}</span>
            <b style="text-align:right;color:${r.endDebt > 0 ? '#DC2626' : '#16A34A'}">${esc(D.formatBrl(r.endDebt, { dropZeroCents: true }))}</b>
          </div>
        `).join('')}
        <div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:#EFF4FF;display:flex;justify-content:space-between;font-size:12.5px">
          <span>Parcelas futuras após ${esc(monthLabel)}: <b>${esc(D.formatBrl(sum.creditFutureInstallments))}</b></span>
          <b style="color:#1D4ED8">Compromissos: ${esc(D.formatBrl(sum.creditTotalCommitments))}</b>
        </div>
      `;
      customCsvHandler = () => {
        const header = ['Mês', 'Saldo anterior (R$)', 'Novo crédito (R$)', 'Pagamentos (R$)', 'Dívida final (R$)'];
        const csvRows = stmt.map((r) => [
          `${D.MONTHS_SHORT[r.ym.month - 1]}/${r.ym.year}`,
          (r.prevDebt / 100).toFixed(2).replace('.', ','),
          (r.newCredit / 100).toFixed(2).replace('.', ','),
          (r.paid / 100).toFixed(2).replace('.', ','),
          (r.endDebt / 100).toFixed(2).replace('.', ',')
        ].map((v) => `"${v}"`).join(';'));
        downloadFile('extrato-credito.csv', '\uFEFF' + [header.join(';'), ...csvRows].join('\r\n'), 'text/csv;charset=utf-8');
        ctx.showToast('Extrato do crédito exportado em CSV.');
      };
    } else if (reportKey === 'future_installments') {
      title = `Parcelas futuras no crédito · após ${monthLabel}`;
      const groups = D.computeFutureInstallmentsByMonth(store.transactions, ui.selectedMonth);
      exportList = groups.flatMap((g) => g.items);
      const grandTotal = groups.reduce((s, g) => s + g.totalCents, 0);
      rowsHtml = groups.length ? `
        ${groups.map((g) => `
          <div style="margin-bottom:10px;border:1px solid #E2E9F4;border-radius:12px;overflow:hidden">
            <div style="background:#F4F7FC;padding:8px 12px;display:flex;justify-content:space-between;font-size:12.5px;font-weight:700">
              <span>${esc(D.MONTHS[g.ym.month - 1])} ${g.ym.year} (${g.items.length})</span>
              <span style="color:#4338CA">${esc(D.formatBrl(g.totalCents))}</span>
            </div>
            ${g.items.map((t) => {
              const tag = D.formatInstallmentTag(t);
              return `<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 12px;border-top:1px solid #EEF2F8;font-size:12px">
                <span>${esc(D.formatDateBr(t.year, t.month, t.day))} · <b>${esc(catById(t.categoryId).name)}</b> ${t.note ? '— ' + esc(t.note) : ''} ${tag ? `<span style="color:#4338CA;font-weight:700">(${esc(tag)})</span>` : ''}</span>
                <b style="color:#1D4ED8">${esc(D.formatBrl(t.amountCents))}</b>
              </div>`;
            }).join('')}
          </div>
        `).join('')}
        <div style="padding:10px 12px;border-radius:10px;background:#EEF2FF;display:flex;justify-content:space-between;font-size:13px;font-weight:700">
          <span>Total de parcelas futuras</span>
          <span style="color:#4338CA">${esc(D.formatBrl(grandTotal))}</span>
        </div>
      ` : '<div class="text-sec">Nenhuma parcela futura no crédito após este mês.</div>';
    } else if (reportKey === 'credit_by_cat') {
      title = `Crédito por categoria · ${monthLabel}`;
      const creditTxs = sum.monthTxs.filter((t) => t.isCredit);
      exportList = creditTxs;
      const map = new Map();
      creditTxs.forEach((t) => map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amountCents));
      const items = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
      const tot = items.reduce((s, [, v]) => s + v, 0);
      rowsHtml = items.length
        ? items.map(([cid, v]) => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #EEF2F8"><span><b>${esc(catById(cid).name)}</b> (${tot ? Math.round((v / tot) * 100) : 0}%)</span><b style="color:#1D4ED8">${esc(D.formatBrl(v))}</b></div>`).join('')
          + `<div style="display:flex;justify-content:space-between;padding:10px 0 0;font-weight:800"><span>Total no crédito em ${esc(monthLabel)}</span><span style="color:#1D4ED8">${esc(D.formatBrl(tot))}</span></div>`
        : '<div class="text-sec">Nenhuma compra no crédito registrada neste mês.</div>';
    } else if (reportKey === 'consumption_vs_cash') {
      title = `Consumo × desembolso · ${monthLabel}`;
      const diff = sum.totalConsumption - sum.realizedExpense;
      rowsHtml = `
        <div style="display:flex;flex-direction:column;gap:10px;font-size:13px">
          <div style="padding:12px;border-radius:12px;background:#F4F7FC;border:1px solid #E2E9F4;display:flex;flex-direction:column;gap:6px">
            <div style="font-weight:800;color:#162033">Consumo do mês (por categoria)</div>
            <div style="display:flex;justify-content:space-between"><span class="text-sec">Despesas normais pagas</span><b>${esc(D.formatBrl(sum.totalMonthPaidNormal))}</b></div>
            <div style="display:flex;justify-content:space-between"><span class="text-sec">Compras no crédito no mês</span><b style="color:#1D4ED8">${esc(D.formatBrl(sum.creditMonthNew))}</b></div>
            <div style="display:flex;justify-content:space-between;border-top:1px solid #DCE5F2;padding-top:6px"><b>Total consumido</b><b>${esc(D.formatBrl(sum.totalConsumption))}</b></div>
          </div>
          <div style="padding:12px;border-radius:12px;background:#FEF2F2;border:1px solid #FECACA;display:flex;flex-direction:column;gap:6px">
            <div style="font-weight:800;color:#991B1B">Desembolso real de caixa</div>
            <div style="display:flex;justify-content:space-between"><span class="text-sec">Despesas normais pagas</span><b>${esc(D.formatBrl(sum.totalMonthPaidNormal))}</b></div>
            <div style="display:flex;justify-content:space-between"><span class="text-sec">Pagamentos de crédito confirmados</span><b class="text-green">${esc(D.formatBrl(sum.creditMonthPaid))}</b></div>
            <div style="display:flex;justify-content:space-between;border-top:1px solid #FCA5A5;padding-top:6px"><b>Total desembolsado (caixa)</b><b class="text-red">${esc(D.formatBrl(sum.realizedExpense))}</b></div>
          </div>
          <div style="padding:10px 12px;border-radius:10px;background:#EFF4FF;display:flex;justify-content:space-between;font-weight:700">
            <span>Diferença (Consumo − Desembolso)</span>
            <span style="color:${diff > 0 ? '#1D4ED8' : '#16A34A'}">${esc(D.formatBrl(diff, { showSign: true }))}</span>
          </div>
        </div>
      `;
    } else if (reportKey === 'income_by_cat') {
      title = `Receitas por categoria · ${monthLabel}`;
      const txs = sum.monthTxs.filter((t) => t.type === 'INCOME' && !t.isPending);
      exportList = txs;
      const map = new Map();
      txs.forEach((t) => map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amountCents));
      const items = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
      const tot = items.reduce((s, [, v]) => s + v, 0);
      rowsHtml = items.length
        ? items.map(([cid, v]) => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #EEF2F8"><span><b>${esc(catById(cid).name)}</b> (${tot ? Math.round((v / tot) * 100) : 0}%)</span><b class="text-green">${esc(D.formatBrl(v))}</b></div>`).join('')
        : '<div class="text-sec">Sem receitas realizadas neste mês.</div>';
    } else if (reportKey === 'expense_by_cat') {
      title = `Consumo por categoria · ${monthLabel}`;
      const txs = sum.monthTxs.filter((t) => t.type === 'EXPENSE' && !t.isPending && t.categoryId !== sum.creditCatId);
      exportList = txs;
      const items = Array.from(sum.consumptionByCat.entries()).sort((a, b) => b[1].totalCents - a[1].totalCents);
      const tot = sum.totalConsumption;
      rowsHtml = items.length
        ? items.map(([cid, c]) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #EEF2F8"><span><b>${esc(catById(cid).name)}</b> (${tot ? Math.round((c.totalCents / tot) * 100) : 0}%)${c.creditCents > 0 ? ` <span style="font-size:11px;color:#1D4ED8">· crédito ${esc(D.formatBrl(c.creditCents, { dropZeroCents: true }))}</span>` : ''}</span><b class="text-red">${esc(D.formatBrl(c.totalCents))}</b></div>`).join('')
        : '<div class="text-sec">Sem despesas registradas neste mês.</div>';
    } else if (reportKey === 'receivable' || reportKey === 'payable') {
      const isRec = reportKey === 'receivable';
      title = isRec ? `A receber · ${monthLabel}` : `A pagar · ${monthLabel}`;
      const txs = sum.monthTxs.filter((t) => t.isPending && t.type === (isRec ? 'INCOME' : 'EXPENSE') && !t.isCredit);
      exportList = txs;
      const listHtml = txs.map((t) => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #EEF2F8"><span>${esc(D.formatDateBr(t.year, t.month, t.day))} · <b>${esc(catById(t.categoryId).name)}</b> ${t.note ? '— ' + esc(t.note) : ''}</span><b style="color:${isRec ? '#2563EB' : '#D97706'}">${esc(D.formatBrl(t.amountCents))}</b></div>`).join('');
      const creditLine = !isRec && sum.creditDebt > 0
        ? `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #EEF2F8;background:#EFF4FF;padding-left:8px;padding-right:8px;border-radius:8px;margin-top:6px"><span>💳 <b>Despesas no Crédito</b> (dívida acumulada)</span><b style="color:#1D4ED8">${esc(D.formatBrl(sum.creditDebt))}</b></div>`
        : '';
      rowsHtml = (listHtml || creditLine)
        ? `${listHtml}${creditLine}<div style="display:flex;justify-content:space-between;padding-top:10px;font-weight:800"><span>Total</span><span>${esc(D.formatBrl(isRec ? sum.pendingReceivable : sum.pendingPayable))}</span></div>`
        : '<div class="text-sec">Nenhum valor pendente neste mês.</div>';
    } else if (reportKey === 'top_expenses') {
      title = `Top despesas · ${monthLabel}`;
      const txs = sum.monthTxs.filter((t) => t.type === 'EXPENSE' && t.categoryId !== sum.creditCatId).sort((a, b) => b.amountCents - a.amountCents).slice(0, 10);
      exportList = txs;
      rowsHtml = txs.length
        ? txs.map((t, idx) => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #EEF2F8"><span><b>#${idx + 1}</b> ${esc(catById(t.categoryId).name)} ${t.isCredit ? '<span style="color:#1D4ED8;font-size:11px;font-weight:700">[Crédito]</span>' : ''} ${t.note ? '· ' + esc(t.note) : ''} (${esc(D.formatDateBr(t.year, t.month, t.day))})</span><b class="text-red">-${esc(D.formatBrl(t.amountCents))}</b></div>`).join('')
        : '<div class="text-sec">Sem despesas neste mês.</div>';
    } else if (reportKey === 'cashflow') {
      title = `Fluxo de caixa diário · ${monthLabel}`;
      const sorted = [...sum.monthTxs].filter((t) => !t.isPending && !t.isCredit).sort((a, b) => (a.day - b.day) || (a.id - b.id));
      exportList = sorted;
      let acc = 0;
      rowsHtml = sorted.length
        ? sorted.map((t) => {
            acc += t.type === 'INCOME' ? t.amountCents : -t.amountCents;
            return `<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid #EEF2F8;font-size:12.5px"><span>${esc(D.formatDateBr(t.year, t.month, t.day))} · <b>${esc(catById(t.categoryId).name)}</b></span><span style="color:${t.type === 'INCOME' ? '#16A34A' : '#DC2626'};font-weight:700">${esc(D.formatBrl(t.type === 'INCOME' ? t.amountCents : -t.amountCents, { showSign: t.type === 'INCOME' }))}</span><span style="color:#1B41C4;font-weight:700">Saldo: ${esc(D.formatBrl(acc))}</span></div>`;
          }).join('')
        : '<div class="text-sec">Sem movimentações de caixa neste mês.</div>';
    } else if (reportKey === 'compare') {
      title = 'Comparativo dos últimos 6 meses';
      const rows = [];
      for (let off = -5; off <= 0; off++) {
        const ym = D.shiftMonth(ui.selectedMonth, off);
        const s = D.computeFinancialSnapshot(store.transactions, store.categories, ym);
        rows.push(`<div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;padding:8px 0;border-bottom:1px solid #EEF2F8;font-size:12.5px"><b>${esc(D.MONTHS_SHORT[ym.month - 1])}/${ym.year}</b><span class="text-green">${esc(D.formatBrl(s.realizedIncome))}</span><span class="text-red">${esc(D.formatBrl(s.realizedExpense))}</span><b style="color:#1B41C4">${esc(D.formatBrl(s.balance))}</b></div>`);
      }
      rowsHtml = `<div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;font-size:11.5px;color:#64748B;font-weight:700;padding-bottom:6px"><span>Mês</span><span>Receitas</span><span>Despesas</span><span>Saldo</span></div>` + rows.join('');
    } else if (reportKey === 'expense_by_period') {
      openCustomReportModal(ctx, { presetType: 'EXPENSE' });
      return;
    } else {
      title = `Resumo financeiro · ${monthLabel}`;
      rowsHtml = `
        <div style="display:flex;flex-direction:column;gap:8px;font-size:13.5px">
          <div style="display:flex;justify-content:space-between"><span>Receitas realizadas</span><b class="text-green">${esc(D.formatBrl(sum.realizedIncome))}</b></div>
          <div style="display:flex;justify-content:space-between"><span>Despesas realizadas (caixa)</span><b class="text-red">${esc(D.formatBrl(sum.realizedExpense))}</b></div>
          <div style="display:flex;justify-content:space-between"><span>Saldo atual</span><b style="color:#1B41C4">${esc(D.formatBrl(sum.balance))}</b></div>
          <div style="display:flex;justify-content:space-between"><span>A receber</span><b>${esc(D.formatBrl(sum.pendingReceivable))}</b></div>
          <div style="display:flex;justify-content:space-between"><span>A pagar (incl. crédito)</span><b>${esc(D.formatBrl(sum.pendingPayable))}</b></div>
          <div style="display:flex;justify-content:space-between"><span>💳 Despesas no Crédito (dívida acumulada)</span><b style="color:#1D4ED8">${esc(D.formatBrl(sum.creditDebt))}</b></div>
          <div style="display:flex;justify-content:space-between"><span>📅 Parcelas futuras no crédito</span><b style="color:#4338CA">${esc(D.formatBrl(sum.creditFutureInstallments))}</b></div>
          <div style="display:flex;justify-content:space-between;border-top:1px solid #EEF2F8;padding-top:8px"><b>Saldo previsto</b><b style="color:#1B41C4">${esc(D.formatBrl(sum.projectedBalance))}</b></div>
        </div>
      `;
    }

    openModal(`
      <h3>${esc(title)}</h3>
      <div style="max-height:380px;overflow-y:auto">${rowsHtml}</div>
      <div class="grid-2" style="margin-top:6px">
        <button type="button" class="wp-btn-outline" id="wpr-csv" style="height:40px">${I.download}<span>Export CSV</span></button>
        <button type="button" class="wp-btn-primary" id="wpr-close" style="height:40px">Fechar</button>
      </div>
    `);
    document.getElementById('wpr-csv').addEventListener('click', () => {
      if (customCsvHandler) customCsvHandler();
      else exportTransactionsCsv(ctx, exportList);
    });
    document.getElementById('wpr-close').addEventListener('click', closeModal);
  }

  function openCustomReportModal(ctx, { presetType = 'ALL' } = {}) {
    const { D, store, ui, esc, catById, openModal, closeModal } = ctx;
    const y = ui.selectedMonth.year;
    const m = ui.selectedMonth.month;
    const lastDay = new Date(y, m, 0).getDate();
    const state = {
      from: `${y}-${String(m).padStart(2, '0')}-01`,
      to: `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
      type: presetType,
      catId: 'ALL'
    };

    const paint = () => {
      const list = store.transactions.filter((t) => {
        const dk = dateKey(t);
        if (state.from && dk < state.from) return false;
        if (state.to && dk > state.to) return false;
        if (state.type !== 'ALL' && t.type !== state.type) return false;
        if (state.catId !== 'ALL' && t.categoryId !== Number(state.catId)) return false;
        return true;
      });
      const inc = list.filter((t) => t.type === 'INCOME').reduce((s, t) => s + t.amountCents, 0);
      const exp = list.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + t.amountCents, 0);

      openModal(`
        <h3>Relatório personalizado</h3>
        <div class="grid-2">
          <div class="field-group"><label class="field-label">Data inicial</label><input id="cr-from" class="wp-input-sm" type="date" value="${esc(state.from)}" /></div>
          <div class="field-group"><label class="field-label">Data final</label><input id="cr-to" class="wp-input-sm" type="date" value="${esc(state.to)}" /></div>
          <div class="field-group"><label class="field-label">Tipo</label>
            <select id="cr-type" class="wp-input-sm">
              <option value="ALL" ${state.type === 'ALL' ? 'selected' : ''}>Todos</option>
              <option value="EXPENSE" ${state.type === 'EXPENSE' ? 'selected' : ''}>Despesas</option>
              <option value="INCOME" ${state.type === 'INCOME' ? 'selected' : ''}>Receitas</option>
            </select>
          </div>
          <div class="field-group"><label class="field-label">Categoria</label>
            <select id="cr-cat" class="wp-input-sm">
              <option value="ALL">Todas</option>
              ${store.categories.map((c) => `<option value="${c.id}" ${String(state.catId) === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div style="background:#F4F7FC;border:1px solid #E2E9F4;border-radius:12px;padding:12px;display:flex;justify-content:space-between;font-size:13px">
          <span><b>${list.length}</b> registros</span>
          <span class="text-green"><b>+${esc(D.formatBrl(inc))}</b></span>
          <span class="text-red"><b>-${esc(D.formatBrl(exp))}</b></span>
          <span style="color:#1B41C4"><b>${esc(D.formatBrl(inc - exp))}</b></span>
        </div>
        <div style="max-height:200px;overflow-y:auto">
          ${list.slice(0, 30).map((t) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #EEF2F8;font-size:12px"><span>${esc(D.formatDateBr(t.year, t.month, t.day))} · <b>${esc(catById(t.categoryId).name)}</b></span><b style="color:${t.type === 'INCOME' ? '#16A34A' : '#DC2626'}">${esc(D.formatBrl(t.type === 'INCOME' ? t.amountCents : -t.amountCents, { showSign: t.type === 'INCOME' }))}</b></div>`).join('') || '<div class="text-sec" style="font-size:12px;text-align:center;padding:12px">Nenhum registro no período.</div>'}
        </div>
        <div class="grid-2">
          <button type="button" class="wp-btn-outline" id="cr-csv" style="height:40px">${I.download}<span>Export CSV</span></button>
          <button type="button" class="wp-btn-primary" id="cr-close" style="height:40px">Fechar</button>
        </div>
      `);

      ['cr-from', 'cr-to', 'cr-type', 'cr-cat'].forEach((id) => {
        document.getElementById(id).addEventListener('change', () => {
          state.from = document.getElementById('cr-from').value;
          state.to = document.getElementById('cr-to').value;
          state.type = document.getElementById('cr-type').value;
          state.catId = document.getElementById('cr-cat').value;
          paint();
        });
      });
      document.getElementById('cr-csv').addEventListener('click', () => exportTransactionsCsv(ctx, list, 'relatorio-personalizado.csv'));
      document.getElementById('cr-close').addEventListener('click', closeModal);
    };
    paint();
  }

  function renderInstallWebPC(ctx) {
    const { deferredInstallPrompt } = ctx;
    return `
      ${renderStandardTopbar(ctx, I.install, 'Instalar o app', 'Use o Care Finances como aplicativo no computador ou celular.')}
      <div class="wp-canvas wp-canvas-narrow">
        ${deferredInstallPrompt ? `
          <section class="wp-card" style="display:flex;align-items:center;justify-content:space-between;gap:14px">
            <div>
              <div style="font-weight:700;font-size:15px">Instalação rápida disponível</div>
              <div class="text-sec" style="font-size:13px">Instale o Care Finances como aplicativo de janela própria no seu computador.</div>
            </div>
            <button type="button" class="wp-btn-primary" id="trigger-pwa-install">Instalar agora</button>
          </section>
        ` : ''}
        <section class="wp-card" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px">
          <div><div style="font-weight:700;margin-bottom:6px">Computador (Chrome / Edge)</div><div class="text-sec" style="font-size:12.5px">Clique no ícone de instalação na barra de endereços para abrir em janela própria.</div></div>
          <div><div style="font-weight:700;margin-bottom:6px">Android / Chrome</div><div class="text-sec" style="font-size:12.5px">Menu ⋮ → Instalar aplicativo ou Adicionar à tela inicial.</div></div>
          <div><div style="font-weight:700;margin-bottom:6px">iPhone / Safari</div><div class="text-sec" style="font-size:12.5px">Botão Compartilhar → Adicionar à Tela de Início.</div></div>
        </section>
      </div>
    `;
  }

  // --- Sticky Notes, Tasks & Financial Alerts Drawer ---
  function formatNotifTime(iso) {
    if (!iso) return '';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    const now = new Date();
    const sameDay = dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth() && dt.getDate() === now.getDate();
    if (sameDay) {
      return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    }
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
  }

  function notifKindBadge(kind) {
    if (kind === 'PAYMENT_OVERDUE') return '<span class="wp-note-kind overdue">⚠ Vencido</span>';
    if (kind === 'PAYMENT_DUE') return '<span class="wp-note-kind due">⏰ Vence hoje</span>';
    if (kind === 'LIMIT_EXCEEDED') return '<span class="wp-note-kind exceeded">🔥 Limite ultrapassado</span>';
    if (kind === 'LIMIT_WARNING') return '<span class="wp-note-kind warn">⚠ No limite</span>';
    if (kind === 'TASK') return '<span class="wp-note-kind">☑ Tarefa</span>';
    return '<span class="wp-note-kind">📝 Nota</span>';
  }

  function notifSortScore(n) {
    if (n.status === 'DONE') return 100;
    if (n.isPinned) return 0;
    if (n.kind === 'PAYMENT_OVERDUE') return 1;
    if (n.kind === 'LIMIT_EXCEEDED') return 2;
    if (n.kind === 'PAYMENT_DUE') return 3;
    if (n.kind === 'LIMIT_WARNING') return 4;
    if (n.kind === 'TASK') return 5;
    return 6;
  }

  function openNotificationsDrawer(ctx) {
    const { D, SB, store, esc, closeModal, getActiveUserId, showToast, normalizeSearchText, render } = ctx;
    const root = document.getElementById('modal-root');

    const updateBellBadgeInDom = () => {
      const btn = document.getElementById('wp-bell-btn');
      if (!btn) return;
      const openCnt = (store.notifications || []).filter((n) => n.status === 'OPEN').length;
      btn.innerHTML = `${I.bell}${openCnt > 0 ? `<span class="wp-bell-count">${openCnt > 99 ? '99+' : openCnt}</span>` : ''}`;
    };

    const paint = () => {
      const all = (store.notifications || []).filter((n) => n.status !== 'DISMISSED');
      const dismissedAlerts = (store.notifications || []).filter((n) => n.status === 'DISMISSED' && n.sourceKey);
      const openCount = all.filter((n) => n.status === 'OPEN').length;
      const q = normalizeSearchText(wpState.notifSearch);

      const filtered = all
        .filter((n) => {
          if (wpState.notifTab === 'OPEN' && n.status !== 'OPEN') return false;
          if (wpState.notifTab === 'DONE' && n.status !== 'DONE') return false;
          if (wpState.notifTab === 'ALERTS' && !ALERT_KINDS.has(n.kind)) return false;
          if (wpState.notifTab === 'NOTES' && ALERT_KINDS.has(n.kind)) return false;
          if (q) {
            const hay = normalizeSearchText(`${n.title} ${n.content}`);
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .sort((a, b) => {
          const sa = notifSortScore(a);
          const sb = notifSortScore(b);
          if (sa !== sb) return sa - sb;
          return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
        });

      const nf = wpState.notifForm;
      const composerHtml = wpState.notifComposerOpen ? `
        <form class="wp-notif-composer wp-note-${esc(nf.color)}" id="wpn-composer-form">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div style="display:inline-flex;gap:6px">
              <button type="button" class="wp-notif-tab ${nf.kind === 'NOTE' ? 'active' : ''}" data-wpn-kind="NOTE">📝 Nota</button>
              <button type="button" class="wp-notif-tab ${nf.kind === 'TASK' ? 'active' : ''}" data-wpn-kind="TASK">☑ Tarefa</button>
            </div>
            <div style="display:inline-flex;align-items:center;gap:6px">
              ${NOTE_COLORS.map((c) => `
                <button type="button" class="wp-note-color-dot ${nf.color === c.key ? 'selected' : ''}"
                  style="background:${c.dot}" data-wpn-new-color="${c.key}" title="${c.label}" aria-label="${c.label}"></button>
              `).join('')}
            </div>
          </div>
          <input id="wpn-title" class="wp-input-sm" value="${esc(nf.title)}" placeholder="Título (opcional)" />
          <textarea id="wpn-content" class="wp-input-sm" style="height:76px;padding:8px 11px;resize:vertical" placeholder="Escreva uma anotação ou tarefa...">${esc(nf.content)}</textarea>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <input id="wpn-due" class="wp-input-sm" style="width:155px;height:34px" type="date" value="${esc(nf.dueDate)}" title="Data de lembrete (opcional)" />
            <div style="display:inline-flex;gap:8px">
              <button type="button" class="wp-btn-outline" id="wpn-cancel-composer" style="height:34px">Cancelar</button>
              <button type="submit" class="wp-btn-primary" style="height:34px;padding:0 14px" ${nf.saving ? 'disabled' : ''}>
                ${nf.saving ? 'Salvando...' : (wpState.notifEditId ? 'Atualizar' : 'Salvar')}
              </button>
            </div>
          </div>
          ${nf.error ? `<div class="error-banner" style="padding:7px 10px;font-size:12px">${esc(nf.error)}</div>` : ''}
        </form>
      ` : '';

      root.innerHTML = `
        <div class="wp-notif-backdrop" data-close-notif="1">
          <aside class="wp-notif-drawer" aria-label="Notificações e Notas">
            <div class="wp-notif-head">
              <div style="display:flex;align-items:center;gap:10px">
                <button type="button" id="wpn-toggle-composer" style="width:34px;height:34px;border-radius:10px;background:rgba(255,255,255,0.18);color:#fff;display:inline-flex;align-items:center;justify-content:center" title="Nova nota ou tarefa">${I.plus}</button>
                <div>
                  <div style="font-family:'Outfit',sans-serif;font-weight:700;font-size:17px">Notificações & Notas</div>
                  <div style="font-size:11.5px;color:rgba(255,255,255,0.84)">${openCount} pendente(s) · Notas por cor, tarefas e lembretes</div>
                </div>
              </div>
              <button type="button" id="wpn-close" style="width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,0.16);color:#fff;font-size:18px" aria-label="Fechar">×</button>
            </div>

            <div class="wp-notif-controls">
              <input id="wpn-search" class="wp-input-sm" type="search" value="${esc(wpState.notifSearch)}" placeholder="Pesquisar notas, tarefas ou lembretes..." />
              <div class="wp-notif-tabs">
                ${[
                  ['ALL', `Todas (${all.length})`],
                  ['OPEN', `Abertas (${openCount})`],
                  ['ALERTS', 'Alertas'],
                  ['NOTES', 'Notas'],
                  ['DONE', 'Concluídas']
                ].map(([k, lbl]) => `
                  <button type="button" class="wp-notif-tab ${wpState.notifTab === k ? 'active' : ''}" data-wpn-tab="${k}">${lbl}</button>
                `).join('')}
              </div>
            </div>

            <div class="wp-notif-list">
              ${composerHtml}
              ${filtered.length ? filtered.map((n) => {
                const isDone = n.status === 'DONE';
                const isAuto = Boolean(n.sourceKey);
                const isPayAlert = (n.kind === 'PAYMENT_OVERDUE' || n.kind === 'PAYMENT_DUE') && n.transactionId && !isDone;
                const dueBr = n.dueDate ? (() => { const [yy, mm, dd] = n.dueDate.split('-').map(Number); return D.formatDateBr(yy, mm, dd); })() : '';
                return `
                  <article class="wp-note-card wp-note-${esc(n.color)} ${isDone ? 'is-done' : ''}">
                    <div class="wp-note-meta">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                        ${notifKindBadge(n.kind)}
                        ${n.isPinned ? '<span title="Fixada">📌</span>' : ''}
                        ${dueBr && !isAuto ? `<span style="font-weight:700">📅 ${esc(dueBr)}</span>` : ''}
                      </div>
                      <span>${esc(formatNotifTime(n.updatedAt || n.createdAt))}</span>
                    </div>

                    ${n.title ? `<div class="wp-note-title">${esc(n.title)}</div>` : ''}
                    ${n.content ? `<div class="wp-note-content">${esc(n.content)}</div>` : ''}

                    <div class="wp-note-actions">
                      <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">
                        <button type="button" class="wp-note-status-btn ${isDone ? 'done' : ''}" data-wpn-toggle-status="${n.id}" title="Alterar status com um clique">
                          ${isDone ? '✓ Concluída' : '○ Concluir'}
                        </button>
                        ${isPayAlert ? `<button type="button" class="wp-note-pay-btn" data-wpn-pay-tx="${n.id}" title="Confirmar lançamento como pago/recebido">$ Confirmar</button>` : ''}
                      </div>
                      <div style="display:inline-flex;align-items:center;gap:5px">
                        ${!isAuto ? `
                          ${NOTE_COLORS.slice(0, 5).map((c) => `
                            <button type="button" class="wp-note-color-dot ${n.color === c.key ? 'selected' : ''}"
                              style="background:${c.dot};width:13px;height:13px" data-wpn-recolor="${n.id}:${c.key}" title="Cor ${c.label}"></button>
                          `).join('')}
                          <button type="button" class="wp-note-mini-btn" data-wpn-pin="${n.id}" title="${n.isPinned ? 'Desafixar' : 'Fixar no topo'}">${n.isPinned ? '★' : '☆'}</button>
                          <button type="button" class="wp-note-mini-btn" data-wpn-edit="${n.id}" title="Editar">${I.edit}</button>
                        ` : ''}
                        <button type="button" class="wp-note-mini-btn danger" data-wpn-delete="${n.id}" title="Excluir com um clique">${I.trash}</button>
                      </div>
                    </div>
                  </article>
                `;
              }).join('') : `
                <div style="text-align:center;padding:34px 16px;color:#64748B">
                  <div style="font-weight:700;color:#334155;margin-bottom:4px">Nenhuma notificação por aqui</div>
                  <div style="font-size:12.5px">Clique em <b>+</b> acima para criar uma nota autoadesiva colorida ou tarefa.</div>
                </div>
              `}
              ${dismissedAlerts.length ? `
                <div style="text-align:center;padding-top:6px">
                  <button type="button" id="wpn-restore-dismissed" style="color:#1B41C4;font-weight:700;font-size:12px">
                    ↻ Restaurar ${dismissedAlerts.length} alerta(s) oculto(s)
                  </button>
                </div>
              ` : ''}
            </div>
          </aside>
        </div>
      `;

      updateBellBadgeInDom();

      root.querySelector('.wp-notif-backdrop').addEventListener('click', (e) => {
        if (e.target.dataset.closeNotif) closeModal();
      });
      document.getElementById('wpn-close').addEventListener('click', closeModal);

      document.getElementById('wpn-toggle-composer').addEventListener('click', () => {
        wpState.notifEditId = null;
        wpState.notifForm = { kind: 'NOTE', title: '', content: '', color: 'yellow', dueDate: '', saving: false, error: '' };
        wpState.notifComposerOpen = !wpState.notifComposerOpen;
        paint();
        if (wpState.notifComposerOpen) {
          const ta = document.getElementById('wpn-content');
          if (ta) ta.focus();
        }
      });

      const searchInp = document.getElementById('wpn-search');
      if (searchInp) {
        searchInp.addEventListener('input', (e) => {
          wpState.notifSearch = e.target.value;
          paint();
          const ref = document.getElementById('wpn-search');
          if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
        });
      }

      document.querySelectorAll('[data-wpn-tab]').forEach((btn) => {
        btn.addEventListener('click', () => { wpState.notifTab = btn.dataset.wpnTab; paint(); });
      });

      const compForm = document.getElementById('wpn-composer-form');
      if (compForm) {
        const syncForm = () => {
          wpState.notifForm.title = document.getElementById('wpn-title').value;
          wpState.notifForm.content = document.getElementById('wpn-content').value;
          wpState.notifForm.dueDate = document.getElementById('wpn-due').value;
        };
        document.querySelectorAll('[data-wpn-kind]').forEach((b) => {
          b.addEventListener('click', () => { syncForm(); wpState.notifForm.kind = b.dataset.wpnKind; paint(); });
        });
        document.querySelectorAll('[data-wpn-new-color]').forEach((b) => {
          b.addEventListener('click', () => { syncForm(); wpState.notifForm.color = b.dataset.wpnNewColor; paint(); });
        });
        document.getElementById('wpn-cancel-composer').addEventListener('click', () => {
          wpState.notifComposerOpen = false;
          wpState.notifEditId = null;
          paint();
        });
        compForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (wpState.notifForm.saving) return;
          syncForm();
          const title = wpState.notifForm.title.trim();
          const content = wpState.notifForm.content.trim();
          if (!title && !content) {
            wpState.notifForm.error = 'Escreva um título ou anotação.';
            paint();
            return;
          }
          const userId = await getActiveUserId();
          if (!userId) { closeModal(); return; }

          wpState.notifForm.saving = true;
          wpState.notifForm.error = '';
          paint();

          if (wpState.notifEditId) {
            const { data: updated, error } = await SB.updateNotification(wpState.notifEditId, {
              kind: wpState.notifForm.kind,
              title,
              content,
              color: wpState.notifForm.color,
              dueDate: wpState.notifForm.dueDate || null
            });
            if (error) { wpState.notifForm.saving = false; wpState.notifForm.error = error; paint(); return; }
            const idx = store.notifications.findIndex((x) => x.id === wpState.notifEditId);
            if (idx >= 0) store.notifications[idx] = updated;
            showToast('Nota atualizada.');
          } else {
            const { data: created, error } = await SB.createNotification(userId, {
              kind: wpState.notifForm.kind,
              title,
              content,
              color: wpState.notifForm.color,
              dueDate: wpState.notifForm.dueDate || null
            });
            if (error) { wpState.notifForm.saving = false; wpState.notifForm.error = error; paint(); return; }
            store.notifications.unshift(created);
            showToast(wpState.notifForm.kind === 'TASK' ? 'Tarefa criada.' : 'Nota salva.');
          }
          D.saveStore(store);
          wpState.notifComposerOpen = false;
          wpState.notifEditId = null;
          wpState.notifForm = { kind: 'NOTE', title: '', content: '', color: 'yellow', dueDate: '', saving: false, error: '' };
          paint();
        });
      }

      // 1-Click Status Toggle (OPEN <-> DONE)
      document.querySelectorAll('[data-wpn-toggle-status]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.wpnToggleStatus);
          const item = store.notifications.find((n) => n.id === id);
          if (!item) return;
          const nextStatus = item.status === 'DONE' ? 'OPEN' : 'DONE';
          const { data: updated, error } = await SB.updateNotification(id, { status: nextStatus });
          if (error) { showToast(error); return; }
          Object.assign(item, updated);
          D.saveStore(store);
          showToast(nextStatus === 'DONE' ? 'Marcada como concluída.' : 'Reaberta.');
          paint();
        });
      });

      // 1-Click Confirm Payment on Payment Reminder
      document.querySelectorAll('[data-wpn-pay-tx]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const notifId = Number(btn.dataset.wpnPayTx);
          const item = store.notifications.find((n) => n.id === notifId);
          if (!item?.transactionId) return;
          const tx = store.transactions.find((t) => t.id === item.transactionId);
          if (!tx) { showToast('Lançamento não encontrado.'); return; }
          btn.disabled = true;
          const { data: updatedTx, error: txErr } = await SB.updateTransaction(tx.id, { ...tx, isPending: false });
          if (txErr) { btn.disabled = false; showToast(txErr); return; }
          Object.assign(tx, updatedTx);
          const { data: updatedNotif } = await SB.updateNotification(notifId, { status: 'DONE' });
          if (updatedNotif) Object.assign(item, updatedNotif);
          D.saveStore(store);
          await ctx.refreshAutoNotifications();
          showToast(tx.type === 'INCOME' ? 'Recebimento confirmado!' : 'Pagamento confirmado!');
          render();
          openNotificationsDrawer(ctx);
        });
      });

      // 1-Click Recolor
      document.querySelectorAll('[data-wpn-recolor]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const [idStr, color] = btn.dataset.wpnRecolor.split(':');
          const id = Number(idStr);
          const item = store.notifications.find((n) => n.id === id);
          if (!item || item.color === color) return;
          const { data: updated, error } = await SB.updateNotification(id, { color });
          if (error) { showToast(error); return; }
          Object.assign(item, updated);
          D.saveStore(store);
          paint();
        });
      });

      // 1-Click Pin
      document.querySelectorAll('[data-wpn-pin]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.wpnPin);
          const item = store.notifications.find((n) => n.id === id);
          if (!item) return;
          const { data: updated, error } = await SB.updateNotification(id, { isPinned: !item.isPinned });
          if (error) { showToast(error); return; }
          Object.assign(item, updated);
          D.saveStore(store);
          paint();
        });
      });

      // Edit Note/Task
      document.querySelectorAll('[data-wpn-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.wpnEdit);
          const item = store.notifications.find((n) => n.id === id);
          if (!item) return;
          wpState.notifEditId = item.id;
          wpState.notifForm = {
            kind: item.kind === 'TASK' ? 'TASK' : 'NOTE',
            title: item.title || '',
            content: item.content || '',
            color: item.color || 'yellow',
            dueDate: item.dueDate || '',
            saving: false,
            error: ''
          };
          wpState.notifComposerOpen = true;
          paint();
        });
      });

      // 1-Click Delete (hard delete for manual notes/tasks; dismiss for auto-alerts)
      document.querySelectorAll('[data-wpn-delete]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.wpnDelete);
          const item = store.notifications.find((n) => n.id === id);
          if (!item) return;
          if (item.sourceKey) {
            const { data: updated, error } = await SB.updateNotification(id, { status: 'DISMISSED' });
            if (error) { showToast(error); return; }
            Object.assign(item, updated);
            showToast('Alerta removido.');
          } else {
            const { error } = await SB.deleteNotification(id);
            if (error) { showToast(error); return; }
            store.notifications = store.notifications.filter((n) => n.id !== id);
            showToast('Nota excluída.');
          }
          D.saveStore(store);
          paint();
        });
      });

      const restoreBtn = document.getElementById('wpn-restore-dismissed');
      if (restoreBtn) {
        restoreBtn.addEventListener('click', async () => {
          await Promise.all(dismissedAlerts.map((a) => SB.updateNotification(a.id, { status: 'OPEN' })));
          dismissedAlerts.forEach((a) => { a.status = 'OPEN'; });
          D.saveStore(store);
          showToast('Alertas restaurados.');
          paint();
        });
      }
    };

    paint();
  }

  // --- Master Shell Renderer ---
  function renderShell(ctx) {
    const { ui } = ctx;
    let content = '';
    if (ui.route === 'home') content = renderDashboard(ctx);
    else if (ui.route === 'transactions') content = renderTransactionsTable(ctx);
    else if (ui.route === 'calendar') content = renderCalendar(ctx);
    else if (ui.route === 'reports') content = renderReportsHub(ctx);
    else if (ui.route === 'limits') content = renderLimitsPage(ctx);
    else if (ui.route === 'categories') content = renderCategoriesTable(ctx);
    else if (ui.route === 'new_category' || ui.route === 'edit_category') content = renderCategoryFormPage(ctx);
    else if (ui.route === 'edit_profile') content = renderEditProfilePage(ctx);
    else if (ui.route === 'profile') content = renderProfileHub(ctx);
    else if (ui.route === 'install') content = renderInstallWebPC(ctx);
    else content = renderDashboard(ctx);

    return `
      <div class="wp-shell">
        ${renderSidebar(ctx)}
        <main class="wp-main">${content}</main>
      </div>
    `;
  }

  // --- Event Binding for WebPC ---
  function bindEvents(ctx) {
    const { D, SB, store, ui, esc, navigate, render, showToast, openModal, closeModal, getActiveUserId, hydrateUserFromSession, setFullLayoutWebPc } = ctx;

    // Navigation
    document.querySelectorAll('[data-wp-nav]').forEach((el) => {
      el.addEventListener('click', () => {
        const target = el.dataset.wpNav;
        navigate(target);
      });
    });

    // Global + Adicionar modal button & Dashboard Pay Credit shortcut
    ['wp-open-add-tx', 'wp-quick-add-tx'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', () => openTxModal(ctx));
    });
    const dashPayCredit = document.getElementById('wp-dash-pay-credit');
    if (dashPayCredit) {
      dashPayCredit.addEventListener('click', () => openTxModal(ctx, { presetCreditPayment: true }));
    }

    // Notification bell -> Sticky Notes, Tasks & Reminders Drawer
    const bellBtn = document.getElementById('wp-bell-btn');
    if (bellBtn) {
      bellBtn.addEventListener('click', async () => {
        await ctx.refreshAutoNotifications();
        openNotificationsDrawer(ctx);
      });
    }

    // Month switcher buttons & select dropdown
    document.querySelectorAll('[data-month-delta]').forEach((el) => {
      el.addEventListener('click', () => {
        ui.selectedMonth = D.shiftMonth(ui.selectedMonth, Number(el.dataset.monthDelta));
        render();
      });
    });
    const monthSelect = document.getElementById('wp-month-select');
    if (monthSelect) {
      monthSelect.addEventListener('change', (e) => {
        const [y, m] = e.target.value.split('-').map(Number);
        ui.selectedMonth = { year: y, month: m };
        render();
      });
    }

    // Edit & Delete Transaction buttons (Dashboard, Table, Calendar)
    document.querySelectorAll('[data-wp-edit-tx]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openTxModal(ctx, { txId: Number(el.dataset.wpEditTx) });
      });
    });
    document.querySelectorAll('[data-wp-del-tx]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number(el.dataset.wpDelTx);
        openModal(`
          <h3>Excluir lançamento?</h3>
          <p class="text-sec" style="font-size:13px;margin:0">O saldo, relatórios e limites serão recalculados imediatamente.</p>
          <div class="grid-2">
            <button type="button" class="btn-outline" id="wpd-cancel">Cancelar</button>
            <button type="button" class="btn-outline-red" id="wpd-del">Excluir</button>
          </div>
        `);
        document.getElementById('wpd-cancel').addEventListener('click', closeModal);
        document.getElementById('wpd-del').addEventListener('click', async () => {
          const btn = document.getElementById('wpd-del');
          btn.disabled = true;
          btn.textContent = 'Excluindo...';
          const { error } = await SB.deleteTransaction(id);
          if (error) { btn.disabled = false; btn.textContent = 'Excluir'; showToast(error); return; }
          store.transactions = store.transactions.filter((t) => t.id !== id);
          D.saveStore(store);
          closeModal();
          await ctx.refreshAutoNotifications();
          showToast('Lançamento excluído.');
          render();
        });
      });
    });

    // Page 2: Transactions table controls
    const togFilter = document.getElementById('wp-toggle-tx-filter');
    if (togFilter) togFilter.addEventListener('click', () => { wpState.txFilterOpen = !wpState.txFilterOpen; render(); });
    const clrFilter = document.getElementById('wp-clear-tx-filter');
    if (clrFilter) clrFilter.addEventListener('click', () => {
      wpState.txDate = ''; wpState.txType = 'ALL'; wpState.txStatus = 'ALL';
      wpState.txCategoryId = 'ALL'; wpState.txNote = ''; wpState.txAmount = ''; wpState.txPage = 1;
      render();
    });
    const expCsv = document.getElementById('wp-export-csv');
    if (expCsv) expCsv.addEventListener('click', () => exportTransactionsCsv(ctx, getFilteredTransactions(ctx)));
    const expJson = document.getElementById('wp-export-json');
    if (expJson) expJson.addEventListener('click', () => exportTransactionsJson(ctx, getFilteredTransactions(ctx)));
    const printBtn = document.getElementById('wp-print-tx');
    if (printBtn) printBtn.addEventListener('click', () => window.print());

    const bindTxFilterInput = (id, key, isText = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener(isText ? 'input' : 'change', (e) => {
        wpState[key] = e.target.value;
        wpState.txPage = 1;
        render();
        if (isText) {
          const ref = document.getElementById(id);
          if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
        }
      });
    };
    bindTxFilterInput('wp-f-date', 'txDate');
    bindTxFilterInput('wp-f-type', 'txType');
    bindTxFilterInput('wp-f-status', 'txStatus');
    bindTxFilterInput('wp-f-cat', 'txCategoryId');
    bindTxFilterInput('wp-f-note', 'txNote', true);
    bindTxFilterInput('wp-f-val', 'txAmount', true);

    const sortDate = document.getElementById('wp-sort-tx-date');
    if (sortDate) sortDate.addEventListener('click', () => { wpState.txSortDir = wpState.txSortDir === 'desc' ? 'asc' : 'desc'; render(); });
    document.querySelectorAll('[data-wp-tx-page]').forEach((b) => {
      b.addEventListener('click', () => { wpState.txPage = Number(b.dataset.wpTxPage); render(); });
    });
    const txPs = document.getElementById('wp-tx-pagesize');
    if (txPs) txPs.addEventListener('change', (e) => { wpState.txPageSize = Number(e.target.value); wpState.txPage = 1; render(); });

    // Page 4: Calendar interactions
    document.querySelectorAll('[data-wp-cal-view]').forEach((b) => {
      b.addEventListener('click', () => { wpState.calView = b.dataset.wpCalView; render(); });
    });
    document.querySelectorAll('[data-wp-cal-day]').forEach((cell) => {
      cell.addEventListener('click', () => {
        openTxModal(ctx, { defaultDateIso: cell.dataset.wpCalDay });
      });
    });
    const prevDay = document.getElementById('wp-cal-prev-day');
    if (prevDay) prevDay.addEventListener('click', () => {
      if (wpState.calSelectedDay > 1) wpState.calSelectedDay -= 1;
      else { ui.selectedMonth = D.shiftMonth(ui.selectedMonth, -1); wpState.calSelectedDay = new Date(ui.selectedMonth.year, ui.selectedMonth.month, 0).getDate(); }
      render();
    });
    const nextDay = document.getElementById('wp-cal-next-day');
    if (nextDay) nextDay.addEventListener('click', () => {
      const maxD = new Date(ui.selectedMonth.year, ui.selectedMonth.month, 0).getDate();
      if (wpState.calSelectedDay < maxD) wpState.calSelectedDay += 1;
      else { ui.selectedMonth = D.shiftMonth(ui.selectedMonth, 1); wpState.calSelectedDay = 1; }
      render();
    });

    // Page 5: Categories table interactions
    const catSearch = document.getElementById('wp-cat-search');
    if (catSearch) {
      catSearch.addEventListener('input', (e) => {
        wpState.catSearch = e.target.value;
        wpState.catPage = 1;
        render();
        const ref = document.getElementById('wp-cat-search');
        if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
      });
    }
    const catTypeF = document.getElementById('wp-cat-type-filter');
    if (catTypeF) catTypeF.addEventListener('change', (e) => { wpState.catTypeFilter = e.target.value; wpState.catPage = 1; render(); });
    document.querySelectorAll('[data-wp-cat-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const col = th.dataset.wpCatSort;
        if (wpState.catSortCol === col) wpState.catSortDir = wpState.catSortDir === 'asc' ? 'desc' : 'asc';
        else { wpState.catSortCol = col; wpState.catSortDir = 'asc'; }
        render();
      });
    });
    document.querySelectorAll('[data-wp-cat-page]').forEach((b) => {
      b.addEventListener('click', () => { wpState.catPage = Number(b.dataset.wpCatPage); render(); });
    });
    const catPs = document.getElementById('wp-cat-pagesize');
    if (catPs) catPs.addEventListener('change', (e) => { wpState.catPageSize = Number(e.target.value); wpState.catPage = 1; render(); });

    const openNewCat = document.getElementById('wp-open-new-cat');
    if (openNewCat) {
      openNewCat.addEventListener('click', () => {
        wpState.editCatId = null;
        wpState.catForm = { name: '', type: 'EXPENSE', iconKey: 'restaurant', color: '#E55353', description: '', isActive: true, isSystem: false, error: '', saving: false };
        navigate('new_category');
      });
    }
    document.querySelectorAll('[data-wp-edit-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        const cat = store.categories.find((c) => c.id === Number(b.dataset.wpEditCat));
        if (!cat) return;
        wpState.editCatId = cat.id;
        wpState.catForm = {
          name: cat.name,
          type: cat.type,
          iconKey: cat.iconKey,
          color: cat.color,
          description: cat.description || '',
          isActive: cat.isActive !== false,
          isSystem: Boolean(cat.isSystem),
          error: '',
          saving: false
        };
        navigate('edit_category');
      });
    });
    document.querySelectorAll('[data-wp-cat-active]').forEach((cb) => {
      cb.addEventListener('change', async (e) => {
        const id = Number(cb.dataset.wpCatActive);
        const cat = store.categories.find((c) => c.id === id);
        if (cat?.isSystem) {
          e.target.checked = true;
          showToast('A categoria especial do sistema não pode ser desativada.');
          return;
        }
        const nextActive = e.target.checked;
        const { data: updated, error } = await SB.setCategoryActive(id, nextActive);
        if (error) { e.target.checked = !nextActive; showToast(error); return; }
        if (cat) Object.assign(cat, updated);
        D.saveStore(store);
        showToast(nextActive ? 'Categoria ativada.' : 'Categoria desativada.');
        render();
      });
    });
    document.querySelectorAll('[data-wp-del-cat]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = Number(b.dataset.wpDelCat);
        const cat = store.categories.find((c) => c.id === id);
        if (cat?.isSystem) { showToast('A categoria especial do sistema não pode ser excluída.'); return; }
        const inUse = store.transactions.filter((t) => t.categoryId === id).length;
        if (inUse > 0) { showToast(`Categoria em uso por ${inUse} lançamento(s).`); return; }
        const { error } = await SB.deleteCategory(id);
        if (error) { showToast(error); return; }
        store.categories = store.categories.filter((c) => c.id !== id);
        store.limits = store.limits.filter((l) => l.categoryId !== id);
        D.saveStore(store);
        showToast('Categoria excluída.');
        render();
      });
    });

    // Page 6: New / Edit Category Form
    const wpCatForm = document.getElementById('wp-cat-form');
    if (wpCatForm) {
      const syncCat = () => {
        wpState.catForm.name = document.getElementById('wpcf-name').value;
        wpState.catForm.description = document.getElementById('wpcf-desc').value;
        const actEl = document.getElementById('wpcf-active');
        if (actEl && !actEl.disabled) wpState.catForm.isActive = actEl.checked;
      };
      document.querySelectorAll('[data-wpcf-type]').forEach((b) => b.addEventListener('click', () => {
        if (wpState.catForm.isSystem) return;
        syncCat(); wpState.catForm.type = b.dataset.wpcfType; wpState.catForm.error = ''; render();
      }));
      document.querySelectorAll('[data-wpcf-icon]').forEach((b) => b.addEventListener('click', () => { syncCat(); wpState.catForm.iconKey = b.dataset.wpcfIcon; render(); }));
      document.querySelectorAll('[data-wpcf-color]').forEach((b) => b.addEventListener('click', () => { syncCat(); wpState.catForm.color = b.dataset.wpcfColor; render(); }));
      document.getElementById('wpcf-custom-color').addEventListener('input', (e) => { syncCat(); wpState.catForm.color = e.target.value; render(); });
      document.getElementById('wpcf-active').addEventListener('change', () => { syncCat(); render(); });

      wpCatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (wpState.catForm.saving) return;
        syncCat();
        const trimmed = wpState.catForm.name.trim();
        if (!trimmed) { wpState.catForm.error = 'Informe o nome da categoria.'; render(); return; }
        const dup = store.categories.some((c) => c.id !== wpState.editCatId && c.name.trim().toLowerCase() === trimmed.toLowerCase());
        if (dup) { wpState.catForm.error = 'Já existe uma categoria com esse nome.'; render(); return; }

        const userId = await getActiveUserId();
        if (!userId) return;

        wpState.catForm.saving = true;
        wpState.catForm.error = '';
        render();

        try {
          if (wpState.editCatId) {
            const { data: updated, error } = await SB.updateCategory(wpState.editCatId, {
              name: trimmed,
              type: wpState.catForm.isSystem ? 'EXPENSE' : wpState.catForm.type,
              iconKey: wpState.catForm.iconKey,
              color: wpState.catForm.color,
              description: wpState.catForm.description.trim(),
              isActive: wpState.catForm.isSystem ? true : wpState.catForm.isActive
            });
            if (error) { wpState.catForm.saving = false; wpState.catForm.error = error; render(); return; }
            const cat = store.categories.find((c) => c.id === wpState.editCatId);
            if (cat) Object.assign(cat, updated);
            showToast('Categoria atualizada.');
          } else {
            const maxSort = store.categories.reduce((m, c) => Math.max(m, Number(c.sortOrder || 0)), 0);
            const { data: created, error } = await SB.createCategory(userId, {
              name: trimmed,
              type: wpState.catForm.type,
              iconKey: wpState.catForm.iconKey,
              color: wpState.catForm.color,
              description: wpState.catForm.description.trim(),
              isActive: wpState.catForm.isActive,
              sortOrder: maxSort + 1
            });
            if (error) { wpState.catForm.saving = false; wpState.catForm.error = error; render(); return; }
            store.categories.push(created);
            showToast('Categoria adicionada.');
          }
          D.saveStore(store);
          wpState.editCatId = null;
          wpState.catForm.saving = false;
          navigate('categories');
        } catch (ex) {
          wpState.catForm.saving = false;
          wpState.catForm.error = ex.message || 'Erro ao salvar categoria.';
          render();
        }
      });
    }

    // Page 7 (and Page 1): Expense Limits
    const wpLimForm = document.getElementById('wp-new-limit-form');
    if (wpLimForm) {
      wpLimForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const catId = Number(document.getElementById('wp-lim-cat').value);
        const cents = D.parseBrlToCents(document.getElementById('wp-lim-val').value);
        if (!cents || cents <= 0) { showToast('Informe um limite maior que R$ 0,00.'); return; }
        const userId = await getActiveUserId();
        if (!userId) return;
        const { data: saved, error } = await SB.upsertLimit(userId, catId, cents);
        if (error) { showToast(error); return; }
        const idx = store.limits.findIndex((l) => l.categoryId === catId);
        if (idx >= 0) store.limits[idx] = saved;
        else store.limits.push(saved);
        D.saveStore(store);
        await ctx.refreshAutoNotifications();
        showToast('Limite salvo com sucesso.');
        render();
      });
    }
    document.querySelectorAll('[data-wp-edit-limit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const catId = Number(btn.dataset.wpEditLimit);
        const lim = store.limits.find((l) => l.categoryId === catId);
        const cat = ctx.catById(catId);
        if (!lim) return;
        openModal(`
          <h3>Editar limite · ${esc(cat.name)}</h3>
          <input id="wpl-val" class="input-control" inputmode="decimal" value="${(lim.limitCents / 100).toFixed(2).replace('.', ',')}" />
          <div class="grid-2">
            <button type="button" class="btn-outline" id="wpl-cancel">Cancelar</button>
            <button type="button" class="wp-btn-primary" id="wpl-save" style="height:44px">Salvar</button>
          </div>
        `);
        document.getElementById('wpl-cancel').addEventListener('click', closeModal);
        document.getElementById('wpl-save').addEventListener('click', async () => {
          const cents = D.parseBrlToCents(document.getElementById('wpl-val').value);
          if (!cents || cents <= 0) return;
          const userId = await getActiveUserId();
          if (!userId) return;
          const { data: saved, error } = await SB.upsertLimit(userId, catId, cents);
          if (error) { showToast(error); return; }
          const idx = store.limits.findIndex((l) => l.categoryId === catId);
          if (idx >= 0) store.limits[idx] = saved;
          D.saveStore(store);
          closeModal();
          await ctx.refreshAutoNotifications();
          showToast('Limite atualizado.');
          render();
        });
      });
    });
    document.querySelectorAll('[data-wp-del-limit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const catId = Number(btn.dataset.wpDelLimit);
        const { error } = await SB.deleteLimitByCategory(catId);
        if (error) { showToast(error); return; }
        store.limits = store.limits.filter((l) => l.categoryId !== catId);
        D.saveStore(store);
        await ctx.refreshAutoNotifications();
        showToast('Limite removido.');
        render();
      });
    });

    // Page 8: Profile Edit & Hub Profile
    const handlePhotoUpload = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = async () => {
          const userId = await getActiveUserId();
          if (!userId) return;
          const maxDim = 512;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(async (blob) => {
            if (!blob) { showToast('Erro ao processar imagem.'); return; }
            showToast('Enviando foto...');
            const { photoPath, displayUrl, error } = await SB.uploadAvatar(userId, blob);
            if (error) { showToast(error); return; }
            store.user.photoPath = photoPath;
            store.user.photoDataUrl = displayUrl || canvas.toDataURL('image/jpeg', 0.85);
            D.saveStore(store);
            showToast('Foto do perfil atualizada.');
            render();
          }, 'image/jpeg', 0.85);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    };
    ['wp-photo-input', 'wp-photo-input-btn'].forEach((id) => {
      const inp = document.getElementById(id);
      if (inp) inp.addEventListener('change', handlePhotoUpload);
    });

    const wpRemPhoto = document.getElementById('wp-remove-photo-btn');
    if (wpRemPhoto) {
      wpRemPhoto.addEventListener('click', () => {
        openModal(`
          <h3>Remover foto do perfil?</h3>
          <p class="text-sec" style="font-size:13px;margin:0">O avatar voltará a mostrar suas iniciais.</p>
          <div class="grid-2">
            <button type="button" class="btn-outline" id="wprp-cancel">Cancelar</button>
            <button type="button" class="btn-outline-red" id="wprp-del">Remover</button>
          </div>
        `);
        document.getElementById('wprp-cancel').addEventListener('click', closeModal);
        document.getElementById('wprp-del').addEventListener('click', async () => {
          const userId = await getActiveUserId();
          if (!userId) return;
          const { error } = await SB.removeAvatar(userId, store.user.photoPath);
          if (error) { showToast(error); return; }
          store.user.photoPath = null;
          store.user.photoDataUrl = null;
          D.saveStore(store);
          closeModal();
          showToast('Foto removida.');
          render();
        });
      });
    }

    const wpIdForm = document.getElementById('wp-edit-identity-form');
    if (wpIdForm) {
      wpIdForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('wpep-name').value.trim();
        const email = document.getElementById('wpep-email').value.trim();
        const err = document.getElementById('wpep-id-err');
        err.innerHTML = '';
        if (name.length < 2) { err.innerHTML = `<div class="error-banner">Informe um nome válido.</div>`; return; }
        if (!email.includes('@')) { err.innerHTML = `<div class="error-banner">Informe um e-mail válido.</div>`; return; }
        const session = await SB.getSession();
        if (!session?.user) { err.innerHTML = `<div class="error-banner">Sessão expirada. Faça login novamente.</div>`; return; }
        const { emailChangePending, error } = await SB.updateProfileIdentity(session.user.id, {
          name, email, currentEmail: session.user.email
        });
        if (error) { err.innerHTML = `<div class="error-banner">${esc(error)}</div>`; return; }
        store.user.name = name;
        if (!emailChangePending) store.user.email = email;
        D.saveStore(store);
        showToast(emailChangePending ? 'Nome salvo! Confirme o novo e-mail na sua caixa de entrada.' : 'Dados atualizados.');
        render();
      });
    }

    const wpPassForm = document.getElementById('wp-change-pass-form');
    if (wpPassForm) {
      wpPassForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const curr = document.getElementById('wpcp-curr').value;
        const np = document.getElementById('wpcp-new').value;
        const cp = document.getElementById('wpcp-conf').value;
        const err = document.getElementById('wpcp-err');
        err.innerHTML = '';
        if (np.length < 6) { err.innerHTML = `<div class="error-banner">A nova senha precisa ter pelo menos 6 caracteres.</div>`; return; }
        if (np !== cp) { err.innerHTML = `<div class="error-banner">A confirmação da nova senha não confere.</div>`; return; }
        const session = await SB.getSession();
        if (!session?.user?.email) { err.innerHTML = `<div class="error-banner">Sessão expirada. Faça login novamente.</div>`; return; }
        const { error } = await SB.changePassword(session.user.email, curr, np);
        if (error) { err.innerHTML = `<div class="error-banner">${esc(error)}</div>`; return; }
        showToast('Senha alterada com sucesso.');
        render();
      });
    }

    document.querySelectorAll('[data-toggle-eye]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = document.getElementById(btn.dataset.toggleEye);
        if (!inp) return;
        inp.type = inp.type === 'password' ? 'text' : 'password';
      });
    });

    // Full Layout WebPC toggle inside WebPC Profile Hub
    const webpcToggle = document.getElementById('full-layout-webpc-toggle');
    if (webpcToggle) {
      webpcToggle.addEventListener('change', (e) => {
        setFullLayoutWebPc(e.target.checked);
      });
    }

    const syncBtn = document.getElementById('wp-sync-cloud-btn');
    if (syncBtn) {
      syncBtn.addEventListener('click', async () => {
        syncBtn.disabled = true;
        syncBtn.textContent = 'Sincronizando...';
        const session = await SB.getSession();
        if (!session) { navigate('login'); return; }
        await hydrateUserFromSession(session);
        showToast('Dados sincronizados com o Supabase.');
        render();
      });
    }

    const signoutBtn = document.getElementById('wp-signout-btn');
    if (signoutBtn) {
      signoutBtn.addEventListener('click', async () => {
        await SB.signOut();
        store.user.id = null;
        store.user.isLoggedIn = false;
        store.user.photoPath = null;
        store.user.photoDataUrl = null;
        store.categories = [];
        store.transactions = [];
        store.limits = [];
        D.saveStore(store);
        navigate('welcome');
      });
    }

    // Page 9: Reports clicks
    document.querySelectorAll('[data-wp-report]').forEach((el) => {
      el.addEventListener('click', () => openReportDetailModal(ctx, el.dataset.wpReport));
    });
    const customRepBtn = document.getElementById('wp-open-custom-report');
    if (customRepBtn) customRepBtn.addEventListener('click', () => openCustomReportModal(ctx));

    // PWA Install button in WebPC
    const pwaBtn = document.getElementById('trigger-pwa-install');
    if (pwaBtn && ctx.deferredInstallPrompt) {
      pwaBtn.addEventListener('click', async () => {
        ctx.deferredInstallPrompt.prompt();
        await ctx.deferredInstallPrompt.userChoice;
        ctx.clearInstallPrompt();
        render();
      });
    }
  }

  return {
    renderShell,
    bindEvents,
    openTxModal
  };
})();
