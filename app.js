let RELEASES = [];
let ALL_POSTS = [];
let activeHashtag = "all";
let activeCatalogStatus = "all";
let activeCatalogGenre = "all";
let catalogVisibleLimit = 24;

let currentReleaseIdx = 0;
let currentEpisodeIdx = 0;
let preferredSource = "kodik";

const STORAGE_KEY = "fronda_studio_watch_progress_v1";
const POST_PREVIEW_LIMIT = 260;
const CATALOG_PAGE_STEP = 24;

const playerFrame = document.getElementById("main-player");
const currentTitle = document.getElementById("current-title");
const currentSubtitle = document.getElementById("current-subtitle");
const episodesBar = document.getElementById("episodes-bar");
const releaseSelect = document.getElementById("release-select");
const sourceTabs = document.querySelectorAll(".tab-btn");

const episodeNav = document.getElementById("episode-nav");
const prevEpBtn = document.getElementById("prev-ep-btn");
const nextEpBtn = document.getElementById("next-ep-btn");
const episodeCounter = document.getElementById("episode-counter");
const shareEpBtn = document.getElementById("share-ep-btn");

const releaseDetailsEl = document.getElementById("release-details");
const releaseBadgesEl = document.getElementById("release-badges");
const releaseGenresEl = document.getElementById("release-genres");
const releaseDescEl = document.getElementById("release-desc");

const catalogSearchInput = document.getElementById("catalog-search");
const statusFilterGroup = document.getElementById("status-filter-group");
const genreFilterSelect = document.getElementById("genre-filter-select");
const catalogMoreWrap = document.getElementById("catalog-more-wrap");
const catalogMoreBtn = document.getElementById("catalog-more-btn");

const hashtagBar = document.getElementById("hashtag-bar");
const toastEl = document.getElementById("toast");

let toastTimer = null;

// --- Вспомогательные функции ---
function escapeHtml(str) {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, "&quot;");
}

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2600);
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const tempInput = document.createElement("textarea");
  tempInput.value = text;
  tempInput.style.position = "fixed";
  tempInput.style.opacity = "0";
  document.body.appendChild(tempInput);
  tempInput.select();
  document.execCommand("copy");
  document.body.removeChild(tempInput);
}

