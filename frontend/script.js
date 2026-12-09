const DEFAULT_SETTINGS = {
  theme: "paper",
  fontFamily: "serif",
  fontSize: 19,
  lineHeight: 1.9,
  pageWidth: 760,
  textColor: "#2d332f",
  backgroundColor: "#f5f1e7",
};

const THEME_PRESETS = {
  paper: { backgroundColor: "#f5f1e7", textColor: "#2d332f" },
  sepia: { backgroundColor: "#eee2cd", textColor: "#473d31" },
  night: { backgroundColor: "#1d211e", textColor: "#d7d5cd" },
  mist: { backgroundColor: "#e7eeee", textColor: "#2e3b38" },
};

const pageNames = {
  shelf: "我的书架",
  manage: "管理图书",
  favorites: "收藏图书",
  history: "阅读历史",
  settings: "阅读设置",
};

const coverThemes = ["dusk", "sage", "navy", "linen", "cosmos", "azure", "earth", "forest", "ink", "rose"];
const categoryOrder = ["全部", "文学", "小说", "历史", "科学", "设计", "哲学", "传记", "技术", "其他", "未分类"];

const state = {
  view: "shelf",
  books: [],
  history: [],
  historyLoading: false,
  filter: "全部",
  sort: "recent",
  search: "",
  viewMode: "grid",
  favorites: new Set(),
  settings: { ...DEFAULT_SETTINGS },
  settingsSaveTimer: null,
  currentBook: null,
  editingBookId: null,
  uploadActive: false,
  toastTimer: null,
  readerToastTimer: null,
  reader: {
    session: 0,
    book: null,
    progress: null,
    bookmarks: [],
    toc: [],
    runtime: null,
    currentPosition: null,
    saveTimer: null,
    lastSavedSignature: "",
    lastLightTheme: "paper",
  },
  wiki: {
    query: "",
    lang: "zh",
    loading: false,
    error: "",
    results: [],
    detail: null,
  },
};

const dom = {
  main: document.getElementById("mainContent"),
  breadcrumb: document.getElementById("breadcrumbCurrent"),
  appShell: document.getElementById("appShell"),
  collapseButton: document.getElementById("collapseButton"),
  mobileMenu: document.getElementById("mobileMenu"),
  sidebarScrim: document.getElementById("sidebarScrim"),
  globalSearch: document.getElementById("globalSearch"),
  topUploadButton: document.getElementById("topUploadButton"),
  shelfCount: document.getElementById("shelfCount"),
  favoriteCount: document.getElementById("favoriteCount"),
  agentFab: document.getElementById("agentFab"),
  agentPanel: document.getElementById("agentPanel"),
  agentHead: document.querySelector(".agent-head"),
  agentScrim: document.getElementById("agentScrim"),
  agentClose: document.getElementById("agentClose"),
  agentSearch: document.getElementById("agentSearch"),
  agentQuery: document.getElementById("agentQuery"),
  wikiLanguage: document.getElementById("wikiLanguage"),
  wikiStatus: document.getElementById("wikiStatus"),
  wikiResults: document.getElementById("wikiResults"),
  reader: document.getElementById("readerScreen"),
  readerBack: document.getElementById("readerBack"),
  readerBookTitle: document.getElementById("readerBookTitle"),
  readerChapterLabel: document.getElementById("readerChapterLabel"),
  readerStage: document.getElementById("readerStage"),
  readerScroll: document.getElementById("readerScroll"),
  readerLoading: document.getElementById("readerLoading"),
  readerProgressLine: document.getElementById("readerProgressLine"),
  readerScrollProgress: document.getElementById("readerScrollProgress"),
  readerFloatingChapter: document.getElementById("readerFloatingChapter"),
  readerFloatingPercentage: document.getElementById("readerFloatingPercentage"),
  readerToast: document.getElementById("readerToast"),
  tocPanel: document.getElementById("tocPanel"),
  tocToggle: document.getElementById("tocToggle"),
  tocClose: document.getElementById("tocClose"),
  tocList: document.getElementById("tocList"),
  tocBookTitle: document.getElementById("tocBookTitle"),
  tocProgressText: document.getElementById("tocProgressText"),
  tocProgressBar: document.getElementById("tocProgressBar"),
  tocBookmarksList: document.getElementById("tocBookmarksList"),
  tocBookmarkCount: document.getElementById("tocBookmarkCount"),
  bookmarkToggle: document.getElementById("bookmarkToggle"),
  readerThemeToggle: document.getElementById("readerThemeToggle"),
  readerSettingsButton: document.getElementById("readerSettings"),
  readerFullscreen: document.getElementById("readerFullscreen"),
  readingSettingsPanel: document.getElementById("readingSettingsPanel"),
  settingsClose: document.getElementById("settingsClose"),
  readerScrim: document.getElementById("readerScrim"),
  fontSizeControl: document.getElementById("fontSizeControl"),
  fontSizeOutput: document.getElementById("fontSizeOutput"),
  lineHeightControl: document.getElementById("lineHeightControl"),
  lineHeightOutput: document.getElementById("lineHeightOutput"),
  pageWidthControl: document.getElementById("pageWidthControl"),
  pageWidthOutput: document.getElementById("pageWidthOutput"),
  themeGrid: document.getElementById("themeGrid"),
  fontOptions: document.getElementById("fontOptions"),
  readerColorOptions: document.getElementById("readerColorOptions"),
  readerBackgroundOptions: document.getElementById("readerBackgroundOptions"),
  resetReadingSettings: document.getElementById("resetReadingSettings"),
  saveReadingSettings: document.getElementById("saveReadingSettings"),
  editModal: document.getElementById("editModal"),
  editModalClose: document.getElementById("editModalClose"),
  editModalCancel: document.getElementById("editModalCancel"),
  editModalSave: document.getElementById("editModalSave"),
  editTitle: document.getElementById("editTitle"),
  editAuthor: document.getElementById("editAuthor"),
  editCategory: document.getElementById("editCategory"),
  editFormat: document.getElementById("editFormat"),
  editDescription: document.getElementById("editDescription"),
  editCoverPreview: document.getElementById("editCoverPreview"),
  editCoverImage: document.getElementById("editCoverImage"),
  editCoverKicker: document.getElementById("editCoverKicker"),
  editCoverTitle: document.getElementById("editCoverTitle"),
  editCoverSubtitle: document.getElementById("editCoverSubtitle"),
  toast: document.getElementById("toast"),
  toastText: document.getElementById("toastText"),
};

