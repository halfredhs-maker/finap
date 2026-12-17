// Care Finances Web/PWA — Supabase Auth, Database CRUD & Storage Client
window.CareSupabase = (() => {
  const SUPABASE_URL = 'https://ztjndivjqdimqvbwbcws.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_5f4zNGrbXcR5pMCMMhqR3Q_r3IiLn9T';
  const AVATAR_BUCKET = 'avatars';

  const sdk = window.supabase;
  const client = sdk && typeof sdk.createClient === 'function'
    ? sdk.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      })
    : null;

  function isConfigured() {
    return Boolean(client);
  }

  function getRedirectUrl() {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      return `${window.location.origin}${window.location.pathname}`;
    }
    return undefined;
  }

  function translateAuthError(error) {
    if (!error) return '';
    const code = String(error.code || '').toLowerCase();
    const msg = String(error.message || '');
    const lower = msg.toLowerCase();

    if (!isConfigured()) {
      return 'Não foi possível carregar o cliente Supabase. Verifique sua conexão com a internet.';
    }
    if (code === 'over_email_send_rate_limit' || lower.includes('rate limit') || lower.includes('only request this after')) {
      return 'Muitas solicitações em pouco tempo. Aguarde 60 segundos antes de tentar novamente.';
    }
    if (code === 'otp_expired' || lower.includes('expired') || lower.includes('invalid token') || lower.includes('token has expired or is invalid')) {
      return 'Código inválido ou expirado. Verifique os dígitos recebidos ou solicite um novo código.';
    }
    if (code === 'invalid_credentials' || lower.includes('invalid login credentials')) {
      return 'E-mail ou senha incorretos.';
    }
    if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
      return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada e spam.';
    }
    if (code === 'user_already_exists' || lower.includes('user already registered')) {
      return 'Já existe uma conta cadastrada com este e-mail.';
    }
    if (code === 'same_password' || lower.includes('different from the old password')) {
      return 'A nova senha precisa ser diferente da senha atual.';
    }
    if (code === 'weak_password' || lower.includes('password should be at least')) {
      return 'A senha precisa ter pelo menos 6 caracteres.';
    }
    if (lower.includes('failed to fetch') || lower.includes('network')) {
      return 'Sem conexão com o servidor. Verifique sua internet e tente novamente.';
    }
    return msg || 'Ocorreu um erro na autenticação. Tente novamente.';
  }

  function translateDbError(error) {
    if (!error) return '';
    const code = String(error.code || '');
    const msg = String(error.message || '');
    const lower = msg.toLowerCase();

    if (code === '23505' || lower.includes('duplicate key')) {
      if (lower.includes('categories')) return 'Já existe uma categoria com esse nome.';
      if (lower.includes('expense_limits')) return 'Já existe um limite cadastrado para esta categoria.';
      return 'Registro duplicado.';
    }
    if (code === '23503') {
      if (lower.includes('transactions_category_id_fkey')) {
        return 'Não é possível excluir: categoria em uso por lançamentos.';
      }
      return 'Referência inválida no banco de dados.';
    }
    if (code === '23514') {
      // Custom PT-BR messages from our Postgres triggers pass through cleanly
      if (msg && !lower.includes('violates check constraint')) return msg;
      return 'Dados inválidos. Verifique os valores informados.';
    }
    if (code === '42501') {
      return 'Sem permissão para realizar esta operação. Faça login novamente.';
    }
    if (lower.includes('failed to fetch') || lower.includes('network')) {
      return 'Sem conexão com o banco de dados. Verifique sua internet e tente novamente.';
    }
    return msg || 'Erro ao salvar no banco de dados.';
  }

  function requireClient() {
    if (!client) {
      throw new Error('Cliente Supabase indisponível. Verifique sua conexão e recarregue a página.');
    }
    return client;
  }

  function toIsoDate(year, month, day) {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  function parseIsoDate(iso) {
    const [year, month, day] = String(iso || '').split('-').map(Number);
    return { year, month, day };
  }

  function mapCategoryRow(row) {
    return {
      id: Number(row.id),
      name: row.name,
      type: row.type,
      iconKey: row.icon_key || 'category',
      color: row.color || '#64748B',
      description: row.description || '',
      isActive: row.is_active !== false,
      isSystem: Boolean(row.is_system),
      systemCode: row.system_code || null,
      sortOrder: Number(row.sort_order ?? 0)
    };
  }

  function mapTransactionRow(row) {
    const { year, month, day } = parseIsoDate(row.occurred_on);
    return {
      id: Number(row.id),
      type: row.type,
      amountCents: Number(row.amount_cents),
      categoryId: Number(row.category_id),
      note: row.note || '',
      year,
      month,
      day,
      isPending: Boolean(row.is_pending),
      isRecurring: Boolean(row.is_recurring),
      isCredit: Boolean(row.is_credit),
      paidOn: row.paid_on || null,
      recurrenceGroupId: row.recurrence_group_id || null,
      installmentNumber: row.installment_number != null ? Number(row.installment_number) : null,
      totalInstallments: row.total_installments != null ? Number(row.total_installments) : null
    };
  }

  function mapLimitRow(row) {
    return {
      id: Number(row.id),
      categoryId: Number(row.category_id),
      limitCents: Number(row.limit_cents)
    };
  }

  function mapNotificationRow(row) {
    return {
      id: Number(row.id),
      kind: row.kind || 'NOTE',
      title: row.title || '',
      content: row.content || '',
      color: row.color || 'yellow',
      status: row.status || 'OPEN',
      dueDate: row.due_date || null,
      isPinned: Boolean(row.is_pinned),
      sourceKey: row.source_key || null,
      transactionId: row.transaction_id != null ? Number(row.transaction_id) : null,
      categoryId: row.category_id != null ? Number(row.category_id) : null,
      createdAt: row.created_at || null,
      updatedAt: row.updated_at || null
    };
  }

  // --- Auth ---

  function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  async function signUp(name, email, password) {
    const sb = requireClient();
    const redirectTo = getRedirectUrl();
    const { data, error } = await sb.auth.signUp({
      email: normalizeEmail(email),
      password,
      options: {
        data: { name },
        ...(redirectTo ? { emailRedirectTo: redirectTo } : {})
      }
    });
    if (error) return { data: null, error: translateAuthError(error), code: error.code || '' };
    return { data, error: null, code: '' };
  }

  async function resendSignupConfirmation(email) {
    const sb = requireClient();
    const redirectTo = getRedirectUrl();
    const { data, error } = await sb.auth.resend({
      type: 'signup',
      email: normalizeEmail(email),
      options: redirectTo ? { emailRedirectTo: redirectTo } : undefined
    });
    if (error) return { data: null, error: translateAuthError(error) };
    return { data, error: null };
  }

  async function signIn(email, password) {
    const sb = requireClient();
    const { data, error } = await sb.auth.signInWithPassword({
      email: normalizeEmail(email),
      password
    });
    if (error) return { data: null, error: translateAuthError(error), code: error.code || '' };
    return { data, error: null, code: '' };
  }

  async function signOut() {
    if (!client) return { error: null };
    const { error } = await client.auth.signOut();
    return { error: error ? translateAuthError(error) : null };
  }

  async function getSession() {
    if (!client) return null;
    const { data } = await client.auth.getSession();
    return data?.session || null;
  }

  function onAuthStateChange(callback) {
    if (!client) return { data: { subscription: { unsubscribe() {} } } };
    return client.auth.onAuthStateChange(callback);
  }

  async function sendRecoveryCode(email) {
    const sb = requireClient();
    const redirectTo = getRedirectUrl();
    const options = redirectTo ? { redirectTo } : undefined;
    const { data, error } = await sb.auth.resetPasswordForEmail(normalizeEmail(email), options);
    if (error) return { data: null, error: translateAuthError(error), rawError: error };
    return { data, error: null, rawError: null };
  }

  async function verifyRecoveryCode(email, token) {
    const sb = requireClient();
    const cleaned = String(token || '').replace(/\D/g, '').trim();
    if (cleaned.length < 6 || cleaned.length > 8) {
      return { data: null, error: 'Digite o código numérico recebido no e-mail (6 a 8 dígitos).' };
    }
    const { data, error } = await sb.auth.verifyOtp({
      email: normalizeEmail(email),
      token: cleaned,
      type: 'recovery'
    });
    if (error) return { data: null, error: translateAuthError(error) };
    if (!data?.session) {
      return { data: null, error: 'Não foi possível validar a sessão de recuperação. Tente novamente.' };
    }
    return { data, error: null };
  }

  async function verifyRecoveryTokenHash(tokenHash) {
    const sb = requireClient();
    const { data, error } = await sb.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'recovery'
    });
    if (error) return { data: null, error: translateAuthError(error) };
    return { data, error: null };
  }

  async function updatePassword(newPassword) {
    const sb = requireClient();
    const { data, error } = await sb.auth.updateUser({ password: newPassword });
    if (error) return { data: null, error: translateAuthError(error) };
    return { data, error: null };
  }

  async function changePassword(email, currentPassword, newPassword) {
    const sb = requireClient();
    const check = await sb.auth.signInWithPassword({ email, password: currentPassword });
    if (check.error) {
      return { data: null, error: 'A senha atual está incorreta.' };
    }
    return updatePassword(newPassword);
  }

  // --- Profiles & Avatars Storage ---

  async function resolveAvatarDisplayUrl(photoUrl) {
    if (!photoUrl) return null;
    if (/^(https?:|data:)/i.test(photoUrl)) return photoUrl;
    if (!client) return null;
    const { data, error } = await client.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(photoUrl, 3600);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  }

  async function fetchProfile(userId) {
    if (!client || !userId) return null;
    const { data, error } = await client
      .from('profiles')
      .select('id, name, email, photo_url')
      .eq('id', userId)
      .maybeSingle();
    if (error) return null;
    return data;
  }

  async function updateProfileIdentity(userId, { name, email, currentEmail }) {
    const sb = requireClient();
    const { error: profErr } = await sb
      .from('profiles')
      .update({ name })
      .eq('id', userId);
    if (profErr) return { emailChangePending: false, error: translateDbError(profErr) };

    let emailChangePending = false;
    if (email && currentEmail && email.toLowerCase() !== currentEmail.toLowerCase()) {
      const redirectTo = getRedirectUrl();
      const { error: authErr } = await sb.auth.updateUser(
        { email },
        redirectTo ? { emailRedirectTo: redirectTo } : undefined
      );
      if (authErr) return { emailChangePending: false, error: translateAuthError(authErr) };
      emailChangePending = true;
    }
    return { emailChangePending, error: null };
  }

  async function uploadAvatar(userId, blob) {
    const sb = requireClient();
    const path = `${userId}/avatar.jpg`;
    const { error: upErr } = await sb.storage
      .from(AVATAR_BUCKET)
      .upload(path, blob, {
        upsert: true,
        contentType: 'image/jpeg',
        cacheControl: '3600'
      });
    if (upErr) return { photoPath: null, displayUrl: null, error: translateDbError(upErr) };

    const { error: profErr } = await sb
      .from('profiles')
      .update({ photo_url: path })
      .eq('id', userId);
    if (profErr) return { photoPath: null, displayUrl: null, error: translateDbError(profErr) };

    const displayUrl = await resolveAvatarDisplayUrl(path);
    return { photoPath: path, displayUrl, error: null };
  }

  async function removeAvatar(userId, currentPhotoPath) {
    const sb = requireClient();
    if (currentPhotoPath && !/^(https?:|data:)/i.test(currentPhotoPath)) {
      await sb.storage.from(AVATAR_BUCKET).remove([currentPhotoPath]);
    }
    const { error } = await sb
      .from('profiles')
      .update({ photo_url: null })
      .eq('id', userId);
    if (error) return { error: translateDbError(error) };
    return { error: null };
  }

  // --- Categories CRUD ---

  const CATEGORY_SELECT = 'id, name, type, icon_key, color, description, is_active, is_system, system_code, sort_order';

  async function fetchCategories() {
    const sb = requireClient();
    const { data, error } = await sb
      .from('categories')
      .select(CATEGORY_SELECT)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (error) return { data: null, error: translateDbError(error) };
    return { data: (data || []).map(mapCategoryRow), error: null };
  }

  async function createCategory(userId, { name, type, iconKey, color, description = '', isActive = true, sortOrder = 0 }) {
    const sb = requireClient();
    const { data, error } = await sb
      .from('categories')
      .insert({
        user_id: userId,
        name,
        type,
        icon_key: iconKey,
        color,
        description: String(description || '').trim(),
        is_active: isActive !== false,
        sort_order: sortOrder
      })
      .select(CATEGORY_SELECT)
      .single();
    if (error) return { data: null, error: translateDbError(error) };
    return { data: mapCategoryRow(data), error: null };
  }

  async function updateCategory(id, { name, type, iconKey, color, description, isActive }) {
    const sb = requireClient();
    const patch = {
      name,
      type,
      icon_key: iconKey,
      color
    };
    if (description !== undefined) patch.description = String(description || '').trim();
    if (isActive !== undefined) patch.is_active = Boolean(isActive);
    const { data, error } = await sb
      .from('categories')
      .update(patch)
      .eq('id', id)
      .select(CATEGORY_SELECT)
      .single();
    if (error) return { data: null, error: translateDbError(error) };
    return { data: mapCategoryRow(data), error: null };
  }

  async function setCategoryActive(id, isActive) {
    const sb = requireClient();
    const { data, error } = await sb
      .from('categories')
      .update({ is_active: Boolean(isActive) })
      .eq('id', id)
      .select(CATEGORY_SELECT)
      .single();
    if (error) return { data: null, error: translateDbError(error) };
    return { data: mapCategoryRow(data), error: null };
  }

  async function deleteCategory(id) {
    const sb = requireClient();
    const { error } = await sb
      .from('categories')
      .delete()
      .eq('id', id);
    if (error) return { error: translateDbError(error) };
    return { error: null };
  }

  // --- Transactions CRUD ---

  const TRANSACTION_SELECT = 'id, category_id, type, amount_cents, note, occurred_on, is_pending, is_recurring, is_credit, paid_on, recurrence_group_id, installment_number, total_installments';

  async function fetchTransactions() {
    const sb = requireClient();
    const { data, error } = await sb
      .from('transactions')
      .select(TRANSACTION_SELECT)
      .order('occurred_on', { ascending: false })
      .order('id', { ascending: false });
    if (error) return { data: null, error: translateDbError(error) };
    return { data: (data || []).map(mapTransactionRow), error: null };
  }

  async function createTransactions(userId, items) {
    const sb = requireClient();
    const payload = items.map((t) => {
      const occurredOn = toIsoDate(t.year, t.month, t.day);
      const isCredit = Boolean(t.isCredit);
      const isPending = isCredit ? false : Boolean(t.isPending);
      const paidOn = isCredit || isPending ? null : (t.paidOn || occurredOn);
      return {
        user_id: userId,
        category_id: t.categoryId,
        type: t.type,
        amount_cents: t.amountCents,
        note: t.note || '',
        occurred_on: occurredOn,
        is_pending: isPending,
        is_recurring: Boolean(t.isRecurring),
        is_credit: isCredit,
        paid_on: paidOn,
        recurrence_group_id: t.recurrenceGroupId || null,
        installment_number: t.installmentNumber ?? null,
        total_installments: t.totalInstallments ?? null
      };
    });
    const { data, error } = await sb
      .from('transactions')
      .insert(payload)
      .select(TRANSACTION_SELECT);
    if (error) return { data: null, error: translateDbError(error) };
    return { data: (data || []).map(mapTransactionRow), error: null };
  }

  async function updateTransaction(id, t) {
    const sb = requireClient();
    const occurredOn = toIsoDate(t.year, t.month, t.day);
    const isCredit = Boolean(t.isCredit);
    const isPending = isCredit ? false : Boolean(t.isPending);
    const paidOn = isCredit || isPending ? null : (t.paidOn || occurredOn);
    const { data, error } = await sb
      .from('transactions')
      .update({
        category_id: t.categoryId,
        type: t.type,
        amount_cents: t.amountCents,
        note: t.note || '',
        occurred_on: occurredOn,
        is_pending: isPending,
        is_recurring: Boolean(t.isRecurring),
        is_credit: isCredit,
        paid_on: paidOn
      })
      .eq('id', id)
      .select(TRANSACTION_SELECT)
      .single();
    if (error) return { data: null, error: translateDbError(error) };
    return { data: mapTransactionRow(data), error: null };
  }

  async function deleteTransaction(id) {
    const sb = requireClient();
    const { error } = await sb
      .from('transactions')
      .delete()
      .eq('id', id);
    if (error) return { error: translateDbError(error) };
    return { error: null };
  }

  // --- Expense Limits CRUD ---

  async function fetchLimits() {
    const sb = requireClient();
    const { data, error } = await sb
      .from('expense_limits')
      .select('id, category_id, limit_cents')
      .order('id', { ascending: true });
    if (error) return { data: null, error: translateDbError(error) };
    return { data: (data || []).map(mapLimitRow), error: null };
  }

  async function upsertLimit(userId, categoryId, limitCents) {
    const sb = requireClient();
    const { data, error } = await sb
      .from('expense_limits')
      .upsert(
        {
          user_id: userId,
          category_id: categoryId,
          limit_cents: limitCents
        },
        { onConflict: 'user_id,category_id' }
      )
      .select('id, category_id, limit_cents')
      .single();
    if (error) return { data: null, error: translateDbError(error) };
    return { data: mapLimitRow(data), error: null };
  }

  async function deleteLimitByCategory(categoryId) {
    const sb = requireClient();
    const { error } = await sb
      .from('expense_limits')
      .delete()
      .eq('category_id', categoryId);
    if (error) return { error: translateDbError(error) };
    return { error: null };
  }

  // --- Notifications, Colored Sticky Notes, Tasks & Reminders CRUD ---

  const NOTIFICATION_SELECT = 'id, kind, title, content, color, status, due_date, is_pinned, source_key, transaction_id, category_id, created_at, updated_at';

  async function fetchNotifications() {
    const sb = requireClient();
    const { data, error } = await sb
      .from('notifications')
      .select(NOTIFICATION_SELECT)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) return { data: null, error: translateDbError(error) };
    return { data: (data || []).map(mapNotificationRow), error: null };
  }

  async function createNotification(userId, payload) {
    const sb = requireClient();
    const { data, error } = await sb
      .from('notifications')
      .insert({
        user_id: userId,
        kind: payload.kind || 'NOTE',
        title: String(payload.title || '').trim(),
        content: String(payload.content || '').trim(),
        color: payload.color || 'yellow',
        status: payload.status || 'OPEN',
        due_date: payload.dueDate || null,
        is_pinned: Boolean(payload.isPinned),
        source_key: payload.sourceKey || null,
        transaction_id: payload.transactionId ?? null,
        category_id: payload.categoryId ?? null
      })
      .select(NOTIFICATION_SELECT)
      .single();
    if (error) return { data: null, error: translateDbError(error) };
    return { data: mapNotificationRow(data), error: null };
  }

  async function updateNotification(id, patch) {
    const sb = requireClient();
    const body = {};
    if (patch.kind !== undefined) body.kind = patch.kind;
    if (patch.title !== undefined) body.title = String(patch.title || '').trim();
    if (patch.content !== undefined) body.content = String(patch.content || '').trim();
    if (patch.color !== undefined) body.color = patch.color;
    if (patch.status !== undefined) body.status = patch.status;
    if (patch.dueDate !== undefined) body.due_date = patch.dueDate || null;
    if (patch.isPinned !== undefined) body.is_pinned = Boolean(patch.isPinned);

    const { data, error } = await sb
      .from('notifications')
      .update(body)
      .eq('id', id)
      .select(NOTIFICATION_SELECT)
      .single();
    if (error) return { data: null, error: translateDbError(error) };
    return { data: mapNotificationRow(data), error: null };
  }

  async function deleteNotification(id) {
    const sb = requireClient();
    const { error } = await sb
      .from('notifications')
      .delete()
      .eq('id', id);
    if (error) return { error: translateDbError(error) };
    return { error: null };
  }

  // Sync automatic financial alerts (overdue payments, due-today payments, categories >= 80% or >= 100% limit)
  async function syncAutoNotifications(userId, { transactions = [], categories = [], limits = [], notifications = [] }, D) {
    if (!client || !userId || !D) return notifications;

    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth() + 1;
    const todayDay = today.getDate();
    const todayIso = toIsoDate(todayYear, todayMonth, todayDay);
    const ymKey = `${todayYear}-${String(todayMonth).padStart(2, '0')}`;

    const catMap = new Map(categories.map((c) => [c.id, c]));
    const catNameOf = (id) => catMap.get(id)?.name || 'Categoria';

    const desired = new Map();

    // 1. Overdue and Due-Today pending transactions
    for (const tx of transactions) {
      if (!tx.isPending) continue;
      const txIso = toIsoDate(tx.year, tx.month, tx.day);
      const catName = catNameOf(tx.categoryId);
      const valStr = D.formatBrl(tx.amountCents);
      const notePart = tx.note ? ` · ${tx.note}` : '';
      const dateBr = D.formatDateBr(tx.year, tx.month, tx.day);

      if (txIso < todayIso) {
        const key = `tx_overdue:${tx.id}`;
        desired.set(key, {
          sourceKey: key,
          kind: 'PAYMENT_OVERDUE',
          color: 'red',
          title: `${tx.type === 'INCOME' ? 'Recebimento vencido' : 'Pagamento vencido'} · ${catName}`,
          content: `Venceu em ${dateBr} · ${valStr}${notePart}`,
          dueDate: txIso,
          transactionId: tx.id,
          categoryId: tx.categoryId
        });
      } else if (txIso === todayIso) {
        const key = `tx_due_today:${tx.id}`;
        desired.set(key, {
          sourceKey: key,
          kind: 'PAYMENT_DUE',
          color: 'orange',
          title: `${tx.type === 'INCOME' ? 'Recebimento hoje' : 'Vence hoje'} · ${catName}`,
          content: `Vencimento hoje (${dateBr}) · ${valStr}${notePart}`,
          dueDate: txIso,
          transactionId: tx.id,
          categoryId: tx.categoryId
        });
      }
    }

    // 2. Category limits at >= 80% or >= 100% in the current month (common = paid+credit; CREDIT_PAYMENT = accumulated debt)
    const curSnap = D.computeFinancialSnapshot(transactions, categories, { year: todayYear, month: todayMonth });
    const monthName = D.MONTHS[todayMonth - 1];
    for (const lim of limits) {
      const isCreditLim = curSnap.creditCatId && lim.categoryId === curSnap.creditCatId;
      const spent = isCreditLim
        ? curSnap.creditDebt
        : (curSnap.consumptionByCat.get(lim.categoryId)?.totalCents || 0);
      const pct = lim.limitCents > 0 ? Math.round((spent / lim.limitCents) * 100) : 0;
      if (pct >= 80) {
        const exceeded = pct >= 100;
        const key = `limit:${lim.categoryId}:${ymKey}`;
        const catName = catNameOf(lim.categoryId);
        desired.set(key, {
          sourceKey: key,
          kind: exceeded ? 'LIMIT_EXCEEDED' : 'LIMIT_WARNING',
          color: exceeded ? 'red' : 'yellow',
          title: exceeded
            ? `Limite ultrapassado · ${catName} (${pct}%)`
            : `No limite · ${catName} (${pct}%)`,
          content: isCreditLim
            ? `Dívida acumulada: ${D.formatBrl(spent)} de ${D.formatBrl(lim.limitCents)} até ${monthName} ${todayYear}`
            : `${D.formatBrl(spent)} de ${D.formatBrl(lim.limitCents)} em ${monthName} ${todayYear}`,
          dueDate: null,
          transactionId: null,
          categoryId: lim.categoryId
        });
      }
    }

    const existingByKey = new Map();
    notifications.forEach((n) => {
      if (n.sourceKey) existingByKey.set(n.sourceKey, n);
    });

    const toInsert = [];
    const toUpdate = [];

    for (const [key, item] of desired.entries()) {
      const ex = existingByKey.get(key);
      if (!ex) {
        toInsert.push({
          user_id: userId,
          kind: item.kind,
          title: item.title,
          content: item.content,
          color: item.color,
          status: 'OPEN',
          due_date: item.dueDate,
          is_pinned: false,
          source_key: item.sourceKey,
          transaction_id: item.transactionId,
          category_id: item.categoryId
        });
      } else if (
        ex.status === 'OPEN' &&
        (ex.title !== item.title || ex.content !== item.content || ex.kind !== item.kind || ex.color !== item.color)
      ) {
        toUpdate.push({
          id: ex.id,
          patch: { kind: item.kind, title: item.title, content: item.content, color: item.color, dueDate: item.dueDate }
        });
      } else if (ex.kind === 'LIMIT_WARNING' && item.kind === 'LIMIT_EXCEEDED' && ex.status !== 'DISMISSED') {
        toUpdate.push({
          id: ex.id,
          patch: { kind: item.kind, title: item.title, content: item.content, color: item.color, status: 'OPEN' }
        });
      }
    }

    // Auto-resolve stale OPEN auto-alerts that are no longer triggered (e.g. transaction paid)
    for (const n of notifications) {
      if (n.sourceKey && n.status === 'OPEN' && !desired.has(n.sourceKey)) {
        toUpdate.push({ id: n.id, patch: { status: 'DONE' } });
      }
    }

    if (toInsert.length) {
      await client
        .from('notifications')
        .upsert(toInsert, { onConflict: 'user_id,source_key', ignoreDuplicates: true });
    }
    if (toUpdate.length) {
      await Promise.all(toUpdate.map((u) => updateNotification(u.id, u.patch)));
    }

    if (toInsert.length || toUpdate.length) {
      const fresh = await fetchNotifications();
      if (fresh.data) return fresh.data;
    }
    return notifications;
  }

  // --- Full Cloud Hydration (all 5 tables + signed avatar URL) ---

  async function loadUserWorkspace(userId) {
    const [profile, catsRes, txsRes, limitsRes, notifRes] = await Promise.all([
      fetchProfile(userId),
      fetchCategories(),
      fetchTransactions(),
      fetchLimits(),
      fetchNotifications()
    ]);

    const firstError = catsRes.error || txsRes.error || limitsRes.error || notifRes.error || null;
    const avatarDisplayUrl = profile?.photo_url
      ? await resolveAvatarDisplayUrl(profile.photo_url)
      : null;

    return {
      profile,
      avatarDisplayUrl,
      categories: catsRes.data || [],
      transactions: txsRes.data || [],
      limits: limitsRes.data || [],
      notifications: notifRes.data || [],
      error: firstError
    };
  }

  return {
    SUPABASE_URL,
    client,
    isConfigured,
    translateAuthError,
    translateDbError,
    signUp,
    resendSignupConfirmation,
    signIn,
    signOut,
    getSession,
    onAuthStateChange,
    sendRecoveryCode,
    verifyRecoveryCode,
    verifyRecoveryTokenHash,
    updatePassword,
    changePassword,
    fetchProfile,
    updateProfileIdentity,
    uploadAvatar,
    removeAvatar,
    fetchCategories,
    createCategory,
    updateCategory,
    setCategoryActive,
    deleteCategory,
    fetchTransactions,
    createTransactions,
    updateTransaction,
    deleteTransaction,
    fetchLimits,
    upsertLimit,
    deleteLimitByCategory,
    fetchNotifications,
    createNotification,
    updateNotification,
    deleteNotification,
    syncAutoNotifications,
    loadUserWorkspace
  };
})();