// --- Соцсети студии из config.json ---
const SOCIAL_PLATFORMS = {
  vk: {
    label: "ВКонтакте",
    svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.162 18.994c.609 0 .858-.406.851-.915-.031-1.917.714-2.949 2.059-1.604 1.488 1.488 1.796 2.519 3.603 2.519h3.2c.808 0 1.126-.26 1.126-.668 0-.863-1.421-2.386-2.625-3.504-1.686-1.565-1.765-1.602-.313-3.486 1.801-2.339 4.157-5.336 2.073-5.336h-3.981c-.772 0-.828.435-1.103 1.083-.995 2.347-2.886 5.387-3.604 4.922-.751-.485-.407-2.406-.35-5.261.015-.754.011-1.271-1.141-1.539-.629-.145-1.241-.205-1.809-.205-2.273 0-3.841.953-2.95 1.119 1.571.293 1.42 3.692 1.054 5.16-.638 2.556-3.036-2.024-4.035-4.305-.241-.548-.315-.974-1.175-.974h-3.255c-.492 0-.787.16-.787.516 0 .602 2.96 6.72 5.786 9.77 2.756 2.975 5.48 2.708 7.376 2.708z"/></svg>`,
  },
  telegram: {
    label: "Telegram",
    svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>`,
  },
  youtube: {
    label: "YouTube",
    svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`,
  },
  rutube: {
    label: "Rutube",
    svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h9.2c3.4 0 5.8 2 5.8 5.3 0 2.4-1.3 4.1-3.5 4.8L20.3 21h-4.4l-3.3-7.3H9V21H5V3zm4 3.4v4.1h4.8c1.4 0 2.3-.8 2.3-2.1 0-1.3-.9-2-2.3-2H9z"/></svg>`,
  },
  tiktok: {
    label: "TikTok",
    svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/></svg>`,
  },
};

function renderSocialLinks(socialsMap) {
  const containers = [
    document.getElementById("header-socials"),
    document.getElementById("footer-socials"),
  ].filter(Boolean);

  if (!containers.length) return;

  const entries = Object.entries(SOCIAL_PLATFORMS).filter(([key]) => {
    const url = (socialsMap[key] || "").trim();
    return url && url !== "https://vk.com/" && url !== "https://t.me/";
  });

  const html = entries
    .map(([key, meta]) => {
      const url = socialsMap[key].trim();
      return `
        <a
          class="social-link social-link--${key}"
          href="${escapeAttr(url)}"
          target="_blank"
          rel="noopener noreferrer"
          title="${escapeAttr(meta.label)}"
          aria-label="${escapeAttr(meta.label)}"
        >
          ${meta.svg}
        </a>
      `;
    })
    .join("");

  containers.forEach((el) => {
    el.innerHTML = html;
    el.style.display = html ? "flex" : "none";
  });
}

async function loadStudioSocials() {
  try {
    const resp = await fetch(`config.json?v=${Date.now()}`);
    if (!resp.ok) return;
    const cfg = await resp.json();
    renderSocialLinks(cfg.socials || {});
  } catch {
    // Игнорируем, если config.json недоступен
  }
}

// --- Виджеты подписки ВК (шапка + лента новостей) ---
function initVkSubscribeWidget(groupId, groupUrl) {
  const targets = [
    {
      containerId: "vk_subscribe_header",
      fallbackId: "vk-subscribe-header-fallback",
      mode: 1,
    },
    {
      containerId: "vk_subscribe",
      fallbackId: "vk-subscribe-fallback",
      mode: 0,
    },
  ];

  targets.forEach(({ fallbackId }) => {
    const fallbackBtn = document.getElementById(fallbackId);
    if (fallbackBtn && groupUrl) {
      fallbackBtn.href = groupUrl;
    }
  });

  if (!groupId) return;

  const numericGroupId = Number(String(groupId).replace("-", ""));
  if (!numericGroupId) return;

  let attempts = 0;
  const checkTimer = setInterval(() => {
    attempts += 1;
    if (window.VK && VK.Widgets && typeof VK.Widgets.Subscribe === "function") {
      clearInterval(checkTimer);

      targets.forEach(({ containerId, fallbackId, mode }) => {
        const container = document.getElementById(containerId);
        const fallbackBtn = document.getElementById(fallbackId);
        if (!container) return;

        try {
          VK.Widgets.Subscribe(containerId, { mode, soft: 0 }, -numericGroupId);
          if (fallbackBtn) fallbackBtn.style.display = "none";
        } catch {
          // Оставляем запасную кнопку при ошибке отрисовки виджета
        }
      });
    } else if (attempts >= 15) {
      clearInterval(checkTimer);
    }
  }, 300);
}

// --- Сохранение прогресса просмотра в localStorage ---
function loadWatchHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object" && parsed.releases) {
      return parsed;
    }
  } catch {
    // Игнорируем блокировку хранилища
  }
  return { lastReleaseId: null, releases: {} };
}

function saveWatchProgress(release, ep, source) {
  if (!release || !ep) return;
  const releaseKey = String(release.id || "");
  if (!releaseKey) return;

  const history = loadWatchHistory();
  const prevEntry = history.releases[releaseKey] || {};
  const watchedList = Array.isArray(prevEntry.watched) ? prevEntry.watched : [];
  const epSignature = `${ep.season || 1}:${ep.episode}`;

  if (!watchedList.includes(epSignature)) {
    watchedList.push(epSignature);
  }

  history.lastReleaseId = releaseKey;
  history.releases[releaseKey] = {
    season: ep.season || 1,
    episode: ep.episode,
    label: ep.label,
    source: source,
    watched: watchedList,
    updatedAt: Date.now(),
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Игнорируем переполнение хранилища
  }
}

function getSavedReleaseProgress(release) {
  if (!release) return null;
  const releaseKey = String(release.id || "");
  if (!releaseKey) return null;

  const history = loadWatchHistory();
  return history.releases[releaseKey] || null;
}

function openReleaseWithSavedProgress(releaseIdx) {
  const release = RELEASES[releaseIdx];
  if (!release || !release.episodes.length) return false;

  const saved = getSavedReleaseProgress(release);
  currentReleaseIdx = releaseIdx;

  if (saved) {
    if (saved.source === "vk" || saved.source === "kodik") {
      preferredSource = saved.source;
    }
    const foundEpIdx = release.episodes.findIndex(
      (item) =>
        item.episode === saved.episode && (item.season || 1) === (saved.season || 1)
    );
    currentEpisodeIdx =
      foundEpIdx !== -1 ? foundEpIdx : Math.max(0, release.episodes.length - 1);
  } else {
    currentEpisodeIdx = Math.max(0, release.episodes.length - 1);
  }

  renderPlayer();
  return true;
}

function restoreLastWatchedSession() {
  const history = loadWatchHistory();
  if (!history.lastReleaseId) return false;

  const foundReleaseIdx = RELEASES.findIndex(
    (rel) => String(rel.id || "") === String(history.lastReleaseId)
  );
  if (foundReleaseIdx === -1) return false;

  return openReleaseWithSavedProgress(foundReleaseIdx);
}

// --- Прямые ссылки на серии (#id=...&s=...&ep=...&src=...) ---
function buildShareUrl() {
  const release = RELEASES[currentReleaseIdx];
  const url = new URL(window.location.href);
  if (!release) return url.toString();

  const ep = release.episodes[currentEpisodeIdx] || release.episodes[0];
  const params = new URLSearchParams();
  params.set("id", String(release.id || currentReleaseIdx));
  if (ep) {
    params.set("s", String(ep.season || 1));
    params.set("ep", String(ep.episode || currentEpisodeIdx + 1));
  }
  params.set("src", preferredSource);

  url.hash = params.toString();
  return url.toString();
}

function syncUrlHash() {
  const release = RELEASES[currentReleaseIdx];
  if (!release) return;
  history.replaceState(null, "", buildShareUrl());
}

function applyInitialHashFromUrl() {
  const rawHash = window.location.hash.replace(/^#/, "");
  if (!rawHash) return false;

  const params = new URLSearchParams(rawHash);
  const targetId = params.get("id");
  const targetSeason = Number(params.get("s") || "1");
  const targetEp = Number(params.get("ep") || "0");
  const targetSrc = params.get("src");

  if (!targetId) return false;

  const foundReleaseIdx = RELEASES.findIndex(
    (rel, idx) => String(rel.id || idx) === targetId
  );
  if (foundReleaseIdx === -1) return false;

  if (targetSrc === "vk" || targetSrc === "kodik") {
    preferredSource = targetSrc;
  }

  currentReleaseIdx = foundReleaseIdx;
  const release = RELEASES[foundReleaseIdx];

  if (targetEp > 0) {
    const foundEpIdx = release.episodes.findIndex(
      (item) => item.episode === targetEp && (item.season || 1) === targetSeason
    );
    currentEpisodeIdx =
      foundEpIdx !== -1 ? foundEpIdx : Math.max(0, release.episodes.length - 1);
  } else {
    currentEpisodeIdx = Math.max(0, release.episodes.length - 1);
  }

  renderPlayer();
  return true;
}

// --- Описание, статус, возраст и жанры релиза под плеером ---
function renderReleaseDetails(release) {
  if (!releaseDetailsEl || !release) return;

  const badges = [];

  if (release.status_label) {
    const statusMod =
      release.status === "ongoing"
        ? "meta-badge--ongoing"
        : release.status === "released"
          ? "meta-badge--released"
          : "";
    badges.push(
      `<span class="meta-badge ${statusMod}">${escapeHtml(release.status_label)}</span>`
    );
  }

  if (release.age_rating) {
    badges.push(
      `<span class="meta-badge meta-badge--age">${escapeHtml(release.age_rating)}</span>`
    );
  }

  if (release.year) {
    badges.push(`<span class="meta-badge">${escapeHtml(String(release.year))} г.</span>`);
  }

  const epProgress =
    release.episodes_total && release.episodes_total > release.episodes_count
      ? `Вышло серий: ${release.episodes_count} из ${release.episodes_total}`
      : `Серий: ${release.episodes_count}`;
  badges.push(`<span class="meta-badge">${escapeHtml(epProgress)}</span>`);

  const genres = Array.isArray(release.genres) ? release.genres : [];
  const hasContent = badges.length || genres.length || release.description;

  if (!hasContent) {
    releaseDetailsEl.hidden = true;
    return;
  }

  releaseDetailsEl.hidden = false;
  releaseBadgesEl.innerHTML = badges.join("");
  releaseGenresEl.innerHTML = genres
    .map((g) => `<span class="genre-pill">${escapeHtml(g)}</span>`)
    .join("");
  releaseDescEl.textContent = release.description || "";
}

// --- Главный рендер плеера ---
function renderPlayer() {
  const release = RELEASES[currentReleaseIdx];
  if (!release || !release.episodes.length) {
    currentTitle.textContent = "Релизы пока не добавлены";
    episodeNav.style.display = "none";
    if (releaseDetailsEl) releaseDetailsEl.hidden = true;
    return;
  }

  const totalEpisodes = release.episodes.length;
  currentEpisodeIdx = Math.max(0, Math.min(currentEpisodeIdx, totalEpisodes - 1));
  const ep = release.episodes[currentEpisodeIdx];

  const hasKodik = Boolean(ep.kodik);
  const hasVk = Boolean(ep.vk);

  let activeSource = preferredSource;
  if (activeSource === "vk" && !hasVk && hasKodik) {
    activeSource = "kodik";
  } else if (activeSource === "kodik" && !hasKodik && hasVk) {
    activeSource = "vk";
  }

  sourceTabs.forEach((btn) => {
    const src = btn.dataset.source;
    const isAvailable = src === "kodik" ? hasKodik : hasVk;
    btn.disabled = !isAvailable;
    btn.classList.toggle("active", src === activeSource);
    btn.title = isAvailable ? "" : "Эта серия пока не загружена в данный плеер";
  });

  currentTitle.textContent = `${release.title} — ${ep.label}`;
  const sourceLabel = activeSource === "vk" ? "Плеер ВКонтакте" : "Плеер Kodik";
  currentSubtitle.textContent = release.translation
    ? `${sourceLabel} • Озвучка: ${release.translation}`
    : sourceLabel;

  const targetUrl = activeSource === "vk" ? ep.vk : ep.kodik;
  if (targetUrl && playerFrame.src !== targetUrl) {
    playerFrame.src = targetUrl;
  }

  releaseSelect.value = String(currentReleaseIdx);

  episodeNav.style.display = "flex";
  prevEpBtn.style.display = totalEpisodes > 1 ? "inline-flex" : "none";
  nextEpBtn.style.display = totalEpisodes > 1 ? "inline-flex" : "none";
  prevEpBtn.disabled = currentEpisodeIdx === 0;
  nextEpBtn.disabled = currentEpisodeIdx >= totalEpisodes - 1;
  episodeCounter.textContent =
    totalEpisodes > 1 ? `${ep.label} (${currentEpisodeIdx + 1} из ${totalEpisodes})` : ep.label;

  saveWatchProgress(release, ep, activeSource);
  syncUrlHash();

  const savedProgress = getSavedReleaseProgress(release);
  const watchedSet = new Set(savedProgress?.watched || []);

  episodesBar.innerHTML = release.episodes
    .map((item, idx) => {
      const activeClass = idx === currentEpisodeIdx ? "active" : "";
      const vkBadgeClass = item.vk ? "ep-btn--has-vk" : "";
      const epSig = `${item.season || 1}:${item.episode}`;
      const watchedClass = watchedSet.has(epSig) ? "ep-btn--watched" : "";
      return `
        <button class="ep-btn ${activeClass} ${vkBadgeClass} ${watchedClass}" data-ep="${idx}" type="button">
          ${item.label}
        </button>
      `;
    })
    .join("");

  episodesBar.querySelectorAll(".ep-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      goToEpisode(Number(btn.dataset.ep));
    });
  });

  const activeEpBtn = episodesBar.querySelector(".ep-btn.active");
  if (activeEpBtn) {
    activeEpBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }

  renderReleaseDetails(release);
}

function goToEpisode(index) {
  const release = RELEASES[currentReleaseIdx];
  if (!release || index < 0 || index >= release.episodes.length) return;
  currentEpisodeIdx = index;
  renderPlayer();
  renderCatalogGrid();
}

function selectRelease(releaseIdx, openLatestEpisode = true) {
  currentReleaseIdx = releaseIdx;
  const release = RELEASES[releaseIdx];
  currentEpisodeIdx =
    openLatestEpisode && release ? Math.max(0, release.episodes.length - 1) : 0;
  renderPlayer();
}

function initPlayerControls() {
  sourceTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      preferredSource = btn.dataset.source;
      renderPlayer();
    });
  });

  prevEpBtn.addEventListener("click", () => goToEpisode(currentEpisodeIdx - 1));
  nextEpBtn.addEventListener("click", () => goToEpisode(currentEpisodeIdx + 1));

  if (shareEpBtn) {
    shareEpBtn.addEventListener("click", async () => {
      const release = RELEASES[currentReleaseIdx];
      if (!release) return;
      const ep = release.episodes[currentEpisodeIdx] || release.episodes[0];
      try {
        await copyTextToClipboard(buildShareUrl());
        showToast(`Ссылка на «${release.title} — ${ep.label}» скопирована!`);
      } catch {
        showToast("Не удалось скопировать ссылку автоматически");
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (!e.altKey) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToEpisode(currentEpisodeIdx - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goToEpisode(currentEpisodeIdx + 1);
    }
  });

  window.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.key === "kodik_player_video_ended") {
      const release = RELEASES[currentReleaseIdx];
      if (release && currentEpisodeIdx < release.episodes.length - 1) {
        goToEpisode(currentEpisodeIdx + 1);
      }
    }
  });
}

// --- Каталог релизов: поиск и фильтры ---
function populateGenreFilter() {
  if (!genreFilterSelect) return;

  const genreCounts = new Map();
  RELEASES.forEach((rel) => {
    const genres = Array.isArray(rel.genres) ? rel.genres : [];
    genres.forEach((g) => {
      const clean = String(g).trim();
      if (clean) {
        genreCounts.set(clean, (genreCounts.get(clean) || 0) + 1);
      }
    });
  });

  const sortedGenres = [...genreCounts.entries()].sort((a, b) =>
    a[0].localeCompare(b[0], "ru")
  );

  genreFilterSelect.innerHTML = [
    `<option value="all">Все жанры (${RELEASES.length})</option>`,
    ...sortedGenres.map(
      ([genre, count]) =>
        `<option value="${escapeAttr(genre)}">${escapeHtml(genre)} (${count})</option>`
    ),
  ].join("");

  genreFilterSelect.style.display = sortedGenres.length ? "inline-block" : "none";
}

function updateStatusFilterCounters() {
  if (!statusFilterGroup) return;

  const totalCount = RELEASES.length;
  const ongoingCount = RELEASES.filter((r) => r.status === "ongoing").length;
  const releasedCount = RELEASES.filter((r) => r.status === "released").length;

  const labels = {
    all: `Все (${totalCount})`,
    ongoing: `Онгоинги (${ongoingCount})`,
    released: `Вышедшие (${releasedCount})`,
  };

  statusFilterGroup.querySelectorAll(".filter-chip").forEach((btn) => {
    const st = btn.dataset.status;
    if (labels[st]) {
      btn.textContent = labels[st];
    }
    btn.classList.toggle("active", st === activeCatalogStatus);
  });
}

function initCatalogFilters() {
  if (statusFilterGroup) {
    statusFilterGroup.querySelectorAll(".filter-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCatalogStatus = btn.dataset.status || "all";
        catalogVisibleLimit = CATALOG_PAGE_STEP;
        updateStatusFilterCounters();
        renderCatalogGrid();
      });
    });
  }

  if (genreFilterSelect) {
    genreFilterSelect.addEventListener("change", (e) => {
      activeCatalogGenre = e.target.value || "all";
      catalogVisibleLimit = CATALOG_PAGE_STEP;
      renderCatalogGrid();
    });
  }

  if (catalogSearchInput) {
    catalogSearchInput.addEventListener("input", () => {
      catalogVisibleLimit = CATALOG_PAGE_STEP;
      renderCatalogGrid();
    });
  }

  if (catalogMoreBtn) {
    catalogMoreBtn.addEventListener("click", () => {
      catalogVisibleLimit += CATALOG_PAGE_STEP;
      renderCatalogGrid();
    });
  }
}

function renderCatalogGrid() {
  const catalogGrid = document.getElementById("catalog-grid");
  const normalizedQuery = (catalogSearchInput?.value || "").trim().toLowerCase();

  const filtered = RELEASES.map((rel, idx) => ({ rel, idx })).filter(({ rel }) => {
    if (activeCatalogStatus !== "all" && rel.status !== activeCatalogStatus) {
      return false;
    }

    if (activeCatalogGenre !== "all") {
      const genres = Array.isArray(rel.genres) ? rel.genres : [];
      if (!genres.includes(activeCatalogGenre)) {
        return false;
      }
    }

    if (normalizedQuery) {
      const titleMatch = (rel.title || "").toLowerCase().includes(normalizedQuery);
      const origMatch = (rel.orig_title || "").toLowerCase().includes(normalizedQuery);
      const yearMatch = String(rel.year || "").includes(normalizedQuery);
      if (!titleMatch && !origMatch && !yearMatch) {
        return false;
      }
    }

    return true;
  });

  if (!filtered.length) {
    if (catalogMoreWrap) catalogMoreWrap.hidden = true;
    catalogGrid.innerHTML = `
      <div class="empty-state">
        По выбранным фильтрам релизы не найдены.
        <br />
        <button type="button" class="ep-btn" style="margin-top: 12px;" onclick="resetCatalogFilters()">
          Сбросить фильтры
        </button>
      </div>
    `;
    return;
  }

  const visibleSlice = filtered.slice(0, catalogVisibleLimit);
  if (catalogMoreWrap && catalogMoreBtn) {
    const remaining = filtered.length - visibleSlice.length;
    catalogMoreWrap.hidden = remaining <= 0;
    if (remaining > 0) {
      catalogMoreBtn.textContent = `Показать ещё (осталось ${remaining})`;
    }
  }

  const history = loadWatchHistory();

  catalogGrid.innerHTML = visibleSlice
    .map(({ rel, idx }) => {
      const statusBadge = rel.status_label
        ? `<span class="release-card__status ${rel.status === "ongoing" ? "release-card__status--ongoing" : ""}">${escapeHtml(rel.status_label)}</span>`
        : "";

      const saved = history.releases[String(rel.id || "")];
      const progressBadge = saved?.label
        ? `<div class="release-card__progress">▶ Продолжить: ${escapeHtml(saved.label)}</div>`
        : "";

      return `
        <div class="release-card" data-rel="${idx}">
          <div class="release-card__poster-wrap">
            <img class="release-card__poster" src="${rel.poster || ""}" alt="${escapeHtml(rel.title)}" loading="lazy" />
            ${statusBadge}
          </div>
          <div class="release-card__info">
            <div class="release-card__title">${escapeHtml(rel.title)}</div>
            <div class="release-card__meta">
              ${rel.year ? rel.year + " • " : ""}Серий: ${rel.episodes_count}
            </div>
            ${progressBadge}
          </div>
        </div>
      `;
    })
    .join("");

  catalogGrid.querySelectorAll(".release-card").forEach((card) => {
    card.addEventListener("click", () => {
      openReleaseWithSavedProgress(Number(card.dataset.rel));
      renderCatalogGrid();
      document.getElementById("player-section").scrollIntoView({ behavior: "smooth" });
    });
  });
}

window.resetCatalogFilters = function () {
  activeCatalogStatus = "all";
  activeCatalogGenre = "all";
  catalogVisibleLimit = CATALOG_PAGE_STEP;
  if (catalogSearchInput) catalogSearchInput.value = "";
  if (genreFilterSelect) genreFilterSelect.value = "all";
  updateStatusFilterCounters();
  renderCatalogGrid();
};

async function loadKodikReleases() {
  const catalogGrid = document.getElementById("catalog-grid");

  try {
    const resp = await fetch(`releases.json?v=${Date.now()}`);
    if (!resp.ok) throw new Error("Не удалось загрузить releases.json");

    const data = await resp.json();
    RELEASES = data.items || [];

    if (!RELEASES.length) {
      catalogGrid.innerHTML = "<p>Список релизов пуст. Запустите обновление в GitHub Actions.</p>";
      return;
    }

    releaseSelect.innerHTML = RELEASES.map(
      (rel, idx) =>
        `<option value="${idx}">${escapeHtml(rel.title)} (${rel.episodes_count} сер.)</option>`
    ).join("");

    releaseSelect.addEventListener("change", (e) => {
      openReleaseWithSavedProgress(Number(e.target.value));
      renderCatalogGrid();
    });

    populateGenreFilter();
    updateStatusFilterCounters();
    initCatalogFilters();

    if (!applyInitialHashFromUrl() && !restoreLastWatchedSession()) {
      selectRelease(0, true);
    }
    renderCatalogGrid();
  } catch (err) {
    catalogGrid.innerHTML = `<p>Ошибка загрузки каталога: ${err.message}</p>`;
  }
}

// --- Лента постов ВК: хэштеги, ссылки, разворачивание и галерея ---
function extractPostHashtags(text) {
  const matches = (text || "").match(/#[а-яёa-z0-9_]+/gi) || [];
  return [...new Set(matches.map((tag) => tag.toLowerCase()))];
}

function makePreviewText(text) {
  if (!text) return { isLong: false, preview: "" };

  const lines = text.split("\n");
  const tooManyLines = lines.length > 5;
  const tooManyChars = text.length > POST_PREVIEW_LIMIT;

  if (!tooManyLines && !tooManyChars) {
    return { isLong: false, preview: text };
  }

  let cut = tooManyLines ? lines.slice(0, 5).join("\n") : text;
  if (cut.length > POST_PREVIEW_LIMIT) {
    cut = cut.slice(0, POST_PREVIEW_LIMIT);
    const lastSpace = cut.lastIndexOf(" ");
    if (lastSpace > POST_PREVIEW_LIMIT * 0.6) {
      cut = cut.slice(0, lastSpace);
    }
  }

  return {
    isLong: true,
    preview: cut.trimEnd() + "…",
  };
}

function formatPostText(rawText) {
  if (!rawText) return "";

  let safe = escapeHtml(rawText);

  safe = safe.replace(
    /\[(club\d+|public\d+|id\d+|event\d+)\|([^\]]+)\]/gi,
    (_, slug, label) =>
      `<a class="post-link" href="https://vk.com/${slug}" target="_blank" rel="noopener noreferrer">${label}</a>`
  );

  safe = safe.replace(
    /(https?:\/\/[^\s<]+?)([.,!?;:)\]]*(?=\s|$|<))/gi,
    (_, url, trailing) =>
      `<a class="post-link" href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>${trailing}`
  );

  safe = safe.replace(
    /(^|[\s(>])(#[а-яёa-z0-9_]+)(?:@[а-яёa-z0-9_.]+)?/gi,
    (_, prefix, tag) => {
      const normalizedTag = tag.toLowerCase();
      return `${prefix}<button type="button" class="post-hashtag" data-tag="${escapeAttr(normalizedTag)}">${escapeHtml(tag)}</button>`;
    }
  );

  return safe;
}

function renderHashtagBar() {
  if (!hashtagBar) return;

  const counts = new Map();
  ALL_POSTS.forEach((post) => {
    post.hashtags.forEach((tag) => {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    });
  });

  if (!counts.size) {
    hashtagBar.style.display = "none";
    return;
  }

  hashtagBar.style.display = "flex";
  const sortedTags = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  const buttonsHtml = [
    `<button type="button" class="tag-chip ${activeHashtag === "all" ? "active" : ""}" data-tag="all">Все посты (${ALL_POSTS.length})</button>`,
    ...sortedTags.map(
      ([tag, count]) =>
        `<button type="button" class="tag-chip ${activeHashtag === tag ? "active" : ""}" data-tag="${escapeAttr(tag)}">${escapeHtml(tag)} (${count})</button>`
    ),
  ];

  hashtagBar.innerHTML = buttonsHtml.join("");

  hashtagBar.querySelectorAll(".tag-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      activeHashtag = chip.dataset.tag;
      renderHashtagBar();
      renderPostsGrid();
    });
  });
}

function applyHashtagFilter(tag) {
  activeHashtag = tag;
  renderHashtagBar();
  renderPostsGrid();

  if (hashtagBar) {
    hashtagBar.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function buildPostMediaHtml(post, visibleIdx) {
  const imgs = Array.isArray(post.images) && post.images.length
    ? post.images
    : post.image
      ? [post.image]
      : [];

  if (!imgs.length) return "";

  const badgeHtml =
    imgs.length > 1
      ? `<span class="post-media__badge">📷 ${imgs.length} фото</span>`
      : "";

  let thumbsHtml = "";
  if (imgs.length > 1) {
    const thumbList = imgs.slice(1, 5);
    const remaining = imgs.length - 5;

    thumbsHtml = `
      <div class="post-thumbs">
        ${thumbList
          .map((src, i) => {
            const realIndex = i + 1;
            const isLastWithMore = i === 3 && remaining > 0;
            return `
              <button type="button" class="post-thumb-btn" data-visible-idx="${visibleIdx}" data-img-idx="${realIndex}" aria-label="Открыть фото ${realIndex + 1}">
                <img src="${src}" alt="Миниатюра ${realIndex + 1}" loading="lazy" />
                ${isLastWithMore ? `<span class="post-thumb-more">+${remaining}</span>` : ""}
              </button>
            `;
          })
          .join("")}
      </div>
    `;
  }

  return `
    <div class="post-media">
      <img
        class="post-card__img"
        src="${imgs[0]}"
        alt="Обложка поста"
        loading="lazy"
        data-visible-idx="${visibleIdx}"
        data-img-idx="0"
      />
      ${badgeHtml}
      ${thumbsHtml}
    </div>
  `;
}

function renderPostsGrid() {
  const grid = document.getElementById("posts-grid");
  const visiblePosts =
    activeHashtag === "all"
      ? ALL_POSTS
      : ALL_POSTS.filter((p) => p.hashtags.includes(activeHashtag));

  if (!visiblePosts.length) {
    grid.innerHTML = `<div class="empty-state">Постов с хэштегом ${escapeHtml(activeHashtag)} не найдено.</div>`;
    return;
  }

  grid.innerHTML = visiblePosts
    .map((post, idx) => {
      const mediaHtml = buildPostMediaHtml(post, idx);

      const videoBtnHtml = post.video_embed
        ? `<button type="button" class="ep-btn" onclick="playVkVideo('${escapeAttr(post.video_embed)}')">Смотреть видео из ВК</button>`
        : "";

      const { isLong, preview } = makePreviewText(post.text);
      const expandBtnHtml = isLong
        ? `<button type="button" class="post-expand-btn" data-expanded="false" onclick="togglePostText(this)">Показать полностью</button>`
        : "";

      return `
        <article class="post-card" data-post-idx="${idx}" data-post-id="${escapeAttr(String(post.id))}">
          ${mediaHtml}
          <div class="post-card__body">
            <div class="post-card__date">${escapeHtml(post.date)}</div>
            <div class="post-card__text" data-full="${escapeAttr(post.text)}" data-preview="${escapeAttr(preview)}">${formatPostText(preview)}</div>
            ${expandBtnHtml}
            <div class="post-card__actions">
              ${videoBtnHtml}
              <button type="button" class="post-share-btn" onclick="shareVkPost('${escapeAttr(String(post.id))}')" title="Скопировать прямую ссылку на этот пост">🔗 Поделиться</button>
              <a class="btn-link" href="${escapeAttr(post.url)}" target="_blank" rel="noopener noreferrer">Открыть в ВК</a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-visible-idx][data-img-idx]").forEach((el) => {
    el.addEventListener("click", () => {
      const post = visiblePosts[Number(el.dataset.visibleIdx)];
      if (!post) return;
      const imgs = Array.isArray(post.images) && post.images.length
        ? post.images
        : post.image
          ? [post.image]
          : [];
      openPostGallery(imgs, Number(el.dataset.imgIdx));
    });
  });
}