function icon(name) {
  return `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

async function apiRequest(path, options = {}) {
  const { method = "GET", body, headers = {}, responseType = "json" } = options;
  const requestHeaders = { Accept: responseType === "text" ? "text/plain" : "application/json", ...headers };
  let requestBody = body;

  if (body != null && !(body instanceof FormData) && typeof body !== "string") {
    requestHeaders["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: requestHeaders,
      body: requestBody,
    });
  } catch {
    throw new ApiError("无法连接服务器，请确认网站服务正在运行。", 0);
  }

  if (response.status === 204) return null;
  if (responseType === "text" && response.ok) return response.text();

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message || `请求失败（HTTP ${response.status}）`,
      response.status,
      payload?.error?.details,
    );
  }
  return payload;
}

function showToast(message) {
  clearTimeout(state.toastTimer);
  dom.toastText.textContent = message;
  dom.toast.classList.add("is-visible");
  state.toastTimer = setTimeout(() => dom.toast.classList.remove("is-visible"), 3200);
}

function showReaderToast(message) {
  clearTimeout(state.readerToastTimer);
  dom.readerToast.textContent = message;
  dom.readerToast.classList.add("is-visible");
  state.readerToastTimer = setTimeout(() => dom.readerToast.classList.remove("is-visible"), 2400);
}

function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value, includeTime = false) {
  if (!value) return "尚未阅读";
  const date = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return "时间未知";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

function relativeTime(value) {
  if (!value) return "尚未阅读";
  const date = new Date(String(value).replace(" ", "T"));
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  if (!Number.isFinite(seconds)) return "时间未知";
  const formatter = new Intl.RelativeTimeFormat("zh-CN", { numeric: "auto" });
  const units = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit);
  }
  return "刚刚";
}

function percentageOf(book) {
  return Math.min(100, Math.max(0, Number(book?.progress?.percentage) || 0));
}

function progressLabel(book) {
  const value = percentageOf(book);
  if (value <= 0) return "未读";
  if (value >= 99.95) return "已读完";
  return `${Math.round(value)}%`;
}

function coverThemeFor(book) {
  const source = `${book?.title || ""}${book?.id || ""}`;
  let hash = 0;
  for (const character of source) hash = (hash * 31 + character.codePointAt(0)) >>> 0;
  return coverThemes[hash % coverThemes.length];
}

function coverMarkup(book) {
  const hasImage = Boolean(book.coverUrl);
  return `
    <div class="book-cover cover-theme-${coverThemeFor(book)} ${hasImage ? "has-cover-image" : ""}" aria-hidden="true">
      ${hasImage ? `<img class="book-cover-image" src="${escapeHtml(book.coverUrl)}" alt="" loading="lazy" />` : ""}
      <span class="book-format">${escapeHtml(book.format)}</span>
      <span class="cover-kicker">${escapeHtml(book.author || "FOLIO LIBRARY")}</span>
      <span class="cover-graphic"></span>
      <span class="cover-title">${escapeHtml(book.title)}</span>
      <span class="cover-subtitle">${escapeHtml(book.category || "私人藏书")}</span>
    </div>
  `;
}

function favoriteButton(book) {
  const active = state.favorites.has(Number(book.id));
  return `
    <button
      class="book-quick-action ${active ? "is-favorite" : ""}"
      type="button"
      data-favorite-id="${book.id}"
      aria-label="${active ? "取消收藏" : "收藏"}《${escapeHtml(book.title)}》"
      title="${active ? "取消收藏" : "收藏"}"
    >
      ${icon("heart")}
    </button>
  `;
}

function bookCard(book) {
  return `
    <article
      class="book-card"
      data-book-open="${book.id}"
      tabindex="0"
      role="button"
      aria-label="阅读《${escapeHtml(book.title)}》"
    >
      <div class="book-cover-shell">
        ${coverMarkup(book)}
        ${favoriteButton(book)}
      </div>
      <div class="book-info">
        <div class="book-info-copy">
          <h3>${escapeHtml(book.title)}</h3>
          <p>${escapeHtml(book.author)} · ${escapeHtml(book.category)}</p>
        </div>
        <span class="book-progress-copy">${progressLabel(book)}</span>
      </div>
      <div class="book-progress" aria-hidden="true">
        <span style="width: ${percentageOf(book)}%"></span>
      </div>
    </article>
  `;
}

function listBookCard(book) {
  return `
    <article
      class="book-card"
      data-book-open="${book.id}"
      tabindex="0"
      role="button"
      aria-label="阅读《${escapeHtml(book.title)}》"
    >
      <div class="book-cover-shell">
        ${coverMarkup(book)}
      </div>
      <div class="book-info">
        <div class="book-info-copy">
          <h3>${escapeHtml(book.title)}</h3>
          <p>${escapeHtml(book.author)} · ${escapeHtml(book.category)} · ${escapeHtml(book.format)}</p>
        </div>
        <span class="book-progress-copy">${escapeHtml(book.progress?.currentChapter || progressLabel(book))}</span>
      </div>
      <div class="book-progress-wrap">
        <div class="history-progress-head">
          <span>阅读进度</span>
          <strong>${progressLabel(book)}</strong>
        </div>
        <div class="book-progress"><span style="width: ${percentageOf(book)}%"></span></div>
      </div>
    </article>
  `;
}

function pageHeading(eyebrow, title, description, actions = "") {
  return `
    <div class="page-heading">
      <div>
        <span class="eyebrow">${eyebrow}</span>
        <h1>${title}</h1>
        <p>${description}</p>
      </div>
      ${actions ? `<div class="heading-actions">${actions}</div>` : ""}
    </div>
  `;
}

function renderStartupError(error) {
  dom.main.innerHTML = `
    <section class="page">
      <div class="empty-state app-error-state">
        <div>
          <span class="empty-state-icon">${icon("info")}</span>
          <h3>无法读取书库</h3>
          <p>${escapeHtml(error.message || "服务器暂时不可用。")}</p>
          <button class="primary-button" type="button" data-retry-app>重新连接</button>
        </div>
      </div>
    </section>
  `;
}

function recentActivityTime(book) {
  const value = book.lastReadAt || book.progress?.updatedAt || book.createdAt || 0;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function sortByRecentActivity(books) {
  return [...books].sort((a, b) => recentActivityTime(b) - recentActivityTime(a));
}

function sortBooks(books) {
  const sorted = [...books];
  if (state.sort === "title") return sorted.sort((a, b) => a.title.localeCompare(b.title, "zh-CN"));
  if (state.sort === "added") {
    return sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  if (state.sort === "progress") return sorted.sort((a, b) => percentageOf(b) - percentageOf(a));
  return sortByRecentActivity(sorted);
}

function filteredBooks() {
  const query = state.search.toLowerCase();
  return sortBooks(
    state.books.filter((book) => {
      const matchesSearch =
        !query ||
        `${book.title} ${book.author} ${book.category} ${book.format}`
          .toLowerCase()
          .includes(query);
      return matchesSearch && (state.filter === "全部" || book.category === state.filter);
    }),
  );
}

function featuredBook() {
  return sortByRecentActivity(state.books)[0] || null;
}

function spotlightMarkup(book) {
  if (!book) {
    return `
      <article class="reading-spotlight onboarding-spotlight">
        <div class="spotlight-content">
          <span class="spotlight-kicker"><i></i> 私人阅读空间</span>
          <h2>从第一本书开始</h2>
          <p class="spotlight-author">上传 EPUB、PDF、MOBI、AZW、AZW3 或 TXT</p>
          <p class="spotlight-quote">你的书库会安静地留在这里，阅读位置、书签与偏好都会自动保存。</p>
          <div class="spotlight-bottom">
            <button class="spotlight-resume" type="button" data-nav="manage">添加第一本书 ${icon("arrow")}</button>
          </div>
        </div>
        <div class="spotlight-visual onboarding-visual" aria-hidden="true">
          <span class="onboarding-book">${icon("plus")}</span>
          <span class="reading-spotlight-index">01</span>
        </div>
      </article>
    `;
  }

  const progress = percentageOf(book);
  const hasReadingActivity = Boolean(book.lastReadAt || book.progress?.updatedAt || progress > 0);
  const actionLabel = hasReadingActivity ? "继续阅读" : "开始阅读";
  return `
    <article class="reading-spotlight">
      <div class="spotlight-content">
        <span class="spotlight-kicker"><i></i> ${hasReadingActivity ? "继续上次阅读" : "最近加入书架"}</span>
        <h2>${escapeHtml(book.title)}</h2>
        <p class="spotlight-author">${escapeHtml(book.author)} · ${escapeHtml(book.category)}</p>
        <p class="spotlight-quote">${escapeHtml((book.description || "打开书页，继续这段阅读。").slice(0, 130))}</p>
        <div class="spotlight-bottom">
          <button class="spotlight-resume" type="button" data-book-open="${book.id}">
            ${actionLabel} ${icon("arrow")}
          </button>
          <div class="spotlight-progress-copy">
            <div>
              <span>${escapeHtml(book.progress?.currentChapter || progressLabel(book))}</span>
              <strong>${Math.round(progress)}%</strong>
            </div>
            <div class="spotlight-progress-track"><span style="width:${progress}%"></span></div>
          </div>
        </div>
      </div>
      <div class="spotlight-visual">
        <div class="featured-book featured-book-dynamic cover-theme-${coverThemeFor(book)}">
          ${
            book.coverUrl
              ? `<img class="featured-cover-image" src="${escapeHtml(book.coverUrl)}" alt="" />`
              : `<span class="featured-book-top">${escapeHtml(book.author)}</span>
                 <span class="featured-book-art"></span>
                 <span class="featured-book-title">${escapeHtml(book.title)}</span>
                 <span class="featured-book-sub">${escapeHtml(book.category)} · ${escapeHtml(book.format)}</span>`
          }
        </div>
        <span class="reading-spotlight-index">${String(book.id).padStart(2, "0").slice(-2)}</span>
      </div>
    </article>
  `;
}

function renderShelf() {
  const books = filteredBooks();
  const availableCategories = [
    "全部",
    ...categoryOrder
      .filter((category) => category !== "全部")
      .filter((category) => state.books.some((book) => book.category === category)),
  ];
  const readingCount = state.books.filter(
    (book) => percentageOf(book) > 0 && percentageOf(book) < 99.95,
  ).length;

  return `
    <section class="page" aria-labelledby="shelfTitle">
      <div class="page-heading">
        <div>
          <span class="eyebrow">PRIVATE LIBRARY</span>
          <h1 id="shelfTitle">我的书架</h1>
          <p>${state.books.length ? `共 ${state.books.length} 本藏书，${readingCount} 本正在阅读中。` : "书架还是空的，添加一本书开始阅读。"}</p>
        </div>
      </div>

      ${spotlightMarkup(featuredBook())}

      <section class="shelf-section" aria-labelledby="allBooksTitle">
        <div class="section-heading-row">
          <div class="section-title">
            <h2 id="allBooksTitle">全部图书</h2>
            <span>${books.length} 本</span>
          </div>
          <div class="filter-row" role="group" aria-label="按分类筛选">
            ${availableCategories
              .map(
                (category) => `
                  <button
                    class="filter-chip ${state.filter === category ? "is-active" : ""}"
                    type="button"
                    data-filter="${escapeHtml(category)}"
                    aria-pressed="${state.filter === category}"
                  >${escapeHtml(category)}</button>
                `,
              )
              .join("")}
          </div>
          <div class="shelf-tools">
            <select class="sort-select" id="sortBooks" aria-label="图书排序">
              ${[
                ["recent", "最近阅读"],
                ["added", "最近添加"],
                ["progress", "阅读进度"],
                ["title", "书名"],
              ]
                .map(
                  ([value, label]) =>
                    `<option value="${value}" ${state.sort === value ? "selected" : ""}>${label}</option>`,
                )
                .join("")}
            </select>
            <div class="view-toggle" role="group" aria-label="视图模式">
              <button class="${state.viewMode === "grid" ? "is-active" : ""}" type="button" data-view-mode="grid" aria-label="网格视图" aria-pressed="${state.viewMode === "grid"}">
                ${icon("grid")}
              </button>
              <button class="${state.viewMode === "list" ? "is-active" : ""}" type="button" data-view-mode="list" aria-label="列表视图" aria-pressed="${state.viewMode === "list"}">
                ${icon("list")}
              </button>
            </div>
          </div>
        </div>
        ${
          books.length
            ? `<div class="book-grid ${state.viewMode === "list" ? "is-list" : ""}" id="bookGrid">
                ${books
                  .map((book) => (state.viewMode === "list" ? listBookCard(book) : bookCard(book)))
                  .join("")}
              </div>`
            : `<div class="empty-state">
                <div>
                  <span class="empty-state-icon">${icon(state.books.length ? "search" : "shelf")}</span>
                  <h3>${state.books.length ? "没有找到相关图书" : "你的书架还没有书"}</h3>
                  <p>${state.books.length ? "换一个关键词，或切换至“全部”分类看看。" : "上传电子书后，它们会出现在这里。"}</p>
                  ${state.books.length ? "" : `<button class="primary-button" type="button" data-nav="manage">${icon("plus")} 添加图书</button>`}
                </div>
              </div>`
        }
      </section>
    </section>
  `;
}

function manageRow(book) {
  return `
    <div class="manage-row" data-manage-book="${book.id}">
      <div class="manage-book">
        <div class="manage-thumb ${book.coverUrl ? "has-cover-image" : `cover-theme-${coverThemeFor(book)}`}">
          ${book.coverUrl ? `<img src="${escapeHtml(book.coverUrl)}" alt="" loading="lazy" />` : `<span class="cover-title">${escapeHtml(book.title)}</span>`}
        </div>
        <div class="manage-book-copy">
          <strong>${escapeHtml(book.title)}</strong>
          <span>${escapeHtml(book.author)}</span>
        </div>
      </div>
      <span class="manage-cell">${escapeHtml(book.category)}</span>
      <span class="manage-cell"><i class="format-pill">${escapeHtml(book.format)}</i></span>
      <span class="manage-cell">${escapeHtml(formatBytes(book.size))}</span>
      <div class="row-actions">
        <button type="button" data-action="download" data-book-id="${book.id}" aria-label="下载《${escapeHtml(book.title)}》" title="下载">
          ${icon("download")}
        </button>
        <button type="button" data-action="edit" data-book-id="${book.id}" aria-label="编辑《${escapeHtml(book.title)}》" title="编辑">
          ${icon("edit")}
        </button>
        <button type="button" data-action="delete" data-book-id="${book.id}" aria-label="删除《${escapeHtml(book.title)}》" title="删除">
          ${icon("trash")}
        </button>
      </div>
    </div>
  `;
}

function renderManage() {
  return `
    <section class="page" aria-labelledby="manageTitle">
      ${pageHeading(
        "BOOK FILES",
        '<span id="manageTitle">管理图书</span>',
        "上传、整理并维护你的私人藏书。文件保存在本地 books 目录中。",
      )}

      <div class="manage-overview">
        <div class="upload-zone" id="uploadZone">
          <div class="upload-art" aria-hidden="true">
            <span>${icon("upload")}</span>
          </div>
          <div class="upload-copy">
            <h2>把下一本书带进来</h2>
            <p>将电子书拖放到这里，或从电脑中选择文件。<br />支持批量上传，并自动提取可用的书名、作者与封面。</p>
            <div class="upload-actions">
              <button class="primary-button" type="button" id="chooseFiles">${icon("plus")} 选择文件</button>
              <span>单个文件不超过 50 MB，最多 10 个</span>
            </div>
            <div class="format-row" aria-label="支持的电子书格式">
              <span>EPUB</span><span>PDF</span><span>MOBI</span><span>AZW</span><span>AZW3</span><span>TXT</span>
            </div>
            <input id="bookFileInput" type="file" accept=".epub,.pdf,.mobi,.azw,.azw3,.txt" multiple hidden />
          </div>
        </div>
      </div>

      <div class="upload-activity" id="uploadActivity" aria-live="polite">
        <span class="upload-activity-icon">${icon("format")}</span>
        <div class="upload-activity-copy">
          <div>
            <strong id="uploadFileName">正在准备文件…</strong>
            <span id="uploadProgressText">0%</span>
          </div>
          <div class="upload-activity-track"><i id="uploadProgressBar"></i></div>
        </div>
      </div>

      <section class="manage-list-card" aria-labelledby="libraryListTitle">
        <div class="manage-list-head">
          <div>
            <h2 id="libraryListTitle">全部藏书</h2>
            <p>共 ${state.books.length} 本，占用空间 ${formatBytes(state.books.reduce((sum, book) => sum + Number(book.size || 0), 0))}</p>
          </div>
          <span class="preview-status"><i></i> 本地存储</span>
        </div>
        ${
          state.books.length
            ? `<div class="manage-table">
                <div class="manage-table-head">
                  <span>图书</span><span>分类</span><span>格式</span><span>大小</span><span style="text-align:right">操作</span>
                </div>
                ${state.books.map(manageRow).join("")}
              </div>`
            : `<div class="empty-state compact-empty">
                <div>
                  <span class="empty-state-icon">${icon("folder")}</span>
                  <h3>还没有图书文件</h3>
                  <p>支持 EPUB、PDF、MOBI、AZW、AZW3 和 UTF-8 TXT。</p>
                </div>
              </div>`
        }
      </section>
    </section>
  `;
}

function favoriteCard(book) {
  return `
    <article class="favorite-card" data-book-open="${book.id}" tabindex="0" role="button" aria-label="阅读《${escapeHtml(book.title)}》">
      <div class="book-cover-shell">${coverMarkup(book)}</div>
      <div class="favorite-copy">
        <div class="favorite-top">
          <div>
            <h3>${escapeHtml(book.title)}</h3>
            <p>${escapeHtml(book.author)}</p>
          </div>
          <button type="button" data-favorite-id="${book.id}" aria-label="取消收藏《${escapeHtml(book.title)}》">
            ${icon("heart")}
          </button>
        </div>
        <div class="favorite-tags">
          <span>${escapeHtml(book.category)}</span>
          <span>${escapeHtml(book.format)}</span>
        </div>
        <div class="favorite-bottom">
          <span>阅读进度 ${progressLabel(book)}</span>
          <button type="button" data-book-open="${book.id}">继续阅读 ${icon("arrow")}</button>
        </div>
      </div>
    </article>
  `;
}

function renderFavorites() {
  const favoriteBooks = sortBooks(state.books.filter((book) => state.favorites.has(Number(book.id))));
  return `
    <section class="page" aria-labelledby="favoritesTitle">
      ${pageHeading(
        "FAVORITES",
        '<span id="favoritesTitle">收藏图书</span>',
        `留给未来的阅读清单。你共收藏了 ${favoriteBooks.length} 本书。`,
      )}
      <div class="favorites-layout">
        <div class="favorites-list" id="favoritesList">
          ${
            favoriteBooks.length
              ? favoriteBooks.map(favoriteCard).join("")
              : `<div class="empty-state">
                  <div>
                    <span class="empty-state-icon">${icon("heart")}</span>
                    <h3>收藏夹还是空的</h3>
                    <p>在书架上点击书封右下角的心形按钮即可收藏。</p>
                  </div>
                </div>`
          }
        </div>
      </div>
    </section>
  `;
}

function historyRow(book) {
  const timestamp = book.lastReadAt || book.progress?.updatedAt;
  return `
    <article class="history-row" data-book-open="${book.id}" tabindex="0" role="button" aria-label="继续阅读《${escapeHtml(book.title)}》">
      <div class="history-thumb ${book.coverUrl ? "has-cover-image" : `cover-theme-${coverThemeFor(book)}`}">
        ${book.coverUrl ? `<img src="${escapeHtml(book.coverUrl)}" alt="" loading="lazy" />` : `<span class="cover-title">${escapeHtml(book.title)}</span>`}
      </div>
      <div class="history-book-copy">
        <h3>${escapeHtml(book.title)}</h3>
        <p>${escapeHtml(book.progress?.currentChapter || "已打开阅读")}</p>
      </div>
      <div class="history-progress">
        <div class="history-progress-head">
          <span>${escapeHtml(book.author)}</span>
          <strong>${progressLabel(book)}</strong>
        </div>
        <div class="history-progress-track"><span style="width:${percentageOf(book)}%"></span></div>
      </div>
      <div class="history-time">
        <span>${formatDate(timestamp, true)}</span>
        <button type="button" data-book-open="${book.id}">继续 ${icon("arrow")}</button>
      </div>
    </article>
  `;
}

function groupHistory(items) {
  const groups = new Map();
  for (const book of items) {
    const date = new Date(String(book.lastReadAt || book.progress?.updatedAt || "").replace(" ", "T"));
    if (Number.isNaN(date.getTime())) continue;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const difference = Math.round((today - target) / 86_400_000);
    const label = difference === 0 ? "今天" : difference === 1 ? "昨天" : formatDate(date);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(book);
  }
  return [...groups.entries()];
}

function renderHistory() {
  const groups = groupHistory(state.history);
  return `
    <section class="page" aria-labelledby="historyTitle">
      ${pageHeading(
        "READING TIMELINE",
        '<span id="historyTitle">阅读历史</span>',
        "回到你读过的地方，继续未完成的故事。",
      )}
      <div class="history-layout">
        <div>
          ${
            state.historyLoading
              ? `<div class="empty-state"><div><span class="empty-state-icon">${icon("refresh")}</span><h3>正在读取阅读记录</h3><p>请稍候…</p></div></div>`
              : groups.length
                ? groups
                    .map(
                      ([label, items]) => `
                        <section class="history-date">
                          <div class="history-date-title">
                            <strong>${escapeHtml(label)}</strong><span></span><small>${items.length} 本</small>
                          </div>
                          ${items.map(historyRow).join("")}
                        </section>
                      `,
                    )
                    .join("")
                : `<div class="empty-state">
                    <div>
                      <span class="empty-state-icon">${icon("history")}</span>
                      <h3>还没有阅读记录</h3>
                      <p>打开一本书后，上次阅读的位置会自动记录在这里。</p>
                    </div>
                  </div>`
          }
        </div>
      </div>
    </section>
  `;
}

function renderSettings() {
  const settings = state.settings;
  const themeNames = { paper: "纸张", sepia: "暖褐", night: "夜间", mist: "雾青" };
  const fontNames = { serif: "宋体", sans: "黑体", kai: "楷体" };
  return `
    <section class="page" aria-labelledby="settingsTitle">
      ${pageHeading(
        "READING PREFERENCES",
        '<span id="settingsTitle">阅读设置</span>',
        "默认外观会保存到数据库，并在每次打开阅读器时恢复。",
        `<button class="primary-button" type="button" data-open-reader-settings>${icon("type")} 在阅读器中调整</button>`,
      )}
      <div class="settings-layout">
        <div class="settings-card">
          <div class="settings-card-head">
            <div>
              <h2>当前阅读外观</h2>
              <p>修改后自动保存，也可以打开任意图书进行实时预览</p>
            </div>
            <span class="settings-card-icon">${icon("type")}</span>
          </div>
          <div class="setting-row">
            <div class="setting-copy"><strong>主题</strong><span>阅读页面的背景与文字氛围</span></div>
            <span class="setting-value">${themeNames[settings.theme] || "纸张"}</span>
          </div>
          <div class="setting-row">
            <div class="setting-copy"><strong>正文字体</strong><span>长文阅读使用的字体</span></div>
            <span class="setting-value">${fontNames[settings.fontFamily] || "宋体"}</span>
          </div>
          <div class="setting-row">
            <div class="setting-copy"><strong>字号与行距</strong><span>正文的阅读密度</span></div>
            <span class="setting-value">${settings.fontSize}px · ${settings.lineHeight}</span>
          </div>
          <div class="setting-row">
            <div class="setting-copy"><strong>页面宽度</strong><span>正文区域的最大宽度</span></div>
            <span class="setting-value">${settings.pageWidth}px</span>
          </div>
          <div class="setting-row">
            <div class="setting-copy"><strong>自动保存</strong><span>阅读位置、历史、书签与设置均持久化保存</span></div>
            <span class="saved-indicator">${icon("check")} 已启用</span>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderPage() {
  dom.breadcrumb.textContent = pageNames[state.view];
  document.querySelectorAll(".nav-item[data-nav]").forEach((item) => {
    const active = item.dataset.nav === state.view;
    item.classList.toggle("is-active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });

  if (state.view === "manage") dom.main.innerHTML = renderManage();
  else if (state.view === "favorites") dom.main.innerHTML = renderFavorites();
  else if (state.view === "history") dom.main.innerHTML = renderHistory();
  else if (state.view === "settings") dom.main.innerHTML = renderSettings();
  else dom.main.innerHTML = renderShelf();

  bindRenderedView();
  updateCounts();
  dom.main.scrollTop = 0;
}

function updateCounts() {
  dom.shelfCount.textContent = String(state.books.length);
  dom.favoriteCount.textContent = String(state.favorites.size);
}

function setFavoritesFromBooks() {
  state.favorites = new Set(
    state.books.filter((book) => book.favorite).map((book) => Number(book.id)),
  );
  updateCounts();
}

async function loadBooks() {
  const data = await apiRequest("/books?sort=recent");
  state.books = data.books || [];
  setFavoritesFromBooks();
}

async function navigateTo(view) {
  if (!pageNames[view]) return;
  state.view = view;
  closeMobileNav();
  renderPage();

  if (view === "history") {
    state.historyLoading = true;
    renderPage();
    try {
      const data = await apiRequest("/history");
      state.history = data.history || [];
    } catch (error) {
      showToast(error.message);
      state.history = [];
    } finally {
      state.historyLoading = false;
      if (state.view === "history") renderPage();
    }
  }
}

async function refreshBooks({ render = true } = {}) {
  await loadBooks();
  if (render) renderPage();
}

function closeMobileNav() {
  document.body.classList.remove("mobile-nav-open");
}

function bindRenderedView() {
  const sortSelect = document.getElementById("sortBooks");
  sortSelect?.addEventListener("change", (event) => {
    state.sort = event.target.value;
    renderPage();
  });

  const chooseFiles = document.getElementById("chooseFiles");
  const fileInput = document.getElementById("bookFileInput");
  chooseFiles?.addEventListener("click", () => fileInput?.click());
  fileInput?.addEventListener("change", (event) => uploadFiles(event.target.files));

  const uploadZone = document.getElementById("uploadZone");
  if (uploadZone) {
    ["dragenter", "dragover"].forEach((eventName) => {
      uploadZone.addEventListener(eventName, (event) => {
        event.preventDefault();
        uploadZone.classList.add("is-dragging");
      });
    });
    ["dragleave", "drop"].forEach((eventName) => {
      uploadZone.addEventListener(eventName, (event) => {
        event.preventDefault();
        uploadZone.classList.remove("is-dragging");
      });
    });
    uploadZone.addEventListener("drop", (event) => uploadFiles(event.dataTransfer.files));
  }
}

function uploadFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length || state.uploadActive) return;

  const allowed = new Set([".epub", ".pdf", ".mobi", ".azw", ".azw3", ".txt"]);
  const invalid = files.find((file) => !allowed.has(`.${file.name.split(".").pop().toLowerCase()}`));
  if (invalid) {
    showToast(`不支持 ${invalid.name} 的文件格式`);
    return;
  }
  const tooLarge = files.find((file) => file.size > 50 * 1024 * 1024);
  if (tooLarge) {
    showToast(`${tooLarge.name} 超过 50 MB`);
    return;
  }

  state.uploadActive = true;
  const activity = document.getElementById("uploadActivity");
  const fileName = document.getElementById("uploadFileName");
  const progressText = document.getElementById("uploadProgressText");
  const progressBar = document.getElementById("uploadProgressBar");
  if (!activity || !fileName || !progressText || !progressBar) return;

  activity.classList.add("is-visible");
  fileName.textContent = files.length > 1 ? `${files[0].name} 等 ${files.length} 个文件` : files[0].name;
  progressText.textContent = "0%";
  progressBar.style.width = "0%";

  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));
  const xhr = new XMLHttpRequest();
  xhr.open("POST", "/api/books");
  xhr.responseType = "json";
  xhr.upload.addEventListener("progress", (event) => {
    if (!event.lengthComputable) return;
    const percentage = Math.round((event.loaded / event.total) * 100);
    progressBar.style.width = `${percentage}%`;
    progressText.textContent = `${percentage}%`;
    fileName.textContent =
      files.length > 1 ? `正在上传 ${files.length} 个文件` : files[0].name;
  });
  xhr.addEventListener("load", async () => {
    state.uploadActive = false;
    const payload = xhr.response;
    progressBar.style.width = "100%";
    progressText.textContent = "处理完成";
    try {
      await refreshBooks({ render: state.view === "manage" || state.view === "shelf" });
      const count = Array.isArray(payload?.books) ? payload.books.length : 0;
      if (count) showToast(`已添加 ${count} 本图书`);
      if (Array.isArray(payload?.errors) && payload.errors.length) {
        showToast(payload.errors.map((item) => `${item.filename}：${item.message}`).join("；"));
      }
    } catch (error) {
      showToast(error.message);
    } finally {
      setTimeout(() => {
        activity.classList.remove("is-visible");
        progressBar.style.width = "0%";
      }, 1600);
    }
  });
  xhr.addEventListener("error", () => {
    state.uploadActive = false;
    progressText.textContent = "上传失败";
    showToast("上传失败，请检查服务器连接");
  });
  xhr.addEventListener("abort", () => {
    state.uploadActive = false;
    activity.classList.remove("is-visible");
  });
  xhr.send(formData);
}

