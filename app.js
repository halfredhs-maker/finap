// Care Finances Web/PWA — Full SPA Application (All 12 Screens + PWA Install)
(() => {
  const D = window.CareData;
  const SB = window.CareSupabase;
  const esc = D.esc;

  const APP_VERSION = 'v1.4.0';
  const APP_BUILD_DATE = '2026-12-16';
  const WEBPC_STORAGE_KEY = 'care_finances_webpc_v1';

  function sanitizeIosPassword(val) {
    return String(val || '').replace(/\u2026/g, '...');
  }

  function loadWebPcPreference() {
    try {
      return localStorage.getItem(WEBPC_STORAGE_KEY) === 'true';
    } catch (_) {
      return false;
    }
  }

  let store = null;
  let deferredInstallPrompt = null;

  function defaultRecoveryState() {
    return {
      step: 1,
      email: '',
      lastSentAt: 0,
      loading: false,
      verified: false,
      error: '',
      info: ''
    };
  }

  const nowInit = new Date();
  const ui = {
    route: 'welcome',
    fullLayoutWebPc: loadWebPcPreference(),
    selectedMonth: { year: nowInit.getFullYear(), month: nowInit.getMonth() + 1 },
    // Transactions filters
    txSearch: '',
    txTab: 'ALL', // ALL | INCOME | EXPENSE
    txOnlyPending: false,
    // Add/Edit Transaction form state
    editTxId: null,
    txForm: null,
    // Reports interactive state
    reportBarIndex: null,
    reportDonutCatId: null,
    // Categories list filters & create form state
    catSearch: '',
    catTypeFilter: 'ALL', // ALL | EXPENSE | INCOME | BOTH
    catForm: { name: '', type: 'EXPENSE', iconKey: 'restaurant', color: '#E55353' },
    catFormError: '',
    // Supabase Auth password recovery state
    recovery: defaultRecoveryState(),
    recoveryTimer: null
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (ui.route === 'install') render();
  });

  function showToast(msg) {
    const el = document.getElementById('toast-container');
    el.innerHTML = `<div class="toast">${esc(msg)}</div>`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { el.innerHTML = ''; }, 2800);
  }

  function openModal(html) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-backdrop" data-close-modal="1"><div class="modal-card">${html}</div></div>`;
    root.querySelector('.modal-backdrop').addEventListener('click', (e) => {
      if (e.target.dataset.closeModal) closeModal();
    });
  }

  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
  }

  function setFullLayoutWebPc(enabled) {
    ui.fullLayoutWebPc = Boolean(enabled);
    try {
      localStorage.setItem(WEBPC_STORAGE_KEY, ui.fullLayoutWebPc ? 'true' : 'false');
    } catch (_) {}
    if (!ui.fullLayoutWebPc) {
      if (ui.route === 'calendar') ui.route = 'home';
      else if (ui.route === 'edit_category') ui.route = 'categories';
    }
    showToast(ui.fullLayoutWebPc ? 'Modo Full Layout WebPC ativado.' : 'Modo WebApp celular ativado.');
    render();
  }

  function buildWebPcContext() {
    return {
      D,
      SB,
      store,
      ui,
      APP_VERSION,
      APP_BUILD_DATE,
      deferredInstallPrompt,
      clearInstallPrompt: () => { deferredInstallPrompt = null; },
      esc,
      logoHtml,
      avatarHtml,
      catById,
      normalizeSearchText,
      navigate,
      render,
      showToast,
      openModal,
      closeModal,
      getActiveUserId,
      hydrateUserFromSession,
      refreshAutoNotifications,
      setFullLayoutWebPc
    };
  }

  function navigate(route, opts = {}) {
    if (ui.recoveryTimer) {
      clearInterval(ui.recoveryTimer);
      ui.recoveryTimer = null;
    }
    if (route === 'add_tx' && ui.fullLayoutWebPc && window.CareWebPC) {
      window.CareWebPC.openTxModal(buildWebPcContext(), {
        txId: opts.txId ?? null,
        presetCreditPayment: Boolean(opts.presetCreditPayment)
      });
      return;
    }
    ui.route = route;
    if (route === 'add_tx') {
      ui.editTxId = opts.txId ?? null;
      const existing = ui.editTxId ? store.transactions.find((t) => t.id === ui.editTxId) : null;
      if (existing) {
        ui.txForm = {
          type: existing.type,
          isPending: Boolean(existing.isPending),
          isCredit: Boolean(existing.isCredit),
          amountText: (existing.amountCents / 100).toFixed(2).replace('.', ','),
          categoryId: existing.categoryId,
          note: existing.note,
          dateIso: `${existing.year}-${String(existing.month).padStart(2, '0')}-${String(existing.day).padStart(2, '0')}`,
          isRecurring: Boolean(existing.isRecurring),
          repeatMonths: Math.max(1, Number(existing.totalInstallments || 1)),
          saving: false,
          error: ''
        };
      } else {
        const creditCat = D.getCreditPaymentCategory(store.categories);
        const firstExp = store.categories.find((c) => !D.isCreditPaymentCategory(c) && (c.type === 'EXPENSE' || c.type === 'BOTH'))
          || store.categories.find((c) => c.type === 'EXPENSE' || c.type === 'BOTH');
        const today = new Date();
        const isCurrentMonth =
          ui.selectedMonth.year === today.getFullYear() &&
          ui.selectedMonth.month === today.getMonth() + 1;
        const defaultDay = isCurrentMonth ? today.getDate() : 1;
        const useCreditPay = Boolean(opts.presetCreditPayment && creditCat);
        ui.txForm = {
          type: 'EXPENSE',
          isPending: false,
          isCredit: false,
          amountText: '',
          categoryId: useCreditPay ? creditCat.id : (firstExp ? firstExp.id : store.categories[0]?.id || 0),
          note: useCreditPay ? 'Pagamento fatura crédito' : '',
          dateIso: `${ui.selectedMonth.year}-${String(ui.selectedMonth.month).padStart(2, '0')}-${String(defaultDay).padStart(2, '0')}`,
          isRecurring: false,
          repeatMonths: 2,
          saving: false,
          error: ''
        };
      }
    }
    if (route === 'recover' && opts.reset) {
      ui.recovery = defaultRecoveryState();
    }
    if (route === 'categories' && opts.resetFilters) {
      ui.catSearch = '';
      ui.catTypeFilter = 'ALL';
    }
    if (route === 'new_category') {
      ui.catForm = { name: '', type: 'EXPENSE', iconKey: 'restaurant', color: '#E55353' };
      ui.catFormError = '';
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    render();
    if (route === 'recover' && ui.recovery.step === 2) startRecoveryTick();
  }

  function startRecoveryTick() {
    if (ui.recoveryTimer) clearInterval(ui.recoveryTimer);
    ui.recoveryTimer = setInterval(() => {
      if (ui.route === 'recover' && ui.recovery.step === 2) {
        updateRecoveryTimersInDom();
      } else {
        clearInterval(ui.recoveryTimer);
        ui.recoveryTimer = null;
      }
    }, 1000);
  }

  function updateRecoveryTimersInDom() {
    const now = Date.now();
    const resendBtn = document.getElementById('rec-resend-btn');
    if (resendBtn) {
      const cool = Math.max(0, 60 - Math.floor((now - ui.recovery.lastSentAt) / 1000));
      resendBtn.disabled = ui.recovery.loading || cool > 0;
      resendBtn.textContent = cool > 0 ? `Reenviar em ${cool}s` : 'Reenviar código';
    }
  }

  async function getActiveUserId() {
    if (store?.user?.id) return store.user.id;
    const session = await SB.getSession();
    if (session?.user?.id) {
      store.user.id = session.user.id;
      return session.user.id;
    }
    showToast('Sessão expirada. Faça login novamente.');
    navigate('login');
    return null;
  }

  async function refreshAutoNotifications() {
    if (!store?.user?.id || !SB?.syncAutoNotifications) return;
    try {
      const updated = await SB.syncAutoNotifications(
        store.user.id,
        {
          transactions: store.transactions || [],
          categories: store.categories || [],
          limits: store.limits || [],
          notifications: store.notifications || []
        },
        D
      );
      store.notifications = updated || [];
      D.saveStore(store);
    } catch (_) {}
  }

  async function hydrateUserFromSession(session) {
    const user = session?.user;
    if (!user) return;
    const workspace = await SB.loadUserWorkspace(user.id);
    const profile = workspace.profile;
    const metaName = user.user_metadata?.name || user.user_metadata?.full_name || '';
    const fallbackName = (user.email || '').split('@')[0] || 'Usuário';

    store.user.id = user.id;
    store.user.email = profile?.email || user.email || store.user.email;
    store.user.name = profile?.name || metaName || fallbackName;
    store.user.photoPath = profile?.photo_url || null;
    store.user.photoDataUrl = workspace.avatarDisplayUrl || null;
    store.user.isLoggedIn = true;

    store.categories = workspace.categories;
    store.transactions = workspace.transactions;
    store.limits = workspace.limits;
    store.notifications = workspace.notifications || [];
    await refreshAutoNotifications();
    D.saveStore(store);

    if (workspace.error) {
      showToast(`Aviso ao sincronizar: ${workspace.error}`);
    }
  }

  // --- Shared UI Snippets ---
  function logoHtml(sizePx = 20) {
    return `<span class="care-logo" style="font-size:${sizePx}px"><span class="word-care">care</span><span class="coin">$</span><span class="word-finances">finances</span></span>`;
  }

  function avatarHtml(sizePx = 38) {
    const u = store.user;
    if (u.photoDataUrl) {
      return `<span class="avatar" style="width:${sizePx}px;height:${sizePx}px"><img src="${esc(u.photoDataUrl)}" alt="Foto de perfil"/></span>`;
    }
    return `<span class="avatar" style="width:${sizePx}px;height:${sizePx}px;font-size:${Math.round(sizePx * 0.36)}px">${esc(D.initialsFor(u.name))}</span>`;
  }

  function svgChevronRight() {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`;
  }
  function svgChevronLeft() {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`;
  }
  function svgBack() {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>`;
  }
  function svgEye(open) {
    return open
      ? `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C5 20 1 12 1 12a21.8 21.8 0 0 1 5.06-6.94M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19M1 1l22 22"/></svg>`
      : `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  }

  function navSvg(id) {
    if (id === 'home') return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`;
    if (id === 'transactions') return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1ZM8 7h8M8 11h8M8 15h5"/></svg>`;
    if (id === 'reports') return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>`;
    if (id === 'profile') return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
  }

  function catById(id) {
    return store.categories.find((c) => c.id === id) || { id: 0, name: 'Sem categoria', iconKey: 'category', color: '#64748B' };
  }

  function txRowHtml(tx) {
    const cat = catById(tx.categoryId);
    const isInc = tx.type === 'INCOME';
    const isCredit = Boolean(tx.isCredit);
    const isFuture = isCredit && D.isFutureCredit(tx);
    const instTag = D.formatInstallmentTag(tx);
    const signed = isInc ? tx.amountCents : -tx.amountCents;
    const color = isInc ? 'var(--green)' : (isCredit ? '#1D4ED8' : 'var(--red)');
    const opacity = tx.isPending ? 'opacity:0.72;' : '';
    const dateStr = D.formatRelativeDate(tx.year, tx.month, tx.day);
    const subParts = [];
    if (tx.note) subParts.push(tx.note);
    if (instTag && !String(tx.note || '').includes(instTag)) subParts.push(instTag);
    subParts.push(dateStr);
    const sub = subParts.join(' · ');
    const badgeHtml = isFuture
      ? `<span class="credit-future-chip">💳 Crédito futuro</span>`
      : isCredit
        ? `<span class="credit-chip">💳 Crédito</span>`
        : tx.isPending
          ? `<span class="pending-chip">Pendente</span>`
          : '';
    return `
      <button class="tx-row" data-edit-tx="${tx.id}">
        <span class="cat-badge" style="background:${esc(cat.color)}22;color:${esc(cat.color)}">
          ${D.renderIconSvg(cat.iconKey, 20, cat.color)}
        </span>
        <span class="tx-main">
          <span class="tx-title-line">
            <span class="tx-cat-name">${esc(cat.name)}</span>
            ${badgeHtml}
          </span>
          <div class="tx-sub">${esc(sub)}</div>
        </span>
        <span class="tx-amount" style="color:${color};${opacity}">${esc(D.formatBrl(signed, { showSign: isInc, dropZeroCents: true }))}</span>
        <span class="text-muted">${svgChevronRight()}</span>
      </button>
    `;
  }

  function monthSelectorHtml(showYear = true) {
    const label = showYear
      ? `${D.MONTHS[ui.selectedMonth.month - 1]} ${ui.selectedMonth.year}`
      : D.MONTHS[ui.selectedMonth.month - 1];
    return `
      <div class="month-selector">
        <button class="icon-btn-light" data-month-delta="-1" aria-label="Mês anterior">${svgChevronLeft()}</button>
        <span class="month-label">${esc(label)}</span>
        <button class="icon-btn-light" data-month-delta="1" aria-label="Próximo mês">${svgChevronRight()}</button>
      </div>
    `;
  }

  // --- Screen 1: Welcome ---
  function renderWelcome() {
    return `
      <div class="welcome-screen">
        <div class="welcome-content">
          ${logoHtml(36)}
          <p style="font-size:16px;line-height:1.5;color:rgba(255,255,255,0.92);margin:8px 0 24px">
            Seu dinheiro sob controle, de um jeito simples e sem complicação.
          </p>
          <button class="btn-yellow" data-nav="login">Entrar</button>
          <button class="btn-outline-white" data-nav="signup">Criar conta</button>
          <p style="font-size:12px;color:rgba(255,255,255,0.62);margin-top:24px">
            Protótipo Care Finances · Web &amp; PWA · Controle mensal sem planilhas
          </p>
        </div>
      </div>
    `;
  }

  // --- Screen 2: Login ---
  function renderLogin() {
    const prefillEmail = store.user.email && store.user.email !== 'joao.silva@email.com'
      ? store.user.email
      : '';
    return `
      <div class="royal-header">
        <div class="royal-header-inner">${logoHtml(21)}</div>
      </div>
      <form class="auth-body" id="login-form">
        <div>
          <h2 style="font-size:24px">Entre na sua conta:</h2>
          <p class="text-sec" style="margin:4px 0 0;font-size:14px">Que bom te ver de novo!</p>
        </div>
        <div class="field-group">
          <label class="field-label" for="login-email">E-mail</label>
          <input id="login-email" class="input-control" type="email" value="${esc(prefillEmail)}" placeholder="voce@email.com" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" required />
        </div>
        <div class="field-group">
          <label class="field-label" for="login-pass">Senha</label>
          <div class="input-wrap">
            <input id="login-pass" class="input-control with-right-btn" type="password" placeholder="Sua senha" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required />
            <button type="button" class="input-eye-btn" data-toggle-eye="login-pass" aria-label="Mostrar ou ocultar senha">${svgEye(false)}</button>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;align-items:center">
          <button type="button" style="color:var(--royal);font-weight:700;font-size:13px" data-nav="recover-reset">Esqueceu a senha?</button>
        </div>
        <div id="login-err"></div>
        <button class="btn-yellow" id="login-submit-btn" type="submit">Entrar</button>
        <div style="text-align:center;font-size:12px;color:var(--text-muted);margin:6px 0">OU</div>
        <div class="social-row">
          <button type="button" class="social-circle" style="color:#1877F2" data-social="Facebook" aria-label="Entrar com Facebook">f</button>
          <button type="button" class="social-circle" style="color:#DB4437" data-social="Google" aria-label="Entrar com Google">G</button>
        </div>
        <div style="text-align:center;font-size:14px;color:var(--text-sec);margin-top:8px">
          Novo por aqui? <button type="button" style="color:var(--royal);font-weight:700" data-nav="signup">Cadastrar-se</button>
        </div>
      </form>
    `;
  }

  // --- Screen 3: Sign Up ---
  function renderSignUp() {
    return `
      <div class="royal-header">
        <div class="royal-header-inner">${logoHtml(21)}</div>
      </div>
      <form class="auth-body" id="signup-form">
        <div>
          <h2 style="font-size:24px">Nossas boas-vindas!</h2>
          <p class="text-sec" style="margin:4px 0 0;font-size:14px">Faça sua inscrição:</p>
        </div>
        <div class="field-group">
          <label class="field-label" for="su-name">Nome</label>
          <input id="su-name" class="input-control" type="text" placeholder="Seu nome" required />
        </div>
        <div class="field-group">
          <label class="field-label" for="su-email">E-mail</label>
          <input id="su-email" class="input-control" type="email" placeholder="voce@email.com" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" required />
        </div>
        <div class="field-group">
          <label class="field-label" for="su-pass">Senha</label>
          <div class="input-wrap">
            <input id="su-pass" class="input-control with-right-btn" type="password" placeholder="Crie uma senha (mín. 6 caracteres)" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" required />
            <button type="button" class="input-eye-btn" data-toggle-eye="su-pass" aria-label="Mostrar ou ocultar senha">${svgEye(false)}</button>
          </div>
        </div>
        <p style="font-size:12px;color:var(--text-sec);margin:0">
          Ao inscrever-se, você aceita nossos
          <button type="button" style="color:var(--royal);font-weight:700" data-open-terms="1">Termos de Uso e Política de Privacidade</button>.
        </p>
        <div id="signup-err"></div>
        <button class="btn-yellow" id="signup-submit-btn" type="submit">Criar conta</button>
        <div style="text-align:center;font-size:12px;color:var(--text-muted);margin:4px 0">OU</div>
        <div class="social-row">
          <button type="button" class="social-circle" style="color:#1877F2" data-social="Facebook" aria-label="Entrar com Facebook">f</button>
          <button type="button" class="social-circle" style="color:#DB4437" data-social="Google" aria-label="Entrar com Google">G</button>
        </div>
        <div style="text-align:center;font-size:14px;color:var(--text-sec);margin-top:6px">
          Já tem conta? <button type="button" style="color:var(--royal);font-weight:700" data-nav="login">Entrar</button>
        </div>
      </form>
    `;
  }

  // --- Screen 4: Recover Password (3 Steps + Success) ---
  function renderRecover() {
    const r = ui.recovery;
    const stepBar = r.step <= 3 ? `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:4px">
        ${['1. E-mail', '2. Código', '3. Nova senha'].map((lbl, idx) => `
          <div>
            <div style="height:5px;border-radius:999px;background:${idx + 1 <= r.step ? 'var(--royal)' : 'var(--border)'}"></div>
            <div style="font-size:11px;font-weight:${idx + 1 === r.step ? '700' : '500'};color:${idx + 1 <= r.step ? 'var(--royal)' : 'var(--text-muted)'};margin-top:4px">${lbl}</div>
          </div>
        `).join('')}
      </div>
    ` : '';

    let body = '';
    if (r.step === 1) {
      body = `
        <h2 style="font-size:24px">Recuperar senha</h2>
        <p class="text-sec" style="margin:0;font-size:14px">Digite o e-mail da sua conta para receber o código de recuperação.</p>
        <form id="rec-step1-form" style="display:flex;flex-direction:column;gap:14px">
          <div class="field-group">
            <label class="field-label" for="rec-email">E-mail</label>
            <input id="rec-email" class="input-control" type="email" value="${esc(r.email)}" placeholder="voce@email.com" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" required ${r.loading ? 'disabled' : ''} />
          </div>
          ${r.error ? `<div class="error-banner">${esc(r.error)}</div>` : ''}
          <button class="btn-yellow" type="submit" ${r.loading ? 'disabled' : ''}>${r.loading ? 'Enviando...' : 'Enviar código'}</button>
        </form>
        <div style="text-align:center;font-size:14px;color:var(--text-sec)">
          Lembrou a senha? <button type="button" style="color:var(--royal);font-weight:700" data-nav="login">Voltar para entrar</button>
        </div>
      `;
    } else if (r.step === 2) {
      const now = Date.now();
      const cool = Math.max(0, 60 - Math.floor((now - r.lastSentAt) / 1000));
      body = `
        <h2 style="font-size:24px">Código de verificação</h2>
        <p class="text-sec" style="margin:0;font-size:14px">${esc(r.info)}</p>
        <div class="amber-banner" style="flex-direction:column;align-items:stretch;gap:4px;padding:12px 14px">
          <div style="font-weight:700;font-size:13px">Verifique sua caixa de entrada</div>
          <div style="font-size:12px;color:var(--text-sec);line-height:1.45">
            Enviado para <b>${esc(r.email)}</b>. Informe o código numérico de 6 a 8 dígitos abaixo ou clique diretamente no link de recuperação do e-mail (confira também a pasta de spam).
          </div>
        </div>
        <form id="rec-step2-form" style="display:flex;flex-direction:column;gap:12px">
          <div class="field-group">
            <label class="field-label" for="rec-code">Digite o código recebido</label>
            <input id="rec-code" class="input-control" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" maxlength="8" placeholder="00000000" required ${r.loading ? 'disabled' : ''} />
          </div>
          ${r.error ? `<div class="error-banner">${esc(r.error)}</div>` : ''}
          <button class="btn-yellow" type="submit" ${r.loading ? 'disabled' : ''}>${r.loading ? 'Verificando...' : 'Verificar código'}</button>
        </form>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <button type="button" id="rec-resend-btn" ${r.loading || cool > 0 ? 'disabled' : ''} style="color:var(--royal);font-weight:700;font-size:13px">
            ${cool > 0 ? `Reenviar em ${cool}s` : 'Reenviar código'}
          </button>
          <button type="button" id="rec-other-email" style="color:var(--text-sec);font-weight:600;font-size:13px" ${r.loading ? 'disabled' : ''}>Usar outro e-mail</button>
        </div>
      `;
    } else if (r.step === 3) {
      body = `
        <h2 style="font-size:24px">Nova senha</h2>
        <p class="text-sec" style="margin:0;font-size:14px">Escolha uma nova senha com no mínimo 6 caracteres${r.email ? ` para <b>${esc(r.email)}</b>` : ''}.</p>
        <form id="rec-step3-form" style="display:flex;flex-direction:column;gap:14px">
          <div class="field-group">
            <label class="field-label" for="rec-new-pass">Nova senha</label>
            <div class="input-wrap">
              <input id="rec-new-pass" class="input-control with-right-btn" type="password" placeholder="Pelo menos 6 caracteres" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" minlength="6" required ${r.loading ? 'disabled' : ''} />
              <button type="button" class="input-eye-btn" data-toggle-eye="rec-new-pass">${svgEye(false)}</button>
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="rec-conf-pass">Confirmar nova senha</label>
            <div class="input-wrap">
              <input id="rec-conf-pass" class="input-control with-right-btn" type="password" placeholder="Repita a nova senha" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" minlength="6" required ${r.loading ? 'disabled' : ''} />
              <button type="button" class="input-eye-btn" data-toggle-eye="rec-conf-pass">${svgEye(false)}</button>
            </div>
          </div>
          ${r.error ? `<div class="error-banner">${esc(r.error)}</div>` : ''}
          <button class="btn-yellow" type="submit" ${r.loading ? 'disabled' : ''}>${r.loading ? 'Salvando...' : 'Redefinir senha'}</button>
        </form>
      `;
    } else {
      body = `
        <div style="text-align:center;padding:24px 0;display:flex;flex-direction:column;align-items:center;gap:14px">
          <div style="width:74px;height:74px;border-radius:999px;background:var(--green-soft);color:var(--green);display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:800">✓</div>
          <h2 style="font-size:24px">Senha redefinida!</h2>
          <p class="text-sec" style="margin:0;font-size:14px">Sua nova senha foi salva com segurança no Supabase Auth e já está ativa para entrar na sua conta.</p>
          <button class="btn-yellow" data-nav="login" style="margin-top:8px">Voltar para entrar</button>
        </div>
      `;
    }

    return `
      <div class="royal-header"><div class="royal-header-inner">${logoHtml(21)}</div></div>
      <div class="auth-body">${stepBar}${body}</div>
    `;
  }

  // --- Screen 5: Home ---
  function renderHome() {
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

    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          <div class="header-top-row">
            ${logoHtml(19)}
            <button class="user-pill" data-nav="profile">
              <span>${esc(store.user.name)}</span>
              ${avatarHtml(34)}
            </button>
          </div>
          <div class="header-divider"></div>
          ${monthSelectorHtml(ui.selectedMonth.year !== new Date().getFullYear())}
          <div style="text-align:center;margin:14px 0 18px">
            <div style="font-size:13px;color:rgba(255,255,255,0.82)">Saldo do mês</div>
            <div class="display-font" style="font-size:34px;font-weight:800;letter-spacing:-0.6px;margin-top:2px">
              ${esc(D.formatBrl(sum.balance))}
            </div>
            <div style="font-size:12px;color:rgba(255,255,255,0.78);margin-top:4px">
              Saldo previsto: <b>${esc(D.formatBrl(sum.projectedBalance))}</b>
            </div>
          </div>
          <div class="grid-2">
            <div class="stat-white-card">
              <div class="stat-label"><span style="color:var(--green)">↑</span> Ganhos</div>
              <div class="stat-value text-green">${esc(D.formatBrl(sum.realizedIncome, { dropZeroCents: true }))}</div>
            </div>
            <div class="stat-white-card">
              <div class="stat-label"><span style="color:var(--red)">↓</span> Despesas</div>
              <div class="stat-value text-red">${esc(D.formatBrl(sum.realizedExpense, { dropZeroCents: true }))}</div>
            </div>
          </div>
          <button class="pending-banner" id="home-open-pending">
            <div>
              <div style="font-size:12px;font-weight:700">Pendentes e compromissos no mês</div>
              <div style="font-size:12px;color:rgba(255,255,255,0.88);margin-top:2px">
                a receber ${esc(D.formatBrl(sum.pendingReceivable, { dropZeroCents: true }))} · a pagar ${esc(D.formatBrl(sum.pendingPayable, { dropZeroCents: true }))}
              </div>
            </div>
            ${svgChevronRight()}
          </button>
        </div>
      </div>

      <div class="page-body">
        <div class="credit-summary-card">
          <div class="credit-summary-top">
            <div>
              <div style="font-size:12px;font-weight:700;color:rgba(255,255,255,0.88)">💳 Despesas no Crédito</div>
              <div class="display-font" style="font-size:26px;font-weight:800;margin-top:2px">
                ${esc(D.formatBrl(sum.creditDebt))}
              </div>
              <div style="font-size:11px;color:rgba(255,255,255,0.75);margin-top:2px">
                Dívida acumulada até o mês · já incluso em A pagar
              </div>
            </div>
            <button type="button" class="credit-pay-btn" id="home-pay-credit-btn">Registrar pagamento</button>
          </div>
          ${creditLim ? `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:11.5px;color:rgba(255,255,255,0.88);margin-bottom:5px">
                <span>Limite de crédito: ${esc(D.formatBrl(creditLim.limitCents, { dropZeroCents: true }))}</span>
                <b>${creditLimPct}%</b>
              </div>
              <div class="progress-track" style="background:rgba(255,255,255,0.2)">
                <div class="progress-fill" style="width:${Math.min(100, creditLimPct)}%;background:${creditBarColor}"></div>
              </div>
            </div>
          ` : ''}
          <div class="credit-mini-grid">
            <div class="credit-mini-box">
              <div class="credit-mini-label">Saldo anterior</div>
              <div class="credit-mini-val">${esc(D.formatBrl(sum.creditPreviousBalance, { dropZeroCents: true }))}</div>
            </div>
            <div class="credit-mini-box">
              <div class="credit-mini-label">Crédito do mês</div>
              <div class="credit-mini-val">${esc(D.formatBrl(sum.creditMonthNew, { dropZeroCents: true }))}</div>
            </div>
            <div class="credit-mini-box">
              <div class="credit-mini-label">Pagamentos do mês</div>
              <div class="credit-mini-val">${esc(D.formatBrl(sum.creditMonthPaid, { dropZeroCents: true }))}</div>
            </div>
            <div class="credit-mini-box">
              <div class="credit-mini-label">Parcelas futuras</div>
              <div class="credit-mini-val">${esc(D.formatBrl(sum.creditFutureInstallments, { dropZeroCents: true }))}</div>
            </div>
          </div>
          <div class="credit-summary-foot">
            <span style="color:rgba(255,255,255,0.85)">Total de compromissos (atual + futuro)</span>
            <b class="display-font" style="font-size:14px">${esc(D.formatBrl(sum.creditTotalCommitments, { dropZeroCents: true }))}</b>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center">
          <h3 style="font-size:17px">Transações recentes</h3>
          <button style="color:var(--royal);font-weight:700;font-size:13px" id="home-view-all">Ver tudo</button>
        </div>

        ${recent.length ? recent.map(txRowHtml).join('') : `
          <div class="card" style="text-align:center;padding:28px">
            <div style="font-weight:700">Nenhum lançamento neste mês</div>
            <div class="text-sec" style="font-size:13px;margin-top:4px">Toque no botão + para registrar ganhos ou despesas.</div>
          </div>
        `}

        <button class="card" style="display:flex;align-items:center;gap:12px;text-align:left;width:100%" data-nav="install">
          <span style="width:44px;height:44px;border-radius:12px;background:rgba(29,53,168,0.1);color:var(--royal);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px">↓</span>
          <span style="flex:1">
            <div style="font-weight:700;font-size:14px">Instalar o app</div>
            <div class="text-sec" style="font-size:12px;margin-top:2px">Adicione o Care Finances à tela inicial do celular ou computador.</div>
          </span>
          <span class="text-muted">${svgChevronRight()}</span>
        </button>
      </div>
    `;
  }

  // --- Screen 6: Transactions ---
  function renderTransactions() {
    const sum = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const q = ui.txSearch.trim().toLowerCase();
    const filtered = sum.monthTxs
      .filter((t) => {
        if (ui.txTab === 'INCOME' && t.type !== 'INCOME') return false;
        if (ui.txTab === 'EXPENSE' && t.type !== 'EXPENSE') return false;
        if (ui.txTab === 'CREDIT' && !t.isCredit) return false;
        if (ui.txOnlyPending && !t.isPending) return false;
        if (q) {
          const catName = catById(t.categoryId).name.toLowerCase();
          if (!catName.includes(q) && !t.note.toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.year - a.year) || (b.month - a.month) || (b.day - a.day) || (b.id - a.id));

    // Group by date
    const groups = [];
    for (const tx of filtered) {
      const key = `${tx.year}-${tx.month}-${tx.day}`;
      let g = groups.find((x) => x.key === key);
      if (!g) {
        g = { key, label: D.formatGroupHeader(tx.year, tx.month, tx.day), items: [] };
        groups.push(g);
      }
      g.items.push(tx);
    }

    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          ${logoHtml(17)}
          <h2 style="font-size:24px;margin-top:6px">Transações</h2>
          ${monthSelectorHtml(true)}
          <div class="grid-2" style="margin-top:14px">
            <div class="stat-white-card">
              <div class="stat-label">Ganhos</div>
              <div class="stat-value text-green" style="font-size:18px">${esc(D.formatBrl(sum.realizedIncome))}</div>
            </div>
            <div class="stat-white-card">
              <div class="stat-label">Despesas</div>
              <div class="stat-value text-red" style="font-size:18px">${esc(D.formatBrl(sum.realizedExpense))}</div>
            </div>
            <div class="stat-translucent-card">
              <div class="stat-label">A receber</div>
              <div class="stat-value" style="font-size:18px">${esc(D.formatBrl(sum.pendingReceivable))}</div>
            </div>
            <div class="stat-translucent-card">
              <div class="stat-label">A pagar (incl. crédito)</div>
              <div class="stat-value" style="font-size:18px">${esc(D.formatBrl(sum.pendingPayable))}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="page-body">
        <input id="tx-search" class="input-control" style="background:#fff" type="search" value="${esc(ui.txSearch)}" placeholder="Buscar por categoria ou nota" />

        <div class="pill-row">
          ${[['ALL', 'Todas'], ['INCOME', 'Receitas'], ['EXPENSE', 'Despesas'], ['CREDIT', '💳 Crédito']].map(([k, lbl]) => `
            <button class="pill-btn ${ui.txTab === k ? 'active' : ''}" data-tx-tab="${k}">${lbl}</button>
          `).join('')}
        </div>

        <label class="card" style="padding:12px 14px;display:flex;align-items:center;gap:10px;cursor:pointer">
          <input id="tx-only-pending" type="checkbox" ${ui.txOnlyPending ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--royal)" />
          <span style="font-weight:700;font-size:14px;flex:1">Somente pendentes</span>
          <span style="font-size:12px;color:var(--text-muted)">a receber e a pagar</span>
        </label>

        <div style="font-size:12px;color:var(--text-muted)">
          Toque em um lançamento para editar, excluir ou mudar a situação.
        </div>

        ${groups.length ? groups.map((g) => `
          <div class="group-date-header">${esc(g.label)}</div>
          ${g.items.map(txRowHtml).join('')}
        `).join('') : `
          <div class="card" style="text-align:center;padding:28px">
            <div style="font-weight:700">Nenhum lançamento encontrado</div>
            <div class="text-sec" style="font-size:13px;margin-top:4px">Ajuste a busca, os filtros ou troque o mês.</div>
          </div>
        `}
      </div>
    `;
  }

  // --- Screen 7: Add / Edit Transaction ---
  function renderAddEditTx() {
    const f = ui.txForm;
    const isEdit = Boolean(ui.editTxId);
    const eligibleCats = store.categories.filter((c) => c.type === 'BOTH' || c.type === f.type);
    if (eligibleCats.length && !eligibleCats.some((c) => c.id === f.categoryId)) {
      const nonSys = eligibleCats.find((c) => !D.isCreditPaymentCategory(c));
      f.categoryId = (nonSys || eligibleCats[0]).id;
    }

    const selectedCat = catById(f.categoryId);
    const isCreditPayCat = D.isCreditPaymentCategory(selectedCat);
    if (f.type === 'INCOME') {
      f.isCredit = false;
    }
    if (isCreditPayCat) {
      f.isCredit = false;
      f.isPending = false;
      f.isRecurring = false;
      f.repeatMonths = 1;
    } else if (f.isCredit) {
      f.isPending = false;
    }

    const [dy, dm] = (f.dateIso || `${ui.selectedMonth.year}-${String(ui.selectedMonth.month).padStart(2, '0')}-01`).split('-').map(Number);
    const dateYm = { year: dy || ui.selectedMonth.year, month: dm || ui.selectedMonth.month };
    const txsForDebt = isEdit ? store.transactions.filter((t) => t.id !== ui.editTxId) : store.transactions;
    const debtSnap = D.computeFinancialSnapshot(txsForDebt, store.categories, dateYm);
    const availableDebt = debtSnap.creditDebt;

    const previewCents = D.parseBrlToCents(f.amountText) || 0;
    const repeatCount = Math.max(2, Math.min(24, Number(f.repeatMonths) || 2));

    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          ${logoHtml(17)}
          <div class="subpage-title-row">
            <button class="icon-btn-light" data-back="1" aria-label="Voltar">${svgBack()}</button>
            <h2 style="font-size:23px">${isEdit ? 'Editar transação' : 'Adicionar'}</h2>
          </div>
        </div>
      </div>

      <form class="page-body" id="tx-form">
        <div class="seg-box">
          <button type="button" class="seg-btn ${f.type === 'EXPENSE' ? 'expense-active' : ''}" data-txform-type="EXPENSE">DESPESA</button>
          <button type="button" class="seg-btn ${f.type === 'INCOME' ? 'income-active' : ''}" data-txform-type="INCOME">RECEITA</button>
        </div>

        ${isCreditPayCat ? `
          <div class="${availableDebt > 0 ? 'info-banner-blue' : 'amber-banner'}" style="flex-direction:column;align-items:stretch">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <b>💳 Pagamento de Despesas no Crédito</b>
              ${availableDebt > 0 ? `<button type="button" id="txf-fill-debt" style="background:#1D4ED8;color:#fff;padding:4px 10px;border-radius:8px;font-size:11.5px;font-weight:700">Usar total (${esc(D.formatBrl(availableDebt))})</button>` : ''}
            </div>
            <div>
              Dívida acumulada disponível até <b>${esc(D.MONTHS[dateYm.month - 1])}/${dateYm.year}</b>: <b>${esc(D.formatBrl(availableDebt))}</b>.
              ${availableDebt <= 0 ? ' Não há saldo devedor no crédito para abater neste mês.' : ' O pagamento será confirmado automaticamente (sem opção pendente) e reduzirá a dívida acumulada.'}
            </div>
          </div>
        ` : ''}

        ${f.type === 'EXPENSE' && !isCreditPayCat ? `
          <label class="card" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;${f.isCredit ? 'border-color:#2455D6;background:#F4F7FF;' : ''}">
            <div>
              <div style="font-weight:700;font-size:14px;color:${f.isCredit ? '#1D4ED8' : 'var(--text)'}">💳 Despesa no crédito</div>
              <div style="font-size:12px;color:var(--text-sec)">Não sai do saldo agora; entra em Despesas no Crédito e A pagar.</div>
            </div>
            <input id="txf-credit" type="checkbox" ${f.isCredit ? 'checked' : ''} style="width:20px;height:20px;accent-color:#1D4ED8" />
          </label>
        ` : ''}

        <label class="card ${isCreditPayCat || f.isCredit ? 'locked-row' : ''}" style="padding:12px 14px;display:flex;align-items:center;gap:10px;cursor:pointer">
          <input id="txf-pending" type="checkbox" ${f.isPending ? 'checked' : ''} ${isCreditPayCat || f.isCredit ? 'disabled' : ''} style="width:18px;height:18px;accent-color:var(--royal)" />
          <span style="font-weight:700;font-size:14px;flex:1">Pendente</span>
          <span style="font-size:12px;color:var(--text-muted)">
            ${isCreditPayCat
              ? 'Confirmado automaticamente'
              : f.isCredit
                ? 'Bloqueado (crédito já é realizado)'
                : (f.type === 'EXPENSE' ? 'A pagar — fora dos totais' : 'A receber — fora dos totais')}
          </span>
        </label>

        ${isEdit && !isCreditPayCat && !f.isCredit ? `
          <button type="button" id="txf-quick-status" class="card" style="padding:12px 14px;display:flex;align-items:center;gap:10px;background:${f.isPending ? 'var(--green-soft)' : '#fff'};color:${f.isPending ? 'var(--green)' : 'var(--text)'};font-weight:700;font-size:13px">
            ${f.isPending
              ? (f.type === 'EXPENSE' ? '✓ Marcar como já pago (entrar nos totais)' : '✓ Marcar como já recebido (entrar nos totais)')
              : '◷ Voltar para pendente (retirar dos totais)'}
          </button>
        ` : ''}

        <div class="field-group">
          <label class="field-label" for="txf-amount">${!isEdit && f.isRecurring && f.isCredit ? 'Valor da parcela' : 'Valor'}</label>
          <div class="input-wrap">
            <span class="amount-prefix">R$</span>
            <input id="txf-amount" class="input-control amount-input" inputmode="decimal" value="${esc(f.amountText)}" placeholder="0,00" required />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">Categoria</label>
          <div class="grid-3">
            ${eligibleCats.map((c) => {
              const sel = c.id === f.categoryId;
              return `
                <button type="button" class="cat-chip ${sel ? 'selected' : ''}" data-txform-cat="${c.id}">
                  ${D.renderIconSvg(c.iconKey, 16, sel ? '#FFFFFF' : c.color)}
                  <span>${esc(c.name)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="txf-note">Nota</label>
          <input id="txf-note" class="input-control" style="background:#fff" type="text" value="${esc(f.note)}" placeholder="${isCreditPayCat ? 'Ex.: Pagamento fatura cartão' : 'Adicionar uma nota'}" />
        </div>

        <div class="field-group">
          <label class="field-label" for="txf-date">Data</label>
          <input id="txf-date" class="input-control" style="background:#fff" type="date" value="${esc(f.dateIso)}" required />
        </div>

        ${!isCreditPayCat ? `
          <div class="card" style="padding:12px 14px;display:flex;flex-direction:column;gap:10px">
            <label style="display:flex;align-items:center;justify-content:space-between;cursor:pointer">
              <div>
                <div style="font-weight:700;font-size:14px">${f.isCredit ? 'Parcelar compra (repetir mensalmente)' : 'Repetir todo mês'}</div>
                <div style="font-size:12px;color:var(--text-muted)">${f.isCredit ? 'Gera parcelas mensais no crédito automaticamente' : 'Lançamento recorrente mensal'}</div>
              </div>
              <input id="txf-recurring" type="checkbox" ${f.isRecurring ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--royal)" />
            </label>
            ${!isEdit && f.isRecurring ? `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:8px;border-top:1px solid var(--border)">
                <label for="txf-repeat-months" style="font-size:13px;font-weight:600;color:var(--text)">Quantidade de meses/parcelas</label>
                <input id="txf-repeat-months" class="input-control" type="number" min="2" max="24" value="${repeatCount}" style="width:92px;height:38px;text-align:center;background:#fff;font-weight:700" />
              </div>
              ${previewCents > 0 ? `
                <div style="font-size:12px;color:${f.isCredit ? '#1D4ED8' : 'var(--text-sec)'};font-weight:600">
                  ${repeatCount}x de ${esc(D.formatBrl(previewCents))} · Total: ${esc(D.formatBrl(previewCents * repeatCount))}
                </div>
              ` : ''}
            ` : ''}
          </div>
        ` : ''}

        ${f.error ? `<div class="error-banner">${esc(f.error)}</div>` : ''}

        <button class="btn-yellow" id="txf-submit-btn" type="submit" ${f.saving ? 'disabled' : ''}>
          ${f.saving ? 'Salvando...' : (isEdit ? 'Salvar alterações' : (isCreditPayCat ? 'Registrar pagamento de crédito' : (f.isCredit ? 'Adicionar despesa no crédito' : (f.type === 'EXPENSE' ? 'Adicionar despesa' : 'Adicionar receita'))))}
        </button>

        ${isEdit ? `
          <button type="button" class="btn-outline-red" id="txf-delete-btn">Excluir lançamento</button>
        ` : ''}
      </form>
    `;
  }

  // --- Screen 8: Reports (Interactive SVG Bar + Donut Charts) ---
  function renderReports() {
    const sum = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const series = [];
    for (let offset = -5; offset <= 0; offset++) {
      const ym = D.shiftMonth(ui.selectedMonth, offset);
      const s = D.computeFinancialSnapshot(store.transactions, store.categories, ym);
      series.push({ ym, income: s.realizedIncome, expense: s.realizedExpense });
    }
    const maxCentsRaw = Math.max(0, ...series.map((p) => Math.max(p.income, p.expense)));
    const stepR = maxCentsRaw <= 200000 ? 500 : maxCentsRaw <= 400000 ? 1000 : 1500;
    const maxR = Math.max(stepR * 4, Math.ceil((maxCentsRaw / 100) / stepR) * stepR);
    const maxC = maxR * 100;

    // SVG 6-month grouped bar chart
    const svgW = 360, svgH = 176, padL = 38, padB = 26, padT = 10, plotW = svgW - padL - 8, plotH = svgH - padB - padT;
    const colW = plotW / series.length;
    const barW = Math.min(14, colW * 0.28);
    let barsSvg = '';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      const tick = Math.round(maxR * (1 - i / 4));
      barsSvg += `<line x1="${padL}" y1="${y}" x2="${svgW - 8}" y2="${y}" stroke="#E1E6F2" stroke-width="1"/>`;
      barsSvg += `<text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="9.5" fill="#8C96B2">${tick}</text>`;
    }
    series.forEach((p, idx) => {
      const cx = padL + colW * idx + colW / 2;
      const incH = maxC > 0 ? (p.income / maxC) * plotH : 0;
      const expH = maxC > 0 ? (p.expense / maxC) * plotH : 0;
      const sel = ui.reportBarIndex === idx;
      if (sel) {
        barsSvg += `<rect x="${padL + colW * idx + 3}" y="${padT}" width="${colW - 6}" height="${plotH}" rx="6" fill="#EDF1F8"/>`;
      }
      barsSvg += `<rect x="${cx - barW - 2}" y="${padT + plotH - incH}" width="${barW}" height="${Math.max(0, incH)}" rx="3.5" fill="#1EA352" style="cursor:pointer" data-bar-idx="${idx}"/>`;
      barsSvg += `<rect x="${cx + 2}" y="${padT + plotH - expH}" width="${barW}" height="${Math.max(0, expH)}" rx="3.5" fill="#E04848" style="cursor:pointer" data-bar-idx="${idx}"/>`;
      barsSvg += `<text x="${cx}" y="${svgH - 8}" text-anchor="middle" font-size="10.5" font-weight="${sel ? '700' : '500'}" fill="${sel ? '#141C38' : '#8C96B2'}" style="cursor:pointer" data-bar-idx="${idx}">${D.MONTHS_SHORT[p.ym.month - 1]}</text>`;
    });

    const barTooltip = ui.reportBarIndex !== null && series[ui.reportBarIndex] ? (() => {
      const p = series[ui.reportBarIndex];
      return `
        <div style="background:var(--surface-var);border-radius:10px;padding:8px 12px;margin-bottom:10px;display:flex;justify-content:space-between;font-size:12px;font-weight:700">
          <span>${esc(D.MONTHS[p.ym.month - 1])} ${p.ym.year}</span>
          <span><span class="text-green">${esc(D.formatBrl(p.income, { dropZeroCents: true }))}</span> · <span class="text-red">${esc(D.formatBrl(p.expense, { dropZeroCents: true }))}</span></span>
        </div>
      `;
    })() : '';

    // Consumption by category (paid normal + credit purchases of the month; excludes CREDIT_PAYMENT)
    const slices = Array.from(sum.consumptionByCat.entries())
      .map(([catId, c]) => ({
        cat: catById(catId),
        total: c.totalCents,
        paid: c.paidCents,
        credit: c.creditCents,
        pct: sum.totalConsumption > 0 ? Math.round((c.totalCents / sum.totalConsumption) * 100) : 0
      }))
      .sort((a, b) => b.total - a.total);

    // SVG Donut chart
    const r = 68, circ = 2 * Math.PI * r;
    let offsetAcc = 0;
    const donutSegs = slices.map((s) => {
      const frac = sum.totalConsumption > 0 ? s.total / sum.totalConsumption : 0;
      const len = Math.max(1, frac * circ - (slices.length > 1 ? 2 : 0));
      const dashOffset = -offsetAcc;
      offsetAcc += frac * circ;
      const sel = ui.reportDonutCatId === s.cat.id;
      return `<circle cx="96" cy="96" r="${r}" fill="none" stroke="${esc(s.cat.color)}" stroke-width="${sel ? 28 : 23}" stroke-dasharray="${len} ${circ}" stroke-dashoffset="${dashOffset}" transform="rotate(-90 96 96)" style="cursor:pointer" data-donut-cat="${s.cat.id}"/>`;
    }).join('');
    const selSlice = slices.find((s) => s.cat.id === ui.reportDonutCatId);

    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          ${logoHtml(17)}
          <h2 style="font-size:24px;margin-top:6px">Relatórios</h2>
          ${monthSelectorHtml(true)}
        </div>
      </div>

      <div class="page-body">
        <div class="card">
          <h3 style="font-size:16px;margin-bottom:4px">Últimos 6 meses (fluxo de caixa)</h3>
          <p class="text-sec" style="font-size:12px;margin:0 0 12px">Receitas e desembolsos reais (inclui pagamentos de crédito confirmados).</p>
          ${barTooltip}
          <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%;height:auto;display:block">${barsSvg}</svg>
          <div style="display:flex;justify-content:center;gap:20px;margin-top:8px;font-size:12px;color:var(--text-sec)">
            <span style="display:inline-flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:999px;background:var(--green);display:inline-block"></span>Receitas</span>
            <span style="display:inline-flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:999px;background:var(--red);display:inline-block"></span>Despesas (caixa)</span>
          </div>
        </div>

        <div class="card">
          <h3 style="font-size:16px;margin-bottom:4px">Consumo por categoria</h3>
          <p class="text-sec" style="font-size:12px;margin:0 0 14px">Inclui despesas pagas + compras no crédito na categoria original.</p>
          ${slices.length ? `
            <div style="display:flex;justify-content:center;position:relative">
              <svg width="192" height="192" viewBox="0 0 192 192">
                ${donutSegs}
                <text x="96" y="88" text-anchor="middle" font-size="10.5" font-weight="700" fill="#8C96B2">${esc((selSlice ? selSlice.cat.name : 'CONSUMO').toUpperCase())}</text>
                <text x="96" y="109" text-anchor="middle" font-family="Outfit,sans-serif" font-size="17" font-weight="800" fill="#141C38">${esc(D.formatBrl(selSlice ? selSlice.total : sum.totalConsumption, { dropZeroCents: true }))}</text>
              </svg>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:12px">
              ${slices.map((s) => `
                <button data-donut-cat="${s.cat.id}" style="display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;background:${ui.reportDonutCatId === s.cat.id ? 'var(--surface-var)' : 'transparent'};text-align:left">
                  <span style="width:10px;height:10px;border-radius:999px;background:${esc(s.cat.color)};flex-shrink:0"></span>
                  <span style="flex:1;min-width:0">
                    <span style="display:block;font-size:14px;font-weight:${ui.reportDonutCatId === s.cat.id ? '700' : '500'}">${esc(s.cat.name)}</span>
                    ${s.credit > 0 ? `<span style="display:block;font-size:11px;color:#1D4ED8">Crédito: ${esc(D.formatBrl(s.credit, { dropZeroCents: true }))}</span>` : ''}
                  </span>
                  <span style="width:38px;font-size:12px;color:var(--text-muted)">${s.pct}%</span>
                  <span style="font-size:14px;font-weight:700">${esc(D.formatBrl(s.total))}</span>
                </button>
              `).join('')}
            </div>
          ` : `<p class="text-sec" style="font-size:13px;text-align:center;margin:14px 0">Nenhuma despesa registrada neste mês. Lançamentos pendentes não entram nos gráficos.</p>`}
        </div>

        <div class="card">
          <h3 style="font-size:16px">💳 Resumo do Crédito</h3>
          <p class="text-sec" style="font-size:12px;margin:4px 0 12px">Evolução da dívida de crédito e compromissos futuros.</p>
          <div class="grid-2">
            <div style="background:#EFF4FF;border-radius:12px;padding:10px">
              <div style="font-size:11px;font-weight:700;color:#1D4ED8">Dívida acumulada</div>
              <div class="display-font" style="font-size:17px;font-weight:800;color:#1E3A8A;margin-top:2px">${esc(D.formatBrl(sum.creditDebt))}</div>
            </div>
            <div style="background:#EEF2FF;border-radius:12px;padding:10px">
              <div style="font-size:11px;font-weight:700;color:#4338CA">Parcelas futuras</div>
              <div class="display-font" style="font-size:17px;font-weight:800;color:#312E81;margin-top:2px">${esc(D.formatBrl(sum.creditFutureInstallments))}</div>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-sec);margin-top:10px">
            <span>Anterior: <b>${esc(D.formatBrl(sum.creditPreviousBalance, { dropZeroCents: true }))}</b></span>
            <span>Novo: <b>${esc(D.formatBrl(sum.creditMonthNew, { dropZeroCents: true }))}</b></span>
            <span>Pago: <b class="text-green">${esc(D.formatBrl(sum.creditMonthPaid, { dropZeroCents: true }))}</b></span>
          </div>
        </div>

        <div class="card">
          <h3 style="font-size:16px">Pendentes no mês</h3>
          <p class="text-sec" style="font-size:12px;margin:4px 0 12px">A pagar já inclui a dívida acumulada no crédito (${esc(D.formatBrl(sum.creditDebt))}).</p>
          <div class="grid-2">
            <div style="background:var(--green-soft);border-radius:14px;padding:12px">
              <div style="font-size:11px;font-weight:700;color:var(--green)">A receber</div>
              <div class="display-font text-green" style="font-size:17px;font-weight:800;margin-top:3px">${esc(D.formatBrl(sum.pendingReceivable))}</div>
            </div>
            <div style="background:var(--red-soft);border-radius:14px;padding:12px">
              <div style="font-size:11px;font-weight:700;color:var(--red)">A pagar</div>
              <div class="display-font text-red" style="font-size:17px;font-weight:800;margin-top:3px">${esc(D.formatBrl(sum.pendingPayable))}</div>
            </div>
          </div>
          <div style="height:1px;background:var(--border);margin:12px 0"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px">
            <span style="font-weight:600;color:var(--text-sec)">Saldo previsto se tudo se realizar:</span>
            <span style="font-weight:800;font-size:15px;color:${sum.projectedBalance >= 0 ? 'var(--text)' : 'var(--red)'}">${esc(D.formatBrl(sum.projectedBalance))}</span>
          </div>
        </div>

        <div class="savings-card">
          <div style="font-size:13px;color:rgba(255,255,255,0.85);font-weight:600">
            ${sum.balance >= 0 ? 'Você economizou' : 'Resultado do mês'}
          </div>
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:6px">
            <span class="display-font" style="font-size:28px;font-weight:800">${esc(D.formatBrl(sum.balance))}</span>
            ${sum.realizedIncome > 0 && sum.balance >= 0
              ? `<span class="savings-pill">${sum.savingsPercent}% da renda</span>`
              : (sum.balance < 0 ? `<span class="savings-pill">Despesas acima da renda</span>` : '')}
          </div>
        </div>
      </div>
    `;
  }

  // --- Screen 9: Limits ---
  function renderLimits() {
    const snap = D.computeFinancialSnapshot(store.transactions, store.categories, ui.selectedMonth);
    const monthLower = D.MONTHS[ui.selectedMonth.month - 1].toLowerCase();
    const expCats = store.categories.filter((c) => c.type === 'EXPENSE' || c.type === 'BOTH');
    const usedIds = new Set(store.limits.map((l) => l.categoryId));
    const availCats = expCats.filter((c) => !usedIds.has(c.id));
    const dropdownCats = availCats.length ? availCats : expCats;

    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          ${logoHtml(17)}
          <div class="subpage-title-row">
            <button class="icon-btn-light" data-back="1" aria-label="Voltar">${svgBack()}</button>
            <div>
              <h2 style="font-size:23px">Limites de despesas</h2>
              <p class="header-subtitle">Controle o consumo em ${esc(monthLower)} (despesas pagas + compras no crédito). Na categoria Despesas no Crédito, o limite acompanha a dívida acumulada.</p>
            </div>
          </div>
        </div>
      </div>

      <div class="page-body">
        ${store.limits.map((lim) => {
          const cat = catById(lim.categoryId);
          const isCreditCat = D.isCreditPaymentCategory(cat);
          const c = snap.consumptionByCat.get(lim.categoryId) || { paidCents: 0, creditCents: 0, totalCents: 0 };
          const spent = isCreditCat ? snap.creditDebt : c.totalCents;
          const avail = Math.max(0, lim.limitCents - spent);
          const pct = lim.limitCents > 0 ? Math.round((spent / lim.limitCents) * 100) : 0;
          const exceeded = spent > lim.limitCents;
          const warn = pct >= 80;
          const barColor = exceeded ? 'var(--red)' : warn ? 'var(--amber)' : (isCreditCat ? '#2455D6' : 'var(--green)');
          const paidPct = !isCreditCat && lim.limitCents > 0 ? Math.min(100, (c.paidCents / lim.limitCents) * 100) : 0;
          const creditPct = !isCreditCat && lim.limitCents > 0 ? Math.min(100 - paidPct, (c.creditCents / lim.limitCents) * 100) : 0;
          const showDual = !isCreditCat && c.creditCents > 0 && !exceeded && !warn;
          return `
            <div class="card">
              <div style="display:flex;align-items:center;gap:12px">
                <span class="cat-badge" style="background:${esc(cat.color)}22;color:${esc(cat.color)}">
                  ${D.renderIconSvg(cat.iconKey, 19, cat.color)}
                </span>
                <div style="flex:1;min-width:0">
                  <div style="font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <span>${esc(cat.name)}</span>
                    ${isCreditCat ? `<span class="credit-chip">Dívida acumulada</span>` : ''}
                  </div>
                  <div class="text-sec" style="font-size:12px">${esc(D.formatBrl(spent))} de ${esc(D.formatBrl(lim.limitCents))}</div>
                </div>
                <span style="font-weight:800;font-size:14px;color:${barColor}">${pct}%</span>
                <button style="color:var(--royal);padding:6px;font-weight:700" data-edit-limit="${lim.categoryId}" aria-label="Editar limite">✎</button>
                <button style="color:var(--text-muted);padding:6px" data-del-limit="${lim.categoryId}" aria-label="Excluir limite">🗑</button>
              </div>
              ${showDual ? `
                <div class="progress-track dual" style="margin-top:10px">
                  <div class="progress-fill" style="width:${paidPct}%;background:var(--green);border-radius:999px 0 0 999px"></div>
                  <div class="progress-fill-credit" style="width:${creditPct}%;border-radius:0 999px 999px 0"></div>
                </div>
              ` : `
                <div class="progress-track" style="margin-top:10px">
                  <div class="progress-fill" style="width:${Math.min(100, pct)}%;background:${barColor}"></div>
                </div>
              `}
              <div style="font-size:11.5px;color:var(--text-sec);margin-top:8px">
                ${isCreditCat
                  ? `Teto pessoal da dívida no crédito · Disponível: <b>${esc(D.formatBrl(avail))}</b>`
                  : `Realizadas: <b>${esc(D.formatBrl(c.paidCents, { dropZeroCents: true }))}</b> · Crédito: <b style="color:#1D4ED8">${esc(D.formatBrl(c.creditCents, { dropZeroCents: true }))}</b> · Disponível: <b>${esc(D.formatBrl(avail, { dropZeroCents: true }))}</b>`}
              </div>
              ${warn ? `
                <div class="amber-banner" style="margin-top:10px">
                  <span style="color:var(--amber);font-weight:800">⚠</span>
                  <span>${exceeded
                    ? (isCreditCat ? `Sua dívida no crédito ultrapassou o limite definido (${pct}%).` : `Você ultrapassou o limite desta categoria (${pct}%).`)
                    : (isCreditCat ? `Sua dívida no crédito já atingiu ${pct}% do limite.` : `Você já usou ${pct}% do limite desta categoria.`)}</span>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}

        <form class="card" id="new-limit-form" style="display:flex;flex-direction:column;gap:12px">
          <h3 style="font-size:16px">Novo limite</h3>
          <div class="grid-2">
            <div class="field-group">
              <label class="field-label" for="lim-cat">Categoria</label>
              <select id="lim-cat" class="input-control">
                ${dropdownCats.map((c) => `<option value="${c.id}">${esc(c.name)}${D.isCreditPaymentCategory(c) ? ' (Dívida acumulada)' : ''}</option>`).join('')}
              </select>
            </div>
            <div class="field-group">
              <label class="field-label" for="lim-val">Limite (R$)</label>
              <input id="lim-val" class="input-control" inputmode="decimal" placeholder="0,00" required />
            </div>
          </div>
          <button class="btn-yellow" type="submit">Adicionar</button>
        </form>
      </div>
    `;
  }

  // --- Screen 10: Profile ---
  function renderProfile() {
    const u = store.user;
    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          <div class="header-top-row">
            ${logoHtml(17)}
            <span class="version-badge" aria-label="Versão do aplicativo ${esc(APP_VERSION)}">${esc(APP_VERSION)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:14px;margin-top:16px">
            ${avatarHtml(56)}
            <div>
              <div class="display-font" style="font-size:20px;font-weight:700">${esc(u.name)}</div>
              <div style="font-size:13px;color:rgba(255,255,255,0.85)">${esc(u.email)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="page-body">
        <div class="card" style="padding:4px 0;overflow:hidden">
          ${[
            ['categories', 'Categorias', `${store.categories.length} categorias configuradas`],
            ['edit_profile', 'Editar meus dados', 'Foto, nome, e-mail e senha'],
            ['limits', 'Limites de despesas', `${store.limits.length} limite(s) ativos`],
            ['reports', 'Relatórios', 'Gráficos mensais e economia'],
            ['install', 'Instalar o app', 'Atalho na tela inicial e uso offline']
          ].map(([route, title, sub], i, arr) => `
            <button class="menu-row" data-nav="${route}">
              <span style="flex:1">
                <div style="font-weight:700;font-size:14px;color:var(--text)">${title}</div>
                <div style="font-size:12px;color:var(--text-muted)">${sub}</div>
              </span>
              <span class="text-muted">${svgChevronRight()}</span>
            </button>
            ${i < arr.length - 1 ? '<div class="menu-divider"></div>' : ''}
          `).join('')}
        </div>

        <div class="card" style="display:flex;flex-direction:column;gap:10px">
          <div class="cf-switch-row">
            <div>
              <div style="font-weight:700;font-size:14px">Full Layout WebPC</div>
              <div class="text-sec" style="font-size:12px;line-height:1.4;margin-top:2px">
                Ativa o layout completo para computador (sidebar, tabelas, calendário e relatórios).
              </div>
            </div>
            <label class="cf-switch" aria-label="Ativar Full Layout WebPC">
              <input type="checkbox" id="full-layout-webpc-toggle" ${ui.fullLayoutWebPc ? 'checked' : ''} />
              <span class="cf-switch-slider"></span>
            </label>
          </div>
        </div>

        <div class="card" style="display:flex;flex-direction:column;gap:10px">
          <div style="font-weight:700;font-size:14px">Sincronização na nuvem</div>
          <div class="text-sec" style="font-size:12px;line-height:1.45">
            Seu perfil, categorias, transações e limites são salvos automaticamente no Supabase.
          </div>
          <button class="btn-outline" id="sync-cloud-btn">↻ Sincronizar agora</button>
        </div>

        <button class="btn-outline-red" id="signout-btn">Sair</button>

        <div class="app-version-footer">
          <span class="app-version-pill">Versão ${esc(APP_VERSION)}</span>
          <span>Build ${esc(APP_BUILD_DATE)}</span>
        </div>
      </div>
    `;
  }

  // --- Screen 11: Categories ---
  function normalizeSearchText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function catFormHtml(prefix, state) {
    const typeOpts = [['EXPENSE', 'Despesa'], ['INCOME', 'Receita'], ['BOTH', 'Ambas']];
    const isSys = Boolean(state.isSystem);
    return `
      <div class="field-group">
        <label class="field-label" for="${prefix}-name">Nome</label>
        <input id="${prefix}-name" class="input-control" value="${esc(state.name)}" placeholder="Ex.: Assinaturas" required />
      </div>
      <div class="field-group">
        <label class="field-label">Tipo ${isSys ? '<span class="system-chip">🔒 Fixo em Despesa</span>' : ''}</label>
        <div class="seg-box" style="${isSys ? 'opacity:0.65' : ''}">
          ${typeOpts.map(([k, lbl]) => `
            <button type="button" class="seg-btn ${state.type === k ? 'royal-active' : ''}" data-${prefix}-type="${k}" ${isSys ? 'disabled' : ''}>${lbl}</button>
          `).join('')}
        </div>
        ${isSys ? `<div style="font-size:11.5px;color:var(--text-sec)">Categoria especial do sistema usada para pagamentos da fatura/dívida de crédito.</div>` : ''}
      </div>
      <div class="field-group">
        <label class="field-label">Ícone (${D.ICONS.length} opções)</label>
        <div class="icon-grid">
          ${D.ICONS.map((ic) => {
            const sel = state.iconKey === ic.key;
            return `
              <button type="button" class="icon-opt" data-${prefix}-icon="${ic.key}" title="${esc(ic.label)}"
                style="${sel ? `background:${esc(state.color)}22;border-color:${esc(state.color)};color:${esc(state.color)}` : ''}">
                ${D.renderIconSvg(ic.key, 19, sel ? state.color : 'currentColor')}
              </button>
            `;
          }).join('')}
        </div>
      </div>
      <div class="field-group">
        <label class="field-label">Cor</label>
        <div class="color-grid">
          ${D.PRESET_COLORS.map((hex) => `
            <button type="button" class="color-dot ${state.color.toLowerCase() === hex.toLowerCase() ? 'selected' : ''}"
              style="background:${hex}" data-${prefix}-color="${hex}" aria-label="Cor ${hex}">
              ${state.color.toLowerCase() === hex.toLowerCase() ? '✓' : ''}
            </button>
          `).join('')}
        </div>
        <label class="btn-outline" style="margin-top:8px;cursor:pointer">
          Outra cor:
          <input type="color" id="${prefix}-custom-color" value="${esc(state.color)}" style="width:28px;height:24px;border:none;background:none;cursor:pointer" />
        </label>
      </div>
    `;
  }

  function renderCategories() {
    const limitSet = new Set(store.limits.map((l) => l.categoryId));
    const q = normalizeSearchText(ui.catSearch);
    const hasFilter = Boolean(q) || ui.catTypeFilter !== 'ALL';
    const filtered = store.categories.filter((cat) => {
      if (ui.catTypeFilter !== 'ALL' && cat.type !== ui.catTypeFilter) return false;
      if (q && !normalizeSearchText(cat.name).includes(q)) return false;
      return true;
    });

    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          ${logoHtml(17)}
          <div class="subpage-title-row">
            <button class="icon-btn-light" data-back="1" aria-label="Voltar">${svgBack()}</button>
            <div>
              <h2 style="font-size:23px">Categorias</h2>
              <p class="header-subtitle">Renomeie, troque o ícone e a cor. As mudanças valem para os lançamentos, relatórios e limites que já usam a categoria.</p>
            </div>
          </div>
        </div>
      </div>

      <div class="page-body">
        <button type="button" class="btn-yellow" data-nav="new_category">+ Nova categoria</button>

        <input id="cat-search" class="input-control" style="background:#fff" type="search" value="${esc(ui.catSearch)}" placeholder="Buscar categoria pelo nome" />

        <div class="pill-row" role="group" aria-label="Filtrar por tipo de categoria">
          ${[['ALL', 'Todas'], ['EXPENSE', 'Despesa'], ['INCOME', 'Receita'], ['BOTH', 'Ambas']].map(([k, lbl]) => `
            <button type="button" class="pill-btn ${ui.catTypeFilter === k ? 'active' : ''}" data-cat-type-filter="${k}">${lbl}</button>
          `).join('')}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--text-muted)">
          <span>${hasFilter ? `Exibindo ${filtered.length} de ${store.categories.length} categorias` : `${store.categories.length} categorias cadastradas`}</span>
          ${hasFilter ? `<button type="button" id="cat-clear-filters" style="color:var(--royal);font-weight:700;font-size:12px">Limpar filtros</button>` : ''}
        </div>

        ${filtered.length ? filtered.map((cat) => {
          const count = store.transactions.filter((t) => t.categoryId === cat.id).length;
          const isSys = Boolean(cat.isSystem);
          const typeLabel = cat.type === 'EXPENSE' ? 'Despesa' : cat.type === 'INCOME' ? 'Receita' : 'Ambas';
          const parts = [typeLabel];
          if (isSys) parts.push('Categoria especial do sistema');
          if (count > 0) parts.push(`${count} lançamento${count > 1 ? 's' : ''}`);
          if (limitSet.has(cat.id)) parts.push('com limite');
          return `
            <div class="card" style="padding:12px 14px;display:flex;align-items:center;gap:12px">
              <span class="cat-badge" style="background:${esc(cat.color)}22;color:${esc(cat.color)}">
                ${D.renderIconSvg(cat.iconKey, 19, cat.color)}
              </span>
              <div style="flex:1;min-width:0">
                <div style="font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  <span>${esc(cat.name)}</span>
                  ${isSys ? `<span class="system-chip">🔒 Sistema</span>` : ''}
                </div>
                <div class="text-sec" style="font-size:12px">${esc(parts.join(' · '))}</div>
              </div>
              <button style="color:var(--royal);padding:6px;font-weight:700" data-edit-cat="${cat.id}" aria-label="Editar ${esc(cat.name)}">✎</button>
              ${isSys
                ? `<span style="color:var(--text-muted);padding:6px;font-size:14px" title="Categoria protegida do sistema">🔒</span>`
                : `<button style="color:${count === 0 ? 'var(--red)' : 'var(--border)'};padding:6px" data-del-cat="${cat.id}" aria-label="Excluir ${esc(cat.name)}">🗑</button>`}
            </div>
          `;
        }).join('') : `
          <div class="card" style="text-align:center;padding:28px;display:flex;flex-direction:column;align-items:center;gap:8px">
            <div style="font-weight:700">Nenhuma categoria encontrada</div>
            <div class="text-sec" style="font-size:13px">Ajuste a busca ou o filtro de tipo, ou crie uma nova categoria.</div>
            ${hasFilter ? `<button type="button" class="btn-outline" id="cat-clear-filters-empty" style="margin-top:6px;max-width:200px">Limpar filtros</button>` : ''}
          </div>
        `}
      </div>
    `;
  }

  function renderNewCategory() {
    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          ${logoHtml(17)}
          <div class="subpage-title-row">
            <button class="icon-btn-light" data-back="1" aria-label="Voltar para categorias">${svgBack()}</button>
            <div>
              <h2 style="font-size:23px">Nova categoria</h2>
              <p class="header-subtitle">Defina o nome, tipo, ícone e cor para organizar seus lançamentos.</p>
            </div>
          </div>
        </div>
      </div>

      <div class="page-body">
        <form class="card" id="new-cat-form" style="display:flex;flex-direction:column;gap:14px">
          ${catFormHtml('newcat', ui.catForm)}
          ${ui.catFormError ? `<div class="error-banner">${esc(ui.catFormError)}</div>` : ''}
          <div class="grid-2" style="margin-top:4px">
            <button type="button" class="btn-outline" data-back="1">Cancelar</button>
            <button class="btn-yellow" type="submit">Adicionar categoria</button>
          </div>
        </form>
      </div>
    `;
  }

  // --- Screen 12: Edit Profile ---
  function renderEditProfile() {
    const u = store.user;
    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          ${logoHtml(17)}
          <div class="subpage-title-row">
            <button class="icon-btn-light" data-back="1" aria-label="Voltar">${svgBack()}</button>
            <h2 style="font-size:23px">Meus dados</h2>
          </div>
          <div style="display:flex;align-items:center;gap:12px;margin-top:12px">
            ${avatarHtml(46)}
            <div>
              <div style="font-weight:700">${esc(u.name)}</div>
              <div style="font-size:12px;color:rgba(255,255,255,0.85)">${esc(u.email)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="page-body">
        <div class="card" style="display:flex;flex-direction:column;gap:12px">
          <div style="font-weight:700;font-size:14px">Foto do perfil</div>
          <div style="display:flex;align-items:center;gap:16px">
            ${avatarHtml(64)}
            <div style="flex:1;display:flex;flex-direction:column;gap:8px">
              <label class="btn-outline" style="cursor:pointer">
                Trocar foto
                <input type="file" id="profile-photo-input" accept="image/*" hidden />
              </label>
              <button type="button" class="btn-outline-red" id="remove-photo-btn" ${u.photoDataUrl ? '' : 'disabled'}>Remover foto</button>
            </div>
          </div>
          <div style="font-size:12px;color:var(--text-muted)">A foto é redimensionada antes de salvar e substitui as iniciais no Perfil e no Início.</div>
        </div>

        <form class="card" id="edit-identity-form" style="display:flex;flex-direction:column;gap:12px">
          <div class="field-group">
            <label class="field-label" for="ep-name">Nome</label>
            <input id="ep-name" class="input-control" value="${esc(u.name)}" required />
          </div>
          <div class="field-group">
            <label class="field-label" for="ep-email">E-mail</label>
            <input id="ep-email" class="input-control" type="email" value="${esc(u.email)}" required />
          </div>
          <div id="ep-id-err"></div>
          <button class="btn-yellow" type="submit">Salvar alterações</button>
        </form>

        <form class="card" id="change-pass-form" style="display:flex;flex-direction:column;gap:12px">
          <div style="font-weight:700;font-size:14px">Alterar senha</div>
          <div class="text-sec" style="font-size:12px">Confirme sua senha atual para definir uma nova senha na sua conta.</div>
          <div class="field-group">
            <label class="field-label" for="cp-curr">Senha atual</label>
            <div class="input-wrap">
              <input id="cp-curr" class="input-control with-right-btn" type="password" required />
              <button type="button" class="input-eye-btn" data-toggle-eye="cp-curr">${svgEye(false)}</button>
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="cp-new">Nova senha</label>
            <div class="input-wrap">
              <input id="cp-new" class="input-control with-right-btn" type="password" placeholder="Pelo menos 6 caracteres" required />
              <button type="button" class="input-eye-btn" data-toggle-eye="cp-new">${svgEye(false)}</button>
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="cp-conf">Confirmar nova senha</label>
            <div class="input-wrap">
              <input id="cp-conf" class="input-control with-right-btn" type="password" required />
              <button type="button" class="input-eye-btn" data-toggle-eye="cp-conf">${svgEye(false)}</button>
            </div>
          </div>
          <div id="cp-err"></div>
          <button class="btn-royal" type="submit">Alterar senha</button>
        </form>
      </div>
    `;
  }

  // --- Screen 13: Install PWA ---
  function renderInstallApp() {
    return `
      <div class="royal-header">
        <div class="royal-header-inner">
          ${logoHtml(17)}
          <div class="subpage-title-row">
            <button class="icon-btn-light" data-back="1" aria-label="Voltar">${svgBack()}</button>
            <div>
              <h2 style="font-size:23px">Instalar o app</h2>
              <p class="header-subtitle">Use o Care Finances como PWA no celular e no computador, com acesso offline.</p>
            </div>
          </div>
        </div>
      </div>
      <div class="page-body">
        ${deferredInstallPrompt ? `
          <div class="card" style="display:flex;flex-direction:column;gap:10px">
            <div style="font-weight:700">Instalação rápida disponível</div>
            <div class="text-sec" style="font-size:13px">Seu navegador suporta instalar o Care Finances diretamente na tela inicial.</div>
            <button class="btn-yellow" id="trigger-pwa-install">Instalar Care Finances agora</button>
          </div>
        ` : ''}
        <div class="card" style="display:flex;flex-direction:column;gap:8px">
          <div style="font-weight:700">No Android / Chrome</div>
          <div class="text-sec" style="font-size:13px">1. Toque no menu ⋮ do navegador.<br/>2. Escolha <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>.</div>
        </div>
        <div class="card" style="display:flex;flex-direction:column;gap:8px">
          <div style="font-weight:700">No iPhone / Safari</div>
          <div class="text-sec" style="font-size:13px">1. Toque no botão <b>Compartilhar</b>.<br/>2. Selecione <b>Adicionar à Tela de Início</b>.</div>
        </div>
        <div class="card" style="display:flex;flex-direction:column;gap:8px">
          <div style="font-weight:700">No Computador (Chrome ou Edge)</div>
          <div class="text-sec" style="font-size:13px">Clique no ícone de instalação na barra de endereços para abrir o Care Finances como aplicativo de janela própria.</div>
        </div>
      </div>
    `;
  }

  // --- Shell + Navigation ---
  function render() {
    const authRoutes = ['welcome', 'login', 'signup', 'recover'];
    const useWebPc = ui.fullLayoutWebPc && !authRoutes.includes(ui.route) && Boolean(window.CareWebPC);
    document.body.classList.toggle('layout-webpc', useWebPc);

    if (useWebPc) {
      const ctx = buildWebPcContext();
      document.getElementById('app').innerHTML = window.CareWebPC.renderShell(ctx);
      window.CareWebPC.bindEvents(ctx);
      return;
    }

    const showNav = ['home', 'transactions', 'reports', 'profile', 'limits', 'categories', 'new_category', 'edit_profile', 'install'].includes(ui.route);
    const activeTab = ['limits', 'categories', 'new_category', 'edit_profile', 'install'].includes(ui.route) ? 'profile' : ui.route;

    let screenHtml = '';
    if (ui.route === 'welcome') screenHtml = renderWelcome();
    else if (ui.route === 'login') screenHtml = renderLogin();
    else if (ui.route === 'signup') screenHtml = renderSignUp();
    else if (ui.route === 'recover') screenHtml = renderRecover();
    else if (ui.route === 'home') screenHtml = renderHome();
    else if (ui.route === 'transactions') screenHtml = renderTransactions();
    else if (ui.route === 'add_tx') screenHtml = renderAddEditTx();
    else if (ui.route === 'reports') screenHtml = renderReports();
    else if (ui.route === 'limits') screenHtml = renderLimits();
    else if (ui.route === 'profile') screenHtml = renderProfile();
    else if (ui.route === 'categories') screenHtml = renderCategories();
    else if (ui.route === 'new_category') screenHtml = renderNewCategory();
    else if (ui.route === 'edit_profile') screenHtml = renderEditProfile();
    else if (ui.route === 'install') screenHtml = renderInstallApp();

    const railHtml = showNav ? `
      <aside class="desktop-rail" aria-label="Navegação principal">
        <div class="rail-brand">${logoHtml(19)}</div>
        <button class="rail-add-btn" data-nav="add_tx">${navSvg('add')}<span>Adicionar</span></button>
        ${[['home', 'Início'], ['transactions', 'Transações'], ['reports', 'Relatórios'], ['profile', 'Perfil']].map(([r, lbl]) => `
          <button class="rail-item ${activeTab === r ? 'active' : ''}" data-nav="${r}">${navSvg(r)}<span>${lbl}</span></button>
        `).join('')}
      </aside>
    ` : '';

    const bottomNavHtml = showNav ? `
      <nav class="bottom-nav" aria-label="Navegação inferior">
        <button class="nav-tab ${activeTab === 'home' ? 'active' : ''}" data-nav="home">${navSvg('home')}<span>Início</span></button>
        <button class="nav-tab ${activeTab === 'transactions' ? 'active' : ''}" data-nav="transactions">${navSvg('transactions')}<span>Transações</span></button>
        <div class="nav-add-wrap">
          <button class="nav-add-btn" data-nav="add_tx" aria-label="Adicionar transação">${navSvg('add')}</button>
        </div>
        <button class="nav-tab ${activeTab === 'reports' ? 'active' : ''}" data-nav="reports">${navSvg('reports')}<span>Relatórios</span></button>
        <button class="nav-tab ${activeTab === 'profile' ? 'active' : ''}" data-nav="profile">${navSvg('profile')}<span>Perfil</span></button>
      </nav>
    ` : '';

    document.getElementById('app').innerHTML = `
      <div class="app-shell ${showNav ? 'with-nav' : ''}">
        ${railHtml}
        <main class="app-main ${showNav ? '' : 'no-nav'}">${screenHtml}</main>
        ${bottomNavHtml}
      </div>
    `;
    bindEvents();
  }

  // --- Event Binding ---
  function bindEvents() {
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => {
        const target = el.dataset.nav;
        if (target === 'recover-reset') return navigate('recover', { reset: true });
        if (target === 'transactions') {
          ui.txSearch = ''; ui.txTab = 'ALL'; ui.txOnlyPending = false;
        }
        navigate(target);
      });
    });

    document.querySelectorAll('[data-back]').forEach((el) => {
      el.addEventListener('click', () => {
        if (ui.route === 'new_category') navigate('categories');
        else if (['limits', 'categories', 'edit_profile', 'install'].includes(ui.route)) navigate('profile');
        else navigate('home');
      });
    });

    document.querySelectorAll('[data-month-delta]').forEach((el) => {
      el.addEventListener('click', () => {
        ui.selectedMonth = D.shiftMonth(ui.selectedMonth, Number(el.dataset.monthDelta));
        ui.reportBarIndex = null;
        ui.reportDonutCatId = null;
        render();
      });
    });

    document.querySelectorAll('[data-edit-tx]').forEach((el) => {
      el.addEventListener('click', () => navigate('add_tx', { txId: Number(el.dataset.editTx) }));
    });

    document.querySelectorAll('[data-toggle-eye]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = document.getElementById(btn.dataset.toggleEye);
        if (!inp) return;
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.innerHTML = svgEye(show);
      });
    });

    document.querySelectorAll('[data-social]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showToast(`Login com ${btn.dataset.social} ainda não está configurado no Supabase Auth.`);
      });
    });

    document.querySelectorAll('[data-open-terms]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openModal(`
          <h3>Termos de Uso e Privacidade</h3>
          <p class="text-sec" style="font-size:13px;line-height:1.5;margin:0">
            Sua autenticação e recuperação de senha são gerenciadas com segurança pelo Supabase Auth, com senhas protegidas por hash criptográfico no servidor.
          </p>
          <button class="btn-royal" id="modal-ok">Entendi</button>
        `);
        document.getElementById('modal-ok').addEventListener('click', closeModal);
      });
    });

    // Normalize iOS Smart Punctuation (ellipsis … -> ...) on password inputs
    ['login-pass', 'su-pass', 'rec-new-pass', 'rec-conf-pass', 'cp-curr', 'cp-new', 'cp-conf'].forEach((id) => {
      const inp = document.getElementById(id);
      if (inp) {
        inp.addEventListener('input', () => {
          const clean = sanitizeIosPassword(inp.value);
          if (inp.value !== clean) inp.value = clean;
        });
      }
    });

    // Login form (Supabase Auth)
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim().toLowerCase();
        const pass = sanitizeIosPassword(document.getElementById('login-pass').value);
        const err = document.getElementById('login-err');
        const btn = document.getElementById('login-submit-btn');
        err.innerHTML = '';
        if (!email.includes('@')) {
          err.innerHTML = `<div class="error-banner">Informe um e-mail válido.</div>`;
          return;
        }
        if (!pass) {
          err.innerHTML = `<div class="error-banner">Informe sua senha.</div>`;
          return;
        }
        btn.disabled = true;
        btn.textContent = 'Entrando...';
        try {
          const { data, error, code } = await SB.signIn(email, pass);
          if (error) {
            const resendHtml = code === 'email_not_confirmed'
              ? `<button type="button" id="login-resend-confirm" class="btn-outline" style="margin-top:8px;height:38px;font-size:13px">Reenviar e-mail de confirmação</button>`
              : '';
            err.innerHTML = `<div class="error-banner">${esc(error)}</div>${resendHtml}`;
            const resendBtn = document.getElementById('login-resend-confirm');
            if (resendBtn) {
              resendBtn.addEventListener('click', async () => {
                resendBtn.disabled = true;
                resendBtn.textContent = 'Reenviando...';
                const { error: rErr } = await SB.resendSignupConfirmation(email);
                if (rErr) {
                  showToast(rErr);
                  resendBtn.disabled = false;
                  resendBtn.textContent = 'Reenviar e-mail de confirmação';
                } else {
                  showToast('E-mail de confirmação reenviado! Verifique sua caixa de entrada e spam.');
                  resendBtn.textContent = 'E-mail reenviado ✓';
                }
              });
            }
            return;
          }
          await hydrateUserFromSession(data.session);
          navigate('home');
        } catch (ex) {
          err.innerHTML = `<div class="error-banner">${esc(ex.message || 'Erro ao entrar.')}</div>`;
        } finally {
          if (document.body.contains(btn)) {
            btn.disabled = false;
            btn.textContent = 'Entrar';
          }
        }
      });
    }

    // Signup form (Supabase Auth)
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
      signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('su-name').value.trim();
        const email = document.getElementById('su-email').value.trim().toLowerCase();
        const pass = sanitizeIosPassword(document.getElementById('su-pass').value);
        const err = document.getElementById('signup-err');
        const btn = document.getElementById('signup-submit-btn');
        err.innerHTML = '';
        if (name.length < 2) { err.innerHTML = `<div class="error-banner">Informe seu nome.</div>`; return; }
        if (!email.includes('@')) { err.innerHTML = `<div class="error-banner">Informe um e-mail válido.</div>`; return; }
        if (pass.length < 6) { err.innerHTML = `<div class="error-banner">A senha deve ter no mínimo 6 caracteres.</div>`; return; }
        btn.disabled = true;
        btn.textContent = 'Criando conta...';
        try {
          const { data, error } = await SB.signUp(name, email, pass);
          if (error) {
            err.innerHTML = `<div class="error-banner">${esc(error)}</div>`;
            return;
          }
          store.user.name = name;
          store.user.email = email;
          D.saveStore(store);
          if (data?.session) {
            await hydrateUserFromSession(data.session);
            showToast('Conta criada com sucesso!');
            navigate('home');
          } else {
            err.innerHTML = `
              <div class="success-banner">
                Conta criada! Enviamos um e-mail de confirmação para <b>${esc(email)}</b>. Abra o link do e-mail antes de fazer login (confira também o spam).
              </div>
              <button type="button" id="su-resend-confirm" class="btn-outline" style="margin-top:8px;height:38px;font-size:13px">Reenviar e-mail de confirmação</button>
            `;
            const suResend = document.getElementById('su-resend-confirm');
            if (suResend) {
              suResend.addEventListener('click', async () => {
                suResend.disabled = true;
                suResend.textContent = 'Reenviando...';
                const { error: rErr } = await SB.resendSignupConfirmation(email);
                if (rErr) {
                  showToast(rErr);
                  suResend.disabled = false;
                  suResend.textContent = 'Reenviar e-mail de confirmação';
                } else {
                  showToast('E-mail de confirmação reenviado!');
                  suResend.textContent = 'E-mail reenviado ✓';
                }
              });
            }
          }
        } catch (ex) {
          err.innerHTML = `<div class="error-banner">${esc(ex.message || 'Erro ao criar conta.')}</div>`;
        } finally {
          if (document.body.contains(btn)) {
            btn.disabled = false;
            btn.textContent = 'Criar conta';
          }
        }
      });
    }

    // Recovery forms (Supabase Auth: resetPasswordForEmail -> verifyOtp('recovery') -> updateUser)
    const rec1 = document.getElementById('rec-step1-form');
    if (rec1) {
      rec1.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('rec-email').value.trim().toLowerCase();
        if (!email.includes('@')) {
          ui.recovery.error = 'Informe um e-mail válido.';
          render();
          return;
        }
        ui.recovery.email = email;
        ui.recovery.loading = true;
        ui.recovery.error = '';
        render();
        try {
          const { error } = await SB.sendRecoveryCode(email);
          if (error) {
            ui.recovery.loading = false;
            ui.recovery.error = error;
            render();
            return;
          }
          ui.recovery = {
            step: 2,
            email,
            lastSentAt: Date.now(),
            loading: false,
            verified: false,
            error: '',
            info: 'Se este e-mail estiver cadastrado, enviamos as instruções de recuperação.'
          };
          render();
          startRecoveryTick();
        } catch (ex) {
          ui.recovery.loading = false;
          ui.recovery.error = ex.message || 'Não foi possível enviar o e-mail de recuperação.';
          render();
        }
      });
    }
    const recCodeInput = document.getElementById('rec-code');
    if (recCodeInput) {
      recCodeInput.addEventListener('input', (e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
        if (e.target.value !== digits) e.target.value = digits;
      });
    }
    const rec2 = document.getElementById('rec-step2-form');
    if (rec2) {
      rec2.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = (document.getElementById('rec-code')?.value || '').replace(/\D/g, '').trim();
        if (code.length < 6 || code.length > 8) {
          ui.recovery.error = 'Digite o código numérico recebido no e-mail (6 a 8 dígitos).';
          render();
          startRecoveryTick();
          return;
        }
        ui.recovery.loading = true;
        ui.recovery.error = '';
        render();
        try {
          const { error } = await SB.verifyRecoveryCode(ui.recovery.email, code);
          if (error) {
            ui.recovery.loading = false;
            ui.recovery.error = error;
            render();
            startRecoveryTick();
            return;
          }
          ui.recovery.step = 3;
          ui.recovery.loading = false;
          ui.recovery.verified = true;
          ui.recovery.error = '';
          render();
        } catch (ex) {
          ui.recovery.loading = false;
          ui.recovery.error = ex.message || 'Erro ao verificar código.';
          render();
          startRecoveryTick();
        }
      });
    }
    const resendBtn = document.getElementById('rec-resend-btn');
    if (resendBtn) {
      resendBtn.addEventListener('click', async () => {
        const cool = Math.max(0, 60 - Math.floor((Date.now() - ui.recovery.lastSentAt) / 1000));
        if (cool > 0 || ui.recovery.loading) return;
        ui.recovery.loading = true;
        ui.recovery.error = '';
        render();
        try {
          const { error } = await SB.sendRecoveryCode(ui.recovery.email);
          ui.recovery.loading = false;
          if (error) {
            ui.recovery.error = error;
          } else {
            ui.recovery.lastSentAt = Date.now();
            ui.recovery.info = 'Novo e-mail de recuperação enviado! Confira sua caixa de entrada e spam.';
            showToast('Código reenviado.');
          }
          render();
          startRecoveryTick();
        } catch (ex) {
          ui.recovery.loading = false;
          ui.recovery.error = ex.message || 'Erro ao reenviar código.';
          render();
          startRecoveryTick();
        }
      });
    }
    const otherEmailBtn = document.getElementById('rec-other-email');
    if (otherEmailBtn) {
      otherEmailBtn.addEventListener('click', () => {
        ui.recovery.step = 1;
        ui.recovery.error = '';
        ui.recovery.loading = false;
        render();
      });
    }
    const rec3 = document.getElementById('rec-step3-form');
    if (rec3) {
      rec3.addEventListener('submit', async (e) => {
        e.preventDefault();
        const p1 = document.getElementById('rec-new-pass').value;
        const p2 = document.getElementById('rec-conf-pass').value;
        if (p1.length < 6) { ui.recovery.error = 'A nova senha deve ter no mínimo 6 caracteres.'; render(); return; }
        if (p1 !== p2) { ui.recovery.error = 'As senhas não conferem.'; render(); return; }
        ui.recovery.loading = true;
        ui.recovery.error = '';
        render();
        try {
          const session = await SB.getSession();
          if (!session) {
            ui.recovery.step = 1;
            ui.recovery.loading = false;
            ui.recovery.verified = false;
            ui.recovery.error = 'Sessão de recuperação expirada. Solicite um novo código.';
            render();
            return;
          }
          const { error } = await SB.updatePassword(p1);
          if (error) {
            ui.recovery.loading = false;
            ui.recovery.error = error;
            render();
            return;
          }
          if (ui.recovery.email) {
            store.user.email = ui.recovery.email;
          }
          store.user.isLoggedIn = false;
          D.saveStore(store);
          await SB.signOut();
          ui.recovery = {
            ...defaultRecoveryState(),
            step: 4
          };
          render();
        } catch (ex) {
          ui.recovery.loading = false;
          ui.recovery.error = ex.message || 'Não foi possível redefinir a senha.';
          render();
        }
      });
    }

    // Home shortcuts
    const homePending = document.getElementById('home-open-pending');
    if (homePending) {
      homePending.addEventListener('click', () => {
        ui.txSearch = ''; ui.txTab = 'ALL'; ui.txOnlyPending = true;
        navigate('transactions');
      });
    }
    const homePayCredit = document.getElementById('home-pay-credit-btn');
    if (homePayCredit) {
      homePayCredit.addEventListener('click', () => {
        navigate('add_tx', { presetCreditPayment: true });
      });
    }
    const homeAll = document.getElementById('home-view-all');
    if (homeAll) {
      homeAll.addEventListener('click', () => {
        ui.txSearch = ''; ui.txTab = 'ALL'; ui.txOnlyPending = false;
        navigate('transactions');
      });
    }

    // Transactions filters
    const txSearch = document.getElementById('tx-search');
    if (txSearch) {
      txSearch.addEventListener('input', (e) => {
        ui.txSearch = e.target.value;
        render();
        const ref = document.getElementById('tx-search');
        if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
      });
    }
    document.querySelectorAll('[data-tx-tab]').forEach((btn) => {
      btn.addEventListener('click', () => { ui.txTab = btn.dataset.txTab; render(); });
    });
    const txPendCheck = document.getElementById('tx-only-pending');
    if (txPendCheck) {
      txPendCheck.addEventListener('change', (e) => { ui.txOnlyPending = e.target.checked; render(); });
    }

    // Add/Edit Transaction form
    const txForm = document.getElementById('tx-form');
    if (txForm) {
      const syncTxInputs = () => {
        ui.txForm.amountText = document.getElementById('txf-amount')?.value || '';
        ui.txForm.note = document.getElementById('txf-note')?.value || '';
        ui.txForm.dateIso = document.getElementById('txf-date')?.value || ui.txForm.dateIso;
        const pendEl = document.getElementById('txf-pending');
        if (pendEl && !pendEl.disabled) ui.txForm.isPending = pendEl.checked;
        const credEl = document.getElementById('txf-credit');
        if (credEl) ui.txForm.isCredit = credEl.checked;
        const recEl = document.getElementById('txf-recurring');
        if (recEl) ui.txForm.isRecurring = recEl.checked;
        const repEl = document.getElementById('txf-repeat-months');
        if (repEl) ui.txForm.repeatMonths = Math.max(2, Math.min(24, Number(repEl.value) || 2));
      };
      document.querySelectorAll('[data-txform-type]').forEach((b) => {
        b.addEventListener('click', () => {
          syncTxInputs();
          ui.txForm.type = b.dataset.txformType;
          if (ui.txForm.type === 'INCOME') ui.txForm.isCredit = false;
          ui.txForm.error = '';
          render();
        });
      });
      document.querySelectorAll('[data-txform-cat]').forEach((b) => {
        b.addEventListener('click', () => {
          syncTxInputs();
          ui.txForm.categoryId = Number(b.dataset.txformCat);
          const picked = catById(ui.txForm.categoryId);
          if (D.isCreditPaymentCategory(picked)) {
            ui.txForm.isCredit = false;
            ui.txForm.isPending = false;
            ui.txForm.isRecurring = false;
            ui.txForm.repeatMonths = 1;
          }
          ui.txForm.error = '';
          render();
        });
      });
      const txfCreditEl = document.getElementById('txf-credit');
      if (txfCreditEl) {
        txfCreditEl.addEventListener('change', () => {
          syncTxInputs();
          if (ui.txForm.isCredit) ui.txForm.isPending = false;
          ui.txForm.error = '';
          render();
        });
      }
      const txfRecEl = document.getElementById('txf-recurring');
      if (txfRecEl) {
        txfRecEl.addEventListener('change', () => {
          syncTxInputs();
          if (ui.txForm.isRecurring && (!ui.txForm.repeatMonths || ui.txForm.repeatMonths < 2)) {
            ui.txForm.repeatMonths = 2;
          }
          render();
        });
      }
      const txfRepEl = document.getElementById('txf-repeat-months');
      if (txfRepEl) {
        txfRepEl.addEventListener('change', () => { syncTxInputs(); render(); });
      }
      const txfDateEl = document.getElementById('txf-date');
      if (txfDateEl) {
        txfDateEl.addEventListener('change', () => {
          syncTxInputs();
          if (D.isCreditPaymentCategory(catById(ui.txForm.categoryId))) render();
        });
      }
      const fillDebtBtn = document.getElementById('txf-fill-debt');
      if (fillDebtBtn) {
        fillDebtBtn.addEventListener('click', () => {
          syncTxInputs();
          const [dy, dm] = (ui.txForm.dateIso || '').split('-').map(Number);
          const txsForDebt = ui.editTxId ? store.transactions.filter((t) => t.id !== ui.editTxId) : store.transactions;
          const snap = D.computeFinancialSnapshot(txsForDebt, store.categories, { year: dy || ui.selectedMonth.year, month: dm || ui.selectedMonth.month });
          ui.txForm.amountText = (snap.creditDebt / 100).toFixed(2).replace('.', ',');
          ui.txForm.error = '';
          render();
        });
      }
      const qs = document.getElementById('txf-quick-status');
      if (qs) qs.addEventListener('click', () => { syncTxInputs(); ui.txForm.isPending = !ui.txForm.isPending; render(); });

      const delBtn = document.getElementById('txf-delete-btn');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          openModal(`
            <h3>Excluir lançamento?</h3>
            <p class="text-sec" style="font-size:13px;margin:0">O saldo, relatórios e limites serão recalculados imediatamente.</p>
            <div class="grid-2">
              <button class="btn-outline" id="m-cancel">Cancelar</button>
              <button class="btn-outline-red" id="m-del">Excluir</button>
            </div>
          `);
          document.getElementById('m-cancel').addEventListener('click', closeModal);
          document.getElementById('m-del').addEventListener('click', async () => {
            const btn = document.getElementById('m-del');
            btn.disabled = true;
            btn.textContent = 'Excluindo...';
            const { error } = await SB.deleteTransaction(ui.editTxId);
            if (error) {
              btn.disabled = false;
              btn.textContent = 'Excluir';
              showToast(error);
              return;
            }
            store.transactions = store.transactions.filter((t) => t.id !== ui.editTxId);
            await refreshAutoNotifications();
            D.saveStore(store);
            closeModal();
            showToast('Lançamento excluído.');
            navigate('transactions');
          });
        });
      }

      txForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (ui.txForm.saving) return;
        syncTxInputs();
        const cents = D.parseBrlToCents(ui.txForm.amountText);
        if (!cents || cents <= 0) {
          ui.txForm.error = 'Informe um valor válido maior que R$ 0,00.';
          render();
          return;
        }
        if (!ui.txForm.categoryId) {
          ui.txForm.error = 'Selecione uma categoria válida.';
          render();
          return;
        }
        const selectedCat = catById(ui.txForm.categoryId);
        const isCreditPayCat = D.isCreditPaymentCategory(selectedCat);
        const [y, m, d] = ui.txForm.dateIso.split('-').map(Number);

        if (ui.txForm.type === 'INCOME') ui.txForm.isCredit = false;
        if (isCreditPayCat) {
          ui.txForm.isCredit = false;
          ui.txForm.isPending = false;
          ui.txForm.isRecurring = false;
          const txsForDebt = ui.editTxId ? store.transactions.filter((t) => t.id !== ui.editTxId) : store.transactions;
          const debtSnap = D.computeFinancialSnapshot(txsForDebt, store.categories, { year: y, month: m });
          if (cents > debtSnap.creditDebt) {
            ui.txForm.error = `O pagamento (${D.formatBrl(cents)}) excede a dívida acumulada no crédito disponível até ${D.MONTHS[m - 1]}/${y} (${D.formatBrl(debtSnap.creditDebt)}).`;
            render();
            return;
          }
        } else if (ui.txForm.isCredit) {
          ui.txForm.isPending = false;
        }

        const userId = await getActiveUserId();
        if (!userId) return;

        ui.txForm.saving = true;
        ui.txForm.error = '';
        render();

        try {
          if (ui.editTxId) {
            const { data: updated, error } = await SB.updateTransaction(ui.editTxId, {
              type: ui.txForm.type,
              amountCents: cents,
              categoryId: ui.txForm.categoryId,
              note: ui.txForm.note.trim(),
              year: y, month: m, day: d,
              isPending: ui.txForm.isPending,
              isCredit: Boolean(ui.txForm.isCredit),
              isRecurring: ui.txForm.isRecurring
            });
            if (error) {
              ui.txForm.saving = false;
              ui.txForm.error = error;
              render();
              return;
            }
            const idx = store.transactions.findIndex((t) => t.id === ui.editTxId);
            if (idx >= 0) store.transactions[idx] = updated;
            else store.transactions.unshift(updated);
            showToast('Transação atualizada.');
          } else {
            const totalMonths = ui.txForm.isRecurring
              ? Math.max(2, Math.min(24, Number(ui.txForm.repeatMonths) || 2))
              : 1;
            const groupId = totalMonths > 1 ? D.generateUuid() : null;
            const items = [];
            for (let i = 0; i < totalMonths; i++) {
              const nxt = i === 0 ? { year: y, month: m } : D.shiftMonth({ year: y, month: m }, i);
              const maxDay = new Date(nxt.year, nxt.month, 0).getDate();
              const isCred = Boolean(ui.txForm.isCredit);
              items.push({
                type: ui.txForm.type,
                amountCents: cents,
                categoryId: ui.txForm.categoryId,
                note: ui.txForm.note.trim(),
                year: nxt.year,
                month: nxt.month,
                day: Math.min(d, maxDay),
                isPending: isCred ? false : (i === 0 ? ui.txForm.isPending : true),
                isCredit: isCred,
                isRecurring: totalMonths > 1 || ui.txForm.isRecurring,
                recurrenceGroupId: groupId,
                installmentNumber: totalMonths > 1 ? i + 1 : null,
                totalInstallments: totalMonths > 1 ? totalMonths : null
              });
            }
            const { data: inserted, error } = await SB.createTransactions(userId, items);
            if (error) {
              ui.txForm.saving = false;
              ui.txForm.error = error;
              render();
              return;
            }
            store.transactions.unshift(...inserted);
            showToast(
              isCreditPayCat
                ? 'Pagamento de crédito registrado.'
                : ui.txForm.isCredit
                  ? (totalMonths > 1 ? `Compra parcelada em ${totalMonths}x no crédito adicionada.` : 'Despesa no crédito adicionada.')
                  : (ui.txForm.type === 'EXPENSE' ? 'Despesa adicionada.' : 'Receita adicionada.')
            );
          }
          ui.selectedMonth = { year: y, month: m };
          await refreshAutoNotifications();
          D.saveStore(store);
          navigate('home');
        } catch (ex) {
          ui.txForm.saving = false;
          ui.txForm.error = ex.message || 'Erro ao salvar transação.';
          render();
        }
      });
    }

    // Reports chart interactions
    document.querySelectorAll('[data-bar-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.barIdx);
        ui.reportBarIndex = ui.reportBarIndex === idx ? null : idx;
        render();
      });
    });
    document.querySelectorAll('[data-donut-cat]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number(el.dataset.donutCat);
        ui.reportDonutCatId = ui.reportDonutCatId === id ? null : id;
        render();
      });
    });

    // Limits (Supabase expense_limits)
    const limForm = document.getElementById('new-limit-form');
    if (limForm) {
      limForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const catId = Number(document.getElementById('lim-cat').value);
        const cents = D.parseBrlToCents(document.getElementById('lim-val').value);
        if (!cents || cents <= 0) { showToast('Informe um limite maior que R$ 0,00.'); return; }
        const userId = await getActiveUserId();
        if (!userId) return;
        const { data: saved, error } = await SB.upsertLimit(userId, catId, cents);
        if (error) { showToast(error); return; }
        const idx = store.limits.findIndex((l) => l.categoryId === catId);
        if (idx >= 0) store.limits[idx] = saved;
        else store.limits.push(saved);
        await refreshAutoNotifications();
        D.saveStore(store);
        showToast('Limite salvo com sucesso.');
        render();
      });
    }
    document.querySelectorAll('[data-edit-limit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const catId = Number(btn.dataset.editLimit);
        const lim = store.limits.find((l) => l.categoryId === catId);
        const cat = catById(catId);
        openModal(`
          <h3>Editar limite · ${esc(cat.name)}</h3>
          <input id="m-lim-val" class="input-control" inputmode="decimal" value="${(lim.limitCents / 100).toFixed(2).replace('.', ',')}" />
          <div class="grid-2">
            <button class="btn-outline" id="m-cancel">Cancelar</button>
            <button class="btn-yellow" id="m-save">Salvar</button>
          </div>
        `);
        document.getElementById('m-cancel').addEventListener('click', closeModal);
        document.getElementById('m-save').addEventListener('click', async () => {
          const cents = D.parseBrlToCents(document.getElementById('m-lim-val').value);
          if (!cents || cents <= 0) return;
          const userId = await getActiveUserId();
          if (!userId) return;
          const saveBtn = document.getElementById('m-save');
          saveBtn.disabled = true;
          saveBtn.textContent = 'Salvando...';
          const { data: saved, error } = await SB.upsertLimit(userId, catId, cents);
          if (error) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Salvar';
            showToast(error);
            return;
          }
          const idx = store.limits.findIndex((l) => l.categoryId === catId);
          if (idx >= 0) store.limits[idx] = saved;
          D.saveStore(store);
          closeModal();
          showToast('Limite atualizado.');
          render();
        });
      });
    });
    document.querySelectorAll('[data-del-limit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const catId = Number(btn.dataset.delLimit);
        const { error } = await SB.deleteLimitByCategory(catId);
        if (error) { showToast(error); return; }
        store.limits = store.limits.filter((l) => l.categoryId !== catId);
        D.saveStore(store);
        showToast('Limite removido.');
        render();
      });
    });

    // Profile actions
    const webpcToggle = document.getElementById('full-layout-webpc-toggle');
    if (webpcToggle) {
      webpcToggle.addEventListener('change', (e) => {
        setFullLayoutWebPc(e.target.checked);
      });
    }
    const syncCloudBtn = document.getElementById('sync-cloud-btn');
    if (syncCloudBtn) {
      syncCloudBtn.addEventListener('click', async () => {
        syncCloudBtn.disabled = true;
        syncCloudBtn.textContent = 'Sincronizando...';
        const session = await SB.getSession();
        if (!session) {
          showToast('Sessão expirada. Faça login novamente.');
          navigate('login');
          return;
        }
        await hydrateUserFromSession(session);
        showToast('Dados sincronizados com o Supabase.');
        render();
      });
    }
    const signoutBtn = document.getElementById('signout-btn');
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
        store.notifications = [];
        D.saveStore(store);
        navigate('welcome');
      });
    }

    // Categories filters (list screen)
    const catSearch = document.getElementById('cat-search');
    if (catSearch) {
      catSearch.addEventListener('input', (e) => {
        ui.catSearch = e.target.value;
        render();
        const ref = document.getElementById('cat-search');
        if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
      });
    }
    document.querySelectorAll('[data-cat-type-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.catTypeFilter = btn.dataset.catTypeFilter;
        render();
      });
    });
    ['cat-clear-filters', 'cat-clear-filters-empty'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          ui.catSearch = '';
          ui.catTypeFilter = 'ALL';
          render();
        });
      }
    });

    // Categories form (dedicated new_category screen) & edit/delete
    const newCatForm = document.getElementById('new-cat-form');
    if (newCatForm) {
      const syncNewCat = () => { ui.catForm.name = document.getElementById('newcat-name').value; };
      document.querySelectorAll('[data-newcat-type]').forEach((b) => b.addEventListener('click', () => { syncNewCat(); ui.catForm.type = b.dataset.newcatType; render(); }));
      document.querySelectorAll('[data-newcat-icon]').forEach((b) => b.addEventListener('click', () => { syncNewCat(); ui.catForm.iconKey = b.dataset.newcatIcon; render(); }));
      document.querySelectorAll('[data-newcat-color]').forEach((b) => b.addEventListener('click', () => { syncNewCat(); ui.catForm.color = b.dataset.newcatColor; render(); }));
      document.getElementById('newcat-custom-color').addEventListener('input', (e) => { syncNewCat(); ui.catForm.color = e.target.value; render(); });
      newCatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('newcat-name').value.trim();
        if (!name) {
          ui.catFormError = 'Informe o nome da categoria.';
          render();
          return;
        }
        const dup = store.categories.some((c) => c.name.trim().toLowerCase() === name.toLowerCase());
        if (dup) {
          ui.catForm.name = name;
          ui.catFormError = 'Já existe uma categoria com esse nome.';
          render();
          return;
        }
        const userId = await getActiveUserId();
        if (!userId) return;

        const maxSort = store.categories.reduce((m, c) => Math.max(m, Number(c.sortOrder || 0)), 0);
        const { data: created, error } = await SB.createCategory(userId, {
          name,
          type: ui.catForm.type,
          iconKey: ui.catForm.iconKey,
          color: ui.catForm.color,
          sortOrder: maxSort + 1
        });
        if (error) {
          ui.catForm.name = name;
          ui.catFormError = error;
          render();
          return;
        }
        store.categories.push(created);
        D.saveStore(store);
        ui.catForm = { name: '', type: 'EXPENSE', iconKey: 'restaurant', color: '#E55353' };
        ui.catFormError = '';
        showToast('Categoria adicionada.');
        navigate('categories', { resetFilters: true });
      });
    }
    document.querySelectorAll('[data-del-cat]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.delCat);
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
    document.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = store.categories.find((c) => c.id === Number(btn.dataset.editCat));
        const draft = { ...cat, error: '' };
        const paintEditModal = () => {
          openModal(`
            <h3>Editar categoria</h3>
            ${catFormHtml('editcat', draft)}
            ${draft.error ? `<div class="error-banner">${esc(draft.error)}</div>` : ''}
            <div class="grid-2" style="margin-top:6px">
              <button type="button" class="btn-outline" id="m-cancel">Cancelar</button>
              <button type="button" class="btn-yellow" id="m-save">Salvar</button>
            </div>
          `);
          const syncDraft = () => { draft.name = document.getElementById('editcat-name').value; };
          document.querySelectorAll('[data-editcat-type]').forEach((b) => b.addEventListener('click', () => {
            if (draft.isSystem) return;
            syncDraft(); draft.type = b.dataset.editcatType; draft.error = ''; paintEditModal();
          }));
          document.querySelectorAll('[data-editcat-icon]').forEach((b) => b.addEventListener('click', () => { syncDraft(); draft.iconKey = b.dataset.editcatIcon; paintEditModal(); }));
          document.querySelectorAll('[data-editcat-color]').forEach((b) => b.addEventListener('click', () => { syncDraft(); draft.color = b.dataset.editcatColor; paintEditModal(); }));
          document.getElementById('editcat-custom-color').addEventListener('input', (e) => { syncDraft(); draft.color = e.target.value; paintEditModal(); });
          document.getElementById('m-cancel').addEventListener('click', closeModal);
          document.getElementById('m-save').addEventListener('click', async () => {
            syncDraft();
            const trimmed = draft.name.trim();
            if (!trimmed) { draft.error = 'Informe o nome da categoria.'; paintEditModal(); return; }
            const saveBtn = document.getElementById('m-save');
            saveBtn.disabled = true;
            saveBtn.textContent = 'Salvando...';
            const { data: updated, error } = await SB.updateCategory(cat.id, {
              name: trimmed,
              type: draft.isSystem ? 'EXPENSE' : draft.type,
              iconKey: draft.iconKey,
              color: draft.color
            });
            if (error) {
              draft.error = error;
              paintEditModal();
              return;
            }
            Object.assign(cat, updated);
            D.saveStore(store);
            closeModal();
            showToast('Categoria atualizada.');
            render();
          });
        };
        paintEditModal();
      });
    });

    // Edit Profile (photo upload to Supabase Storage avatars bucket, identity, password)
    const photoInput = document.getElementById('profile-photo-input');
    if (photoInput) {
      photoInput.addEventListener('change', (e) => {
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
      });
    }
    const removePhotoBtn = document.getElementById('remove-photo-btn');
    if (removePhotoBtn) {
      removePhotoBtn.addEventListener('click', () => {
        openModal(`
          <h3>Remover foto do perfil?</h3>
          <p class="text-sec" style="font-size:13px;margin:0">O avatar voltará a mostrar suas iniciais no Perfil e no Início.</p>
          <div class="grid-2">
            <button class="btn-outline" id="m-cancel">Cancelar</button>
            <button class="btn-outline-red" id="m-rem">Remover</button>
          </div>
        `);
        document.getElementById('m-cancel').addEventListener('click', closeModal);
        document.getElementById('m-rem').addEventListener('click', async () => {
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
    const editIdForm = document.getElementById('edit-identity-form');
    if (editIdForm) {
      editIdForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('ep-name').value.trim();
        const email = document.getElementById('ep-email').value.trim();
        const err = document.getElementById('ep-id-err');
        err.innerHTML = '';
        if (name.length < 2) { err.innerHTML = `<div class="error-banner">Informe um nome válido.</div>`; return; }
        if (!email.includes('@')) { err.innerHTML = `<div class="error-banner">Informe um e-mail válido.</div>`; return; }
        const session = await SB.getSession();
        if (session?.user) {
          const { emailChangePending, error } = await SB.updateProfileIdentity(session.user.id, {
            name,
            email,
            currentEmail: session.user.email
          });
          if (error) {
            err.innerHTML = `<div class="error-banner">${esc(error)}</div>`;
            return;
          }
          store.user.name = name;
          if (!emailChangePending) store.user.email = email;
          D.saveStore(store);
          showToast(emailChangePending ? 'Nome salvo! Confirme o novo e-mail na sua caixa de entrada.' : 'Dados atualizados.');
          render();
          return;
        }
        store.user.name = name;
        store.user.email = email;
        D.saveStore(store);
        showToast('Dados atualizados.');
        render();
      });
    }
    const changePassForm = document.getElementById('change-pass-form');
    if (changePassForm) {
      changePassForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const curr = document.getElementById('cp-curr').value;
        const np = document.getElementById('cp-new').value;
        const cp = document.getElementById('cp-conf').value;
        const err = document.getElementById('cp-err');
        err.innerHTML = '';
        if (np.length < 6) { err.innerHTML = `<div class="error-banner">A nova senha precisa ter pelo menos 6 caracteres.</div>`; return; }
        if (np !== cp) { err.innerHTML = `<div class="error-banner">A confirmação da nova senha não confere.</div>`; return; }
        const session = await SB.getSession();
        if (!session?.user?.email) {
          err.innerHTML = `<div class="error-banner">Sessão expirada. Faça login novamente.</div>`;
          return;
        }
        const { error } = await SB.changePassword(session.user.email, curr, np);
        if (error) {
          err.innerHTML = `<div class="error-banner">${esc(error)}</div>`;
          return;
        }
        showToast('Senha alterada com sucesso.');
        render();
      });
    }

    // PWA install button
    const pwaBtn = document.getElementById('trigger-pwa-install');
    if (pwaBtn && deferredInstallPrompt) {
      pwaBtn.addEventListener('click', async () => {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        render();
      });
    }
  }

  function cleanAuthUrlParams() {
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, document.title, window.location.pathname);
    }
  }

  // Bootstrap (Supabase Auth session + Password Recovery link/event detection)
  (async () => {
    store = await D.loadStore();

    const searchParams = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash ? window.location.hash.slice(1) : '';
    const hashParams = new URLSearchParams(hashRaw);

    const urlError = hashParams.get('error') || searchParams.get('error');
    const urlErrorCode = hashParams.get('error_code') || searchParams.get('error_code');
    const urlTokenHash = searchParams.get('token_hash');
    const urlType = searchParams.get('type') || hashParams.get('type');
    const isRecoveryLink = urlType === 'recovery';

    // Subscribe to Supabase Auth events (handles implicit recovery links firing PASSWORD_RECOVERY)
    SB.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        cleanAuthUrlParams();
        ui.recovery = {
          ...defaultRecoveryState(),
          step: 3,
          email: session?.user?.email || ui.recovery.email,
          verified: true
        };
        navigate('recover');
      }
    });

    // Case 1: Redirected back with an expired/invalid recovery link error
    if (urlError || urlErrorCode) {
      cleanAuthUrlParams();
      ui.recovery = {
        ...defaultRecoveryState(),
        step: 1,
        error: urlErrorCode === 'otp_expired'
          ? 'O link de recuperação expirou ou já foi utilizado. Solicite um novo código.'
          : 'Não foi possível validar o link de recuperação. Solicite um novo código.'
      };
      ui.route = 'recover';
      render();
      return;
    }

    // Case 2: Redirected back via PKCE token_hash recovery link (?token_hash=...&type=recovery)
    if (urlTokenHash && isRecoveryLink) {
      cleanAuthUrlParams();
      const { data, error } = await SB.verifyRecoveryTokenHash(urlTokenHash);
      if (error || !data?.session) {
        ui.recovery = {
          ...defaultRecoveryState(),
          step: 1,
          error: error || 'Link de recuperação inválido ou expirado. Solicite um novo código.'
        };
      } else {
        ui.recovery = {
          ...defaultRecoveryState(),
          step: 3,
          email: data.user?.email || '',
          verified: true
        };
      }
      ui.route = 'recover';
      render();
      return;
    }

    // Case 3: Implicit recovery link (#access_token=...&type=recovery)
    const session = await SB.getSession();
    if (isRecoveryLink && session) {
      cleanAuthUrlParams();
      ui.recovery = {
        ...defaultRecoveryState(),
        step: 3,
        email: session.user?.email || '',
        verified: true
      };
      ui.route = 'recover';
      render();
      return;
    }

    // Case 4: Normal authenticated session
    if (session && ui.route !== 'recover') {
      await hydrateUserFromSession(session);
      ui.route = 'home';
      render();
      return;
    }

    store.user.isLoggedIn = false;
    D.saveStore(store);
    ui.route = 'welcome';
    render();
  })();
})();
