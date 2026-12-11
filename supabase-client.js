// Care Finances Web/PWA — Supabase Auth & Password Recovery Client
window.CareSupabase = (() => {
  const SUPABASE_URL = 'https://ztjndivjqdimqvbwbcws.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_5f4zNGrbXcR5pMCMMhqR3Q_r3IiLn9T';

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

  function requireClient() {
    if (!client) {
      throw new Error('Cliente Supabase indisponível. Verifique sua conexão e recarregue a página.');
    }
    return client;
  }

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

  // Step 1: Request password recovery email (works with both 6-digit OTP {{ .Token }} and recovery link)
  async function sendRecoveryCode(email) {
    const sb = requireClient();
    const redirectTo = getRedirectUrl();
    const options = redirectTo ? { redirectTo } : undefined;
    const { data, error } = await sb.auth.resetPasswordForEmail(email, options);
    if (error) return { data: null, error: translateAuthError(error), rawError: error };
    return { data, error: null, rawError: null };
  }

  // Step 2a: Verify 6-digit OTP code from recovery email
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

  // Step 2b: Verify token_hash from PKCE recovery link (?token_hash=...&type=recovery)
  async function verifyRecoveryTokenHash(tokenHash) {
    const sb = requireClient();
    const { data, error } = await sb.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'recovery'
    });
    if (error) return { data: null, error: translateAuthError(error) };
    return { data, error: null };
  }

  // Step 3: Set new password using the active recovery session
  async function updatePassword(newPassword) {
    const sb = requireClient();
    const { data, error } = await sb.auth.updateUser({ password: newPassword });
    if (error) return { data: null, error: translateAuthError(error) };
    return { data, error: null };
  }

  // Change password from Edit Profile (verifies current password first)
  async function changePassword(email, currentPassword, newPassword) {
    const sb = requireClient();
    const check = await sb.auth.signInWithPassword({ email, password: currentPassword });
    if (check.error) {
      return { data: null, error: 'A senha atual está incorreta.' };
    }
    return updatePassword(newPassword);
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
    if (profErr) return { emailChangePending: false, error: profErr.message };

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

  return {
    SUPABASE_URL,
    client,
    isConfigured,
    translateAuthError,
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
    updateProfileIdentity
  };
})();