async function toggleFavorite(bookId) {
  const id = Number(bookId);
  const book = state.books.find((item) => Number(item.id) === id);
  if (!book) return;
  const active = state.favorites.has(id);
  try {
    await apiRequest(`/books/${id}/favorite`, { method: active ? "DELETE" : "PUT" });
    if (active) state.favorites.delete(id);
    else state.favorites.add(id);
    book.favorite = !active;
    updateCounts();
    showToast(active ? `已取消收藏《${book.title}》` : `已收藏《${book.title}》`);
    if (state.view === "favorites") renderPage();
    else {
      document.querySelectorAll(`[data-favorite-id="${id}"]`).forEach((button) => {
        button.classList.toggle("is-favorite", !active);
        button.setAttribute("aria-label", `${active ? "收藏" : "取消收藏"}《${book.title}》`);
      });
    }
  } catch (error) {
    showToast(error.message);
  }
}

function openEditModal(book) {
  state.editingBookId = Number(book.id);
  dom.editTitle.value = book.title;
  dom.editAuthor.value = book.author;
  dom.editCategory.value = book.category;
  if (![...dom.editCategory.options].some((option) => option.value === book.category)) {
    const option = document.createElement("option");
    option.value = book.category;
    option.textContent = book.category;
    dom.editCategory.append(option);
    dom.editCategory.value = book.category;
  }
  dom.editFormat.value = book.format;
  dom.editDescription.value = book.description || "";
  dom.editCoverKicker.textContent = book.author || "FOLIO LIBRARY";
  dom.editCoverTitle.textContent = book.title;
  dom.editCoverSubtitle.textContent = `${book.category} · ${book.format}`;
  dom.editCoverPreview.className = `edit-cover-preview cover-theme-${coverThemeFor(book)}`;
  if (book.coverUrl) {
    dom.editCoverImage.src = book.coverUrl;
    dom.editCoverImage.hidden = false;
  } else {
    dom.editCoverImage.removeAttribute("src");
    dom.editCoverImage.hidden = true;
  }
  dom.editModal.classList.add("is-open");
  dom.editModal.setAttribute("aria-hidden", "false");
  setTimeout(() => dom.editTitle.focus(), 180);
}

