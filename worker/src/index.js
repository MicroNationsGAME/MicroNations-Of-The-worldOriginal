const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const PASSWORD_ITERATIONS = 210000;
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const OFFICE_TERM_DAYS = 30;
const DAILY_REWARD = 1000000;
const EARTH_RADIUS_METERS = 6371008.8;
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const GOVERNMENTS = new Set(["absolute", "semi_constitutional", "parliamentary", "presidential", "direct"]);
const BUILDING_COSTS = Object.freeze({ factory: 5000000, laboratory: 7000000, barracks: 6000000, fortification: 4000000 });

class HttpError extends Error {
  constructor(status, code, message = code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}

function fail(status, code, message = code) {
  throw new HttpError(status, code, message);
}

function safeEqual(left, right) {
  const a = new TextEncoder().encode(String(left));
  const b = new TextEncoder().encode(String(right));
  let difference = a.length ^ b.length;
  const size = Math.max(a.length, b.length);
  for (let index = 0; index < size; index += 1) difference |= (a[index] || 0) ^ (b[index] || 0);
  return difference === 0;
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function fromBase64Url(value) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function derivePassword(password, salt, iterations = PASSWORD_ITERATIONS) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt: fromBase64Url(salt),
    iterations
  }, key, 256);
  return base64Url(new Uint8Array(bits));
}

function randomToken(size = 32) {
  return base64Url(crypto.getRandomValues(new Uint8Array(size)));
}

function normalizedName(name) {
  return name.trim().normalize("NFKC").toLocaleLowerCase("en-US");
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  const allowed = origin !== null && (
    origin === "https://micronationsgame.github.io" ||
    (typeof env.ALLOWED_ORIGIN === "string" && origin === env.ALLOWED_ORIGIN)
  );
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Admin-Token",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
  if (allowed) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

async function readJson(request, maxBytes = MAX_BODY_BYTES) {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > maxBytes) fail(413, "body_too_large");
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) fail(413, "body_too_large");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    fail(400, "invalid_json");
  }
}

function requireString(value, key, min, max) {
  if (typeof value !== "string") fail(400, `invalid_${key}`);
  const clean = value.trim();
  if (clean.length < min || clean.length > max) fail(400, `invalid_${key}`);
  return clean;
}

function requireId(value, key = "id") {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) fail(400, `invalid_${key}`);
  return parsed;
}

function parseJson(value, fallback = null) {
  try { return JSON.parse(value); } catch { return fallback; }
}

async function rateLimit(env, request, name) {
  const address = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = base64Url(await digest(`${address}:${name}`));
  const result = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM auth_attempts WHERE address_hash = ? AND normalized_name = ? AND created_at >= datetime('now', '-15 minutes')"
  ).bind(key, name).first();
  if (Number(result?.count || 0) >= 12) fail(429, "too_many_attempts");
  await env.DB.prepare("INSERT INTO auth_attempts (address_hash, normalized_name) VALUES (?, ?)")
    .bind(key, name).run();
}

async function createSession(env, userId) {
  const token = randomToken();
  const tokenHash = base64Url(await digest(token));
  await env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', ?))"
  ).bind(tokenHash, userId, `+${SESSION_TTL_SECONDS} seconds`).run();
  return token;
}

async function authenticate(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (token.length < 32 || token.length > 200) fail(401, "authentication_required");
  const tokenHash = base64Url(await digest(token));
  const user = await env.DB.prepare(
    `SELECT u.id, u.preferred_name, u.active_server_id, s.code AS server_code
     FROM sessions se JOIN users u ON u.id = se.user_id
     LEFT JOIN servers s ON s.id = u.active_server_id
     WHERE se.token_hash = ? AND se.expires_at > datetime('now')`
  ).bind(tokenHash).first();
  if (!user) fail(401, "session_expired");
  return { ...user, tokenHash };
}

async function recordAudit(env, user, action, nationId = null, details = {}) {
  await env.DB.prepare(
    "INSERT INTO audit_log (server_id, actor_user_id, nation_id, action, details_json) VALUES (?, ?, ?, ?, ?)"
  ).bind(user.active_server_id, user.id, nationId, action, JSON.stringify(details)).run();
}

async function allocateServer(env, userId) {
  const cap = Math.min(5000, Math.max(1, Number(env.MAX_SERVER_PLAYERS) || 500));
  for (let attempt = 0; attempt < 5; attempt += 1) {
    let server = await env.DB.prepare(
      "SELECT id, code FROM servers WHERE status = 'OPEN' AND player_count < max_jogadores ORDER BY id LIMIT 1"
    ).first();
    if (!server) {
      await env.DB.prepare(
        `INSERT OR IGNORE INTO servers (code, max_jogadores)
         SELECT printf('#MW-%03d', COALESCE(MAX(id), 0) + 1), ?
         FROM servers
         WHERE NOT EXISTS (SELECT 1 FROM servers WHERE status = 'OPEN' AND player_count < max_jogadores)`
      ).bind(cap).run();
      server = await env.DB.prepare(
        "SELECT id, code FROM servers WHERE status = 'OPEN' AND player_count < max_jogadores ORDER BY id LIMIT 1"
      ).first();
    }
    if (!server) continue;

    const results = await env.DB.batch([
      env.DB.prepare(
        `UPDATE servers
         SET player_count = player_count + 1,
             status = CASE WHEN player_count + 1 >= max_jogadores THEN 'FULL' ELSE 'OPEN' END
         WHERE id = ? AND status = 'OPEN' AND player_count < max_jogadores`
      ).bind(server.id),
      env.DB.prepare("INSERT OR IGNORE INTO server_memberships (server_id, user_id) SELECT ?, ? WHERE changes() = 1")
        .bind(server.id, userId),
      env.DB.prepare("UPDATE users SET active_server_id = ? WHERE id = ? AND EXISTS (SELECT 1 FROM server_memberships WHERE server_id = ? AND user_id = ?)")
        .bind(server.id, userId, server.id, userId)
    ]);
    if (Number(results[0]?.meta?.changes || 0) === 1) return server;
    await env.DB.prepare(
      "UPDATE servers SET status = 'FULL' WHERE id = ? AND player_count >= max_jogadores"
    ).bind(server.id).run();
  }
  fail(503, "server_capacity_unavailable");
}

async function joinServer(env, user, { serverId, inviteCode }) {
  let server = inviteCode
    ? await env.DB.prepare(
      "SELECT id, code, status, player_count, max_jogadores, server_type FROM servers WHERE invite_token_hash = ?"
    ).bind(base64Url(await digest(inviteCode))).first()
    : await env.DB.prepare(
      "SELECT id, code, status, player_count, max_jogadores, server_type FROM servers WHERE id = ?"
    ).bind(serverId).first();
  if (!server) fail(404, "server_not_found");
  if (server.server_type !== "public" && !inviteCode) {
    const authorized = await env.DB.prepare(
      "SELECT 1 FROM server_memberships WHERE server_id = ? AND user_id = ?"
    ).bind(server.id, user.id).first();
    if (!authorized) fail(403, "server_invite_required");
  }
  const alreadyJoined = await env.DB.prepare(
    "SELECT 1 AS joined FROM server_memberships WHERE server_id = ? AND user_id = ?"
  ).bind(server.id, user.id).first();
  if (!alreadyJoined) {
    if (server.status === "FULL" || server.player_count >= server.max_jogadores) {
      await env.DB.prepare("UPDATE servers SET status = 'FULL' WHERE id = ?").bind(server.id).run();
      if (server.server_type !== "public") fail(409, "server_full");
      server = await allocateServer(env, user.id);
    } else {
      const results = await env.DB.batch([
        env.DB.prepare(
          `UPDATE servers SET player_count = player_count + 1,
             status = CASE WHEN player_count + 1 >= max_jogadores THEN 'FULL' ELSE 'OPEN' END
           WHERE id = ? AND status = 'OPEN' AND player_count < max_jogadores`
        ).bind(server.id),
        env.DB.prepare("INSERT INTO server_memberships (server_id, user_id) SELECT ?, ? WHERE changes() = 1")
          .bind(server.id, user.id),
        env.DB.prepare("UPDATE users SET active_server_id = ? WHERE id = ? AND EXISTS (SELECT 1 FROM server_memberships WHERE server_id = ? AND user_id = ?)")
          .bind(server.id, user.id, server.id, user.id)
      ]);
      if (Number(results[0]?.meta?.changes || 0) !== 1) {
        await env.DB.prepare("UPDATE servers SET status = 'FULL' WHERE id = ? AND player_count >= max_jogadores").bind(server.id).run();
        if (server.server_type !== "public") fail(409, "server_full");
        server = await allocateServer(env, user.id);
      }
    }
  } else {
    await env.DB.prepare("UPDATE users SET active_server_id = ? WHERE id = ?").bind(server.id, user.id).run();
  }
  const active = await env.DB.prepare("SELECT id, code, name, server_type, status, player_count, max_jogadores FROM servers WHERE id = ?")
    .bind(server.id).first();
  return active;
}

