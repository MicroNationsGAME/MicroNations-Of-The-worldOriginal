"use strict";

const MAX_COUNTRY_AREA_KM2 = 2_000_000;
const STORAGE_KEY = "micronations.territory.v1";
const TILE_URL = "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png";
const TILE_ATTRIBUTION = '&copy; <a href="https://carto.com/attributions">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
const MODE_COUNTRY = "country";
const MODE_PROVINCE = "province";

const mapElement = document.querySelector("#world-map");
const modeToggle = document.querySelector("#mode-toggle");
const modeLabel = document.querySelector("#mode-label");
const modeDescription = document.querySelector("#mode-description");
const drawButton = document.querySelector("#draw-polygon");
const drawLabel = document.querySelector("#draw-label");
const drawHelp = document.querySelector("#draw-help");
const statusMessage = document.querySelector("#status-message");
const resetButton = document.querySelector("#reset-map");
const currentAreaValue = document.querySelector("#current-area");
const provinceCountValue = document.querySelector("#province-count");
const provinceLimitValue = document.querySelector("#province-limit");

let map;
let territoryLayers;
let countryFeature = null;
let countryLayer = null;
let countryAreaKm2 = 0;
let provinces = [];
let mode = MODE_COUNTRY;
let activeDrawHandler = null;

const areaFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0
});

function setStatus(message, type = "") {
  statusMessage.textContent = message;
  if (type) statusMessage.dataset.type = type;
  else delete statusMessage.dataset.type;
}

function allowedProvinceCount(areaKm2 = countryAreaKm2) {
  return Math.min(MAX_COUNTRY_AREA_KM2, Math.floor(areaKm2 + 1e-8));
}

function updateHud() {
  currentAreaValue.textContent = areaFormatter.format(countryAreaKm2);
  provinceCountValue.textContent = String(provinces.length);
  provinceLimitValue.textContent = String(allowedProvinceCount());
  resetButton.disabled = !countryFeature;
}

function updateModeUi() {
  const isCountryMode = mode === MODE_COUNTRY;
  modeLabel.textContent = isCountryMode ? "Desenhar País" : "Dividir Província";
  modeToggle.setAttribute("aria-pressed", String(!isCountryMode));
  modeDescription.textContent = isCountryMode
    ? "Delimite o contorno do seu país no mapa."
    : "Desenhe províncias dentro do contorno do seu país.";
  drawHelp.textContent = isCountryMode
    ? "Use o mapa para marcar cada ponto. Feche o polígono para concluir."
    : "Cada província deve ficar dentro do país e respeitar o limite permitido.";

  if (mode === MODE_PROVINCE && !countryFeature) {
    drawButton.disabled = true;
    drawHelp.textContent = "Desenhe primeiro o contorno do seu país.";
  } else if (mode === MODE_PROVINCE && provinces.length >= allowedProvinceCount()) {
    drawButton.disabled = true;
    drawHelp.textContent = "Limite de províncias atingido para a área atual.";
  } else {
    drawButton.disabled = false;
  }
}

function featureArea(feature) {
  if (!window.turf || typeof turf.area !== "function") {
    throw new Error("Turf.js não carregou. Verifique sua conexão e recarregue a página.");
  }
  return turf.area(feature) / 1_000_000;
}

function isPolygonFeature(feature) {
  return feature?.type === "Feature" &&
    (feature.geometry?.type === "Polygon" || feature.geometry?.type === "MultiPolygon");
}

function provinceIsInsideCountry(feature) {
  return isPolygonFeature(feature) &&
    isPolygonFeature(countryFeature) &&
    turf.booleanWithin(feature, countryFeature);
}

function overlapsProvince(feature, existingProvinces = provinces) {
  return existingProvinces.some((province) => {
    const intersection = turf.intersect(turf.featureCollection([feature, province.feature]));
    return intersection && featureArea(intersection) > 0.000001;
  });
}

function featureStyle(kind) {
  return kind === MODE_COUNTRY
    ? { color: "#b6d582", weight: 2, opacity: 0.95, fillColor: "#91ad61", fillOpacity: 0.2 }
    : { color: "#d0d7b7", weight: 1.5, opacity: 0.95, fillColor: "#b0c087", fillOpacity: 0.3 };
}

function renderFeature(feature, kind) {
  const layer = L.geoJSON(feature, { style: featureStyle(kind) });
  territoryLayers.addLayer(layer);
  return layer;
}