function closeEditModal() {
  dom.editModal.classList.remove("is-open");
  dom.editModal.setAttribute("aria-hidden", "true");
  state.editingBookId = null;
}

async function saveBookEdits() {
  if (!state.editingBookId) return;
  const bookId = state.editingBookId;
  dom.editModalSave.disabled = true;
  try {
    await apiRequest(`/books/${bookId}`, {
      method: "PATCH",
      body: {
        title: dom.editTitle.value,
        author: dom.editAuthor.value,
        category: dom.editCategory.value,
        description: dom.editDescription.value,
      },
    });
    closeEditModal();
    await refreshBooks();
    showToast("图书信息已保存");
  } catch (error) {
    showToast(error.message);
  } finally {
    dom.editModalSave.disabled = false;
  }
}

async function deleteBook(book) {
  const confirmed = window.confirm(
    `确定删除《${book.title}》吗？\n\n图书文件、阅读进度、书签和收藏记录都会一并删除，此操作不可撤销。`,
  );
  if (!confirmed) return;
  try {
    await apiRequest(`/books/${book.id}`, { method: "DELETE" });
    if (state.currentBook?.id === book.id) closeReader();
    await refreshBooks();
    state.historyLoaded = false;
    showToast(`已删除《${book.title}》`);
  } catch (error) {
    showToast(error.message);
  }
}

function downloadBook(book) {
  const anchor = document.createElement("a");
  anchor.href = book.downloadUrl;
  anchor.download = book.originalFilename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

function renderWikiLoading(message = "正在连接维基百科…") {
  dom.wikiStatus.textContent = "检索中";
  dom.wikiResults.innerHTML = `
    <div class="wiki-state">
      <span class="wiki-loading-orbit">${icon("globe")}</span>
      <strong>${escapeHtml(message)}</strong>
      <p>正在获取搜索结果与摘要。</p>
    </div>
  `;
}

function renderWikiError(message) {
  dom.wikiStatus.textContent = "查询失败";
  dom.wikiResults.innerHTML = `
    <div class="wiki-state is-error">
      <span class="wiki-state-icon">${icon("info")}</span>
      <strong>暂时无法查询</strong>
      <p>${escapeHtml(message)}</p>
      <button class="secondary-button" type="button" data-wiki-retry>重新查询</button>
    </div>
  `;
}

function renderWikiResults(data) {
  dom.wikiStatus.textContent = `${data.results.length} 条结果`;
  if (!data.results.length) {
    dom.wikiResults.innerHTML = `
      <div class="wiki-state">
        <span class="wiki-state-icon">${icon("search")}</span>
        <strong>没有找到相关条目</strong>
        <p>尝试更短、更具体的关键词，或切换检索语言。</p>
      </div>
    `;
    return;
  }
  dom.wikiResults.innerHTML = data.results
    .map(
      (result) => `
        <button
          class="wiki-result-card"
          type="button"
          data-wiki-title="${escapeHtml(result.title)}"
        >
          ${
            result.thumbnail
              ? `<img src="${escapeHtml(result.thumbnail)}" alt="" loading="lazy" />`
              : `<span class="wiki-result-letter">${escapeHtml(result.title.slice(0, 1))}</span>`
          }
          <span class="wiki-result-copy">
            <strong>${escapeHtml(result.title)}</strong>
            <span>${escapeHtml(result.summary)}</span>
            <small>查看详情 ${icon("arrow")}</small>
          </span>
        </button>
      `,
    )
    .join("");
}

async function searchWiki(query = dom.agentQuery.value.trim()) {
  if (!query) {
    dom.agentQuery.focus();
    showToast("请输入想要查询的关键词");
    return;
  }
  state.wiki.query = query;
  state.wiki.lang = dom.wikiLanguage.value;
  state.wiki.detail = null;
  renderWikiLoading();
  try {
    const data = await apiRequest(
      `/wiki/search?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(state.wiki.lang)}`,
    );
    state.wiki.results = data.results || [];
    renderWikiResults(data);
  } catch (error) {
    state.wiki.results = [];
    renderWikiError(error.message);
  }
}

async function openWikiDetail(title) {
  renderWikiLoading(`正在打开“${title}”`);
  try {
    const data = await apiRequest(
      `/wiki/page?title=${encodeURIComponent(title)}&lang=${encodeURIComponent(state.wiki.lang)}`,
    );
    state.wiki.detail = data.page;
    dom.wikiStatus.textContent = state.wiki.lang === "zh" ? "中文维基百科" : "English Wikipedia";
    dom.wikiResults.innerHTML = `
      <article class="wiki-detail-card">
        <button class="wiki-back-button" type="button" data-wiki-back>${icon("arrow-left")} 返回搜索结果</button>
        <div class="wiki-detail-source">
          <span class="wiki-mark">W</span>
          <span>WIKIPEDIA · ${state.wiki.lang === "zh" ? "中文" : "ENGLISH"}</span>
        </div>
        ${
          data.page.thumbnail
            ? `<img class="wiki-detail-image" src="${escapeHtml(data.page.thumbnail)}" alt="" />`
            : ""
        }
        <h3>${escapeHtml(data.page.title)}</h3>
        <div class="wiki-detail-body">${data.page.summary
          .split(/\n+/)
          .filter(Boolean)
          .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
          .join("")}</div>
        <a class="wiki-source-link" href="${escapeHtml(data.page.url)}" target="_blank" rel="noopener noreferrer">
          打开维基百科原文 ${icon("external")}
        </a>
      </article>
    `;
  } catch (error) {
    renderWikiError(error.message);
  }
}

function openAgent() {
  document.body.classList.add("agent-open");
  dom.agentFab.setAttribute("aria-expanded", "true");
  dom.agentFab.setAttribute("aria-label", "关闭资料 Agent");
  dom.agentFab.title = "关闭资料 Agent";
  dom.agentPanel.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => {
    if (dom.agentPanel.style.left) {
      const rect = dom.agentPanel.getBoundingClientRect();
      setAgentPosition(rect.left, rect.top);
    }
  });
  setTimeout(() => dom.agentQuery.focus(), 240);
}

function closeAgent() {
  document.body.classList.remove("agent-open");
  dom.agentFab.setAttribute("aria-expanded", "false");
  dom.agentFab.setAttribute("aria-label", "打开资料 Agent");
  dom.agentFab.title = "资料 Agent（可拖动）";
  dom.agentPanel.setAttribute("aria-hidden", "true");
}

const AGENT_POSITION_KEY = "folio-agent-position";
const AGENT_FAB_POSITION_KEY = "folio-agent-fab-position";
let agentDragState = null;
let agentFabDragState = null;
let suppressAgentFabClick = false;

function clampAgentPosition(left, top) {
  const edge = 8;
  const maxLeft = Math.max(edge, window.innerWidth - dom.agentPanel.offsetWidth - edge);
  const maxTop = Math.max(edge, window.innerHeight - dom.agentPanel.offsetHeight - edge);
  return {
    left: Math.min(maxLeft, Math.max(edge, left)),
    top: Math.min(maxTop, Math.max(edge, top)),
  };
}

function setAgentPosition(left, top, persist = false) {
  const position = clampAgentPosition(left, top);
  dom.agentPanel.style.left = `${position.left}px`;
  dom.agentPanel.style.top = `${position.top}px`;
  dom.agentPanel.style.right = "auto";
  dom.agentPanel.style.bottom = "auto";
  if (persist) {
    try {
      localStorage.setItem(AGENT_POSITION_KEY, JSON.stringify(position));
    } catch {
      // Dragging still works if storage is unavailable.
    }
  }
}

function restoreAgentPosition() {
  try {
    const saved = JSON.parse(localStorage.getItem(AGENT_POSITION_KEY));
    if (Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) {
      setAgentPosition(saved.left, saved.top);
    }
  } catch {
    try {
      localStorage.removeItem(AGENT_POSITION_KEY);
    } catch {
      // Ignore storage cleanup failures.
    }
  }
}

function resetAgentPosition() {
  dom.agentPanel.style.removeProperty("left");
  dom.agentPanel.style.removeProperty("top");
  dom.agentPanel.style.removeProperty("right");
  dom.agentPanel.style.removeProperty("bottom");
  try {
    localStorage.removeItem(AGENT_POSITION_KEY);
  } catch {
    // Ignore storage cleanup failures.
  }
}

function clampAgentFabPosition(left, top) {
  const edge = 12;
  const maxLeft = Math.max(edge, window.innerWidth - dom.agentFab.offsetWidth - edge);
  const maxTop = Math.max(edge, window.innerHeight - dom.agentFab.offsetHeight - edge);
  return {
    left: Math.min(maxLeft, Math.max(edge, left)),
    top: Math.min(maxTop, Math.max(edge, top)),
  };
}

function setAgentFabPosition(left, top, persist = false) {
  const position = clampAgentFabPosition(left, top);
  dom.agentFab.style.left = `${position.left}px`;
  dom.agentFab.style.top = `${position.top}px`;
  dom.agentFab.style.right = "auto";
  dom.agentFab.style.bottom = "auto";
  if (persist) {
    try {
      localStorage.setItem(AGENT_FAB_POSITION_KEY, JSON.stringify(position));
    } catch {
      // Dragging still works if storage is unavailable.
    }
  }
}

function restoreAgentFabPosition() {
  try {
    const saved = JSON.parse(localStorage.getItem(AGENT_FAB_POSITION_KEY));
    if (Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) {
      setAgentFabPosition(saved.left, saved.top);
    }
  } catch {
    try {
      localStorage.removeItem(AGENT_FAB_POSITION_KEY);
    } catch {
      // Ignore storage cleanup failures.
    }
  }
}

function applyReaderAppearance() {
  const settings = state.settings;
  dom.reader.classList.remove(
    "reader-theme-paper",
    "reader-theme-sepia",
    "reader-theme-night",
    "reader-theme-mist",
    "reader-font-serif",
    "reader-font-sans",
    "reader-font-kai",
  );
  dom.reader.classList.add(`reader-theme-${settings.theme}`, `reader-font-${settings.fontFamily}`);
  dom.reader.style.setProperty("--reader-bg", settings.backgroundColor);
  dom.reader.style.setProperty("--reader-text", settings.textColor);
  dom.reader.style.setProperty("--reader-font-size", `${settings.fontSize}px`);
  dom.reader.style.setProperty("--reader-line-height", String(settings.lineHeight));
  dom.reader.style.setProperty("--reader-width", `${settings.pageWidth}px`);
  dom.readerStage.style.setProperty("--reader-font-size", `${settings.fontSize}px`);
  dom.readerStage.style.setProperty("--reader-line-height", String(settings.lineHeight));
  dom.readerStage.style.setProperty("--reader-width", `${settings.pageWidth}px`);
  dom.readerThemeToggle.setAttribute(
    "aria-label",
    settings.theme === "night" ? "切换日间模式" : "切换夜间模式",
  );
  state.reader.runtime?.applyAppearance?.();
}