async function currentNation(env, user, nationId) {
  const nation = await env.DB.prepare(
    `SELECT n.*,
       CASE
         WHEN m.role IN ('prime_minister', 'president')
           AND NOT EXISTS (
             SELECT 1 FROM office_terms ot WHERE ot.nation_id = n.id
               AND ot.office = m.role AND ot.holder_user_id = m.user_id
               AND datetime(ot.ends_at) > datetime('now')
           )
         THEN 'citizen'
         ELSE m.role
       END AS role,
       m.status AS membership_status
     FROM nations n JOIN memberships m ON m.nation_id = n.id
     WHERE n.id = ? AND m.user_id = ? AND m.status = 'active'`
  ).bind(nationId, user.id).first();
  if (!nation || nation.server_id !== user.active_server_id) fail(403, "nation_membership_required");
  return nation;
}

function policies(nation) {
  const owner = nation.role === "governor" || nation.role === "president";
  const pm = nation.role === "prime_minister";
  if (nation.government === "absolute") {
    return { pode_gastar_tesouro: owner, pode_mover_tropas: owner, pode_declarar_guerra: owner, pode_aceitar_cidadaos: owner, pode_dissolver_parlamento: owner };
  }
  if (nation.government === "semi_constitutional") {
    return { pode_gastar_tesouro: pm, pode_mover_tropas: owner, pode_declarar_guerra: owner, pode_aceitar_cidadaos: owner, pode_dissolver_parlamento: owner };
  }
  if (nation.government === "parliamentary") {
    return { pode_gastar_tesouro: pm, pode_mover_tropas: pm, pode_declarar_guerra: pm, pode_aceitar_cidadaos: pm, pode_dissolver_parlamento: false };
  }
  if (nation.government === "presidential") {
    return { pode_gastar_tesouro: nation.role === "president", pode_mover_tropas: nation.role === "president", pode_declarar_guerra: nation.role === "president", pode_aceitar_cidadaos: owner, pode_dissolver_parlamento: false };
  }
  return { pode_gastar_tesouro: false, pode_mover_tropas: owner, pode_declarar_guerra: false, pode_aceitar_cidadaos: owner, pode_dissolver_parlamento: false };
}

function assertPolicy(nation, capability) {
  if (!policies(nation)[capability]) fail(403, "permission_denied");
}

async function warCommander(env, nationId, government) {
  const role = government === "parliamentary" ? "prime_minister"
    : government === "presidential" ? "president" : "governor";
  const commander = role === "governor"
    ? await env.DB.prepare(
      "SELECT user_id FROM memberships WHERE nation_id = ? AND role = 'governor' AND status = 'active' ORDER BY user_id LIMIT 1"
    ).bind(nationId).first()
    : await env.DB.prepare(
      "SELECT holder_user_id AS user_id FROM office_terms WHERE nation_id = ? AND office = ? AND datetime(ends_at) > datetime('now')"
    ).bind(nationId, role).first();
  if (!commander) fail(409, "war_commander_not_elected");
  return commander.user_id;
}

async function militaryPower(env, nationId) {
  const result = await env.DB.prepare(
    "SELECT COALESCE(SUM(attack + defense), 0) AS power FROM divisions WHERE nation_id = ? AND active = 1"
  ).bind(nationId).first();
  return Number(result.power || 0);
}

async function assertBalancedWar(env, attackerId, defenderId) {
  const [attackPower, defensePower] = await Promise.all([
    militaryPower(env, attackerId), militaryPower(env, defenderId)
  ]);
  if (Math.max(attackPower, defensePower) > Math.max(1, Math.min(attackPower, defensePower)) * 3 && Math.max(attackPower, defensePower) > 10) {
    fail(403, "military_imbalance");
  }
}

async function getPlayerNation(env, user) {
  return env.DB.prepare(
    `SELECT n.*,
       CASE
         WHEN m.role IN ('prime_minister', 'president')
           AND NOT EXISTS (
             SELECT 1 FROM office_terms ot WHERE ot.nation_id = n.id
               AND ot.office = m.role AND ot.holder_user_id = m.user_id
               AND datetime(ot.ends_at) > datetime('now')
           )
         THEN 'citizen'
         ELSE m.role
       END AS role
     FROM nations n
     JOIN memberships m ON m.nation_id = n.id AND m.status = 'active'
     WHERE m.user_id = ? AND n.server_id = ? ORDER BY n.id LIMIT 1`
  ).bind(user.id, user.active_server_id).first();
}

function ringArea(ring) {
  let sum = 0;
  for (let index = 0; index < ring.length; index += 1) {
    const current = ring[index];
    const next = ring[(index + 1) % ring.length];
    let deltaLng = (next[0] - current[0]) * Math.PI / 180;
    if (deltaLng > Math.PI) deltaLng -= 2 * Math.PI;
    if (deltaLng < -Math.PI) deltaLng += 2 * Math.PI;
    sum += deltaLng * (2 + Math.sin(current[1] * Math.PI / 180) + Math.sin(next[1] * Math.PI / 180));
  }
  return Math.abs(sum * EARTH_RADIUS_METERS * EARTH_RADIUS_METERS / 2);
}

function polygonAreaMeters(geometry) {
  if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) fail(400, "invalid_polygon");
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let area = 0;
  for (const polygon of polygons) {
    if (!Array.isArray(polygon) || !polygon.length) fail(400, "invalid_polygon");
    polygon.forEach((ring, index) => {
      if (!Array.isArray(ring) || ring.length < 4) fail(400, "invalid_polygon");
      for (const point of ring) {
        if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) ||
            point[0] < -180 || point[0] > 180 || point[1] < -90 || point[1] > 90) fail(400, "invalid_coordinates");
      }
      area += (index === 0 ? 1 : -1) * ringArea(ring);
    });
  }
  return Math.max(0, area);
}

function collectVertices(geometry, output = []) {
  const coordinates = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const polygon of coordinates) for (const ring of polygon) for (const point of ring) output.push(point);
  return output;
}

function haversineMeters(a, b) {
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(b[1] - a[1]);
  const dLon = radians(b[0] - a[0]);
  const term = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a[1])) * Math.cos(radians(b[1])) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

function polygonsTouch(a, b) {
  const verticesA = collectVertices(a).slice(0, 1000);
  const verticesB = collectVertices(b).slice(0, 1000);
  for (const pointA of verticesA) for (const pointB of verticesB) {
    if (haversineMeters(pointA, pointB) <= 150) return true;
  }
  return false;
}

function validateProvinceFeature(feature) {
  if (!feature || feature.type !== "Feature" || !feature.properties ||
      typeof feature.properties.code !== "string" || feature.properties.code.length > 120 ||
      typeof feature.properties.name !== "string" || feature.properties.name.length > 160 ||
      feature.properties.is_land !== true) fail(400, "invalid_land_province");
  const areaKm2 = polygonAreaMeters(feature.geometry) / 1000000;
  if (!Number.isFinite(areaKm2) || areaKm2 <= 0) fail(400, "invalid_province_area");
  return { code: feature.properties.code.trim(), name: feature.properties.name.trim(), geometry: feature.geometry, areaKm2 };
}

function mergeSmallProvinces(provinces) {
  const keep = provinces.map((province) => ({ ...province, mergedFrom: [] }));
  const small = keep.filter((province) => province.areaKm2 < 8);
  for (const province of small) {
    const candidates = keep.filter((candidate) =>
      candidate.code !== province.code &&
      candidate.areaKm2 >= 8 &&
      polygonsTouch(province.geometry, candidate.geometry)
    ).sort((a, b) => b.areaKm2 - a.areaKm2);
    const target = candidates[0];
    if (!target) continue;
    const targetParts = target.geometry.type === "Polygon" ? [target.geometry.coordinates] : target.geometry.coordinates;
    const provinceParts = province.geometry.type === "Polygon" ? [province.geometry.coordinates] : province.geometry.coordinates;
    target.geometry = { type: "MultiPolygon", coordinates: targetParts.concat(provinceParts) };
    target.areaKm2 += province.areaKm2;
    target.mergedFrom.push(province.code);
    keep.splice(keep.indexOf(province), 1);
  }
  return keep;
}

async function importProvinces(request, env, user) {
  if (!env.ADMIN_TOKEN || !safeEqual(request.headers.get("X-Admin-Token") || "", env.ADMIN_TOKEN)) fail(403, "admin_required");
  const body = await readJson(request);
  const serverCode = requireString(body.serverCode, "server_code", 6, 24);
  if (!Array.isArray(body.features) || body.features.length > 1000) fail(400, "invalid_features");
  const server = await env.DB.prepare("SELECT id FROM servers WHERE code = ?").bind(serverCode).first();
  if (!server) fail(404, "server_not_found");
  const landFeatures = body.features.filter((feature) => feature?.properties?.is_land === true);
  const validated = landFeatures.map(validateProvinceFeature);
  const merged = mergeSmallProvinces(validated);
  const codes = merged.map((province) => province.code);
  if (codes.length) {
    const { results: occupied } = await env.DB.prepare(
      "SELECT external_code FROM provinces WHERE server_id = ? AND nation_id IS NOT NULL"
    ).bind(server.id).all();
    const claimedCodes = new Set(occupied.map((row) => row.external_code));
    if (codes.some((code) => claimedCodes.has(code))) fail(409, "claimed_provinces_are_immutable");
  }
  for (const province of merged) {
    await env.DB.prepare(
      `INSERT INTO provinces (server_id, external_code, name, geometry_json, area_km2, merged_from, nation_id)
       VALUES (?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(server_id, external_code) DO UPDATE SET
         name = excluded.name, geometry_json = excluded.geometry_json, area_km2 = excluded.area_km2,
         merged_from = excluded.merged_from`
    ).bind(server.id, province.code, province.name, JSON.stringify(province.geometry), province.areaKm2,
      JSON.stringify(province.mergedFrom)).run();
  }
  await recordAudit(env, user, "province_dataset_import", null, { serverCode, count: merged.length });
  return json({ imported: merged.length, mergedSmallProvinces: validated.length - merged.length });
}