function persistTerritory() {
  const state = {
    country: countryFeature,
    provinces: provinces.map((province) => province.feature)
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Não foi possível salvar o território neste navegador.", error);
    setStatus("O território está no mapa, mas não pôde ser salvo neste navegador.", "error");
  }
}

function restoreTerritory() {
  let saved;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    saved = JSON.parse(raw);
  } catch (error) {
    console.error("Não foi possível ler o território salvo.", error);
    setStatus("Os dados salvos estão inválidos e não foram carregados.", "error");
    return;
  }

  try {
    if (!saved || !Array.isArray(saved.provinces)) {
      throw new Error("O formato do território salvo é inválido.");
    }
    if (!saved.country && saved.provinces.length) {
      throw new Error("Há províncias salvas sem um país.");
    }
    if (!saved.country) return;
    if (!isPolygonFeature(saved.country)) throw new Error("O país salvo não é um polígono válido.");

    const restoredArea = featureArea(saved.country);
    if (!Number.isFinite(restoredArea) || restoredArea <= 0 || restoredArea > MAX_COUNTRY_AREA_KM2) {
      throw new Error("A área do país salvo excede o limite permitido ou é inválida.");
    }
    if (saved.provinces.length > allowedProvinceCount(restoredArea)) {
      throw new Error("O território salvo contém mais províncias que o permitido.");
    }

    countryFeature = saved.country;
    countryAreaKm2 = restoredArea;
    countryLayer = renderFeature(countryFeature, MODE_COUNTRY);

    saved.provinces.forEach((feature, index) => {
      if (!provinceIsInsideCountry(feature)) {
        throw new Error("Uma província salva não está dentro do país.");
      }
      if (overlapsProvince(feature)) {
        throw new Error("As províncias salvas não podem se sobrepor.");
      }
      const areaKm2 = featureArea(feature);
      if (!Number.isFinite(areaKm2) || areaKm2 <= 0) {
        throw new Error("Uma província salva tem área inválida.");
      }
      provinces.push({
        feature,
        layer: renderFeature(feature, MODE_PROVINCE),
        areaKm2,
        name: `Província ${index + 1}`
      });
    });

    mode = MODE_PROVINCE;
    setStatus("Território salvo carregado neste navegador.", "success");
  } catch (error) {
    console.error("Os dados do território salvo não passaram pela validação.", error);
    countryFeature = null;
    countryLayer = null;
    countryAreaKm2 = 0;
    provinces = [];
    territoryLayers.clearLayers();
    setStatus(error.message, "error");
  }
}

function stopDrawing() {
  if (activeDrawHandler) {
    activeDrawHandler.disable();
    activeDrawHandler = null;
  }
  drawButton.classList.remove("is-active");
  drawLabel.textContent = "Começar desenho";
  modeToggle.disabled = false;
  updateModeUi();
}

function startDrawing() {
  if (activeDrawHandler) {
    stopDrawing();
    setStatus("Desenho cancelado.");
    return;
  }
  if (mode === MODE_COUNTRY && countryFeature) {
    setStatus("Um país já foi desenhado. Limpe o mapa para criar outro.", "error");
    return;
  }
  if (mode === MODE_PROVINCE && !countryFeature) {
    setStatus("Desenhe primeiro o contorno do seu país.", "error");
    return;
  }
  if (mode === MODE_PROVINCE && provinces.length >= allowedProvinceCount()) {
    setStatus("O limite de províncias para a área atual foi atingido.", "error");
    updateModeUi();
    return;
  }

  activeDrawHandler = new L.Draw.Polygon(map, {
    allowIntersection: false,
    showArea: true,
    metric: true,
    repeatMode: false,
    shapeOptions: featureStyle(mode)
  });
  activeDrawHandler.enable();
  drawButton.classList.add("is-active");
  drawLabel.textContent = "Cancelar desenho";
  modeToggle.disabled = true;
  setStatus(mode === MODE_COUNTRY
    ? "Desenhando país. Feche o polígono para confirmar."
    : "Desenhando província. O contorno precisa ficar dentro do país.");
}