function syncReaderSettingsControls() {
  const settings = state.settings;
  dom.fontSizeControl.value = String(settings.fontSize);
  dom.fontSizeOutput.textContent = `${settings.fontSize}px`;
  dom.lineHeightControl.value = String(settings.lineHeight);
  dom.lineHeightOutput.textContent = Number(settings.lineHeight).toFixed(1);
  dom.pageWidthControl.value = String(settings.pageWidth);
  dom.pageWidthOutput.textContent = `${settings.pageWidth}px`;

  dom.themeGrid.querySelectorAll("[data-theme]").forEach((button) => {
    const active = button.dataset.theme === settings.theme;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  dom.fontOptions.querySelectorAll("[data-font]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.font === settings.fontFamily);
  });
  dom.readerColorOptions.querySelectorAll("[data-color]").forEach((button) => {
    button.classList.toggle(
      "is-active",
      button.dataset.color.toLowerCase() === settings.textColor.toLowerCase(),
    );
  });
  dom.readerBackgroundOptions.querySelectorAll("[data-bg]").forEach((button) => {
    button.classList.toggle(
      "is-active",
      button.dataset.bg.toLowerCase() === settings.backgroundColor.toLowerCase(),
    );
  });
}

function setReaderTheme(theme, { preserveColors = false, persist = true } = {}) {
  state.settings.theme = theme;
  if (theme !== "night") state.reader.lastLightTheme = theme;
  if (!preserveColors && THEME_PRESETS[theme]) {
    state.settings.backgroundColor = THEME_PRESETS[theme].backgroundColor;
    state.settings.textColor = THEME_PRESETS[theme].textColor;
  }
  applyReaderAppearance();
  syncReaderSettingsControls();
  if (persist) scheduleSettingsSave();
}

function setReaderFont(font) {
  state.settings.fontFamily = font;
  applyReaderAppearance();
  syncReaderSettingsControls();
  scheduleSettingsSave();
}

function setReaderColor(color) {
  state.settings.textColor = color;
  applyReaderAppearance();
  syncReaderSettingsControls();
  scheduleSettingsSave();
}

function setReaderBackground(color) {
  state.settings.backgroundColor = color;
  applyReaderAppearance();
  syncReaderSettingsControls();
  scheduleSettingsSave();
}

function scheduleSettingsSave() {
  clearTimeout(state.settingsSaveTimer);
  state.settingsSaveTimer = setTimeout(() => {
    saveReaderSettings({ quiet: true });
  }, 900);
}

async function saveReaderSettings({ quiet = false } = {}) {
  clearTimeout(state.settingsSaveTimer);
  state.settingsSaveTimer = null;
  try {
    const data = await apiRequest("/settings", {
      method: "PUT",
      body: state.settings,
    });
    state.settings = { ...DEFAULT_SETTINGS, ...data.settings };
    applyReaderAppearance();
    syncReaderSettingsControls();
    if (!quiet) showReaderToast("阅读设置已保存");
  } catch (error) {
    showReaderToast(`设置保存失败：${error.message}`);
  }
}

function resetReadingSettings() {
  state.settings = { ...DEFAULT_SETTINGS };
  state.reader.lastLightTheme = "paper";
  applyReaderAppearance();
  syncReaderSettingsControls();
  scheduleSettingsSave();
}

function showReaderLoading(message = "正在准备书页…") {
  dom.readerLoading.hidden = false;
  dom.readerLoading.innerHTML = `
    <span class="reader-loading-mark">${icon("bookmark")}</span>
    <p>${escapeHtml(message)}</p>
  `;
  dom.readerStage.innerHTML = "";
}

function hideReaderLoading() {
  dom.readerLoading.hidden = true;
}

function showReaderError(message) {
  hideReaderLoading();
  dom.readerStage.innerHTML = `
    <div class="reader-error-state">
      <span>${icon("info")}</span>
      <h2>无法打开这本书</h2>
      <p>${escapeHtml(message)}</p>
      <button class="secondary-button" type="button" data-retry-reader>重新尝试</button>
    </div>
  `;
}

function renderReaderToc(items) {
  state.reader.toc = items || [];
  if (!state.reader.toc.length) {
    dom.tocList.innerHTML = `<p class="toc-empty">这本书没有提供目录。</p>`;
    return;
  }
  dom.tocList.innerHTML = state.reader.toc
    .map(
      (item, index) => `
        <button
          type="button"
          data-toc-index="${index}"
          style="--toc-depth: ${Math.min(2, item.depth || 0)}"
          title="${escapeHtml(item.label)}"
        >
          <span>${escapeHtml(item.label)}</span>
          <small>${item.meta || ""}</small>
        </button>
      `,
    )
    .join("");
}

function updateTocActive(chapter) {
  dom.tocList.querySelectorAll("button").forEach((button) => button.classList.remove("is-current"));
  const normalized = String(chapter || "").trim().toLowerCase();
  if (!normalized) return;
  const match = state.reader.toc.find(
    (item) => item.label.trim().toLowerCase() === normalized,
  );
  if (!match) return;
  const index = state.reader.toc.indexOf(match);
  dom.tocList.querySelector(`[data-toc-index="${index}"]`)?.classList.add("is-current");
}

function renderReaderBookmarks() {
  dom.tocBookmarkCount.textContent = String(state.reader.bookmarks.length);
  dom.bookmarkToggle.querySelector(".bookmark-dot")?.classList.toggle(
    "is-visible",
    state.reader.bookmarks.length > 0,
  );
  if (!state.reader.bookmarks.length) {
    dom.tocBookmarksList.innerHTML = `<p class="toc-empty">还没有书签</p>`;
    return;
  }
  dom.tocBookmarksList.innerHTML = state.reader.bookmarks
    .map(
      (bookmark) => `
        <div class="toc-bookmark-row" data-bookmark-row="${bookmark.id}">
          <button type="button" data-bookmark-jump="${bookmark.id}">
            <i></i>
            <span>${escapeHtml(bookmark.excerpt || bookmark.chapter || `阅读位置 ${Math.round(bookmark.percentage)}%`)}</span>
          </button>
          <button class="toc-bookmark-delete" type="button" data-bookmark-delete="${bookmark.id}" aria-label="删除书签">
            ${icon("close")}
          </button>
        </div>
      `,
    )
    .join("");
}

function updateReaderProgressUi(position) {
  const percentage = Math.min(100, Math.max(0, Number(position?.percentage) || 0));
  const chapter = position?.chapter || "阅读中";
  dom.readerProgressLine.style.width = `${percentage}%`;
  dom.readerScrollProgress.style.width = `${percentage}%`;
  dom.readerFloatingPercentage.textContent = `${Math.round(percentage)}%`;
  dom.readerFloatingChapter.textContent = chapter;
  dom.readerChapterLabel.textContent = chapter;
  dom.tocProgressText.textContent = `${Math.round(percentage)}%`;
  dom.tocProgressBar.style.width = `${percentage}%`;
  updateTocActive(chapter);
}

function setReaderPosition(position, { persist = true } = {}) {
  if (!position) return;
  state.reader.currentPosition = {
    locationType: position.locationType || "scroll",
    location: String(position.location ?? ""),
    percentage: Math.min(100, Math.max(0, Number(position.percentage) || 0)),
    chapter: position.chapter || "阅读中",
    excerpt: position.excerpt || "",
  };
  updateReaderProgressUi(state.reader.currentPosition);
  if (persist) scheduleProgressSave();
}

function scheduleProgressSave() {
  clearTimeout(state.reader.saveTimer);
  state.reader.saveTimer = setTimeout(() => saveReaderProgress(), 900);
}

function progressPayload(position) {
  return {
    locationType: position.locationType,
    location: position.location,
    percentage: position.percentage,
    currentChapter: position.chapter,
  };
}

async function saveReaderProgress({ quiet = true } = {}) {
  clearTimeout(state.reader.saveTimer);
  state.reader.saveTimer = null;
  const position = state.reader.currentPosition;
  if (!state.reader.book || !position) return;
  const signature = `${state.reader.book.id}:${position.location}:${position.percentage}`;
  if (signature === state.reader.lastSavedSignature) return;
  try {
    const data = await apiRequest(`/books/${state.reader.book.id}/progress`, {
      method: "PUT",
      body: progressPayload(position),
    });
    state.reader.lastSavedSignature = signature;
    const book = state.books.find((item) => item.id === state.reader.book.id);
    if (book) {
      book.progress = data.progress;
      book.lastReadAt = new Date().toISOString();
    }
    if (!quiet) showReaderToast("阅读进度已保存");
  } catch (error) {
    if (!quiet) showReaderToast(`进度保存失败：${error.message}`);
  }
}

function flattenToc(items, depth = 0) {
  const output = [];
  for (const item of items || []) {
    output.push({
      label: item.label || item.title || "未命名章节",
      href: item.href || "",
      depth,
    });
    const children = item.children?.length ? item.children : item.subitems;
    if (children?.length) output.push(...flattenToc(children, depth + 1));
  }
  return output;
}

async function loadEpubBook(book, savedProgress) {
  if (!window.ePub) throw new Error("EPUB 阅读组件未加载，请重新启动网站。");
  dom.readerStage.innerHTML = `<div class="epub-reader-host" id="epubHost"></div>`;
  const host = document.getElementById("epubHost");
  const response = await fetch(book.fileUrl);
  if (!response.ok) throw new Error("无法读取 EPUB 文件。");
  const epubBook = window.ePub(await response.arrayBuffer());
  const rendition = epubBook.renderTo(host, {
    flow: "scrolled",
    manager: "continuous",
    width: "100%",
    height: "100%",
    spread: "none",
    allowScriptedContent: false,
  });

  const runtime = {
    type: "epub",
    epubBook,
    rendition,
    currentPosition: null,
    themeReady: false,
    applyAppearance() {
      if (!runtime.themeReady) return;
      const family =
        state.settings.fontFamily === "sans"
          ? '"Microsoft YaHei", "PingFang SC", sans-serif'
          : state.settings.fontFamily === "kai"
            ? "KaiTi, STKaiti, serif"
            : '"Songti SC", "Noto Serif CJK SC", serif';
      rendition.themes.register("folio", {
        body: {
          background: `${state.settings.backgroundColor} !important`,
          color: `${state.settings.textColor} !important`,
          "font-family": `${family} !important`,
        },
        "p, li": {
          "font-size": `${state.settings.fontSize}px !important`,
          "line-height": `${state.settings.lineHeight} !important`,
          color: `${state.settings.textColor} !important`,
        },
        a: { color: "var(--reader-accent)" },
        img: { "max-width": "100% !important", height: "auto !important" },
      });
      rendition.themes.select("folio");
    },
    goTo(item) {
      const target = typeof item === "string" ? item : item?.href;
      if (!target) return Promise.reject(new Error("目录项缺少章节地址"));
      return rendition.display(target);
    },
    destroy() {
      try {
        rendition.destroy();
      } catch {
        // Rendition may already be disposed.
      }
      try {
        epubBook.destroy();
      } catch {
        // Book may already be disposed.
      }
    },
  };
  state.reader.runtime = runtime;

  await epubBook.ready;
  const navigation = await Promise.race([
    epubBook.loaded.navigation.catch(() => ({ toc: [] })),
    new Promise((resolve) => setTimeout(() => resolve({ toc: [] }), 5_000)),
  ]);
  renderReaderToc(
    flattenToc(navigation?.toc || []).map((item) => ({
      ...item,
      meta: item.depth ? "" : "章节",
    })),
  );

  runtime.themeReady = true;
  runtime.applyAppearance();

  try {
    await rendition.display(savedProgress?.location || undefined);
  } catch {
    await rendition.display();
  }

  const findChapterLabel = (href) => {
    const plainHref = String(href || "").split("#")[0];
    return (
      state.reader.toc.find((item) => String(item.href).split("#")[0] === plainHref)?.label ||
      "阅读中"
    );
  };

  rendition.on("relocated", (location) => {
    if (state.reader.runtime !== runtime) return;
    let percentage = Number(savedProgress?.percentage) || 0;
    try {
      if (epubBook.locations?.length()) {
        percentage = epubBook.locations.percentageFromCfi(location.start.cfi) * 100;
      }
    } catch {
      // Keep the last known percentage if CFI location is not ready.
    }
    const chapter = findChapterLabel(location.start.href);
    runtime.currentPosition = {
      locationType: "epub_cfi",
      location: location.start.cfi,
      percentage,
      chapter,
      excerpt: "",
    };
    setReaderPosition(runtime.currentPosition);
  });

  rendition.on("rendered", () => {
    hideReaderLoading();
    runtime.applyAppearance();
  });

  hideReaderLoading();
  epubBook.locations
    .generate(1400)
    .then(() => {
      if (state.reader.runtime === runtime && runtime.currentPosition) {
        const cfi = runtime.currentPosition.location;
        const percentage = epubBook.locations.percentageFromCfi(cfi) * 100;
        setReaderPosition({ ...runtime.currentPosition, percentage }, { persist: false });
      }
    })
    .catch(() => {});
}

let pdfJsPromise = null;

async function loadPdfModule() {
  if (!pdfJsPromise) {
    pdfJsPromise = import("/vendor/pdf.mjs").then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.mjs";
      return pdfjs;
    });
  }
  return pdfJsPromise;
}

