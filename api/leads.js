const crypto = require("crypto");
const zlib = require("zlib");
const https = require("https");

// ============================================================================
// KREATEK MULTI-TENANT ENCRYPTED KMS VAULT (/api/leads)
// - Master Admin unlocks ALL subdomains + manages Invite Links & Users.
// - Subdomain Clients register via one-time encrypted Invite Links and unlock
//   ONLY their assigned subdomain's CRM (strict server-side row isolation).
// - Zero plaintext passwords, keys, emails, or leads stored at rest.
// ============================================================================

const CRYPTO_CONFIG = {
  saltHex: "e6db31bf16a066a422fa4d33871e97e5402515b8b45c94e82531d0ff0fd88108",
  verifierHash: "db1a4f2707f4e6da6b91e92e5d864fb8fa3412dcd2905ef69fe69365ec998212",
  intakeId: "krtk_in_0799fc8d8927e347bda59dd06fd8bbb8a8c29338",
  authRegistryId: "krtk_ar_e722cd83f02038bbf61a9af5951b0d3f2277a2b3",
  publicKeyPem:
    "-----BEGIN PUBLIC KEY-----\n" +
    "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEArMWSnwRGVJezcScj6JOh\n" +
    "3DRjfMDBwVJIqZcrmITdyByjXHLooHgZXDcc1RDVAJCcHCkErQjbolFMnqbUEEc4\n" +
    "rUqahECZP5hPSthPKgJap/u374IVC1UNcUXN1mTikJ5lrEUHFhaBS7xFoYh8LKfW\n" +
    "sPKJomUBTW181CZlExnKF9Qk6sOTEqnZCxfqV3P3XiC21bPfrHAsYDXg2D1OlYAO\n" +
    "had0ZXmjfdlpnZ86pWfH5eHKlDhSTlgLGMNwxk0edMCHotoOjjbCEJRbu2rv6hXZ\n" +
    "ZibvVcVTp3YrKbzu1Bm8HKH5ttViOoCuz0HmkxmhThYeFTx83N+jONRxOifnhcXL\n" +
    "dQIDAQAB\n" +
    "-----END PUBLIC KEY-----\n",
  masterWrappedSecrets: {
    iv: "a9ddKakfm0J/Fbj2",
    tag: "nWzmOV/lLSO8ujkH2PaEzw==",
    data: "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"
  }
};

// Brute-force limiter
const failedAttempts = new Map();
const MAX_FAILS = 10;
const WINDOW_MS = 10 * 60 * 1000;

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry) return true;
  if (now - entry.firstAt > WINDOW_MS) {
    failedAttempts.delete(ip);
    return true;
  }
  return entry.count < MAX_FAILS;
}

function recordFail(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    failedAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

// Persistent HTTPS KV client
function kvGet(key) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      `https://textdb.dev/api/data/${encodeURIComponent(key)}`,
      { method: "GET", headers: { "User-Agent": "Mozilla/5.0" }, timeout: 9000 },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(text);
          else if (res.statusCode === 404) resolve("");
          else reject(new Error(`KV GET ${res.statusCode}`));
        });
      }
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("KV GET timeout")));
    req.end();
  });
}

