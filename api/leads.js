const crypto = require("crypto");
const zlib = require("zlib");
const https = require("https");

// ============================================================================
// KREATEK CENTRAL LEAD VAULT — ZERO-PLAINTEXT HYBRID CRYPTOGRAPHIC ENGINE
// - Public submissions are sealed with RSA-2048 OAEP-SHA256 + AES-256-GCM.
// - Private key & Master Vault coordinates exist ONLY in RAM when unlocked
//   with the administrator passcode via PBKDF2-HMAC-SHA512 (210,000 rounds).
// ============================================================================

const CRYPTO_CONFIG = {
  saltHex: "e6db31bf16a066a422fa4d33871e97e5402515b8b45c94e82531d0ff0fd88108",
  verifierHash: "db1a4f2707f4e6da6b91e92e5d864fb8fa3412dcd2905ef69fe69365ec998212",
  intakeId: "krtk_in_0799fc8d8927e347bda59dd06fd8bbb8a8c29338",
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
  wrappedPrivateKey: {
    iv: "RZPaRyozJNa4NSf1",
    tag: "KU3l1rsBnZ4AxeuuyDd/jQ==",
    data: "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"
  }
};

// Per-instance brute-force rate limiter
const failedAttempts = new Map();
const MAX_FAILS = 8;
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

// Persistent HTTPS KV client (textdb.dev)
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
    req.on("timeout", () => { req.destroy(new Error("KV GET timeout")); });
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
    req.on("timeout", () => { req.destroy(new Error("KV PUT timeout")); });
    req.write(buf);
    req.end();
  });
}

// Hybrid RSA-OAEP + AES-256-GCM Public Key Sealing
function sealLead(leadObj) {
  const aesKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const compressed = zlib.deflateRawSync(Buffer.from(JSON.stringify(leadObj), "utf8"));
  const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, iv);
  const encData = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const tag = cipher.getAuthTag();
  const encKey = crypto.publicEncrypt(
    { key: CRYPTO_CONFIG.publicKeyPem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
    aesKey
  );
  return {
    id: leadObj.id,
    k: encKey.toString("base64"),
    i: iv.toString("base64"),
    t: tag.toString("base64"),
    d: encData.toString("base64")
  };
}

function openSealedLead(env, privateKeyPem) {
  const aesKey = crypto.privateDecrypt(
    { key: privateKeyPem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
    Buffer.from(env.k, "base64")
  );
  const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, Buffer.from(env.i, "base64"));
  decipher.setAuthTag(Buffer.from(env.t, "base64"));
  const compressed = Buffer.concat([decipher.update(Buffer.from(env.d, "base64")), decipher.final()]);
  return JSON.parse(zlib.inflateRawSync(compressed).toString("utf8"));
}

// Unlock admin credentials & derive secret vault coordinates
function unlockAdminContext(passcode) {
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

  const w = CRYPTO_CONFIG.wrappedPrivateKey;
  const decipher = crypto.createDecipheriv("aes-256-gcm", wrapKey, Buffer.from(w.iv, "base64"));
  decipher.setAuthTag(Buffer.from(w.tag, "base64"));
  const privateKeyPem = Buffer.concat([
    decipher.update(Buffer.from(w.data, "base64")),
    decipher.final()
  ]).toString("utf8");

  const primaryVaultId = "krtk_v1_" + crypto.createHmac("sha256", authSeed).update("kreatek-primary-vault").digest("hex").slice(0, 38);
  const mirrorVaultId = "krtk_m1_" + crypto.createHmac("sha256", authSeed).update("kreatek-mirror-vault").digest("hex").slice(0, 38);
  const vaultAesKey = crypto.createHmac("sha256", authSeed).update("kreatek-vault-aes-key").digest();

  return { privateKeyPem, primaryVaultId, mirrorVaultId, vaultAesKey };
}

function encryptVault(vaultObj, aesKey) {
  const iv = crypto.randomBytes(12);
  const compressed = zlib.deflateRawSync(Buffer.from(JSON.stringify(vaultObj), "utf8"));
  const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, iv);
  const enc = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    v: 1,
    i: iv.toString("base64"),
    t: tag.toString("base64"),
    d: enc.toString("base64")
  });
}

function decryptVault(rawStr, aesKey) {
  if (!rawStr || !rawStr.trim()) return null;
  const parsed = JSON.parse(rawStr);
  const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, Buffer.from(parsed.i, "base64"));
  decipher.setAuthTag(Buffer.from(parsed.t, "base64"));
  const compressed = Buffer.concat([decipher.update(Buffer.from(parsed.d, "base64")), decipher.final()]);
  return JSON.parse(zlib.inflateRawSync(compressed).toString("utf8"));
}

async function loadVault(ctx) {
  for (const storeId of [ctx.primaryVaultId, ctx.mirrorVaultId]) {
    try {
      const raw = await kvGet(storeId);
      if (raw && raw.trim()) {
        const v = decryptVault(raw, ctx.vaultAesKey);
        if (v && Array.isArray(v.leads)) return v;
      }
    } catch (_) {}
  }
  return { seqCounter: 0, leads: [] };
}