async function loadPdfBook(book, savedProgress) {
  const pdfjs = await loadPdfModule();
  dom.readerStage.innerHTML = `<div class="pdf-reader-host" id="pdfHost"><div class="pdf-loading-copy">正在解析 PDF…</div></div>`;
  const host = document.getElementById("pdfHost");
  const loadingTask = pdfjs.getDocument({ url: book.fileUrl, isEvalSupported: false });
  const pdf = await loadingTask.promise;
  const firstPage = await pdf.getPage(1);
  const firstViewport = firstPage.getViewport({ scale: 1 });
  const aspect = firstViewport.height / firstViewport.width;
  const pageElements = [];
  let renderedPage = 0;
  let currentPage = 1;
  let scrollFrame = null;
  let observer;

  host.innerHTML = "";
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const wrapper = document.createElement("div");
    wrapper.className = "pdf-page";
    wrapper.dataset.pageNumber = String(pageNumber);
    wrapper.style.setProperty("--pdf-aspect", String(aspect));
    wrapper.innerHTML = `<span class="pdf-page-number">${pageNumber}</span>`;
    host.append(wrapper);
    pageElements.push(wrapper);
  }

  const renderPage = async (wrapper) => {
    if (wrapper.dataset.rendered === "true") return;
    wrapper.dataset.rendered = "true";
    const pageNumber = Number(wrapper.dataset.pageNumber);
    const page = pageNumber === 1 ? firstPage : await pdf.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const availableWidth = Math.max(
      320,
      Math.min(state.settings.pageWidth, dom.readerScroll.clientWidth - 36),
    );
    const scale = Math.max(0.8, Math.min(2.2, availableWidth / baseViewport.width));
    const viewport = page.getViewport({ scale });
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.6);
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width * pixelRatio);
    canvas.height = Math.floor(viewport.height * pixelRatio);
    canvas.style.aspectRatio = `${viewport.width} / ${viewport.height}`;
    const context = canvas.getContext("2d", { alpha: false });
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    await page.render({ canvasContext: context, viewport }).promise;
    wrapper.replaceChildren(canvas);
    wrapper.style.removeProperty("--pdf-aspect");
    renderedPage += 1;
  };

  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) renderPage(entry.target).catch(() => {});
      }
    },
    { root: dom.readerScroll, rootMargin: "900px 0px" },
  );
  pageElements.forEach((wrapper) => observer.observe(wrapper));

  const updatePdfPosition = () => {
    scrollFrame = null;
    const rootTop = dom.readerScroll.getBoundingClientRect().top;
    const targetY = rootTop + 60;
    let visiblePage = pageElements[0];
    for (const page of pageElements) {
      if (page.getBoundingClientRect().top <= targetY) visiblePage = page;
      else break;
    }
    currentPage = Number(visiblePage?.dataset.pageNumber || 1);
    const percentage =
      pdf.numPages <= 1 ? 100 : ((currentPage - 1) / (pdf.numPages - 1)) * 100;
    setReaderPosition({
      locationType: "pdf_scroll",
      location: String(currentPage),
      percentage,
      chapter: `第 ${currentPage} 页 / 共 ${pdf.numPages} 页`,
      excerpt: `第 ${currentPage} 页`,
    });
  };

  const runtime = {
    type: "pdf",
    pdf,
    loadingTask,
    pageElements,
    applyAppearance() {
      host.style.maxWidth = `${state.settings.pageWidth}px`;
    },
    goTo(item) {
      const page = pageElements[Number(item.page || item.href) - 1];
      if (!page) return;
      dom.readerScroll.scrollTo({
        top: page.offsetTop - 24,
        behavior: "smooth",
      });
    },
    onScroll() {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updatePdfPosition);
    },
    async destroy() {
      observer?.disconnect();
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      await loadingTask.destroy().catch(() => {});
    },
  };
  state.reader.runtime = runtime;
  renderReaderToc(
    pageElements.map((page, index) => ({
      label: `第 ${index + 1} 页`,
      href: String(index + 1),
      page: index + 1,
      depth: 0,
      meta: "PDF",
    })),
  );
  runtime.applyAppearance();
  hideReaderLoading();
  const startPage = Math.max(1, Math.min(pdf.numPages, Number(savedProgress?.location) || 1));
  requestAnimationFrame(() => {
    const target = pageElements[startPage - 1];
    if (target) {
      dom.readerScroll.scrollTop = target.offsetTop - 24;
      updatePdfPosition();
    }
  });
}

function detectTextChapters(text, book) {
  let lines = text.split(/\r?\n/);
  if (lines[0]?.trim() === book.title.trim()) lines = lines.slice(1);
  if (
    lines[0] &&
    (lines[0].trim() === book.author.trim() ||
      (book.author === "未知作者" && /(作者|著|编著|译|by\b)/i.test(lines[0])))
  ) {
    lines = lines.slice(1);
  }
  const blocks = [];
  let buffer = [];
  let chapterIndex = 0;
  const headingPattern =
    /^(第[〇零一二三四五六七八九十百千万两0-9]+[章节卷部篇]|Chapter\s+[0-9IVXLCDM]+|Prologue|Epilogue|序言|前言|楔子|尾声)(?:[\s·:：].*)?$/i;

  const flush = () => {
    const value = buffer.join("\n").trim();
    if (value) blocks.push({ type: "paragraph", text: value });
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }
    if (line.length <= 100 && headingPattern.test(line)) {
      flush();
      chapterIndex += 1;
      blocks.push({
        type: "heading",
        text: line,
        id: `txt-chapter-${chapterIndex}`,
      });
    } else {
      buffer.push(line);
    }
  }
  flush();
  return blocks;
}

async function loadTxtBook(book, savedProgress) {
  const text = await apiRequest(`/books/${book.id}/text`, { responseType: "text" });
  const blocks = detectTextChapters(text, book);
  const article = document.createElement("article");
  article.className = "reader-article txt-reader-article";
  const title = document.createElement("header");
  title.className = "reader-document-head";
  title.innerHTML = `<span class="chapter-number">TEXT EDITION</span><h1>${escapeHtml(book.title)}</h1><p>${escapeHtml(book.author)} · ${escapeHtml(book.category)}</p>`;
  article.append(title);

  const toc = [];
  for (const block of blocks) {
    if (block.type === "heading") {
      const heading = document.createElement("h2");
      heading.id = block.id;
      heading.textContent = block.text;
      article.append(heading);
      toc.push({ label: block.text, href: block.id, depth: 0, meta: "章节" });
    } else {
      const paragraph = document.createElement("p");
      paragraph.textContent = block.text;
      article.append(paragraph);
    }
  }
  dom.readerStage.replaceChildren(article);
  renderReaderToc(toc.length ? toc : [{ label: "全文", href: "text-start", meta: "TXT" }]);
  article.id = "text-start";

  let scrollFrame = null;
  const runtime = {
    type: "txt",
    article,
    applyAppearance() {},
    goTo(item) {
      document.getElementById(item.href)?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    onScroll() {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = null;
        const maxScroll = dom.readerScroll.scrollHeight - dom.readerScroll.clientHeight;
        const percentage = maxScroll > 0 ? (dom.readerScroll.scrollTop / maxScroll) * 100 : 100;
        const headings = [...article.querySelectorAll("h2")];
        const currentHeading =
          [...headings]
            .reverse()
            .find(
              (heading) =>
                heading.getBoundingClientRect().top <=
                dom.readerScroll.getBoundingClientRect().top + 100,
            ) || null;
        const chapter = currentHeading?.textContent || "全文";
        const following = currentHeading?.nextElementSibling;
        const excerpt = String(following?.textContent || chapter).slice(0, 160);
        setReaderPosition({
          locationType: "scroll",
          location: JSON.stringify({ scrollTop: dom.readerScroll.scrollTop, percentage }),
          percentage,
          chapter,
          excerpt,
        });
      });
    },
    destroy() {},
  };
  state.reader.runtime = runtime;
  hideReaderLoading();
  if (savedProgress?.location) {
    try {
      const parsed = JSON.parse(savedProgress.location);
      if (Number.isFinite(parsed.scrollTop)) dom.readerScroll.scrollTop = parsed.scrollTop;
    } catch {
      const maxScroll = dom.readerScroll.scrollHeight - dom.readerScroll.clientHeight;
      dom.readerScroll.scrollTop = maxScroll * (Number(savedProgress.percentage) / 100);
    }
  } else if (Number(savedProgress?.percentage) > 0) {
    const maxScroll = dom.readerScroll.scrollHeight - dom.readerScroll.clientHeight;
    dom.readerScroll.scrollTop = maxScroll * (Number(savedProgress.percentage) / 100);
  }
  runtime.onScroll();
}

function sanitizeMobiHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html || "";
  template.content
    .querySelectorAll("script, iframe, object, embed, form, input, textarea, button, meta, link")
    .forEach((node) => node.remove());
  template.content.querySelectorAll("*").forEach((node) => {
    for (const attribute of [...node.attributes]) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim().toLowerCase();
      if (name.startsWith("on") || name === "srcdoc") node.removeAttribute(attribute.name);
      if ((name === "href" || name === "src") && value.startsWith("javascript:")) {
        node.removeAttribute(attribute.name);
      }
    }
  });
  return template.innerHTML;
}

function buildMobiImageResourceMap(parser, spine) {
  const sourceNames = new Set();
  for (const chapter of spine) {
    for (const match of (chapter.text || "").matchAll(
      /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi,
    )) {
      const source = match[1];
      if (!/^(?:data:|blob:|https?:|\/)/i.test(source)) sourceNames.add(source);
    }
  }

  const imageResources = [];
  const resourceByIndex = new Map();
  for (let index = 1; index <= 256; index += 1) {
    try {
      const resource = parser.mobiFile?.loadResource(index - 1);
      if (!resource?.raw?.length || !String(resource.type || "").startsWith("image/")) continue;
      const blob = new Blob([resource.raw], { type: resource.type });
      const url = URL.createObjectURL(blob);
      const entry = { index, url };
      imageResources.push(entry);
      resourceByIndex.set(index, url);
    } catch {
      // Resource indexes outside the file range are ignored.
    }
  }

  const orderedSources = [...sourceNames].sort((left, right) => {
    const leftNumber = Number(left.match(/(\d+)(?=\D*$)/)?.[1] || 0);
    const rightNumber = Number(right.match(/(\d+)(?=\D*$)/)?.[1] || 0);
    return leftNumber - rightNumber || left.localeCompare(right);
  });
  const sourceMap = new Map();
  orderedSources.forEach((source, index) => {
    if (imageResources[index]) sourceMap.set(source, imageResources[index].url);
  });

  return {
    sourceMap,
    resourceByIndex,
    blobUrls: imageResources.map((entry) => entry.url),
  };
}