function handleCreated(event) {
  activeDrawHandler = null;
  drawButton.classList.remove("is-active");
  drawLabel.textContent = "Começar desenho";
  modeToggle.disabled = false;

  const feature = event.layer.toGeoJSON();
  if (!isPolygonFeature(feature)) {
    setStatus("O desenho não gerou um polígono válido.", "error");
    updateModeUi();
    return;
  }

  try {
    const areaKm2 = featureArea(feature);
    if (!Number.isFinite(areaKm2) || areaKm2 <= 0) {
      setStatus("O polígono precisa ter uma área maior que zero.", "error");
      updateModeUi();
      return;
    }

    if (mode === MODE_COUNTRY) {
      if (areaKm2 > MAX_COUNTRY_AREA_KM2) {
        setStatus(`País acima do limite de ${areaFormatter.format(MAX_COUNTRY_AREA_KM2)} km².`, "error");
        updateModeUi();
        return;
      }
      countryFeature = feature;
      countryFeature.properties = { kind: MODE_COUNTRY };
      countryAreaKm2 = areaKm2;
      countryLayer = renderFeature(countryFeature, MODE_COUNTRY);
      mode = MODE_PROVINCE;
      setStatus("País criado. Agora você pode dividir o território em províncias.", "success");
    } else {
      if (!provinceIsInsideCountry(feature)) {
        setStatus("A província precisa ficar inteiramente dentro do seu país.", "error");
        updateModeUi();
        return;
      }
      if (overlapsProvince(feature)) {
        setStatus("A província não pode se sobrepor a outra província.", "error");
        updateModeUi();
        return;
      }
      const maxProvinces = allowedProvinceCount();
      if (provinces.length >= maxProvinces) {
        setStatus("O limite de províncias para a área atual foi atingido.", "error");
        updateModeUi();
        return;
      }

      feature.properties = { kind: MODE_PROVINCE, index: provinces.length + 1 };
      const provinceLayer = renderFeature(feature, MODE_PROVINCE);
      provinces.push({
        feature,
        layer: provinceLayer,
        areaKm2,
        name: `Província ${provinces.length + 1}`
      });
      setStatus(`Província criada: ${areaFormatter.format(areaKm2)} km².`, "success");
    }

    updateHud();
    updateModeUi();
    persistTerritory();
  } catch (error) {
    console.error("Não foi possível validar o desenho.", error);
    setStatus(error.message || "Não foi possível validar o desenho.", "error");
    updateModeUi();
  }
}

function resetTerritory() {
  if (!countryFeature) return;
  if (!window.confirm("Apagar o país e todas as províncias deste navegador?")) return;
  stopDrawing();
  territoryLayers.clearLayers();
  countryFeature = null;
  countryLayer = null;
  countryAreaKm2 = 0;
  provinces = [];
  mode = MODE_COUNTRY;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error("Não foi possível remover o território salvo.", error);
    setStatus("Mapa limpo, mas não foi possível apagar os dados salvos neste navegador.", "error");
  }
  updateHud();
  updateModeUi();
  if (statusMessage.dataset.type !== "error") {
    setStatus("Mapa limpo. Desenhe seu país para começar.");
  }
}

function initialize() {
  if (!window.L || !L.Draw || !window.turf) {
    setStatus("Leaflet, Leaflet.draw e Turf.js são necessários. Verifique a conexão e recarregue.", "error");
    drawButton.disabled = true;
    modeToggle.disabled = true;
    return;
  }

  map = L.map(mapElement, {
    minZoom: 2,
    maxZoom: 19,
    worldCopyJump: true,
    zoomControl: false
  }).setView([18, 0], 2);

  L.control.zoom({ position: "topright" }).addTo(map);
  L.tileLayer(TILE_URL, {
    subdomains: "abcd",
    minZoom: 2,
    maxZoom: 19,
    attribution: TILE_ATTRIBUTION,
    tileSize: 256
  }).addTo(map);

  territoryLayers = L.featureGroup().addTo(map);
  map.on(L.Draw.Event.CREATED, handleCreated);

  modeToggle.addEventListener("click", () => {
    mode = mode === MODE_COUNTRY ? MODE_PROVINCE : MODE_COUNTRY;
    updateModeUi();
    setStatus(mode === MODE_COUNTRY
      ? "Modo de desenho de país selecionado."
      : "Modo de divisão em províncias selecionado.");
  });
  drawButton.addEventListener("click", startDrawing);
  resetButton.addEventListener("click", resetTerritory);

  restoreTerritory();
  updateHud();
  updateModeUi();
  window.setTimeout(() => map.invalidateSize(), 0);
}

initialize();
