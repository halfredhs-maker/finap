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
      return 'Código inválido ou expirado. Verifique os 6 dígitos ou solicite um novo código.';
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
      isRecurring: Boolean(row.is_recurring)
    };
  }

  function mapLimitRow(row) {
    return {
      id: Number(row.id),
      categoryId: Number(row.category_id),
      limitCents: Number(row.limit_cents)
    };
  }

  // --- Auth ---

  async function signUp(name, email, password) {
    const sb = requireClient();
    const redirectTo = getRedirectUrl();
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: { name },
        ...(redirectTo ? { emailRedirectTo: redirectTo } : {})
      }
    });
    if (error) return { data: null, error: translateAuthError(error) };
    return { data, error: null };
  }

  async function signIn(email, password) {
    const sb = requireClient();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { data: null, error: translateAuthError(error) };
    return { data, error: null };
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
    const { data, error } = await sb.auth.resetPasswordForEmail(email, options);
    if (error) return { data: null, error: translateAuthError(error), rawError: error };
    return { data, error: null, rawError: null };
  }

  async function verifyRecoveryCode(email, token) {
    const sb = requireClient();
    const cleaned = String(token || '').replace(/\D/g, '').trim();
    if (cleaned.length !== 6) {
      return { data: null, error: 'Digite o código numérico de 6 dígitos.' };
    }
    const { data, error } = await sb.auth.verifyOtp({
      email,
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

  const CATEGORY_SELECT = 'id, name, type, icon_key, color, description, is_active, sort_order';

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

  async function fetchTransactions() {
    const sb = requireClient();
    const { data, error } = await sb
      .from('transactions')
      .select('id, category_id, type, amount_cents, note, occurred_on, is_pending, is_recurring')
      .order('occurred_on', { ascending: false })
      .order('id', { ascending: false });
    if (error) return { data: null, error: translateDbError(error) };
    return { data: (data || []).map(mapTransactionRow), error: null };
  }

  async function createTransactions(userId, items) {
    const sb = requireClient();
    const payload = items.map((t) => ({
      user_id: userId,
      category_id: t.categoryId,
      type: t.type,
      amount_cents: t.amountCents,
      note: t.note || '',
      occurred_on: toIsoDate(t.year, t.month, t.day),
      is_pending: Boolean(t.isPending),
      is_recurring: Boolean(t.isRecurring)
    }));
    const { data, error } = await sb
      .from('transactions')
      .insert(payload)
      .select('id, category_id, type, amount_cents, note, occurred_on, is_pending, is_recurring');
    if (error) return { data: null, error: translateDbError(error) };
    return { data: (data || []).map(mapTransactionRow), error: null };
  }

  async function updateTransaction(id, t) {
    const sb = requireClient();
    const { data, error } = await sb
      .from('transactions')
      .update({
        category_id: t.categoryId,
        type: t.type,
        amount_cents: t.amountCents,
        note: t.note || '',
        occurred_on: toIsoDate(t.year, t.month, t.day),
        is_pending: Boolean(t.isPending),
        is_recurring: Boolean(t.isRecurring)
      })
      .eq('id', id)
      .select('id, category_id, type, amount_cents, note, occurred_on, is_pending, is_recurring')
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

  // --- Full Cloud Hydration (all 4 tables + signed avatar URL) ---

  async function loadUserWorkspace(userId) {
    const [profile, catsRes, txsRes, limitsRes] = await Promise.all([
      fetchProfile(userId),
      fetchCategories(),
      fetchTransactions(),
      fetchLimits()
    ]);

    const firstError = catsRes.error || txsRes.error || limitsRes.error || null;
    const avatarDisplayUrl = profile?.photo_url
      ? await resolveAvatarDisplayUrl(profile.photo_url)
      : null;

    return {
      profile,
      avatarDisplayUrl,
      categories: catsRes.data || [],
      transactions: txsRes.data || [],
      limits: limitsRes.data || [],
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
    loadUserWorkspace
  };
})();
