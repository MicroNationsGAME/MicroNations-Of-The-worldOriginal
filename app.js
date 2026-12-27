"use strict";

const API_URL = "/api";
const SERVER_STORAGE_KEY = "micronations.servers";
const DEFAULT_SERVERS = [{ id: "MW-001", name: "#MW-001" }];
const DEMO_DIVISIONS = [
  { id: "division-1", name: "Guarda Central", lat: 48.8566, lng: 2.3522, hp: 92, strength: 1240 },
  { id: "division-2", name: "Legião do Norte", lat: 40.7128, lng: -74.006, hp: 76, strength: 980 },
  { id: "division-3", name: "Comando Oriental", lat: 35.6762, lng: 139.6503, hp: 100, strength: 1560 }
];

const loginScreen = document.querySelector("#login-screen");
const gameScreen = document.querySelector("#game-screen");
const loginForm = document.querySelector("#login-form");
const loginNotice = document.querySelector("#login-notice");
const serverSelect = document.querySelector("#server-select");
const mapMessage = document.querySelector("#map-message");
const divisionList = document.querySelector("#division-list");
let map;
let divisionLayer;
let mapInitialized = false;

function readServers() {
  try {
    const saved = JSON.parse(localStorage.getItem(SERVER_STORAGE_KEY));
    if (Array.isArray(saved) && saved.length > 0 && saved.every((server) =>
      server && typeof server.id === "string" && typeof server.name === "string"
    )) {
      return saved;
    }
  } catch (error) {
    console.warn("Não foi possível ler os servidores salvos.", error);
  }
  return DEFAULT_SERVERS.map((server) => ({ ...server }));
}

let servers = readServers();

function saveServers() {
  localStorage.setItem(SERVER_STORAGE_KEY, JSON.stringify(servers));
}

function renderServers(selectedId) {
  serverSelect.replaceChildren();
  servers.forEach((server) => {
    const option = document.createElement("option");
    option.value = server.id;
    option.textContent = server.name;
    serverSelect.append(option);
  });
  if (selectedId && servers.some((server) => server.id === selectedId)) {
    serverSelect.value = selectedId;
  }
}

function setLoginNotice(message, type) {
  loginNotice.textContent = message;
  if (type) loginNotice.dataset.type = type;
  else delete loginNotice.dataset.type;
}

