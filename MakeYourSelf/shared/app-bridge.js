/**
 * MAKE YOURSELF — Shared Client Bridge (Auth, Catalog, Countdown & Checkout)
 * - Compatible with Supabase Auth when window.MYS_CONFIG.supabaseUrl + supabaseAnonKey are set.
 * - Falls back cleanly to Local MVP Session mode so login/register/dashboard/gracias work live immediately.
 */
(function (global) {
  const SESSION_KEY = 'mys_member_session_v1';
  const PROGRESS_KEY = 'mys_course_progress_v1';

  const DEFAULT_CONFIG = Object.assign(
    {
      supabaseUrl: '',
      supabaseAnonKey: '',
      telegramUrl: 'https://t.me/kreatekholding',
      supportEmail: 'hello@kreatek.lat',
      catalogUrl: '/MakeYourSelf/data/courses.json',
      leadsEndpoint: '/api/leads',
      checkoutEndpoint: '/api/makeyourself-checkout'
    },
    global.MYS_CONFIG || {}
  );

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(session) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (_) {}
    return session;
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }

  function getProgressMap() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function toggleCourseComplete(courseId) {
    const map = getProgressMap();
    map[courseId] = map[courseId] === 100 ? 0 : 100;
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));
    } catch (_) {}
    return map;
  }

  async function loadCatalog() {
    const res = await fetch(DEFAULT_CONFIG.catalogUrl, { cache: 'no-store' });
    if (!res.ok) throw new Error('No se pudo cargar el catálogo de cursos.');
    return res.json();
  }

  function getNextLiveSessionDate(now = new Date()) {
    // Martes (2) y Jueves (4) a las 19:00 hora local Caracas (UTC-4 => 23:00 UTC)
    const utcNow = now.getTime();
    let best = null;
    for (let offset = 0; offset <= 7; offset++) {
      const cand = new Date(utcNow + offset * 86400000);
      const day = cand.getUTCDay();
      if (day === 2 || day === 4) {
        const target = Date.UTC(cand.getUTCFullYear(), cand.getUTCMonth(), cand.getUTCDate(), 23, 0, 0);
        if (target > utcNow) {
          best = new Date(target);
          break;
        }
      }
    }
    return best || new Date(utcNow + 2 * 86400000);
  }

  function formatCountdownParts(targetDate) {
    const diff = Math.max(0, targetDate.getTime() - Date.now());
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return {
      days: pad(days),
      hours: pad(hours),
      mins: pad(mins),
      secs: pad(secs),
      formatted: `${pad(days)}d : ${pad(hours)}h : ${pad(mins)}m : ${pad(secs)}s`
    };
  }

  function getSupabaseClient() {
    if (
      DEFAULT_CONFIG.supabaseUrl &&
      DEFAULT_CONFIG.supabaseAnonKey &&
      global.supabase &&
      typeof global.supabase.createClient === 'function'
    ) {
      return global.supabase.createClient(DEFAULT_CONFIG.supabaseUrl, DEFAULT_CONFIG.supabaseAnonKey);
    }
    return null;
  }

  async function signInWithEmail(email, password) {
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const meta = data.user?.user_metadata || {};
      return saveSession({
        mode: 'supabase',
        email: data.user.email,
        name: meta.full_name || data.user.email.split('@')[0],
        plan: meta.plan || 'digital',
        status: 'active',
        provider: meta.provider || 'stripe',
        createdAt: new Date().toISOString()
      });
    }

    const existing = getSession();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password || password.length < 6) {
      throw new Error('Ingresa tu correo y una contraseña de al menos 6 caracteres.');
    }

    return saveSession({
      mode: 'mvp',
      email: cleanEmail,
      name: (existing && existing.email === cleanEmail && existing.name) || cleanEmail.split('@')[0],
      plan: (existing && existing.plan) || 'digital',
      status: 'active',
      provider: (existing && existing.provider) || 'stripe',
      createdAt: (existing && existing.createdAt) || new Date().toISOString()
    });
  }

  async function registerAndCheckout(payload) {
    const { name, email, whatsapp, password, plan, provider } = payload;
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!name || !cleanEmail || !password || password.length < 6) {
      throw new Error('Completa nombre, correo y una contraseña mínima de 6 caracteres.');
    }

    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: name, whatsapp, plan, provider } }
      });
      if (error) throw error;
    }

    saveSession({
      mode: sb ? 'supabase' : 'mvp',
      email: cleanEmail,
      name: name.trim(),
      whatsapp: String(whatsapp || '').trim(),
      plan: plan === 'fisico' ? 'fisico' : 'digital',
      status: 'active',
      provider: provider || 'stripe',
      createdAt: new Date().toISOString()
    });

    // Registro simultáneo no bloqueante al CRM Holding (/api/leads)
    fetch(DEFAULT_CONFIG.leadsEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        action: 'submit',
        subdominio: 'MakeYourSelf',
        subdominioLabel: 'Make Your Self',
        categoria: 'Educación Continua · Suscripción',
        nombre: name.trim(),
        whatsapp: String(whatsapp || '').trim() || 'Registro Directo Web',
        email: cleanEmail,
        interes: plan === 'fisico' ? 'Plan Físico ($5 USD/mes)' : 'Plan Digital ($3 USD/mes)',
        detalles: {
          Plan_Elegido: plan === 'fisico' ? 'Plan Físico ($5 USD/mes)' : 'Plan Digital ($3 USD/mes)',
          Metodo_Pago: provider || 'stripe',
          Flujo: 'Autoservicio Register + Checkout'
        },
        origenUrl: global.location.href
      })
    }).catch(() => {});

    // Iniciar sesión de checkout (o retorno de prueba listo para redirigir)
    const res = await fetch(DEFAULT_CONFIG.checkoutEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan, provider, email: cleanEmail, name })
    });
    const data = await res.json().catch(() => ({ ok: false }));
    return {
      ok: Boolean(data.ok),
      checkoutUrl:
        data.checkoutUrl ||
        `/MakeYourSelf/gracias?plan=${encodeURIComponent(plan)}&method=${encodeURIComponent(provider)}&order=${encodeURIComponent(data.orderId || 'MYS-' + Date.now().toString().slice(-6))}`
    };
  }

  async function triggerGoogleOAuth() {
    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: global.location.origin + '/MakeYourSelf/dashboard' }
      });
      if (error) throw error;
      return { redirected: true };
    }
    return {
      redirected: false,
      message: 'Google OAuth listo para activarse al añadir tus credenciales de Supabase en .env / MYS_CONFIG.'
    };
  }

  global.MakeYourSelfBridge = {
    config: DEFAULT_CONFIG,
    getSession,
    saveSession,
    clearSession,
    getProgressMap,
    toggleCourseComplete,
    loadCatalog,
    getNextLiveSessionDate,
    formatCountdownParts,
    signInWithEmail,
    registerAndCheckout,
    triggerGoogleOAuth
  };
})(window);