document.getElementById("posts-grid").addEventListener("click", (e) => {
  const tagBtn = e.target.closest(".post-hashtag");
  if (!tagBtn) return;

  const tag = tagBtn.dataset.tag;
  if (tag) {
    applyHashtagFilter(activeHashtag === tag ? "all" : tag);
  }
});

window.togglePostText = function (btn) {
  const cardBody = btn.closest(".post-card__body");
  const textEl = cardBody.querySelector(".post-card__text");
  const isExpanded = btn.dataset.expanded === "true";

  if (isExpanded) {
    textEl.innerHTML = formatPostText(textEl.dataset.preview);
    btn.textContent = "Показать полностью";
    btn.dataset.expanded = "false";
    cardBody.closest(".post-card").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } else {
    textEl.innerHTML = formatPostText(textEl.dataset.full);
    btn.textContent = "Свернуть";
    btn.dataset.expanded = "true";
  }
};

function buildPostShareUrl(postId) {
  const url = new URL(window.location.href);
  const params = new URLSearchParams();
  params.set("post", String(postId));
  url.hash = params.toString();
  return url.toString();
}

window.shareVkPost = async function (postId) {
  const shareUrl = buildPostShareUrl(postId);
  history.replaceState(null, "", shareUrl);

  try {
    await copyTextToClipboard(shareUrl);
    showToast("Ссылка на пост скопирована в буфер обмена!");
  } catch {
    showToast("Не удалось скопировать ссылку автоматически");
  }
};