function sanitizeSvg(svg) {
  if (typeof svg !== "string" || svg.length > 12000 || !/<svg(?:\s|>)/i.test(svg) || !/<\/svg\s*>/i.test(svg)) {
    fail(400, "invalid_svg");
  }
  if (/<\s*(script|foreignObject|iframe|image|use|style|animate|set)\b|\bon[a-z]+\s*=|(?:href|src)\s*=|url\s*\(|javascript:|data:/i.test(svg)) {
    fail(400, "unsafe_svg");
  }
  const stripped = svg.replace(/<!--[\s\S]*?-->/g, "").replace(/<\/?(?:svg|rect|circle|ellipse|line|polygon|path|g|title)\b[^>]*>/gi, "");
  if (/[<>]/.test(stripped)) fail(400, "unsupported_svg_element");
  const tags = svg.match(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi) || [];
  if (tags.some((tag) => !/^<\/?(svg|rect|circle|ellipse|line|polygon|path|g|title)\b/i.test(tag))) fail(400, "unsupported_svg_element");
  return svg;
}

async function judgeCasusBelli(env, reason, attacker, defender) {
  if (!env.GEMINI_API_KEY) fail(503, "judge_not_configured");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL || "gemini-2.5-flash")}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: "You are a neutral game moderator. Assess whether the supplied diplomatic justification describes a specific, plausible casus belli in this fictional multiplayer strategy game. Reject empty, incoherent, purely opportunistic, hateful, or real-world targeted requests. Return only JSON: {\"approved\":boolean,\"reason\":\"short explanation\"}. Do not decide based on player identity." }]
      },
      contents: [{ role: "user", parts: [{ text: JSON.stringify({ attacker: attacker.name, defender: defender.name, justification: reason }) }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json", maxOutputTokens: 200 }
    })
  });
  if (!response.ok) fail(503, "judge_unavailable");
  const payload = await response.json();
  const answer = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("");
  const decision = parseJson(answer);
  if (!decision || typeof decision.approved !== "boolean" || typeof decision.reason !== "string") fail(503, "judge_invalid_response");
  return decision;
}

async function serverList(env, user) {
  const { results } = await env.DB.prepare(
    `SELECT s.id, s.code, s.name, s.server_type, s.status, s.player_count, s.max_jogadores,
       EXISTS(SELECT 1 FROM server_memberships sm WHERE sm.server_id = s.id AND sm.user_id = ?) AS joined
     FROM servers s
     WHERE s.server_type = 'public' OR EXISTS(
       SELECT 1 FROM server_memberships sm WHERE sm.server_id = s.id AND sm.user_id = ?
     )
     ORDER BY s.id DESC LIMIT 50`
  ).bind(user.id, user.id).all();
  return results;
}

async function bootstrap(env, user) {
  const nation = await getPlayerNation(env, user);
  if (!nation) return { user, nation: null, policies: null };
  const provinces = await env.DB.prepare("SELECT COUNT(*) AS count FROM provinces WHERE nation_id = ?")
    .bind(nation.id).first();
  const { role, ...publicNation } = nation;
  publicNation.province_count = Number(provinces.count);
  const membership = await env.DB.prepare(
    "SELECT role, status FROM memberships WHERE nation_id = ? AND user_id = ?"
  ).bind(nation.id, user.id).first();
  return { user, nation: publicNation, membership, policies: policies(nation) };
}

async function activeMember(env, nationId, userId) {
  const membership = await env.DB.prepare(
    "SELECT role, status FROM memberships WHERE nation_id = ? AND user_id = ? AND status = 'active'"
  ).bind(nationId, userId).first();
  if (!membership) fail(403, "active_citizenship_required");
  return membership;
}