async function saveVault(ctx, vault) {
  const payload = encryptVault(vault, ctx.vaultAesKey);
  const results = await Promise.allSettled([
    kvPut(ctx.primaryVaultId, payload),
    kvPut(ctx.mirrorVaultId, payload)
  ]);
  if (results.every((r) => r.status === "rejected")) {
    throw new Error("No se pudo guardar en la bóveda.");
  }
}

function cleanStr(val, maxLen = 300) {
  if (val === null || val === undefined) return "";
  return String(val).trim().slice(0, maxLen);
}

const SUBDOMAIN_META = {
  quickdrop: { slug: "QuickDrop", label: "QuickDrop Agency", category: "Marketing & Ventas" },
  doctoramm: { slug: "doctoramm", label: "Dra. Mariagni Mendoza", category: "Salud & Cirugía Plástica" },
  pasareladepago: { slug: "pasareladepago", label: "Pasarela de Pagos", category: "Pagos & Finanzas" },
  propuestapizza: { slug: "propuestapizza", label: "Propuesta Pizzería", category: "Propuestas & Pedidos" },
  "kreatek-holding": { slug: "kreatek-holding", label: "Kreatek Holding", category: "Holding & Acciones" }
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

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Método no permitido." });
  }

  const body = parseBody(req);
  const action = cleanStr(body.action || "submit", 30);

  // ==========================================================================
  // PUBLIC INTAKE ENDPOINT: Encrypts and queues form submission from any site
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
      if (queueObj.queue.length > 500) {
        queueObj.queue = queueObj.queue.slice(-500);
      }

      await kvPut(CRYPTO_CONFIG.intakeId, JSON.stringify(queueObj));
      return res.status(200).json({ ok: true, id: lead.id });
    } catch (err) {
      return res.status(500).json({ ok: false, error: "Error al registrar formulario." });
    }
  }

  // ==========================================================================
  // PROTECTED ADMIN ENDPOINTS: Require valid passcode ("199521")
  // ==========================================================================
  const clientIp = cleanStr((req.headers["x-forwarded-for"] || "").split(",")[0] || req.socket?.remoteAddress || "unknown", 80);
  if (!checkRateLimit(clientIp)) {
    return res.status(429).json({ ok: false, error: "Demasiados intentos fallidos. Espera 10 minutos." });
  }

  const passcode = cleanStr(req.headers["x-admin-key"] || body.passcode || "", 64);
  const ctx = unlockAdminContext(passcode);
  if (!ctx) {
    recordFail(clientIp);
    return res.status(401).json({ ok: false, error: "Clave de seguridad incorrecta." });
  }

  try {
    const vault = await loadVault(ctx);
    let vaultDirty = false;

    // Drain & decrypt any pending submissions from public intake queue
    let intakeRaw = "";
    try { intakeRaw = await kvGet(CRYPTO_CONFIG.intakeId); } catch (_) {}
    if (intakeRaw && intakeRaw.trim()) {
      try {
        const parsedIntake = JSON.parse(intakeRaw);
        if (parsedIntake && Array.isArray(parsedIntake.queue) && parsedIntake.queue.length > 0) {
          const existingIds = new Set(vault.leads.map((l) => l.id));
          const mergedIds = new Set();
          // Sort incoming chronologically before assigning sequential folio
          const openedBatch = [];
          for (const env of parsedIntake.queue) {
            try {
              const opened = openSealedLead(env, ctx.privateKeyPem);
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
            vaultDirty = true;
          }

          // Clear only merged items from intake queue to avoid race loss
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
    }

    if (action === "update") {
      const targetId = cleanStr(body.id, 80);
      const item = vault.leads.find((l) => l.id === targetId);
      if (!item) return res.status(404).json({ ok: false, error: "Registro no encontrado." });

      const validStatuses = ["nuevo", "contactado", "proceso", "cerrado", "archivado"];
      if (body.status && validStatuses.includes(body.status)) {
        item.status = body.status;
      }
      if (typeof body.starred === "boolean") {
        item.starred = body.starred;
      }
      if (typeof body.notes === "string") {
        item.notes = cleanStr(body.notes, 2000);
      }
      item.updatedAt = new Date().toISOString();
      vaultDirty = true;
    } else if (action === "delete") {
      const targetId = cleanStr(body.id, 80);
      const before = vault.leads.length;
      vault.leads = vault.leads.filter((l) => l.id !== targetId);
      if (vault.leads.length === 0) vault.seqCounter = 0;
      if (vault.leads.length !== before) vaultDirty = true;
    } else if (action !== "list") {
      return res.status(400).json({ ok: false, error: "Acción desconocida." });
    }

    if (vaultDirty) {
      await saveVault(ctx, vault);
    }

    return res.status(200).json({
      ok: true,
      total: vault.leads.length,
      leads: vault.leads
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Error procesando la bóveda de formularios." });
  }
};