function kvPut(key, value) {
  return new Promise((resolve, reject) => {
    const buf = Buffer.from(String(value || ""), "utf8");
    const req = https.request(
      `https://textdb.dev/api/data/${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "text/plain",
          "Content-Length": buf.length,
          "User-Agent": "Mozilla/5.0"
        },
        timeout: 9000
      },
      (res) => {
        res.resume();
        res.on("end", () => {
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(true);
          else reject(new Error(`KV PUT ${res.statusCode}`));
        });
      }
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("KV PUT timeout")));
    req.write(buf);
    req.end();
  });
}

// AES-256-GCM symmetric helpers (compressed JSON)
function aesEncryptJson(obj, keyBuf) {
  const iv = crypto.randomBytes(12);
  const compressed = zlib.deflateRawSync(Buffer.from(JSON.stringify(obj), "utf8"));
  const cipher = crypto.createCipheriv("aes-256-gcm", keyBuf, iv);
  const enc = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    i: iv.toString("base64"),
    t: tag.toString("base64"),
    d: enc.toString("base64")
  };
}

function aesDecryptJson(box, keyBuf) {
  const decipher = crypto.createDecipheriv("aes-256-gcm", keyBuf, Buffer.from(box.i, "base64"));
  decipher.setAuthTag(Buffer.from(box.t, "base64"));
  const compressed = Buffer.concat([decipher.update(Buffer.from(box.d, "base64")), decipher.final()]);
  return JSON.parse(zlib.inflateRawSync(compressed).toString("utf8"));
}

// RSA-OAEP + AES-256-GCM Public Key Sealing for form submissions
function sealLead(leadObj) {
  const aesKey = crypto.randomBytes(32);
  const box = aesEncryptJson(leadObj, aesKey);
  const encKey = crypto.publicEncrypt(
    { key: CRYPTO_CONFIG.publicKeyPem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
    aesKey
  );
  return { id: leadObj.id, k: encKey.toString("base64"), ...box };
}

function openSealedLead(env, privateKeyPem) {
  const aesKey = crypto.privateDecrypt(
    { key: privateKeyPem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
    Buffer.from(env.k, "base64")
  );
  return aesDecryptJson(env, aesKey);
}

// Master Admin Unlock (PBKDF2-HMAC-SHA512 derived key)
function unlockMasterAdmin(passcode) {
  if (!passcode || typeof passcode !== "string" || passcode.length > 64) return null;
  const salt = Buffer.from(CRYPTO_CONFIG.saltHex, "hex");
  const derived = crypto.pbkdf2Sync(passcode.trim(), salt, 210000, 64, "sha512");
  const wrapKey = derived.subarray(0, 32);
  const authSeed = derived.subarray(32, 64);

  const candidateHash = crypto.createHash("sha256").update(authSeed).digest();
  const expectedHash = Buffer.from(CRYPTO_CONFIG.verifierHash, "hex");
  if (candidateHash.length !== expectedHash.length || !crypto.timingSafeEqual(candidateHash, expectedHash)) {
    return null;
  }

  const w = CRYPTO_CONFIG.masterWrappedSecrets;
  const decipher = crypto.createDecipheriv("aes-256-gcm", wrapKey, Buffer.from(w.iv, "base64"));
  decipher.setAuthTag(Buffer.from(w.tag, "base64"));
  const rawSecrets = Buffer.concat([decipher.update(Buffer.from(w.data, "base64")), decipher.final()]).toString("utf8");
  const coreSecrets = JSON.parse(rawSecrets);

  return {
    role: "master",
    coreSecrets,
    vaultAesKey: Buffer.from(coreSecrets.vaultAesKeyHex, "hex")
  };
}

// Auth Registry (stores encrypted invites & encrypted tenant user slots)
async function loadAuthRegistry() {
  try {
    const raw = await kvGet(CRYPTO_CONFIG.authRegistryId);
    if (raw && raw.trim()) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.invites) && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch (_) {}
  return { v: 1, invites: [], users: [] };
}

async function saveAuthRegistry(reg) {
  await kvPut(CRYPTO_CONFIG.authRegistryId, JSON.stringify(reg));
}

// Vault load / save / intake drain
async function loadVault(coreSecrets) {
  const aesKey = Buffer.from(coreSecrets.vaultAesKeyHex, "hex");
  for (const storeId of [coreSecrets.primaryVaultId, coreSecrets.mirrorVaultId]) {
    try {
      const raw = await kvGet(storeId);
      if (raw && raw.trim()) {
        const parsed = JSON.parse(raw);
        const v = aesDecryptJson(parsed, aesKey);
        if (v && Array.isArray(v.leads)) return v;
      }
    } catch (_) {}
  }
  return { seqCounter: 0, leads: [] };
}

async function saveVault(coreSecrets, vault) {
  const aesKey = Buffer.from(coreSecrets.vaultAesKeyHex, "hex");
  const payload = JSON.stringify({ v: 1, ...aesEncryptJson(vault, aesKey) });
  const results = await Promise.allSettled([
    kvPut(coreSecrets.primaryVaultId, payload),
    kvPut(coreSecrets.mirrorVaultId, payload)
  ]);
  if (results.every((r) => r.status === "rejected")) {
    throw new Error("No se pudo guardar la bóveda.");
  }
}

async function drainIntakeIntoVault(coreSecrets, vault) {
  let dirty = false;
  let intakeRaw = "";
  try { intakeRaw = await kvGet(CRYPTO_CONFIG.intakeId); } catch (_) {}
  if (!intakeRaw || !intakeRaw.trim()) return false;

  try {
    const parsedIntake = JSON.parse(intakeRaw);
    if (parsedIntake && Array.isArray(parsedIntake.queue) && parsedIntake.queue.length > 0) {
      const existingIds = new Set(vault.leads.map((l) => l.id));
      const mergedIds = new Set();
      const openedBatch = [];

      for (const env of parsedIntake.queue) {
        try {
          const opened = openSealedLead(env, coreSecrets.privateKeyPem);
          if (opened && opened.id) {
            mergedIds.add(opened.id);
            if (!existingIds.has(opened.id)) {
              existingIds.add(opened.id);
              openedBatch.push(opened);
            }
          }
        } catch (_) {}
      }

      openedBatch.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      for (const item of openedBatch) {
        vault.seqCounter = (vault.seqCounter || 0) + 1;
        item.folio = vault.seqCounter;
        vault.leads.push(item);
        dirty = true;
      }

      let latestIntake = { v: 1, queue: [] };
      try {
        const latestRaw = await kvGet(CRYPTO_CONFIG.intakeId);
        if (latestRaw && latestRaw.trim()) {
          const p = JSON.parse(latestRaw);
          if (p && Array.isArray(p.queue)) {
            latestIntake.queue = p.queue.filter((e) => !mergedIds.has(e.id));
          }
        }
      } catch (_) {}
      await kvPut(CRYPTO_CONFIG.intakeId, latestIntake.queue.length ? JSON.stringify(latestIntake) : "");
    }
  } catch (_) {}
  return dirty;
}

function cleanStr(val, maxLen = 300) {
  if (val === null || val === undefined) return "";
  return String(val).trim().slice(0, maxLen);
}

function normalizeUsername(u) {
  return cleanStr(u, 120).toLowerCase();
}

function hashUsername(u) {
  return crypto.createHash("sha256").update("krtk_user:" + normalizeUsername(u)).digest("hex");
}

const SUBDOMAIN_META = {
  quickdrop: { slug: "QuickDrop", label: "QuickDrop Agency", category: "Marketing & Ventas" },
  doctoramm: { slug: "doctoramm", label: "Dra. Mariagni Mendoza", category: "Salud & Cirugía Plástica" },
  pasareladepago: { slug: "pasareladepago", label: "Pasarela de Pagos", category: "Pagos & Finanzas" },
  propuestapizza: { slug: "propuestapizza", label: "Propuesta Pizzería", category: "Propuestas & Pedidos" },
  "kreatek-holding": { slug: "kreatek-holding", label: "Kreatek Holding", category: "Holding & Acciones" },
  nexgendynamicai: { slug: "nexgendynamicAI", label: "NextGen Dynamics AI", category: "Ingeniería Visual 8K & IA" },
  nextgendynamicai: { slug: "nexgendynamicAI", label: "NextGen Dynamics AI", category: "Ingeniería Visual 8K & IA" },
  nextgendynamicsai: { slug: "nexgendynamicAI", label: "NextGen Dynamics AI", category: "Ingeniería Visual 8K & IA" },
  kreatekdevelopingsystems: { slug: "KreatekDevelopingSystems", label: "Kreatek Developing Systems", category: "Ingeniería de Software & IA" },
  kds: { slug: "KreatekDevelopingSystems", label: "Kreatek Developing Systems", category: "Ingeniería de Software & IA" },
  yc: { slug: "YC", label: "Yuliacreative (/YC)", category: "Agencia Creativa & Marketing" },
  yuliacreative: { slug: "YC", label: "Yuliacreative (/YC)", category: "Agencia Creativa & Marketing" },
  creativeyulia: { slug: "YC", label: "Yuliacreative (/YC)", category: "Agencia Creativa & Marketing" },
  growthpartnerhouse: { slug: "GrowthPartnerHouse", label: "Growth Partner House", category: "Aceleración B2B & RevShare" },
  growthpartner: { slug: "GrowthPartnerHouse", label: "Growth Partner House", category: "Aceleración B2B & RevShare" },
  makeyourself: { slug: "MakeYourSelf", label: "Make Your Self", category: "Educación & Transformación" },
  mys: { slug: "MakeYourSelf", label: "Make Your Self", category: "Educación & Transformación" },
  latamknow: { slug: "LatamKnow", label: "Latam Know (UGC)", category: "Red de Creadores UGC" },
  "latam-know": { slug: "LatamKnow", label: "Latam Know (UGC)", category: "Red de Creadores UGC" },
  movaworks: { slug: "MovaWorks", label: "Mova / Muba Works", category: "Imagen 8K, UGC & Promotoras" },
  mova: { slug: "MovaWorks", label: "Mova / Muba Works", category: "Imagen 8K, UGC & Promotoras" },
  mubaworks: { slug: "MovaWorks", label: "Mova / Muba Works", category: "Imagen 8K, UGC & Promotoras" },
  muba: { slug: "MovaWorks", label: "Mova / Muba Works", category: "Imagen 8K, UGC & Promotoras" },
  quantumbusinesssystems: { slug: "QuantumBusinessSystems", label: "Quantum Business Systems", category: "Ingeniería de Negocios & BI" },
  quantum: { slug: "QuantumBusinessSystems", label: "Quantum Business Systems", category: "Ingeniería de Negocios & BI" },
  "30kenglishplus": { slug: "30kEnglishPlus", label: "30k English Plus", category: "Educación & Idiomas" },
  "30kenglish": { slug: "30kEnglishPlus", label: "30k English Plus", category: "Educación & Idiomas" },
  "30k": { slug: "30kEnglishPlus", label: "30k English Plus", category: "Educación & Idiomas" }
};

function normalizeSubdomain(rawSlug, rawLabel, rawCategory) {
  const key = cleanStr(rawSlug, 60).toLowerCase().replace(/^\/+|\/+$/g, "");
  if (SUBDOMAIN_META[key]) return SUBDOMAIN_META[key];
  const safeSlug = cleanStr(rawSlug, 60) || "general";
  return {
    slug: safeSlug,
    label: cleanStr(rawLabel, 80) || safeSlug,
    category: cleanStr(rawCategory, 80) || "General"
  };
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  return {};
}

// Helper: unlock tenant user slot using username + password
function unlockTenantUser(reg, username, password) {
  const normUser = normalizeUsername(username);
  if (!normUser || !password || password.length > 128) return { error: "Credenciales inválidas.", code: 401 };

  const uHash = hashUsername(normUser);
  const slot = reg.users.find((u) => u.uHash === uHash);
  if (!slot) return { error: "Usuario o contraseña incorrectos.", code: 401 };

  const salt = Buffer.from(slot.saltHex, "hex");
  const derived = crypto.pbkdf2Sync(String(password), salt, 210000, 64, "sha512");
  const wrapKey = derived.subarray(0, 32);
  const authSeed = derived.subarray(32, 64);

  const candidateVerifier = crypto.createHash("sha256").update(authSeed).digest();
  const expectedVerifier = Buffer.from(slot.verifierHex, "hex");
  if (candidateVerifier.length !== expectedVerifier.length || !crypto.timingSafeEqual(candidateVerifier, expectedVerifier)) {
    return { error: "Usuario o contraseña incorrectos.", code: 401 };
  }

  if (slot.active === false) {
    return { error: "Tu acceso a este CRM se encuentra pausado por el administrador.", code: 403 };
  }

  try {
    const unlocked = aesDecryptJson(slot.userBox, wrapKey);
    return { ok: true, slot, unlocked };
  } catch (_) {
    return { error: "No se pudo desbloquear el perfil de acceso.", code: 401 };
  }
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (/^https:\/\/([a-z0-9-]+\.)?kreatek\.lat$/i.test(origin) || /^http:\/\/localhost(:\d+)?$/i.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Admin-Key");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Método no permitido." });

  const body = parseBody(req);
  const action = cleanStr(body.action || "submit", 40);
  const clientIp = cleanStr((req.headers["x-forwarded-for"] || "").split(",")[0] || req.socket?.remoteAddress || "unknown", 80);

  // ==========================================================================
  // 1. PUBLIC FORM SUBMISSION
  // ==========================================================================
  if (action === "submit") {
    try {
      const meta = normalizeSubdomain(body.subdominio || body.source, body.subdominioLabel, body.categoria);
      const rawDetalles = body.detalles && typeof body.detalles === "object" ? body.detalles : {};
      const cleanDetalles = {};
      for (const [k, v] of Object.entries(rawDetalles).slice(0, 20)) {
        const ck = cleanStr(k, 60);
        const cv = cleanStr(v, 800);
        if (ck && cv) cleanDetalles[ck] = cv;
      }

      const nombre = cleanStr(body.nombre, 140);
      const whatsapp = cleanStr(body.whatsapp || body.telefono, 50);
      const email = cleanStr(body.email || body.correo, 140);
      const interes = cleanStr(body.interes || body.servicio || body.procedimiento, 200);

      if (!nombre && !whatsapp && !email && !interes && Object.keys(cleanDetalles).length === 0) {
        return res.status(400).json({ ok: false, error: "Datos del formulario vacíos." });
      }

      const lead = {
        id: "ld_" + Date.now().toString(36) + "_" + crypto.randomBytes(4).toString("hex"),
        createdAt: new Date().toISOString(),
        subdominio: meta.slug,
        subdominioLabel: meta.label,
        categoria: meta.category,
        nombre: nombre || "Visitante Web",
        whatsapp,
        email,
        interes: interes || "Consulta General",
        detalles: cleanDetalles,
        origenUrl: cleanStr(body.origenUrl || req.headers.referer || "", 300),
        status: "nuevo",
        starred: false,
        notes: ""
      };

      const sealed = sealLead(lead);
      let queueObj = { v: 1, queue: [] };
      try {
        const existing = await kvGet(CRYPTO_CONFIG.intakeId);
        if (existing && existing.trim()) {
          const parsed = JSON.parse(existing);
          if (parsed && Array.isArray(parsed.queue)) queueObj = parsed;
        }
      } catch (_) {}

      queueObj.queue.push(sealed);
      if (queueObj.queue.length > 500) queueObj.queue = queueObj.queue.slice(-500);
      await kvPut(CRYPTO_CONFIG.intakeId, JSON.stringify(queueObj));
      return res.status(200).json({ ok: true, id: lead.id });
    } catch (_) {
      return res.status(500).json({ ok: false, error: "Error al registrar formulario." });
    }
  }

  // ==========================================================================
  // 2. INVITE INSPECTION & CLIENT REGISTRATION (/crm?invite=...)
  // ==========================================================================
  if (action === "inspect_invite" || action === "register_invite") {
    if (!checkRateLimit(clientIp)) {
      return res.status(429).json({ ok: false, error: "Demasiados intentos. Espera unos minutos." });
    }

    const token = cleanStr(body.inviteToken, 200);
    const parts = token.split(".");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return res.status(400).json({ ok: false, error: "Enlace de invitación inválido." });
    }

    const [invId, invSecret] = parts;
    const reg = await loadAuthRegistry();
    const invSlot = reg.invites.find((x) => x.id === invId);
    if (!invSlot) {
      recordFail(clientIp);
      return res.status(404).json({ ok: false, error: "Este enlace de registro no existe o fue revocado." });
    }
    if (invSlot.used) {
      return res.status(400).json({ ok: false, error: "Este enlace de registro ya fue utilizado. Inicia sesión con tu cuenta." });
    }

    const inviteKey = crypto.createHash("sha256").update("krtk_inv:" + invSecret).digest();
    let inviteData = null;
    try {
      inviteData = aesDecryptJson(invSlot.inviteBox, inviteKey);
    } catch (_) {
      recordFail(clientIp);
      return res.status(401).json({ ok: false, error: "Enlace de invitación inválido o corrupto." });
    }

    if (action === "inspect_invite") {
      return res.status(200).json({
        ok: true,
        subdominio: inviteData.subdominio,
        subdominioLabel: inviteData.subdominioLabel,
        clientHint: inviteData.clientHint || ""
      });
    }

    // register_invite
    const nombre = cleanStr(body.nombre, 100);
    const username = normalizeUsername(body.username);
    const password = String(body.password || "");

    if (!nombre || !username || username.length < 3) {
      return res.status(400).json({ ok: false, error: "Ingresa tu nombre y un correo o usuario válido." });
    }
    if (password.length < 6) {
      return res.status(400).json({ ok: false, error: "La contraseña debe tener al menos 6 caracteres." });
    }

    const uHash = hashUsername(username);
    if (reg.users.some((u) => u.uHash === uHash)) {
      return res.status(409).json({ ok: false, error: "Este correo/usuario ya está registrado. Inicia sesión directamente." });
    }

    const userSalt = crypto.randomBytes(32);
    const userDerived = crypto.pbkdf2Sync(password, userSalt, 210000, 64, "sha512");
    const userWrapKey = userDerived.subarray(0, 32);
    const userAuthSeed = userDerived.subarray(32, 64);
    const userVerifierHex = crypto.createHash("sha256").update(userAuthSeed).digest("hex");

    const userId = "usr_" + Date.now().toString(36) + "_" + crypto.randomBytes(3).toString("hex");
    const createdAt = new Date().toISOString();

    const userUnlockedPayload = {
      userId,
      nombre,
      username,
      subdominio: inviteData.subdominio,
      subdominioLabel: inviteData.subdominioLabel,
      coreSecrets: inviteData.coreSecrets
    };

    const vaultAesKey = Buffer.from(inviteData.coreSecrets.vaultAesKeyHex, "hex");
    const masterMetaBox = aesEncryptJson(
      { userId, nombre, username, subdominio: inviteData.subdominio, subdominioLabel: inviteData.subdominioLabel, createdAt },
      vaultAesKey
    );

    reg.users.push({
      id: userId,
      uHash,
      saltHex: userSalt.toString("hex"),
      verifierHex: userVerifierHex,
      active: true,
      createdAt,
      userBox: aesEncryptJson(userUnlockedPayload, userWrapKey),
      masterMetaBox
    });

    invSlot.used = true;
    invSlot.usedAt = createdAt;
    invSlot.usedByBox = aesEncryptJson({ nombre, username }, vaultAesKey);

    await saveAuthRegistry(reg);
    return res.status(200).json({
      ok: true,
      profile: {
        nombre,
        username,
        subdominio: inviteData.subdominio,
        subdominioLabel: inviteData.subdominioLabel
      }
    });
  }

  // ==========================================================================
  // 3. SUBDOMAIN CLIENT CRM PORTAL (/crm: client_list, client_update, client_delete)
  // ==========================================================================
  if (action === "client_list" || action === "client_update" || action === "client_delete") {
    if (!checkRateLimit(clientIp)) {
      return res.status(429).json({ ok: false, error: "Demasiados intentos fallidos. Espera 10 minutos." });
    }

    const reg = await loadAuthRegistry();
    const authResult = unlockTenantUser(reg, body.username, body.password);
    if (!authResult.ok) {
      if (authResult.code === 401) recordFail(clientIp);
      return res.status(authResult.code).json({ ok: false, error: authResult.error });
    }

    const { unlocked } = authResult;
    const tenantSub = unlocked.subdominio;
    const coreSecrets = unlocked.coreSecrets;

    try {
      const vault = await loadVault(coreSecrets);
      let dirty = await drainIntakeIntoVault(coreSecrets, vault);

      if (action === "client_update") {
        const targetId = cleanStr(body.id, 80);
        const item = vault.leads.find((l) => l.id === targetId && l.subdominio === tenantSub);
        if (!item) return res.status(404).json({ ok: false, error: "Registro no encontrado en tu CRM." });

        const validStatuses = ["nuevo", "contactado", "proceso", "cerrado", "archivado"];
        if (body.status && validStatuses.includes(body.status)) item.status = body.status;
        if (typeof body.starred === "boolean") item.starred = body.starred;
        if (typeof body.notes === "string") item.notes = cleanStr(body.notes, 2000);
        item.updatedAt = new Date().toISOString();
        dirty = true;
      } else if (action === "client_delete") {
        const targetId = cleanStr(body.id, 80);
        const before = vault.leads.length;
        vault.leads = vault.leads.filter((l) => !(l.id === targetId && l.subdominio === tenantSub));
        if (vault.leads.length === 0) vault.seqCounter = 0;
        if (vault.leads.length !== before) dirty = true;
      }

      if (dirty) {
        await saveVault(coreSecrets, vault);
      }

      const tenantLeads = vault.leads.filter((l) => l.subdominio === tenantSub);
      return res.status(200).json({
        ok: true,
        profile: {
          nombre: unlocked.nombre,
          username: unlocked.username,
          subdominio: tenantSub,
          subdominioLabel: unlocked.subdominioLabel
        },
        total: tenantLeads.length,
        leads: tenantLeads
      });
    } catch (_) {
      return res.status(500).json({ ok: false, error: "Error cargando los registros de tu CRM." });
    }
  }

  // ==========================================================================
  // 4. MASTER ADMIN DASHBOARD (/dashboard — PBKDF2 Master Key)
  // ==========================================================================
  if (!checkRateLimit(clientIp)) {
    return res.status(429).json({ ok: false, error: "Demasiados intentos fallidos. Espera 10 minutos." });
  }

  const passcode = cleanStr(req.headers["x-admin-key"] || body.passcode || "", 64);
  const masterCtx = unlockMasterAdmin(passcode);
  if (!masterCtx) {
    recordFail(clientIp);
    return res.status(401).json({ ok: false, error: "Clave maestra incorrecta." });
  }

  const { coreSecrets, vaultAesKey } = masterCtx;

  try {
    // Handle Invite & Tenant Management actions
    const reg = await loadAuthRegistry();
    let regDirty = false;
    let newInviteToken = null;

    if (action === "create_invite") {
      const meta = normalizeSubdomain(body.subdominio, body.subdominioLabel, body.categoria);
      const clientHint = cleanStr(body.clientHint, 100);
      const invId = "inv_" + Date.now().toString(36) + "_" + crypto.randomBytes(3).toString("hex");
      const invSecret = crypto.randomBytes(16).toString("hex");
      const inviteKey = crypto.createHash("sha256").update("krtk_inv:" + invSecret).digest();
      const createdAt = new Date().toISOString();

      reg.invites.push({
        id: invId,
        used: false,
        createdAt,
        inviteBox: aesEncryptJson(
          { subdominio: meta.slug, subdominioLabel: meta.label, clientHint, coreSecrets },
          inviteKey
        ),
        masterMetaBox: aesEncryptJson(
          { id: invId, subdominio: meta.slug, subdominioLabel: meta.label, clientHint, createdAt, token: `${invId}.${invSecret}` },
          vaultAesKey
        )
      });

      newInviteToken = `${invId}.${invSecret}`;
      regDirty = true;
    } else if (action === "revoke_invite") {
      const invId = cleanStr(body.inviteId, 80);
      const before = reg.invites.length;
      reg.invites = reg.invites.filter((i) => i.id !== invId);
      if (reg.invites.length !== before) regDirty = true;
    } else if (action === "toggle_tenant") {
      const usrId = cleanStr(body.userId, 80);
      const targetUser = reg.users.find((u) => u.id === usrId);
      if (!targetUser) return res.status(404).json({ ok: false, error: "Usuario no encontrado." });
      targetUser.active = Boolean(body.active);
      regDirty = true;
    } else if (action === "delete_tenant") {
      const usrId = cleanStr(body.userId, 80);
      const before = reg.users.length;
      reg.users = reg.users.filter((u) => u.id !== usrId);
      if (reg.users.length !== before) regDirty = true;
    }

    if (regDirty) {
      await saveAuthRegistry(reg);
    }

    // Load Master Vault & drain intake
    const vault = await loadVault(coreSecrets);
    let vaultDirty = await drainIntakeIntoVault(coreSecrets, vault);

    if (action === "update") {
      const targetId = cleanStr(body.id, 80);
      const item = vault.leads.find((l) => l.id === targetId);
      if (!item) return res.status(404).json({ ok: false, error: "Registro no encontrado." });

      const validStatuses = ["nuevo", "contactado", "proceso", "cerrado", "archivado"];
      if (body.status && validStatuses.includes(body.status)) item.status = body.status;
      if (typeof body.starred === "boolean") item.starred = body.starred;
      if (typeof body.notes === "string") item.notes = cleanStr(body.notes, 2000);
      item.updatedAt = new Date().toISOString();
      vaultDirty = true;
    } else if (action === "delete") {
      const targetId = cleanStr(body.id, 80);
      const before = vault.leads.length;
      vault.leads = vault.leads.filter((l) => l.id !== targetId);
      if (vault.leads.length === 0) vault.seqCounter = 0;
      if (vault.leads.length !== before) vaultDirty = true;
    } else if (!["list", "create_invite", "revoke_invite", "toggle_tenant", "delete_tenant"].includes(action)) {
      return res.status(400).json({ ok: false, error: "Acción desconocida." });
    }

    if (vaultDirty) {
      await saveVault(coreSecrets, vault);
    }

    // Decrypt tenant & invite summaries exclusively for Master Admin
    const tenants = reg.users.map((u) => {
      let meta = { userId: u.id, nombre: "Usuario", username: "—", subdominio: "general", subdominioLabel: "General" };
      try { meta = aesDecryptJson(u.masterMetaBox, vaultAesKey); } catch (_) {}
      return {
        id: u.id,
        nombre: meta.nombre,
        username: meta.username,
        subdominio: meta.subdominio,
        subdominioLabel: meta.subdominioLabel,
        active: u.active !== false,
        createdAt: u.createdAt
      };
    });

    const invites = reg.invites.map((inv) => {
      let meta = { id: inv.id, subdominio: "general", subdominioLabel: "General", clientHint: "", token: "" };
      let usedBy = null;
      try { meta = aesDecryptJson(inv.masterMetaBox, vaultAesKey); } catch (_) {}
      if (inv.used && inv.usedByBox) {
        try { usedBy = aesDecryptJson(inv.usedByBox, vaultAesKey); } catch (_) {}
      }
      return {
        id: inv.id,
        subdominio: meta.subdominio,
        subdominioLabel: meta.subdominioLabel,
        clientHint: meta.clientHint || "",
        token: inv.used ? "" : meta.token,
        used: Boolean(inv.used),
        usedAt: inv.usedAt || null,
        usedBy,
        createdAt: inv.createdAt
      };
    });

    return res.status(200).json({
      ok: true,
      newInviteToken,
      total: vault.leads.length,
      leads: vault.leads,
      tenants,
      invites
    });
  } catch (_) {
    return res.status(500).json({ ok: false, error: "Error procesando la bóveda maestra." });
  }
};