function replaceMobiImages(html, resourceContext) {
  return String(html || "").replace(/<img\b[^>]*>/gi, (tag) => {
    const recindex = tag.match(/\brecindex\s*=\s*["']?(\d+)/i)?.[1];
    if (recindex && resourceContext.resourceByIndex.has(Number(recindex))) {
      return tag.replace(
        /\brecindex\s*=\s*["']?\d+["']?/i,
        `src="${resourceContext.resourceByIndex.get(Number(recindex))}"`,
      );
    }

    const source = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!source || /^(?:data:|blob:|https?:|\/)/i.test(source)) return tag;
    const mapped = resourceContext.sourceMap.get(source);
    if (!mapped) return tag;
    return tag.replace(/\bsrc\s*=\s*["'][^"']+["']/i, `src="${mapped}"`);
  });
}

async function loadMobiBook(book, savedProgress) {
  const module = await import("/vendor/mobi-parser.mjs");
  const response = await fetch(book.fileUrl);
  if (!response.ok) throw new Error("无法读取 MOBI 文件。");
  const bytes = new Uint8Array(await response.arrayBuffer());
  let parser;

  if (book.format === "AZW3") {
    parser = await module.initKf8File(bytes);
  } else {
    try {
      parser = await module.initKf8File(bytes);
    } catch {
      parser = await module.initMobiFile(bytes);
    }
  }

  const spine = parser.getSpine();
  const tocRaw = flattenToc(parser.getToc() || []);
  const resourceContext = buildMobiImageResourceMap(parser, spine);
  const article = document.createElement("article");
  article.className = "reader-article mobi-reader-article";
  const header = document.createElement("header");
  header.className = "reader-document-head";
  header.innerHTML = `<span class="chapter-number">${escapeHtml(book.format)} EDITION</span><h1>${escapeHtml(book.title)}</h1><p>${escapeHtml(book.author)}</p>`;
  article.append(header);

  const sections = [];
  let recoveredChapterCount = 0;
  let skippedChapterCount = 0;
  for (let index = 0; index < spine.length; index += 1) {
    const chapter = spine[index];
    let loaded = null;
    const containsPreResolvedImages = /<img\b[^>]*\bsrc\s*=\s*["'](?!data:|blob:|https?:|\/)[^"']+["'][^>]*>/i.test(
      chapter.text || "",
    );
    if (!containsPreResolvedImages) {
      try {
        loaded = parser.loadChapter(chapter.id);
      } catch (error) {
        console.warn(`MOBI chapter ${chapter.id} failed to load; using raw text fallback.`, error);
      }
    }

    let chapterHtml = loaded?.html || "";
    let recoveredFromRawText = false;
    if (!chapterHtml && chapter.text) {
      chapterHtml = chapter.text.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || chapter.text;
      recoveredFromRawText = true;
      recoveredChapterCount += 1;
    }
    if (!chapterHtml) {
      skippedChapterCount += 1;
      continue;
    }

    const section = document.createElement("section");
    section.className = "mobi-chapter";
    section.id = `mobi-chapter-${index + 1}`;
    section.dataset.chapterId = chapter.id;
    if (recoveredFromRawText) section.dataset.recovered = "true";
    const content = document.createElement("div");
    content.className = "mobi-chapter-content";
    content.innerHTML = sanitizeMobiHtml(replaceMobiImages(chapterHtml, resourceContext));
    section.append(content);
    article.append(section);
    sections.push(section);

    for (const css of loaded?.css || []) {
      if (!css.href) continue;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = css.href;
      dom.readerStage.append(link);
    }
  }
  if (!sections.length) {
    parser.destroy?.();
    throw new Error("MOBI 文件中没有可读取的章节内容。");
  }
  dom.readerStage.prepend(article);

  const toc = tocRaw.map((item) => {
    try {
      const resolved = parser.resolveHref(item.href);
      const section = sections.find((entry) => entry.dataset.chapterId === resolved?.id);
      return {
        ...item,
        chapterId: resolved?.id || "",
        selector: resolved?.selector || "",
        meta: section ? "章节" : "",
      };
    } catch {
      return { ...item, meta: "" };
    }
  });
  renderReaderToc(
    toc.length
      ? toc
      : sections.map((section, index) => ({
          label: `第 ${index + 1} 节`,
          depth: 0,
          chapterId: section.dataset.chapterId,
          meta: "章节",
        })),
  );

  let scrollFrame = null;
  const runtime = {
    type: "mobi",
    parser,
    sections,
    applyAppearance() {},
    goTo(item) {
      const section = item.chapterId
        ? sections.find((entry) => entry.dataset.chapterId === item.chapterId)
        : sections[Number(item.href) - 1];
      if (!section) return;
      section.scrollIntoView({ behavior: "smooth", block: "start" });
      if (item.selector) {
        try {
          section.querySelector(item.selector)?.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch {
          // Ignore unsupported selectors from the book.
        }
      }
    },
    onScroll() {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = null;
        const maxScroll = dom.readerScroll.scrollHeight - dom.readerScroll.clientHeight;
        const percentage = maxScroll > 0 ? (dom.readerScroll.scrollTop / maxScroll) * 100 : 100;
        const top = dom.readerScroll.getBoundingClientRect().top + 80;
        const current =
          [...sections].reverse().find((section) => section.getBoundingClientRect().top <= top) ||
          sections[0];
        const index = Math.max(0, sections.indexOf(current));
        const chapter = state.reader.toc[index]?.label || `第 ${index + 1} 节`;
        const excerpt = String(current?.textContent || chapter).replace(/\s+/g, " ").trim().slice(0, 180);
        setReaderPosition({
          locationType: "mobi_scroll",
          location: JSON.stringify({
            scrollTop: dom.readerScroll.scrollTop,
            percentage,
            chapterId: current?.dataset.chapterId,
          }),
          percentage,
          chapter,
          excerpt,
        });
      });
    },
    destroy() {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      parser.destroy?.();
      resourceContext.blobUrls.forEach((url) => URL.revokeObjectURL(url));
    },
  };
  state.reader.runtime = runtime;
  hideReaderLoading();
  if (savedProgress?.location) {
    try {
      const parsed = JSON.parse(savedProgress.location);
      if (Number.isFinite(parsed.scrollTop)) dom.readerScroll.scrollTop = parsed.scrollTop;
    } catch {
      const maxScroll = dom.readerScroll.scrollHeight - dom.readerScroll.clientHeight;
      dom.readerScroll.scrollTop = maxScroll * (Number(savedProgress.percentage) / 100);
    }
  }
  runtime.onScroll();
  if (recoveredChapterCount) {
    showReaderToast(`已恢复 ${recoveredChapterCount} 个资源异常的章节`);
  }
  if (skippedChapterCount) {
    console.warn(`Skipped ${skippedChapterCount} empty or unreadable MOBI chapters.`);
  }
}

async function loadReaderBook(book, savedProgress) {
  const readingFormat = book.readingFormat || book.format;
  if (readingFormat === "EPUB") return loadEpubBook(book, savedProgress);
  if (readingFormat === "PDF") return loadPdfBook(book, savedProgress);
  if (readingFormat === "TXT") return loadTxtBook(book, savedProgress);
  if (["MOBI", "AZW", "AZW3"].includes(readingFormat)) return loadMobiBook(book, savedProgress);
  throw new Error(`暂不支持 ${book.format} 格式。`);
}

async function openReader(bookId) {
  const book = state.books.find((item) => Number(item.id) === Number(bookId));
  if (!book) {
    showToast("图书不存在，请刷新书架");
    return;
  }

  await destroyReaderRuntime();
  const session = ++state.reader.session;
  state.currentBook = book;
  state.reader.book = book;
  state.reader.progress = null;
  state.reader.bookmarks = [];
  state.reader.currentPosition = null;
  state.reader.lastSavedSignature = "";
  clearTimeout(state.reader.saveTimer);
  state.reader.saveTimer = null;

  dom.reader.classList.add("is-open");
  dom.reader.setAttribute("aria-hidden", "false");
  dom.reader.classList.remove("is-settings-open");
  dom.tocPanel.classList.remove("is-open");
  dom.tocPanel.setAttribute("aria-hidden", "true");
  dom.readingSettingsPanel.setAttribute("aria-hidden", "true");
  dom.readerBookTitle.textContent = book.title;
  dom.tocBookTitle.textContent = book.title;
  dom.readerChapterLabel.textContent = "正在打开";
  dom.readerFloatingChapter.textContent = "正在打开";
  dom.readerFloatingPercentage.textContent = `${Math.round(percentageOf(book))}%`;
  dom.tocProgressText.textContent = `${Math.round(percentageOf(book))}%`;
  dom.tocProgressBar.style.width = `${percentageOf(book)}%`;
  dom.readerProgressLine.style.width = "0%";
  dom.readerScrollProgress.style.width = "0%";
  dom.tocList.innerHTML = `<p class="toc-empty">正在加载目录…</p>`;
  dom.tocBookmarksList.innerHTML = `<p class="toc-empty">正在加载书签…</p>`;
  dom.bookmarkToggle.querySelector(".bookmark-dot")?.classList.remove("is-visible");
  dom.readerScroll.scrollTop = 0;
  applyReaderAppearance();
  syncReaderSettingsControls();
  showReaderLoading(`正在打开《${book.title}》…`);
  setTimeout(() => dom.readerBack.focus(), 260);

  const fallbackLocationType =
    book.readingFormat === "EPUB"
      ? "epub_cfi"
      : book.format === "PDF"
        ? "pdf_scroll"
        : book.format === "TXT"
          ? "scroll"
          : "mobi_scroll";
  const fallbackProgress = {
    ...book.progress,
    locationType: book.progress?.locationType || fallbackLocationType,
    chapter: book.progress?.currentChapter || "阅读中",
  };
  state.reader.currentPosition = {
    locationType: fallbackProgress.locationType,
    location: fallbackProgress.location || "",
    percentage: percentageOf(book),
    chapter: fallbackProgress.chapter,
    excerpt: "",
  };

  try {
    const [progressData, bookmarksData] = await Promise.all([
      apiRequest(`/books/${book.id}/progress`),
      apiRequest(`/books/${book.id}/bookmarks`),
    ]);
    if (session !== state.reader.session) return;
    state.reader.progress = progressData.progress;
    state.reader.bookmarks = bookmarksData.bookmarks || [];
    const saved = {
      ...progressData.progress,
      chapter: progressData.progress?.currentChapter || fallbackProgress.chapter,
    };
    state.reader.currentPosition = {
      locationType: saved.locationType || fallbackLocationType,
      location: saved.location || "",
      percentage: Number(saved.percentage) || 0,
      chapter: saved.chapter,
      excerpt: "",
    };
    updateReaderProgressUi(state.reader.currentPosition);
    renderReaderBookmarks();
    await loadReaderBook(book, saved);
    if (session !== state.reader.session) return;
    setTimeout(() => {
      if (state.reader.currentPosition && session === state.reader.session) {
        saveReaderProgress({ quiet: true });
      }
    }, 500);
  } catch (error) {
    if (session === state.reader.session) showReaderError(error.message);
  }
}

async function destroyReaderRuntime() {
  const runtime = state.reader.runtime;
  state.reader.runtime = null;
  if (!runtime) return;
  try {
    await runtime.destroy?.();
  } catch {
    // Ignore cleanup errors from third-party rendering engines.
  }
}

async function closeReader() {
  if (state.reader.currentPosition) {
    await saveReaderProgress({ quiet: true });
  }
  state.reader.session += 1;
  await destroyReaderRuntime();
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  dom.reader.classList.remove("is-open", "is-settings-open");
  dom.reader.setAttribute("aria-hidden", "true");
  dom.tocPanel.classList.remove("is-open");
  dom.tocPanel.setAttribute("aria-hidden", "true");
  dom.readingSettingsPanel.setAttribute("aria-hidden", "true");
  dom.readerStage.replaceChildren();
  state.currentBook = null;
  state.reader.book = null;
  if (state.view === "shelf" || state.view === "history") renderPage();
}

async function addBookmark() {
  if (!state.reader.book || !state.reader.currentPosition) {
    showReaderToast("书页还没有准备好");
    return;
  }
  const position = state.reader.currentPosition;
  if (!position.location) {
    showReaderToast("当前位置暂时无法添加书签");
    return;
  }
  try {
    const data = await apiRequest(`/books/${state.reader.book.id}/bookmarks`, {
      method: "POST",
      body: {
        locationType: position.locationType,
        location: position.location,
        percentage: position.percentage,
        chapter: position.chapter,
        excerpt:
          position.excerpt ||
          `${position.chapter} · ${Math.round(position.percentage)}%`,
      },
    });
    state.reader.bookmarks.unshift(data.bookmark);
    renderReaderBookmarks();
    showReaderToast("已添加书签");
  } catch (error) {
    showReaderToast(error.message);
  }
}

async function deleteBookmark(bookmarkId) {
  try {
    await apiRequest(`/bookmarks/${bookmarkId}`, { method: "DELETE" });
    state.reader.bookmarks = state.reader.bookmarks.filter(
      (bookmark) => Number(bookmark.id) !== Number(bookmarkId),
    );
    renderReaderBookmarks();
    showReaderToast("书签已删除");
  } catch (error) {
    showReaderToast(error.message);
  }
}

function jumpToBookmark(bookmarkId) {
  const bookmark = state.reader.bookmarks.find(
    (item) => Number(item.id) === Number(bookmarkId),
  );
  if (!bookmark || !state.reader.runtime) return;
  const runtime = state.reader.runtime;
  if (runtime.type === "epub") {
    runtime.goTo(bookmark.location);
  } else if (runtime.type === "pdf") {
    runtime.goTo({ page: Number(bookmark.location) });
  } else {
    try {
      const parsed = JSON.parse(bookmark.location);
      if (Number.isFinite(parsed.scrollTop)) {
        dom.readerScroll.scrollTo({ top: parsed.scrollTop, behavior: "smooth" });
      } else if (parsed.chapterId) {
        const section = runtime.sections?.find(
          (entry) => entry.dataset.chapterId === parsed.chapterId,
        );
        section?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } catch {
      showReaderToast("这个书签位置无法识别");
    }
  }
  dom.tocPanel.classList.remove("is-open");
  dom.tocPanel.setAttribute("aria-hidden", "true");
}

async function jumpToToc(index) {
  const item = state.reader.toc[Number(index)];
  if (!item || !state.reader.runtime) return;
  try {
    await state.reader.runtime.goTo?.(item);
  } catch (error) {
    console.warn("TOC navigation failed:", error);
    showReaderToast("无法跳转到这个章节");
  }
}

document.addEventListener("click", async (event) => {
  const navButton = event.target.closest("[data-nav]");
  if (navButton) {
    event.preventDefault();
    await navigateTo(navButton.dataset.nav);
    return;
  }

  const favorite = event.target.closest("[data-favorite-id]");
  if (favorite) {
    event.preventDefault();
    event.stopPropagation();
    await toggleFavorite(favorite.dataset.favoriteId);
    return;
  }

  const filter = event.target.closest("[data-filter]");
  if (filter) {
    state.filter = filter.dataset.filter;
    renderPage();
    return;
  }

  const viewMode = event.target.closest("[data-view-mode]");
  if (viewMode) {
    state.viewMode = viewMode.dataset.viewMode;
    renderPage();
    return;
  }

  const openButton = event.target.closest("[data-book-open]");
  if (openButton) {
    event.preventDefault();
    await openReader(openButton.dataset.bookOpen);
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (actionButton) {
    const book = state.books.find(
      (item) => Number(item.id) === Number(actionButton.dataset.bookId),
    );
    if (!book) return;
    if (actionButton.dataset.action === "edit") openEditModal(book);
    else if (actionButton.dataset.action === "download") downloadBook(book);
    else if (actionButton.dataset.action === "delete") await deleteBook(book);
    return;
  }

  if (event.target.closest("[data-open-reader-settings]")) {
    const book = sortBooks(state.books)[0];
    if (!book) {
      showToast("请先添加一本书");
      return;
    }
    await openReader(book.id);
    dom.reader.classList.add("is-settings-open");
    dom.readingSettingsPanel.setAttribute("aria-hidden", "false");
    return;
  }

  if (event.target.closest("[data-retry-app]")) {
    initialize();
    return;
  }

  if (event.target.closest("[data-retry-reader]") && state.reader.book) {
    openReader(state.reader.book.id);
    return;
  }

  const tocButton = event.target.closest("[data-toc-index]");
  if (tocButton) {
    await jumpToToc(tocButton.dataset.tocIndex);
    return;
  }

  const bookmarkDelete = event.target.closest("[data-bookmark-delete]");
  if (bookmarkDelete) {
    await deleteBookmark(bookmarkDelete.dataset.bookmarkDelete);
    return;
  }

  const bookmarkJump = event.target.closest("[data-bookmark-jump]");
  if (bookmarkJump) {
    jumpToBookmark(bookmarkJump.dataset.bookmarkJump);
    return;
  }

  const wikiResult = event.target.closest("[data-wiki-title]");
  if (wikiResult) {
    await openWikiDetail(wikiResult.dataset.wikiTitle);
    return;
  }

  if (event.target.closest("[data-wiki-back]")) {
    renderWikiResults({ results: state.wiki.results });
    return;
  }

  if (event.target.closest("[data-wiki-retry]")) {
    searchWiki();
  }
});

document.addEventListener("keydown", (event) => {
  const bookCard = event.target.closest("[data-book-open]");
  if (bookCard && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    openReader(bookCard.dataset.bookOpen);
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    dom.globalSearch.focus();
  }

  if (event.key === "Escape") {
    if (dom.editModal.classList.contains("is-open")) closeEditModal();
    else if (document.body.classList.contains("agent-open")) closeAgent();
    else if (dom.reader.classList.contains("is-settings-open")) {
      dom.reader.classList.remove("is-settings-open");
      dom.readingSettingsPanel.setAttribute("aria-hidden", "true");
    } else if (dom.tocPanel.classList.contains("is-open")) {
      dom.tocPanel.classList.remove("is-open");
      dom.tocPanel.setAttribute("aria-hidden", "true");
    } else if (document.body.classList.contains("mobile-nav-open")) closeMobileNav();
    else if (dom.reader.classList.contains("is-open")) closeReader();
  }
});

dom.collapseButton.addEventListener("click", () => {
  dom.appShell.classList.toggle("sidebar-collapsed");
});

dom.mobileMenu.addEventListener("click", () => {
  document.body.classList.add("mobile-nav-open");
});
dom.sidebarScrim.addEventListener("click", closeMobileNav);

dom.globalSearch.addEventListener("input", (event) => {
  state.search = event.target.value.trim();
  if (state.view !== "shelf") {
    state.view = "shelf";
    state.filter = "全部";
  }
  renderPage();
});

dom.topUploadButton.addEventListener("click", () => navigateTo("manage"));

dom.agentFab.addEventListener("click", () => {
  if (suppressAgentFabClick) {
    suppressAgentFabClick = false;
    return;
  }
  if (document.body.classList.contains("agent-open")) closeAgent();
  else openAgent();
});

dom.agentFab.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  const rect = dom.agentFab.getBoundingClientRect();
  agentFabDragState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top,
    moved: false,
  };
  dom.agentFab.setPointerCapture(event.pointerId);
});