function scrollToPostFromHash() {
  const rawHash = window.location.hash.replace(/^#/, "");
  if (!rawHash) return;

  const params = new URLSearchParams(rawHash);
  const targetPostId = params.get("post");
  if (!targetPostId) return;

  if (activeHashtag !== "all") {
    activeHashtag = "all";
    renderHashtagBar();
    renderPostsGrid();
  }

  const cardEl = document.querySelector(`.post-card[data-post-id="${CSS.escape(targetPostId)}"]`);
  if (!cardEl) return;

  cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
  cardEl.classList.add("post-card--highlight");
  setTimeout(() => {
    cardEl.classList.remove("post-card--highlight");
  }, 2800);
}

window.playVkVideo = function (embedUrl) {
  currentTitle.textContent = "Видео из поста ВКонтакте";
  currentSubtitle.textContent = "Плеер ВКонтакте";
  episodeNav.style.display = "none";
  episodesBar.innerHTML = "";
  if (releaseDetailsEl) releaseDetailsEl.hidden = true;
  sourceTabs.forEach((btn) => {
    btn.disabled = btn.dataset.source !== "vk";
    btn.classList.toggle("active", btn.dataset.source === "vk");
  });
  playerFrame.src = embedUrl;
  document.getElementById("player-section").scrollIntoView({ behavior: "smooth" });
};

async function loadVkPosts() {
  const grid = document.getElementById("posts-grid");

  try {
    const response = await fetch(`posts.json?v=${Date.now()}`);
    if (!response.ok) throw new Error("Не удалось загрузить posts.json");

    const data = await response.json();
    initVkSubscribeWidget(data.group_id, data.group_url);

    const rawPosts = data.items || [];
    if (!rawPosts.length) {
      grid.innerHTML = "<p>Постов пока нет.</p>";
      return;
    }

    ALL_POSTS = rawPosts.map((post) => ({
      ...post,
      hashtags: extractPostHashtags(post.text),
    }));

    renderHashtagBar();
    renderPostsGrid();
    scrollToPostFromHash();
  } catch (err) {
    grid.innerHTML = `<p>Ошибка загрузки ленты: ${err.message}</p>`;
  }
}

// --- Лайтбокс для галереи изображений постов ---
let lightboxImages = [];
let lightboxIndex = 0;

const lightboxEl = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCounter = document.getElementById("lightbox-counter");
const lightboxPrev = document.getElementById("lightbox-prev");
const lightboxNext = document.getElementById("lightbox-next");
const lightboxClose = document.getElementById("lightbox-close");

function updateLightboxView() {
  if (!lightboxImages.length) return;
  const total = lightboxImages.length;
  lightboxIndex = (lightboxIndex + total) % total;

  lightboxImg.src = lightboxImages[lightboxIndex];
  lightboxCounter.textContent = `${lightboxIndex + 1} / ${total}`;

  const showArrows = total > 1;
  lightboxPrev.style.display = showArrows ? "flex" : "none";
  lightboxNext.style.display = showArrows ? "flex" : "none";
}

function openPostGallery(images, startIndex = 0) {
  if (!Array.isArray(images) || !images.length) return;
  lightboxImages = images;
  lightboxIndex = startIndex;
  updateLightboxView();

  lightboxEl.classList.add("open");
  lightboxEl.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closePostGallery() {
  lightboxEl.classList.remove("open");
  lightboxEl.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  lightboxImg.src = "";
}

function initLightboxControls() {
  if (!lightboxEl) return;

  lightboxPrev.addEventListener("click", (e) => {
    e.stopPropagation();
    lightboxIndex -= 1;
    updateLightboxView();
  });

  lightboxNext.addEventListener("click", (e) => {
    e.stopPropagation();
    lightboxIndex += 1;
    updateLightboxView();
  });

  lightboxClose.addEventListener("click", closePostGallery);

  lightboxEl.addEventListener("click", (e) => {
    if (e.target === lightboxEl) {
      closePostGallery();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (!lightboxEl.classList.contains("open")) return;
    if (e.key === "Escape") {
      closePostGallery();
    } else if (e.key === "ArrowLeft") {
      lightboxIndex -= 1;
      updateLightboxView();
    } else if (e.key === "ArrowRight") {
      lightboxIndex += 1;
      updateLightboxView();
    }
  });

  let touchStartX = 0;
  lightboxEl.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true }
  );

  lightboxEl.addEventListener(
    "touchend",
    (e) => {
      const diffX = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(diffX) > 45 && lightboxImages.length > 1) {
        lightboxIndex += diffX < 0 ? 1 : -1;
        updateLightboxView();
      }
    },
    { passive: true }
  );
}

// --- Запуск приложения ---
initPlayerControls();
initLightboxControls();
loadStudioSocials();
loadKodikReleases();
loadVkPosts();