function setMapMessage(message, type) {
  mapMessage.textContent = message;
  mapMessage.classList.remove("is-hidden");
  if (type) mapMessage.dataset.type = type;
  else delete mapMessage.dataset.type;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });
  if (!response.ok) {
    const error = new Error(`A API respondeu com status ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function normalizeDivision(division, index) {
  if (!division || typeof division.name !== "string") return null;
  const lat = Number(division.lat ?? division.latitude);
  const lng = Number(division.lng ?? division.longitude);
  const hp = Number(division.hp ?? division.health);
  const strength = Number(division.strength);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(hp) || !Number.isFinite(strength)) return null;
  return {
    id: String(division.id ?? `division-${index + 1}`),
    name: division.name,
    lat: Math.max(-90, Math.min(90, lat)),
    lng: Math.max(-180, Math.min(180, lng)),
    hp: Math.max(0, Math.min(100, hp)),
    strength: Math.max(0, strength)
  };
}

function renderDivisions(divisions) {
  divisionLayer.clearLayers();
  divisionList.replaceChildren();
  document.querySelector("#division-count").textContent = String(divisions.length);

  divisions.forEach((division, index) => {
    const safeName = escapeHtml(division.name);
    const formattedStrength = division.strength.toLocaleString("pt-BR");
    const icon = L.divIcon({
      className: "",
      html: `<div class="division-marker-wrap"><span class="division-marker" aria-hidden="true">${index + 1}</span><span class="division-map-card"><span class="division-map-name">${safeName}</span><span class="division-map-strength">FOR ${formattedStrength} · ${division.hp}% HP</span><span class="division-map-hp-track"><span style="width:${division.hp}%"></span></span></span></div>`,
      iconSize: [178, 54],
      iconAnchor: [12, 27]
    });
    L.marker([division.lat, division.lng], { icon })
      .bindPopup(`<div class="popup-title">${safeName}</div><div class="popup-meta">HP ${division.hp}% · Força ${formattedStrength}</div>`)
      .addTo(divisionLayer);

    const row = document.createElement("div");
    row.className = "division-row";
    row.innerHTML = `<span class="division-title">${safeName}</span><span class="division-strength">FOR ${formattedStrength}</span><span class="hp-line"><span>HP</span><span class="hp-track"><span class="hp-fill${division.hp < 35 ? " is-low" : ""}" style="width:${division.hp}%"></span></span><span>${division.hp}%</span></span>`;
    divisionList.append(row);
  });
}

async function loadProvinces() {
  try {
    const response = await fetch("./provincias.json");
    if (!response.ok) throw new Error(`provincias.json respondeu com status ${response.status}.`);
    const geojson = await response.json();
    if (!geojson || !Array.isArray(geojson.features)) {
      throw new Error("provincias.json não contém uma coleção GeoJSON válida.");
    }
    L.geoJSON(geojson, {
      style: {
        color: "#87936f",
        weight: 0.6,
        opacity: 0.6,
        fillColor: "#87936f",
        fillOpacity: 0.08
      },
      onEachFeature(feature, layer) {
        const name = feature.properties?.name ?? feature.properties?.NAME;
        if (name) layer.bindTooltip(String(name), { sticky: true });
      }
    }).addTo(map);
  } catch (error) {
    console.warn("Não foi possível carregar provincias.json.", error);
    setMapMessage("Não foi possível carregar provincias.json. O mapa-base continua disponível.", "error");
  }
}

async function loadDivisions(serverId) {
  try {
    const data = await apiRequest(`/divisions?server_id=${encodeURIComponent(serverId)}`);
    if (!Array.isArray(data)) throw new Error("A API retornou uma lista de divisões inválida.");
    const divisions = data.map(normalizeDivision).filter(Boolean);
    if (divisions.length !== data.length) throw new Error("A API retornou divisões com dados incompletos.");
    renderDivisions(divisions);
  } catch (error) {
    console.warn("API de divisões indisponível; usando dados de demonstração.", error);
    renderDivisions(DEMO_DIVISIONS);
    setMapMessage("API indisponível: divisões de demonstração estão sendo exibidas.", "error");
  }
}

function initializeMap() {
  if (mapInitialized) {
    map.invalidateSize();
    return;
  }
  map = L.map("world-map", { minZoom: 2, worldCopyJump: true }).setView([20, 5], 2);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 7,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  divisionLayer = L.layerGroup().addTo(map);
  mapInitialized = true;
  loadProvinces();
}

function openGame(name, serverId) {
  loginScreen.classList.add("is-hidden");
  gameScreen.classList.remove("is-hidden");
  document.querySelector("#active-player").textContent = name;
  const server = servers.find((item) => item.id === serverId);
  document.querySelector("#active-server").textContent = server ? server.name : `#${serverId}`;
  initializeMap();
  loadDivisions(serverId);
  window.setTimeout(() => map.invalidateSize(), 100);
}

document.querySelector("#add-server").addEventListener("click", () => {
  const next = servers.reduce((max, server) => {
    const match = server.id.match(/^MW-(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0) + 1;
  const id = `MW-${String(next).padStart(3, "0")}`;
  servers.push({ id, name: `#${id}` });
  saveServers();
  renderServers(id);
});

document.querySelector("#rename-server").addEventListener("click", () => {
  const server = servers.find((item) => item.id === serverSelect.value);
  if (!server) return;
  const name = window.prompt("Novo nome local para este servidor:", server.name);
  if (name === null) return;
  const trimmedName = name.trim();
  if (!trimmedName) {
    setLoginNotice("O nome do servidor não pode ficar vazio.", "error");
    return;
  }
  server.name = trimmedName.slice(0, 48);
  saveServers();
  renderServers(server.id);
  setLoginNotice("Nome do servidor atualizado neste navegador.", "success");
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(loginForm);
  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const serverId = serverSelect.value;
  const submitButton = loginForm.querySelector('button[type="submit"]');
  if (!name || !password || !serverId) {
    setLoginNotice("Informe nome, senha e servidor para continuar.", "error");
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Conectando...";
  setLoginNotice("");
  let notice = "";
  try {
    await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ name, password, server_id: serverId })
    });
  } catch (error) {
    console.warn("Login via API indisponível; iniciando modo de demonstração.", error);
    if (error.status === 401 || error.status === 403) {
      setLoginNotice("Nome ou senha inválidos.", "error");
      return;
    }
    notice = "API indisponível; você entrou no modo de demonstração.";
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Entrar no mundo <span aria-hidden="true">→</span>';
  }

  openGame(name, serverId);
  if (notice) setMapMessage(notice, "error");
});

document.querySelector("#logout-button").addEventListener("click", () => {
  gameScreen.classList.add("is-hidden");
  loginScreen.classList.remove("is-hidden");
  loginForm.reset();
  setLoginNotice("");
});

document.querySelector("#center-map").addEventListener("click", () => {
  if (map) map.setView([20, 5], 2);
});

renderServers();