dom.agentFab.addEventListener("pointermove", (event) => {
  if (!agentFabDragState || agentFabDragState.pointerId !== event.pointerId) return;
  const distance = Math.hypot(
    event.clientX - agentFabDragState.startX,
    event.clientY - agentFabDragState.startY,
  );
  if (!agentFabDragState.moved && distance < 5) return;
  agentFabDragState.moved = true;
  dom.agentFab.classList.add("is-dragging");
  setAgentFabPosition(
    event.clientX - agentFabDragState.offsetX,
    event.clientY - agentFabDragState.offsetY,
  );
});

function finishAgentFabDrag(event) {
  if (!agentFabDragState || agentFabDragState.pointerId !== event.pointerId) return;
  if (agentFabDragState.moved) {
    const rect = dom.agentFab.getBoundingClientRect();
    setAgentFabPosition(rect.left, rect.top, true);
    suppressAgentFabClick = true;
    setTimeout(() => {
      suppressAgentFabClick = false;
    }, 0);
  }
  dom.agentFab.classList.remove("is-dragging");
  agentFabDragState = null;
  if (dom.agentFab.hasPointerCapture(event.pointerId)) {
    dom.agentFab.releasePointerCapture(event.pointerId);
  }
}

dom.agentFab.addEventListener("pointerup", finishAgentFabDrag);
dom.agentFab.addEventListener("pointercancel", finishAgentFabDrag);
dom.agentClose.addEventListener("click", closeAgent);

dom.agentSearch.addEventListener("submit", (event) => {
  event.preventDefault();
  searchWiki();
});

dom.wikiLanguage.addEventListener("change", () => {
  state.wiki.lang = dom.wikiLanguage.value;
  if (state.wiki.query) searchWiki(state.wiki.query);
});

dom.agentHead.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || event.target.closest("button, a, input, textarea, select")) return;
  const rect = dom.agentPanel.getBoundingClientRect();
  agentDragState = {
    pointerId: event.pointerId,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top,
  };
  dom.agentPanel.classList.add("is-dragging");
  dom.agentHead.setPointerCapture(event.pointerId);
  event.preventDefault();
});

dom.agentHead.addEventListener("pointermove", (event) => {
  if (!agentDragState || agentDragState.pointerId !== event.pointerId) return;
  setAgentPosition(
    event.clientX - agentDragState.offsetX,
    event.clientY - agentDragState.offsetY,
  );
});

function finishAgentDrag(event) {
  if (!agentDragState || agentDragState.pointerId !== event.pointerId) return;
  const rect = dom.agentPanel.getBoundingClientRect();
  setAgentPosition(rect.left, rect.top, true);
  dom.agentPanel.classList.remove("is-dragging");
  agentDragState = null;
  if (dom.agentHead.hasPointerCapture(event.pointerId)) {
    dom.agentHead.releasePointerCapture(event.pointerId);
  }
}

dom.agentHead.addEventListener("pointerup", finishAgentDrag);
dom.agentHead.addEventListener("pointercancel", finishAgentDrag);
dom.agentHead.addEventListener("dblclick", (event) => {
  if (event.target.closest("button, a, input, textarea, select")) return;
  resetAgentPosition();
  showToast("资料窗口已回到默认位置");
});

dom.readerBack.addEventListener("click", closeReader);
dom.readerScroll.addEventListener("scroll", () => {
  state.reader.runtime?.onScroll?.();
});

dom.tocToggle.addEventListener("click", () => {
  const open = !dom.tocPanel.classList.contains("is-open");
  dom.tocPanel.classList.toggle("is-open", open);
  dom.tocPanel.setAttribute("aria-hidden", String(!open));
  dom.tocToggle.classList.toggle("is-active", open);
});

function closeToc() {
  dom.tocPanel.classList.remove("is-open");
  dom.tocPanel.setAttribute("aria-hidden", "true");
  dom.tocToggle.classList.remove("is-active");
}
dom.tocClose.addEventListener("click", closeToc);
dom.bookmarkToggle.addEventListener("click", addBookmark);

dom.readerThemeToggle.addEventListener("click", () => {
  const nextTheme = state.settings.theme === "night" ? state.reader.lastLightTheme : "night";
  setReaderTheme(nextTheme, { preserveColors: false });
  showReaderToast(nextTheme === "night" ? "已切换夜间模式" : "已切换日间模式");
});

dom.readerSettingsButton.addEventListener("click", () => {
  syncReaderSettingsControls();
  dom.reader.classList.add("is-settings-open");
  dom.readingSettingsPanel.setAttribute("aria-hidden", "false");
});

function closeReadingSettings() {
  dom.reader.classList.remove("is-settings-open");
  dom.readingSettingsPanel.setAttribute("aria-hidden", "true");
}
dom.settingsClose.addEventListener("click", closeReadingSettings);
dom.readerScrim.addEventListener("click", closeReadingSettings);

dom.readerFullscreen.addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      showReaderToast("已进入全屏阅读，按 Esc 退出");
    } else {
      await document.exitFullscreen();
    }
  } catch {
    showReaderToast("当前浏览器不支持全屏模式");
  }
});

dom.fontSizeControl.addEventListener("input", (event) => {
  state.settings.fontSize = Number(event.target.value);
  applyReaderAppearance();
  syncReaderSettingsControls();
  scheduleSettingsSave();
});

dom.lineHeightControl.addEventListener("input", (event) => {
  state.settings.lineHeight = Number(Number(event.target.value).toFixed(1));
  applyReaderAppearance();
  syncReaderSettingsControls();
  scheduleSettingsSave();
});

dom.pageWidthControl.addEventListener("input", (event) => {
  state.settings.pageWidth = Number(event.target.value);
  applyReaderAppearance();
  syncReaderSettingsControls();
  scheduleSettingsSave();
});

dom.themeGrid.querySelectorAll("[data-theme]").forEach((button) => {
  button.addEventListener("click", () => setReaderTheme(button.dataset.theme));
});
dom.fontOptions.querySelectorAll("[data-font]").forEach((button) => {
  button.addEventListener("click", () => setReaderFont(button.dataset.font));
});
dom.readerColorOptions.querySelectorAll("[data-color]").forEach((button) => {
  button.addEventListener("click", () => setReaderColor(button.dataset.color));
});
dom.readerBackgroundOptions.querySelectorAll("[data-bg]").forEach((button) => {
  button.addEventListener("click", () => setReaderBackground(button.dataset.bg));
});

document.querySelectorAll("[data-step]").forEach((button) => {
  button.addEventListener("click", () => {
    const direction = button.dataset.step === "font-plus" ? 1 : -1;
    state.settings.fontSize = Math.min(
      30,
      Math.max(16, Number(state.settings.fontSize) + direction),
    );
    applyReaderAppearance();
    syncReaderSettingsControls();
    scheduleSettingsSave();
  });
});

dom.resetReadingSettings.addEventListener("click", () => {
  resetReadingSettings();
  showReaderToast("已恢复默认阅读设置");
});
dom.saveReadingSettings.addEventListener("click", async () => {
  await saveReaderSettings();
  closeReadingSettings();
});

dom.editModalClose.addEventListener("click", closeEditModal);
dom.editModalCancel.addEventListener("click", closeEditModal);
dom.editModalSave.addEventListener("click", saveBookEdits);
dom.editModal.addEventListener("click", (event) => {
  if (event.target === dom.editModal) closeEditModal();
});

window.addEventListener("resize", () => {
  if (dom.agentPanel.style.left) {
    const panelRect = dom.agentPanel.getBoundingClientRect();
    setAgentPosition(panelRect.left, panelRect.top);
  }
  if (dom.agentFab.style.left) {
    const fabRect = dom.agentFab.getBoundingClientRect();
    setAgentFabPosition(fabRect.left, fabRect.top);
  }
});

window.addEventListener("beforeunload", () => {
  if (state.reader.book && state.reader.currentPosition) {
    const payload = JSON.stringify(progressPayload(state.reader.currentPosition));
    try {
      navigator.sendBeacon?.(
        `/api/books/${state.reader.book.id}/progress`,
        new Blob([payload], { type: "application/json" }),
      );
    } catch {
      // Normal debounced saves already cover most cases.
    }
  }
});

async function initialize() {
  dom.main.innerHTML = `
    <section class="page">
      <div class="empty-state app-loading-state">
        <div>
          <span class="empty-state-icon">${icon("refresh")}</span>
          <h3>正在打开私人书房</h3>
          <p>连接数据库并读取书架…</p>
        </div>
      </div>
    </section>
  `;
  try {
    const [booksData, settingsData] = await Promise.all([
      apiRequest("/books?sort=recent"),
      apiRequest("/settings").catch(() => ({ settings: DEFAULT_SETTINGS })),
    ]);
    state.books = booksData.books || [];
    state.settings = { ...DEFAULT_SETTINGS, ...(settingsData.settings || {}) };
    setFavoritesFromBooks();
    applyReaderAppearance();
    syncReaderSettingsControls();
    restoreAgentPosition();
    restoreAgentFabPosition();
    renderPage();
  } catch (error) {
    renderStartupError(error);
  }
}

initialize();