async function handleApi(request, env, url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (path === "/api/health" && method === "GET") {
    await env.DB.prepare("SELECT 1 AS ok").first();
    return json({ ok: true, service: "micronations-api" });
  }

  if (path === "/api/auth/register" && method === "POST") {
    const body = await readJson(request, 4096);
    const name = requireString(body.name, "name", 3, 24);
    if (typeof body.password !== "string" || body.password.length < 10 || body.password.length > 128) fail(400, "invalid_password");
    const password = body.password;
    const normalized = normalizedName(name);
    if (!/^[\p{L}\p{N} _.-]+$/u.test(name)) fail(400, "invalid_name");
    await rateLimit(env, request, normalized);
    const existing = await env.DB.prepare("SELECT id FROM users WHERE normalized_name = ?").bind(normalized).first();
    if (existing) fail(409, "name_taken");
    const salt = randomToken(16);
    const passwordHash = await derivePassword(password, salt);
    let user;
    try {
      user = await env.DB.prepare(
        "INSERT INTO users (preferred_name, normalized_name, password_salt, password_hash, password_iterations) VALUES (?, ?, ?, ?, ?) RETURNING id, preferred_name, active_server_id"
      ).bind(name, normalized, salt, passwordHash, PASSWORD_ITERATIONS).first();
    } catch (error) {
      if (String(error.message).includes("UNIQUE constraint failed: users.normalized_name")) fail(409, "name_taken");
      throw error;
    }
    const server = await allocateServer(env, user.id);
    const sessionToken = await createSession(env, user.id);
    return json({ token: sessionToken, user: { ...user, active_server_id: server.id }, server }, 201);
  }

  if (path === "/api/auth/login" && method === "POST") {
    const body = await readJson(request, 4096);
    const name = requireString(body.name, "name", 3, 24);
    if (typeof body.password !== "string" || body.password.length < 1 || body.password.length > 128) fail(400, "invalid_password");
    const password = body.password;
    const normalized = normalizedName(name);
    await rateLimit(env, request, normalized);
    const user = await env.DB.prepare(
      "SELECT id, preferred_name, password_salt, password_hash, password_iterations, active_server_id FROM users WHERE normalized_name = ?"
    ).bind(normalized).first();
    const salt = user?.password_salt || randomToken(16);
    const derived = await derivePassword(password, salt, Number(user?.password_iterations || PASSWORD_ITERATIONS));
    if (!user || !safeEqual(derived, user.password_hash)) fail(401, "invalid_credentials");
    await env.DB.prepare("DELETE FROM auth_attempts WHERE address_hash = ? AND normalized_name = ?")
      .bind(base64Url(await digest(`${request.headers.get("CF-Connecting-IP") || "unknown"}:${normalized}`)), normalized).run();
    const sessionToken = await createSession(env, user.id);
    return json({ token: sessionToken, user: { id: user.id, preferred_name: user.preferred_name, active_server_id: user.active_server_id } });
  }

  const publicFlag = path.match(/^\/api\/flags\/(\d+)\/(\d+)\/([A-Za-z0-9_-]{16,40})$/);
  if (publicFlag && method === "GET") {
    const flag = await env.DB.prepare(
      "SELECT content_type, image_data FROM nation_flags WHERE server_id = ? AND nation_id = ? AND token = ?"
    ).bind(Number(publicFlag[1]), Number(publicFlag[2]), publicFlag[3]).first();
    if (!flag) fail(404, "flag_not_found");
    const bytes = flag.image_data instanceof Uint8Array ? flag.image_data : new Uint8Array(flag.image_data);
    return new Response(bytes, {
      headers: {
        "Content-Type": flag.content_type,
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }

  if (path === "/api/auth/logout" && method === "POST") {
    const user = await authenticate(request, env);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(user.tokenHash).run();
    return json({ ok: true });
  }

  const user = await authenticate(request, env);
  if (path === "/api/admin/provinces/import" && method === "POST") {
    return importProvinces(request, env, user);
  }
  if (path === "/api/servers" && method === "GET") return json({ servers: await serverList(env, user) });
  if (path === "/api/servers" && method === "POST") {
    const body = await readJson(request, 4096);
    const name = requireString(body.name, "server_name", 3, 48);
    const serverType = body.type;
    if (!["private", "test"].includes(serverType)) fail(400, "invalid_server_type");
    const requestedCapacity = body.maxPlayers === undefined ? 50 : Number(body.maxPlayers);
    if (!Number.isSafeInteger(requestedCapacity) || requestedCapacity < 2 || requestedCapacity > 500) {
      fail(400, "invalid_player_limit");
    }
    const owned = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM servers WHERE owner_user_id = ? AND server_type IN ('private', 'test')"
    ).bind(user.id).first();
    if (Number(owned.count) >= 5) fail(429, "server_creation_limit");
    const maxPlayers = requestedCapacity;
    const inviteCode = randomToken(12).toUpperCase();
    const code = `#${serverType === "test" ? "TEST" : "PRIVATE"}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const server = await env.DB.prepare(
      `INSERT INTO servers (code, name, server_type, owner_user_id, invite_token_hash, max_jogadores, player_count)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       RETURNING id, code, name, server_type, status, player_count, max_jogadores`
    ).bind(code, name, serverType, user.id, base64Url(await digest(inviteCode)), maxPlayers).first();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO server_memberships (server_id, user_id) VALUES (?, ?)").bind(server.id, user.id),
      env.DB.prepare("UPDATE users SET active_server_id = ? WHERE id = ?").bind(server.id, user.id),
      env.DB.prepare(
        "INSERT INTO audit_log (server_id, actor_user_id, action, details_json) VALUES (?, ?, 'server_created', ?)"
      ).bind(server.id, user.id, JSON.stringify({ type: serverType, name, maxPlayers }))
    ]);
    return json({ server, inviteCode }, 201);
  }
  if (path === "/api/servers/join" && method === "POST") {
    const body = await readJson(request, 4096);
    const serverId = body.serverId === undefined ? undefined : requireId(body.serverId, "server_id");
    const inviteCode = body.inviteCode === undefined ? "" : requireString(body.inviteCode, "invite_code", 16, 64).toUpperCase();
    if (!serverId && !inviteCode) fail(400, "server_id_or_invite_required");
    if (serverId && inviteCode) fail(400, "invalid_server_join");
    const server = await joinServer(env, user, { serverId, inviteCode });
    return json({ server });
  }
  if (path === "/api/bootstrap" && method === "GET") return json(await bootstrap(env, user));

  if (path === "/api/provinces" && method === "GET") {
    const bounds = url.searchParams.get("bbox")?.split(",").map(Number);
    const clauses = ["server_id = ?"];
    const values = [user.active_server_id];
    if (bounds?.length === 4 && bounds.every(Number.isFinite)) {
      const [west, south, east, north] = bounds;
      const { results } = await env.DB.prepare(
        "SELECT id, external_code, name, geometry_json, area_km2, nation_id, merged_from FROM provinces WHERE server_id = ? ORDER BY id LIMIT 5000"
      ).bind(user.active_server_id).all();
      return json({ features: results.filter((row) => {
        const geometry = parseJson(row.geometry_json);
        const all = geometry ? collectVertices(geometry) : [];
        if (!all.length) return false;
        let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
        for (const [lng, lat] of all) {
          minLng = Math.min(minLng, lng);
          maxLng = Math.max(maxLng, lng);
          minLat = Math.min(minLat, lat);
          maxLat = Math.max(maxLat, lat);
        }
        return maxLng >= west && minLng <= east && maxLat >= south && minLat <= north;
      }).map(provinceFeature) });
    }
    const { results } = await env.DB.prepare(
      `SELECT id, external_code, name, geometry_json, area_km2, nation_id, merged_from
       FROM provinces WHERE ${clauses.join(" AND ")} ORDER BY id LIMIT 5000`
    ).bind(...values).all();
    return json({ features: results.map(provinceFeature) });
  }

  if (path === "/api/provinces/search" && method === "GET") {
    const query = url.searchParams.get("q")?.trim();
    if (!query || query.length < 2 || query.length > 80) fail(400, "invalid_search_query");
    const escaped = query.replace(/[\\%_]/g, "\\$&");
    const { results } = await env.DB.prepare(
      `SELECT id, external_code, name, geometry_json, area_km2, nation_id, merged_from
       FROM provinces
       WHERE server_id = ? AND (name LIKE ? ESCAPE '\\' COLLATE NOCASE OR external_code LIKE ? ESCAPE '\\' COLLATE NOCASE)
       ORDER BY name LIMIT 50`
    ).bind(user.active_server_id, `%${escaped}%`, `%${escaped}%`).all();
    return json({ features: results.map(provinceFeature) });
  }

  if (path === "/api/nations" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT n.id, n.name, n.government, n.treasury, n.research_points, n.territory_area_km2, n.flag_svg, n.flag_url,
         (SELECT COUNT(*) FROM memberships m WHERE m.nation_id = n.id AND m.status = 'active') AS citizens,
         (SELECT m.status FROM memberships m WHERE m.nation_id = n.id AND m.user_id = ?) AS membership_status
       FROM nations n WHERE n.server_id = ? ORDER BY n.id LIMIT 1000`
    ).bind(user.id, user.active_server_id).all();
    return json({ nations: results });
  }

  if (path === "/api/nations" && method === "POST") {
    const body = await readJson(request, 4096);
    const name = requireString(body.name, "name", 2, 48);
    const serverId = user.active_server_id;
    const nation = await env.DB.prepare(
      "INSERT INTO nations (server_id, owner_user_id, name) VALUES (?, ?, ?) RETURNING id, server_id, owner_user_id, name, government, treasury, research_points, territory_area_km2, territory_limit_km2, flag_svg, flag_url"
    ).bind(serverId, user.id, name).first();
    await env.DB.prepare("INSERT INTO memberships (nation_id, user_id, role, status) VALUES (?, ?, 'governor', 'active')")
      .bind(nation.id, user.id).run();
    await recordAudit(env, user, "nation_founded", nation.id, { name });
    return json({ nation }, 201);
  }

  if (path === "/api/divisions" && method === "POST") {
    const body = await readJson(request, 4096);
    const provinceId = requireId(body.provinceId, "province_id");
    const name = requireString(body.name || "Division", "division_name", 2, 48);
    const province = await env.DB.prepare("SELECT id, nation_id FROM provinces WHERE id = ? AND server_id = ?")
      .bind(provinceId, user.active_server_id).first();
    if (!province?.nation_id) fail(409, "province_not_owned");
    const nation = await currentNation(env, user, province.nation_id);
    assertPolicy(nation, "pode_mover_tropas");
    const barracks = await env.DB.prepare(
      "SELECT 1 FROM buildings WHERE nation_id = ? AND province_id = ? AND kind = 'barracks' LIMIT 1"
    ).bind(nation.id, provinceId).first();
    if (!barracks) fail(409, "barracks_required");
    const researched = async (code) => env.DB.prepare(
      "SELECT 1 FROM nation_technologies nt JOIN technologies t ON t.id = nt.technology_id WHERE nt.nation_id = ? AND t.code = ?"
    ).bind(nation.id, code).first();
    const [medicine, logistics, fortification] = await Promise.all([
      researched("advanced_medicine"), researched("logistics"), researched("fortification")
    ]);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO treasury_ledger (nation_id, actor_user_id, amount, reason, reference) VALUES (?, ?, -2000000, 'division_recruitment', ?)")
        .bind(nation.id, user.id, `division:${crypto.randomUUID()}`),
      env.DB.prepare(
        "INSERT INTO divisions (nation_id, province_id, owner_user_id, name, hp, max_hp, attack, defense) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(nation.id, provinceId, user.id, name, medicine ? 120 : 100, medicine ? 120 : 100,
        logistics ? 15 : 10, fortification ? 15 : 10)
    ]);
    return json({ recruited: true }, 201);
  }

  if (path === "/api/divisions" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT d.id, d.name, d.province_id AS provinceId, d.hp, d.max_hp AS maxHp,
         d.attack, d.defense, d.active, p.name AS provinceName, p.geometry_json,
         n.id AS nationId, n.name AS nationName, n.flag_svg, n.flag_url
       FROM divisions d JOIN provinces p ON p.id = d.province_id
       JOIN nations n ON n.id = d.nation_id
       WHERE n.server_id = ? ORDER BY d.id`
    ).bind(user.active_server_id).all();
    return json({ divisions: results.map(({ geometry_json, ...division }) => ({
      ...division,
      geometry: parseJson(geometry_json),
      hpPercent: Math.round(Number(division.hp) / Math.max(1, Number(division.maxHp)) * 100)
    })) });
  }

  const claimMatch = path.match(/^\/api\/provinces\/(\d+)\/claim$/);
  if (claimMatch && method === "POST") {
    const body = await readJson(request, 4096);
    const nationId = requireId(body.nationId, "nation_id");
    const nation = await currentNation(env, user, nationId);
    const member = await activeMember(env, nationId, user.id);
    const mayClaim = nation.government === "direct"
      ? member.status === "active"
      : (nation.government === "parliamentary" ? member.role === "prime_minister"
        : nation.government === "presidential" ? member.role === "president"
          : member.role === "governor");
    if (!mayClaim) fail(403, "permission_denied");
    const provinceId = requireId(claimMatch[1], "province_id");
    const results = await env.DB.batch([
      env.DB.prepare(
        "UPDATE provinces SET nation_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND server_id = ? AND nation_id IS NULL"
      ).bind(nationId, provinceId, user.active_server_id)
    ]);
    if (Number(results[0]?.meta?.changes || 0) !== 1) fail(409, "province_already_claimed_or_missing");
    const updated = await env.DB.prepare(
      "SELECT territory_area_km2, territory_limit_km2 FROM nations WHERE id = ?"
    ).bind(nationId).first();
    await recordAudit(env, user, "province_claimed", nationId, { provinceId });
    return json({ provinceId, territoryAreaKm2: updated.territory_area_km2, territoryLimitKm2: updated.territory_limit_km2 });
  }

  const flagMatch = path.match(/^\/api\/nations\/(\d+)\/flag$/);
  if (flagMatch && method === "POST") {
    const nationId = requireId(flagMatch[1], "nation_id");
    const nation = await currentNation(env, user, nationId);
    assertPolicy(nation, "pode_gastar_tesouro");
    const body = await readJson(request, 2200000);
    let flagSvg = null;
    let flagUrl = null;
    let imageToken = null;
    let imageBytes = null;
    let imageContentType = null;
    if (typeof body.svg === "string" && body.svg.trim()) flagSvg = sanitizeSvg(body.svg.trim());
    else if (typeof body.imageData === "string") {
      const imageMatch = body.imageData.match(/^data:(image\/(?:png|jpeg|webp|svg\+xml));base64,([A-Za-z0-9+/=]+)$/);
      if (!imageMatch) fail(400, "invalid_flag_image");
      if (imageMatch[2].length > 1900000) fail(413, "flag_image_too_large");
      try {
        imageBytes = Uint8Array.from(atob(imageMatch[2]), (character) => character.charCodeAt(0));
      } catch {
        fail(400, "invalid_flag_image");
      }
      imageContentType = imageMatch[1].toLowerCase();
      if (imageContentType === "image/svg+xml") {
        flagSvg = sanitizeSvg(new TextDecoder().decode(imageBytes));
        imageBytes = null;
      } else if (imageBytes.byteLength > 1400000) {
        fail(413, "flag_image_too_large");
      } else {
        imageToken = randomToken(18);
        flagUrl = `${url.origin}/api/flags/${user.active_server_id}/${nationId}/${imageToken}`;
      }
    } else if (typeof body.url === "string" && body.url.trim()) {
      try {
        const parsed = new URL(body.url);
        if (parsed.protocol !== "https:" || parsed.username || parsed.password) fail(400, "invalid_flag_url");
        flagUrl = parsed.href;
      } catch {
        fail(400, "invalid_flag_url");
      }
    } else fail(400, "flag_required");
    const statements = [
      env.DB.prepare("DELETE FROM nation_flags WHERE nation_id = ?").bind(nationId)
    ];
    if (imageBytes && imageToken && imageContentType) {
      statements.push(env.DB.prepare(
        "INSERT INTO nation_flags (token, server_id, nation_id, content_type, image_data) VALUES (?, ?, ?, ?, ?)"
      ).bind(imageToken, user.active_server_id, nationId, imageContentType, imageBytes));
    }
    statements.push(env.DB.prepare("UPDATE nations SET flag_svg = ?, flag_url = ? WHERE id = ?")
      .bind(flagSvg, flagUrl, nationId));
    await env.DB.batch(statements);
    await recordAudit(env, user, "flag_updated", nationId);
    return json({ ok: true });
  }

  const memberMatch = path.match(/^\/api\/nations\/(\d+)\/citizenship$/);
  if (memberMatch && method === "POST") {
    const nationId = requireId(memberMatch[1], "nation_id");
    const nation = await env.DB.prepare("SELECT id, server_id FROM nations WHERE id = ?").bind(nationId).first();
    if (!nation || nation.server_id !== user.active_server_id) fail(404, "nation_not_found");
    const existing = await env.DB.prepare(
      "SELECT status FROM memberships WHERE nation_id = ? AND user_id = ?"
    ).bind(nationId, user.id).first();
    if (existing?.status === "active") fail(409, "already_a_citizen");
    if (existing?.status === "pending") fail(409, "citizenship_request_pending");
    await env.DB.prepare(
      `INSERT INTO memberships (nation_id, user_id, status) VALUES (?, ?, 'pending')
       ON CONFLICT(nation_id, user_id) DO UPDATE SET status = 'pending'
       WHERE memberships.status = 'rejected'`
    ).bind(nationId, user.id).run();
    return json({ ok: true, status: "pending" }, 201);
  }

  const membershipMatch = path.match(/^\/api\/nations\/(\d+)\/memberships$/);
  if (membershipMatch && method === "POST") {
    const nationId = requireId(membershipMatch[1], "nation_id");
    const body = await readJson(request, 4096);
    const targetUserId = requireId(body.userId, "user_id");
    const nation = await currentNation(env, user, nationId);
    assertPolicy(nation, "pode_aceitar_cidadaos");
    const status = body.accept === true ? "active" : "rejected";
    const result = await env.DB.prepare(
      "UPDATE memberships SET status = ? WHERE nation_id = ? AND user_id = ? AND status = 'pending'"
    ).bind(status, nationId, targetUserId).run();
    if (Number(result.meta?.changes || 0) !== 1) fail(404, "pending_citizenship_not_found");
    return json({ userId: targetUserId, status });
  }

  const nationRoute = path.match(/^\/api\/nations\/(\d+)\/(government|elections|no-confidence|factions|resolutions)$/);
  const nationCollectionRoute = path.match(/^\/api\/nations\/(\d+)\/(elections|resolutions|pending-memberships)$/);
  if (nationCollectionRoute && method === "GET") {
    const nationId = requireId(nationCollectionRoute[1], "nation_id");
    const nation = await currentNation(env, user, nationId);
    const collection = nationCollectionRoute[2];
    if (collection === "elections") {
      const { results } = await env.DB.prepare(
        `SELECT e.id, e.office, e.status, e.created_at, COUNT(c.user_id) AS candidates
         FROM elections e LEFT JOIN election_candidates c ON c.election_id = e.id
         WHERE e.nation_id = ? AND e.status = 'open' GROUP BY e.id ORDER BY e.id DESC`
      ).bind(nationId).all();
      return json({ elections: results });
    }
    if (collection === "resolutions") {
      const { results } = await env.DB.prepare(
        `SELECT r.id, r.type, r.payload_json, r.status, r.created_at,
         SUM(v.approve) AS yes_votes, COUNT(v.voter_user_id) AS total_votes
         FROM government_resolutions r LEFT JOIN resolution_votes v ON v.resolution_id = r.id
         WHERE r.nation_id = ? AND r.status = 'open' GROUP BY r.id ORDER BY r.id DESC`
      ).bind(nationId).all();
      return json({ resolutions: results });
    }
    const role = await activeMember(env, nationId, user.id);
    assertPolicy({ ...nation, role: role.role }, "pode_aceitar_cidadaos");
    const { results } = await env.DB.prepare(
      `SELECT m.user_id AS userId, u.preferred_name AS name, m.joined_at AS requestedAt
       FROM memberships m JOIN users u ON u.id = m.user_id
       WHERE m.nation_id = ? AND m.status = 'pending' ORDER BY m.joined_at LIMIT 100`
    ).bind(nationId).all();
    return json({ memberships: results });
  }

  if (nationRoute && method === "POST") {
    const nationId = requireId(nationRoute[1], "nation_id");
    const action = nationRoute[2];
    const body = await readJson(request, 8192);
    const nation = await currentNation(env, user, nationId);
    if (action === "government") {
      const successfulCoup = await env.DB.prepare(
        "SELECT 1 FROM factions WHERE nation_id = ? AND leader_user_id = ? AND status = 'successful' LIMIT 1"
      ).bind(nationId, user.id).first();
      if ((!successfulCoup && nation.owner_user_id !== user.id) ||
          (!successfulCoup && !["absolute", "semi_constitutional"].includes(nation.government)) ||
          (!successfulCoup && nation.role !== "governor")) fail(403, "founder_only");
      if (!GOVERNMENTS.has(body.government)) fail(400, "invalid_government");
      await env.DB.prepare("UPDATE nations SET government = ? WHERE id = ?").bind(body.government, nationId).run();
      await recordAudit(env, user, "government_changed", nationId, { government: body.government });
      return json({ government: body.government });
    }
    if (action === "elections") {
      if (nation.role !== "governor" && nation.role !== "president") fail(403, "permission_denied");
      const office = body.office === "president" ? "president" : "prime_minister";
      if ((nation.government === "presidential") !== (office === "president")) fail(400, "office_mismatch");
      let election;
      try {
        election = await env.DB.prepare(
          "INSERT INTO elections (nation_id, office, created_by) VALUES (?, ?, ?) RETURNING id"
        ).bind(nationId, office, user.id).first();
      } catch (error) {
        if (String(error.message).includes("one_open_election_per_office")) fail(409, "election_already_open");
        throw error;
      }
      return json({ electionId: election.id }, 201);
    }
    if (action === "no-confidence") {
      await activeMember(env, nationId, user.id);
      if (nation.government !== "parliamentary") fail(400, "not_parliamentary");
      await env.DB.prepare("INSERT OR IGNORE INTO no_confidence_votes (nation_id, voter_user_id) VALUES (?, ?)")
        .bind(nationId, user.id).run();
      const counts = await env.DB.prepare(
        `SELECT (SELECT COUNT(*) FROM no_confidence_votes WHERE nation_id = ?) AS votes,
         (SELECT COUNT(*) FROM memberships WHERE nation_id = ? AND status = 'active') AS citizens`
      ).bind(nationId, nationId).first();
      let dismissed = false;
      if (Number(counts.votes) > Number(counts.citizens) / 2) {
        await env.DB.prepare("UPDATE memberships SET role = 'citizen' WHERE nation_id = ? AND role = 'prime_minister'")
          .bind(nationId).run();
        await env.DB.prepare("DELETE FROM office_terms WHERE nation_id = ? AND office = 'prime_minister'")
          .bind(nationId).run();
        await env.DB.prepare("DELETE FROM no_confidence_votes WHERE nation_id = ?").bind(nationId).run();
        dismissed = true;
      }
      return json({ votes: counts.votes, citizens: counts.citizens, dismissed });
    }
    if (action === "factions") {
      await activeMember(env, nationId, user.id);
      const manifesto = requireString(body.manifesto, "manifesto", 40, 2000);
      const faction = await env.DB.prepare(
        "INSERT INTO factions (nation_id, leader_user_id, manifesto) VALUES (?, ?, ?) RETURNING id"
      ).bind(nationId, user.id, manifesto).first();
      await env.DB.prepare("INSERT INTO faction_members (faction_id, user_id) VALUES (?, ?)").bind(faction.id, user.id).run();
      return json({ factionId: faction.id }, 201);
    }
    if (action === "resolutions") {
      await activeMember(env, nationId, user.id);
      if (nation.government !== "direct") fail(409, "direct_democracy_required");
      const type = requireString(body.type, "resolution_type", 3, 24);
      if (!["declare_war", "spend_treasury", "build"].includes(type)) fail(400, "invalid_resolution_type");
      const resolution = await env.DB.prepare(
        "INSERT INTO government_resolutions (nation_id, creator_user_id, type, payload_json) VALUES (?, ?, ?, ?) RETURNING id"
      ).bind(nationId, user.id, type, JSON.stringify(body.payload || {})).first();
      return json({ resolutionId: resolution.id }, 201);
    }
  }

  const factionMatch = path.match(/^\/api\/factions\/(\d+)\/(support|coup)$/);
  if (factionMatch && method === "POST") {
    const factionId = requireId(factionMatch[1], "faction_id");
    const faction = await env.DB.prepare("SELECT * FROM factions WHERE id = ?").bind(factionId).first();
    if (!faction) fail(404, "faction_not_found");
    const nation = await currentNation(env, user, faction.nation_id);
    await activeMember(env, nation.id, user.id);
    if (factionMatch[2] === "support") {
      await env.DB.prepare("INSERT OR IGNORE INTO faction_members (faction_id, user_id) VALUES (?, ?)")
        .bind(factionId, user.id).run();
      return json({ supported: true });
    }
    const support = await env.DB.prepare(
      `SELECT COUNT(*) AS citizens,
       (SELECT COUNT(*) FROM memberships WHERE nation_id = ? AND status = 'active') AS total
       FROM faction_members WHERE faction_id = ?`
    ).bind(nation.id, factionId).first();
    const military = await env.DB.prepare(
      `SELECT COUNT(*) AS total,
       SUM(CASE WHEN fm.user_id IS NOT NULL THEN 1 ELSE 0 END) AS faction_divisions
       FROM divisions d LEFT JOIN faction_members fm ON fm.faction_id = ? AND fm.user_id = d.owner_user_id
       WHERE d.nation_id = ? AND d.active = 1`
    ).bind(factionId, nation.id).first();
    const citizenMajority = Number(support.citizens) > Number(support.total) / 2;
    const militaryMajority = Number(military.faction_divisions || 0) > Number(military.total) / 2;
    if (!citizenMajority && !militaryMajority) fail(403, "coup_support_insufficient");
    await env.DB.batch([
      env.DB.prepare("UPDATE nations SET owner_user_id = ? WHERE id = ?").bind(faction.leader_user_id, nation.id),
      env.DB.prepare("UPDATE memberships SET role = CASE WHEN user_id = ? THEN 'governor' ELSE 'citizen' END WHERE nation_id = ? AND status = 'active'")
        .bind(faction.leader_user_id, nation.id),
      env.DB.prepare("DELETE FROM office_terms WHERE nation_id = ?").bind(nation.id),
      env.DB.prepare("UPDATE factions SET status = 'successful' WHERE id = ?").bind(factionId)
    ]);
    await recordAudit(env, user, "coup_succeeded", nation.id, { factionId, citizenMajority, militaryMajority });
    return json({ successful: true, newLeaderId: faction.leader_user_id, canChangeGovernment: true });
  }

  const electionMatch = path.match(/^\/api\/elections\/(\d+)\/(votes|close)$/);
  if (electionMatch && method === "POST") {
    const electionId = requireId(electionMatch[1], "election_id");
    const election = await env.DB.prepare("SELECT * FROM elections WHERE id = ?").bind(electionId).first();
    if (!election || election.status !== "open") fail(404, "election_not_open");
    const nation = await currentNation(env, user, election.nation_id);
    const body = await readJson(request, 4096);
    if (electionMatch[2] === "votes") {
      await activeMember(env, nation.id, user.id);
      const candidateId = requireId(body.candidateId, "candidate_id");
      await activeMember(env, nation.id, candidateId);
      await env.DB.prepare("INSERT OR IGNORE INTO election_candidates (election_id, user_id) VALUES (?, ?)")
        .bind(electionId, candidateId).run();
      await env.DB.prepare(
        "INSERT INTO election_votes (election_id, voter_user_id, candidate_user_id) VALUES (?, ?, ?) ON CONFLICT(election_id, voter_user_id) DO UPDATE SET candidate_user_id = excluded.candidate_user_id"
      ).bind(electionId, user.id, candidateId).run();
      return json({ voted: true });
    }
    if (nation.role !== "governor" && nation.role !== "president") fail(403, "permission_denied");
    const winner = await env.DB.prepare(
      `SELECT c.user_id, COUNT(v.voter_user_id) AS votes
       FROM election_candidates c LEFT JOIN election_votes v
         ON v.election_id = c.election_id AND v.candidate_user_id = c.user_id
       WHERE c.election_id = ? GROUP BY c.user_id ORDER BY votes DESC, c.user_id LIMIT 1`
    ).bind(electionId).first();
    if (!winner) fail(400, "no_candidates");
    await env.DB.batch([
      env.DB.prepare("UPDATE elections SET status = 'closed', winner_user_id = ?, closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
        .bind(winner.user_id, electionId),
      env.DB.prepare("UPDATE memberships SET role = 'citizen' WHERE nation_id = ? AND role = ?")
        .bind(nation.id, election.office),
      env.DB.prepare("UPDATE memberships SET role = ? WHERE nation_id = ? AND user_id = ? AND status = 'active'")
        .bind(election.office, nation.id, winner.user_id),
      env.DB.prepare(
        `INSERT INTO office_terms (nation_id, office, holder_user_id, ends_at)
         VALUES (?, ?, ?, datetime('now', ?))
         ON CONFLICT(nation_id, office) DO UPDATE SET
           holder_user_id = excluded.holder_user_id,
           starts_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           ends_at = excluded.ends_at`
      ).bind(nation.id, election.office, winner.user_id, `+${OFFICE_TERM_DAYS} days`)
    ]);
    return json({ winnerUserId: winner.user_id, votes: winner.votes });
  }

  const resolutionMatch = path.match(/^\/api\/resolutions\/(\d+)\/votes$/);
  if (resolutionMatch && method === "POST") {
    const resolutionId = requireId(resolutionMatch[1], "resolution_id");
    const resolution = await env.DB.prepare("SELECT * FROM government_resolutions WHERE id = ?")
      .bind(resolutionId).first();
    if (!resolution || resolution.status !== "open") fail(404, "resolution_not_open");
    await activeMember(env, resolution.nation_id, user.id);
    const body = await readJson(request, 4096);
    const choice = body.approve === true ? 1 : 0;
    await env.DB.prepare(
      "INSERT INTO resolution_votes (resolution_id, voter_user_id, approve) VALUES (?, ?, ?) ON CONFLICT(resolution_id, voter_user_id) DO UPDATE SET approve = excluded.approve"
    ).bind(resolutionId, user.id, choice).run();
    const tally = await env.DB.prepare(
      `SELECT SUM(approve) AS yes_votes, COUNT(*) AS total_votes,
       (SELECT COUNT(*) FROM memberships WHERE nation_id = ? AND status = 'active') AS citizens
       FROM resolution_votes WHERE resolution_id = ?`
    ).bind(resolution.nation_id, resolutionId).first();
    const yesVotes = Number(tally.yes_votes || 0);
    const noVotes = Number(tally.total_votes || 0) - yesVotes;
    const yesMajority = yesVotes > Number(tally.citizens || 0) / 2;
    const noMajority = noVotes > Number(tally.citizens || 0) / 2;
    const decided = yesMajority || noMajority;
    if (decided) {
      if (noMajority) {
        const closed = await env.DB.prepare(
          "UPDATE government_resolutions SET status = 'rejected' WHERE id = ? AND status = 'open'"
        ).bind(resolutionId).run();
        if (Number(closed.meta?.changes || 0) !== 1) fail(409, "resolution_already_decided");
        return json({ votes: yesVotes, noVotes, required: Math.floor(Number(tally.citizens) / 2) + 1, approved: false });
      }
      const payload = parseJson(resolution.payload_json, {});
      if (resolution.type === "spend_treasury") {
        const amount = Number(payload.amount);
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1000000000) fail(400, "invalid_resolution_amount");
        const results = await env.DB.batch([
          env.DB.prepare("UPDATE government_resolutions SET status = 'approved' WHERE id = ? AND status = 'open'")
            .bind(resolutionId),
          env.DB.prepare("INSERT INTO treasury_ledger (nation_id, actor_user_id, amount, reason, reference) VALUES (?, ?, ?, 'direct_democracy_spending', ?)")
            .bind(resolution.nation_id, user.id, -amount, `resolution:${resolutionId}`)
        ]);
        if (Number(results[0]?.meta?.changes || 0) !== 1) fail(409, "resolution_already_decided");
      } else if (resolution.type === "build") {
        const provinceId = requireId(payload.provinceId, "province_id");
        const kind = payload.kind;
        if (!Object.hasOwn(BUILDING_COSTS, kind)) fail(400, "invalid_building");
        const province = await env.DB.prepare("SELECT id FROM provinces WHERE id = ? AND nation_id = ?")
          .bind(provinceId, resolution.nation_id).first();
        if (!province) fail(400, "province_not_owned");
        const results = await env.DB.batch([
          env.DB.prepare("UPDATE government_resolutions SET status = 'approved' WHERE id = ? AND status = 'open'")
            .bind(resolutionId),
          env.DB.prepare("INSERT INTO treasury_ledger (nation_id, actor_user_id, amount, reason, reference) VALUES (?, ?, ?, 'direct_democracy_building', ?)")
            .bind(resolution.nation_id, user.id, -BUILDING_COSTS[kind], `resolution:${resolutionId}`),
          env.DB.prepare("INSERT INTO buildings (nation_id, province_id, kind) VALUES (?, ?, ?)")
            .bind(resolution.nation_id, provinceId, kind)
        ]);
        if (Number(results[0]?.meta?.changes || 0) !== 1) fail(409, "resolution_already_decided");
      } else {
        const targetNationId = requireId(payload.targetNationId, "target_nation_id");
        const reason = requireString(payload.reason, "reason", 80, 3000);
        const attacker = await env.DB.prepare("SELECT * FROM nations WHERE id = ?").bind(resolution.nation_id).first();
        const defender = await env.DB.prepare("SELECT * FROM nations WHERE id = ? AND server_id = ?")
          .bind(targetNationId, user.active_server_id).first();
        if (!defender || defender.id === attacker.id) fail(404, "target_nation_not_found");
        if (!defender || defender.id === attacker.id || attacker.owner_user_id === defender.owner_user_id) fail(400, "invalid_war_target");
        await assertBalancedWar(env, attacker.id, defender.id);
        const verdict = await judgeCasusBelli(env, reason, attacker, defender);
        if (!verdict.approved) fail(422, "casus_belli_rejected");
        const attackerCommanderId = await warCommander(env, attacker.id, attacker.government);
        const defenderCommanderId = await warCommander(env, defender.id, defender.government);
        if (attackerCommanderId === defenderCommanderId) fail(400, "shared_war_commander");
        const results = await env.DB.batch([
          env.DB.prepare("UPDATE government_resolutions SET status = 'approved' WHERE id = ? AND status = 'open'").bind(resolutionId),
          env.DB.prepare(
            "INSERT INTO wars (server_id, attacker_nation_id, defender_nation_id, casus_belli, judge_reasoning, next_turn_user_id) VALUES (?, ?, ?, ?, ?, ?)"
          ).bind(user.active_server_id, attacker.id, defender.id, reason, verdict.reason, attackerCommanderId)
        ]);
        if (Number(results[0]?.meta?.changes || 0) !== 1) fail(409, "resolution_already_decided");
      }
    }
    return json({ votes: yesVotes, noVotes, required: Math.floor(Number(tally.citizens) / 2) + 1, approved: yesMajority });
  }

  if (path === "/api/daily-claim" && method === "POST") {
    const nation = await getPlayerNation(env, user);
    if (!nation) fail(409, "nation_required");
    const day = new Date().toISOString().slice(0, 10);
    const production = await env.DB.prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN b.kind = 'factory' THEN b.level ELSE 0 END), 0) AS factories,
         COALESCE(SUM(CASE WHEN b.kind = 'laboratory' THEN b.level ELSE 0 END), 0) AS laboratories
       FROM buildings b WHERE b.nation_id = ?`
    ).bind(nation.id).first();
    const industrial = await env.DB.prepare(
      "SELECT 1 FROM nation_technologies nt JOIN technologies t ON t.id = nt.technology_id WHERE nt.nation_id = ? AND t.code = 'industry'"
    ).bind(nation.id).first();
    const agriculture = await env.DB.prepare(
      "SELECT 1 FROM nation_technologies nt JOIN technologies t ON t.id = nt.technology_id WHERE nt.nation_id = ? AND t.code = 'agriculture'"
    ).bind(nation.id).first();
    const dailyIncome = DAILY_REWARD + Number(production.factories || 0) * 100000 * (industrial ? 2 : 1) +
      (agriculture ? 200000 : 0);
    const science = Number(production.laboratories || 0) * (agriculture ? 10 : 5);
    const dailyReference = `daily:${user.id}:${day}`;
    const scienceReference = `daily-science:${user.id}:${day}`;
    const results = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO treasury_ledger (nation_id, actor_user_id, amount, reason, reference)
         VALUES (?, ?, ?, 'daily_income', ?)
         ON CONFLICT(nation_id, reference) DO NOTHING`
      ).bind(nation.id, user.id, dailyIncome, dailyReference),
      ...(science > 0 ? [env.DB.prepare(
        `INSERT INTO science_ledger (nation_id, amount, reason, reference)
         VALUES (?, ?, 'laboratory_daily_output', ?)
         ON CONFLICT(nation_id, reference) DO NOTHING`
      ).bind(nation.id, science, scienceReference)] : [])
    ]);
    if (Number(results[0]?.meta?.changes || 0) !== 1) fail(409, "daily_reward_already_claimed");
    const balance = await env.DB.prepare("SELECT treasury FROM nations WHERE id = ?").bind(nation.id).first();
    return json({ amount: dailyIncome, science, treasury: balance.treasury });
  }

  if (path === "/api/buildings" && method === "POST") {
    const body = await readJson(request, 4096);
    const provinceId = requireId(body.provinceId, "province_id");
    const kind = body.kind;
    if (!Object.hasOwn(BUILDING_COSTS, kind)) fail(400, "invalid_building");
    const province = await env.DB.prepare("SELECT id, nation_id FROM provinces WHERE id = ? AND server_id = ?")
      .bind(provinceId, user.active_server_id).first();
    if (!province?.nation_id) fail(409, "province_not_owned");
    const nation = await currentNation(env, user, province.nation_id);
    assertPolicy(nation, "pode_gastar_tesouro");
    const results = await env.DB.batch([
      env.DB.prepare("INSERT INTO treasury_ledger (nation_id, actor_user_id, amount, reason, reference) VALUES (?, ?, ?, 'building', ?)")
        .bind(nation.id, user.id, -BUILDING_COSTS[kind], `building:${crypto.randomUUID()}`),
      env.DB.prepare("INSERT INTO buildings (nation_id, province_id, kind) VALUES (?, ?, ?)")
        .bind(nation.id, provinceId, kind)
    ]);
    await recordAudit(env, user, "building_constructed", nation.id, { provinceId, kind, cost: BUILDING_COSTS[kind] });
    return json({ id: results[1]?.meta?.last_row_id, cost: BUILDING_COSTS[kind] }, 201);
  }

  if (path === "/api/technologies" && method === "GET") {
    const nation = await getPlayerNation(env, user);
    if (!nation) return json({ technologies: [] });
    const { results } = await env.DB.prepare(
      `SELECT t.code, t.name, t.description, t.cost, t.research_cost, t.prerequisite_code,
         CASE WHEN nt.nation_id IS NULL THEN 0 ELSE 1 END AS researched,
         CASE WHEN t.prerequisite_code IS NULL OR EXISTS (
           SELECT 1 FROM nation_technologies prerequisite
           JOIN technologies prereq ON prereq.id = prerequisite.technology_id
           WHERE prerequisite.nation_id = ? AND prereq.code = t.prerequisite_code
         ) THEN 1 ELSE 0 END AS available
       FROM technologies t LEFT JOIN nation_technologies nt ON nt.technology_id = t.id AND nt.nation_id = ?
       ORDER BY t.id`
    ).bind(nation.id, nation.id).all();
    return json({ technologies: results });
  }

  const researchMatch = path.match(/^\/api\/technologies\/([a-z0-9_-]+)\/research$/);
  if (researchMatch && method === "POST") {
    const nation = await getPlayerNation(env, user);
    if (!nation) fail(409, "nation_required");
    assertPolicy(nation, "pode_gastar_tesouro");
    const technology = await env.DB.prepare("SELECT * FROM technologies WHERE code = ?").bind(researchMatch[1]).first();
    if (!technology) fail(404, "technology_not_found");
    if (technology.prerequisite_code) {
      const prerequisite = await env.DB.prepare(
        "SELECT 1 FROM nation_technologies WHERE nation_id = ? AND technology_id = (SELECT id FROM technologies WHERE code = ?)"
      ).bind(nation.id, technology.prerequisite_code).first();
      if (!prerequisite) fail(409, "technology_prerequisite_missing");
    }
    const balance = await env.DB.prepare("SELECT research_points FROM nations WHERE id = ?").bind(nation.id).first();
    if (Number(balance.research_points) < Number(technology.research_cost)) fail(409, "insufficient_research_points");
    await env.DB.batch([
      env.DB.prepare("INSERT INTO treasury_ledger (nation_id, actor_user_id, amount, reason, reference) VALUES (?, ?, ?, 'research', ?)")
        .bind(nation.id, user.id, -technology.cost, `research:${technology.code}`),
      env.DB.prepare("INSERT INTO science_ledger (nation_id, amount, reason, reference) VALUES (?, ?, 'technology_research', ?)")
        .bind(nation.id, -technology.research_cost, `research:${technology.code}`),
      env.DB.prepare("INSERT INTO nation_technologies (nation_id, technology_id) VALUES (?, ?)")
        .bind(nation.id, technology.id)
    ]);
    await recordAudit(env, user, "technology_researched", nation.id, { code: technology.code });
    return json({ researched: technology.code });
  }

  if (path === "/api/war/casus-belli" && method === "POST") {
    const body = await readJson(request, 8192);
    const targetId = requireId(body.targetNationId, "target_nation_id");
    const reason = requireString(body.reason, "reason", 80, 3000);
    const attacker = await getPlayerNation(env, user);
    if (!attacker) fail(409, "nation_required");
    assertPolicy(attacker, "pode_declarar_guerra");
    const defender = await env.DB.prepare("SELECT * FROM nations WHERE id = ? AND server_id = ?")
      .bind(targetId, user.active_server_id).first();
    if (!defender || defender.id === attacker.id) fail(404, "target_nation_not_found");
    if (attacker.owner_user_id === defender.owner_user_id) fail(400, "cannot_declare_war_on_self");
    await assertBalancedWar(env, attacker.id, defender.id);
    const verdict = await judgeCasusBelli(env, reason, attacker, defender);
    if (!verdict.approved) return json({ approved: false, reason: verdict.reason }, 422);
    const attackerCommanderId = await warCommander(env, attacker.id, attacker.government);
    const defenderCommanderId = await warCommander(env, defender.id, defender.government);
    if (attackerCommanderId === defenderCommanderId) fail(400, "shared_war_commander");
    const war = await env.DB.prepare(
      "INSERT INTO wars (server_id, attacker_nation_id, defender_nation_id, casus_belli, judge_reasoning, next_turn_user_id) VALUES (?, ?, ?, ?, ?, ?) RETURNING id"
    ).bind(user.active_server_id, attacker.id, defender.id, reason, verdict.reason, attackerCommanderId).first();
    await recordAudit(env, user, "war_declared", attacker.id, { warId: war.id, targetNationId: defender.id });
    return json({ warId: war.id, judge: verdict }, 201);
  }

  if (path === "/api/wars" && method === "GET") {
    const nation = await getPlayerNation(env, user);
    if (!nation) return json({ wars: [] });
    const { results } = await env.DB.prepare(
      `      SELECT w.*, a.name AS attacker_name, d.name AS defender_name
       FROM wars w JOIN nations a ON a.id = w.attacker_nation_id JOIN nations d ON d.id = w.defender_nation_id
       WHERE w.attacker_nation_id = ? OR w.defender_nation_id = ? ORDER BY w.id DESC LIMIT 100`
    ).bind(nation.id, nation.id).all();
    return json({ wars: results });
  }

  const warTurnMatch = path.match(/^\/api\/wars\/(\d+)\/turn$/);
  if (warTurnMatch && method === "POST") {
    const warId = requireId(warTurnMatch[1], "war_id");
    const body = await readJson(request, 4096);
    const divisionId = requireId(body.divisionId, "division_id");
    const targetProvinceId = requireId(body.targetProvinceId, "target_province_id");
    const action = body.action;
    if (!["move", "attack"].includes(action)) fail(400, "invalid_war_action");
    const war = await env.DB.prepare("SELECT * FROM wars WHERE id = ? AND status = 'active'").bind(warId).first();
    if (!war) fail(404, "war_not_active");
    if (war.next_turn_user_id !== user.id) fail(409, "waiting_for_opponent_turn");
    const division = await env.DB.prepare("SELECT * FROM divisions WHERE id = ? AND active = 1")
      .bind(divisionId).first();
    if (!division || ![war.attacker_nation_id, war.defender_nation_id].includes(division.nation_id)) fail(403, "division_not_commanded");
    const controllingNation = await currentNation(env, user, division.nation_id);
    assertPolicy(controllingNation, "pode_mover_tropas");
    const target = await env.DB.prepare("SELECT * FROM provinces WHERE id = ? AND server_id = ?")
      .bind(targetProvinceId, war.server_id).first();
    if (!target || !target.nation_id) fail(400, "target_not_occupied");
    const enemyNation = division.nation_id === war.attacker_nation_id ? war.defender_nation_id : war.attacker_nation_id;
    if ((action === "attack" && target.nation_id !== enemyNation) || (action === "move" && target.nation_id === enemyNation)) {
      fail(400, "invalid_target_for_action");
    }
    let targetDivision = null;
    let newHp = null;
    let resultText = "Division moved to the selected province.";
    const sourceProvince = await env.DB.prepare("SELECT geometry_json FROM provinces WHERE id = ?").bind(division.province_id).first();
    const sourceGeometry = parseJson(sourceProvince?.geometry_json);
    const targetGeometry = parseJson(target.geometry_json);
    if (!sourceGeometry || !targetGeometry || !polygonsTouch(sourceGeometry, targetGeometry)) {
      fail(400, "province_not_adjacent");
    }
    if (action === "attack") {
      targetDivision = await env.DB.prepare("SELECT * FROM divisions WHERE province_id = ? AND nation_id = ? AND active = 1 ORDER BY id LIMIT 1")
        .bind(targetProvinceId, enemyNation).first();
      const fortification = await env.DB.prepare(
        "SELECT COALESCE(SUM(level), 0) AS level FROM buildings WHERE nation_id = ? AND province_id = ? AND kind = 'fortification'"
      ).bind(enemyNation, targetProvinceId).first();
      if (targetDivision) newHp = Math.max(0, targetDivision.hp - Math.max(1, division.attack - Math.floor((targetDivision.defense + Number(fortification.level || 0) * 5) / 2)));
      resultText = targetDivision ? `Target division HP: ${newHp}.` : "The province has no active division; the attack made no casualties.";
    }
    const enemy = await env.DB.prepare("SELECT id, government FROM nations WHERE id = ?")
      .bind(enemyNation).first();
    if (!enemy) fail(404, "war_opponent_missing");
    const enemyActive = await env.DB.prepare("SELECT COUNT(*) AS count FROM divisions WHERE nation_id = ? AND active = 1")
      .bind(enemyNation).first();
    const lastEnemyDivisionDestroyed = Boolean(targetDivision && newHp === 0 && Number(enemyActive.count) === 1);
    const capturesProvince = action === "attack" && !targetDivision;
    const enemyProvinces = await env.DB.prepare("SELECT COUNT(*) AS count FROM provinces WHERE nation_id = ?")
      .bind(enemyNation).first();
    const winsByCapture = capturesProvince && Number(enemyProvinces.count) === 1;
    const terminalStatus = lastEnemyDivisionDestroyed || winsByCapture
      ? (division.nation_id === war.attacker_nation_id ? "attacker_won" : "defender_won")
      : "active";
    const nextTurnUserId = await warCommander(env, enemyNation, enemy.government);
    await env.DB.batch([
      env.DB.prepare("UPDATE wars SET next_turn_user_id = ?, turn_number = turn_number + 1, status = ? WHERE id = ? AND next_turn_user_id = ? AND status = 'active'")
        .bind(nextTurnUserId, terminalStatus, warId, user.id),
      env.DB.prepare("UPDATE divisions SET province_id = ? WHERE id = ? AND ? = 'move'")
        .bind(targetProvinceId, divisionId, action),
      ...(capturesProvince ? [env.DB.prepare("UPDATE provinces SET nation_id = ? WHERE id = ? AND nation_id = ?")
        .bind(division.nation_id, targetProvinceId, enemyNation)] : []),
      ...(targetDivision ? [env.DB.prepare("UPDATE divisions SET hp = ?, active = ? WHERE id = ?")
        .bind(newHp, newHp > 0 ? 1 : 0, targetDivision.id)] : []),
      env.DB.prepare("INSERT INTO war_turns (war_id, actor_user_id, division_id, action, target_province_id, result_json, turn_number) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(warId, user.id, divisionId, action, targetProvinceId, JSON.stringify({ result: resultText, targetHp: newHp }), war.turn_number + 1)
    ]);
    return json({ ok: true, nextTurnUserId, status: terminalStatus, result: capturesProvince ? "Unprotected province captured." : resultText });
  }

  return json({ error: "not_found" }, 404);
}

function provinceFeature(row) {
  return {
    type: "Feature",
    id: row.id,
    geometry: parseJson(row.geometry_json),
    properties: {
      id: row.id,
      code: row.external_code,
      name: row.name,
      areaKm2: Number(row.area_km2),
      nationId: row.nation_id,
      mergedFrom: parseJson(row.merged_from, [])
    }
  };
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    try {
      if (request.method !== "GET" && request.method !== "POST") fail(405, "method_not_allowed");
      const url = new URL(request.url);
      const response = await handleApi(request, env, url);
      const responseHeaders = new Headers(response.headers);
      for (const [key, value] of Object.entries(headers)) responseHeaders.set(key, value);
      return new Response(response.body, { status: response.status, headers: responseHeaders });
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ error: error.code, message: error.message }, error.status, headers);
      }
      const databaseError = String(error?.message || "");
      const databaseErrors = [
        ["insufficient_treasury", "insufficient_treasury", 409],
        ["insufficient_research_points", "insufficient_research_points", 409],
        ["territory_limit_exceeded", "territory_limit_exceeded", 409],
        ["war_turn_already_advanced", "war_turn_already_advanced", 409],
        ["war_division_not_commanded", "division_not_commanded", 403],
        ["province_server_mismatch", "province_server_mismatch", 409],
        ["UNIQUE constraint failed", "conflict", 409]
      ];
      const mapped = databaseErrors.find(([needle]) => databaseError.includes(needle));
      if (mapped) return json({ error: mapped[1], message: mapped[1] }, mapped[2], headers);
      console.error("Unhandled API error", error);
      return json({ error: "internal_error", message: "An unexpected server error occurred." }, 500, headers);
    }
  }
};
