const { AppError } = require("../middleware/errors");
const { fetch: undiciFetch, ProxyAgent } = require("undici");
const { wikiProxy } = require("../config/env");

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;
const proxyDispatcher = wikiProxy ? new ProxyAgent(wikiProxy) : undefined;

function getCached(key) {
  const item = cache.get(key);
  if (!item) return null;
  if (Date.now() - item.createdAt > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return item.value;
}

function setCached(key, value) {
  if (cache.size > 200) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(key, { value, createdAt: Date.now() });
}

async function wikipediaRequest(lang, params) {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  url.searchParams.set("format", "json");
  url.searchParams.set("formatversion", "2");
  url.searchParams.set("utf8", "1");

  let response;
  try {
    response = await undiciFetch(url, {
      headers: {
        Accept: "application/json",
        "Accept-Language": lang === "zh" ? "zh-CN,zh;q=0.9,en;q=0.7" : "en;q=0.9",
        "User-Agent": "Folio-Local-Reader/1.0 (local personal ebook reader)",
      },
      signal: AbortSignal.timeout(12_000),
      ...(proxyDispatcher ? { dispatcher: proxyDispatcher } : {}),
    });
  } catch {
    throw new AppError(
      502,
      wikiProxy
        ? "无法通过配置的代理连接维基百科，请检查 WIKI_PROXY。"
        : "无法连接维基百科，请检查网络；需要代理时请配置 WIKI_PROXY。",
    );
  }

  if (!response.ok) {
    throw new AppError(502, `维基百科服务暂时不可用（HTTP ${response.status}）。`);
  }
  return response.json();
}

function mapSearchPage(page, lang) {
  return {
    pageId: page.pageid,
    title: page.title,
    summary: page.extract || "维基百科暂未提供这段摘要。",
    url: page.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title)}`,
    thumbnail: page.thumbnail?.source || null,
  };
}

async function searchWikipedia(query, lang) {
  const key = `search:${lang}:${query.toLowerCase()}`;
  const cached = getCached(key);
  if (cached) return cached;

  const data = await wikipediaRequest(lang, {
    action: "query",
    generator: "search",
    gsrsearch: query,
    gsrnamespace: 0,
    gsrlimit: 8,
    prop: "extracts|pageimages|info",
    inprop: "url",
    exintro: 1,
    explaintext: 1,
    exsentences: 4,
    piprop: "thumbnail",
    pithumbsize: 280,
  });

  const pages = data?.query?.pages || [];
  const results = pages
    .filter((page) => !page.missing)
    .map((page) => mapSearchPage(page, lang));
  const value = { query, lang, results };
  setCached(key, value);
  return value;
}

async function getWikipediaPage(title, lang) {
  const key = `page:${lang}:${title.toLowerCase()}`;
  const cached = getCached(key);
  if (cached) return cached;

  const data = await wikipediaRequest(lang, {
    action: "query",
    titles: title,
    prop: "extracts|pageimages|info",
    inprop: "url",
    explaintext: 1,
    redirects: 1,
    piprop: "thumbnail",
    pithumbsize: 640,
  });

  const page = data?.query?.pages?.[0];
  if (!page || page.missing) throw new AppError(404, "没有找到对应的维基百科条目。");
  const value = {
    pageId: page.pageid,
    title: page.title,
    summary: page.extract || "维基百科暂未提供该条目的正文。",
    url: page.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title)}`,
    thumbnail: page.thumbnail?.source || null,
    lang,
  };
  setCached(key, value);
  return value;
}

module.exports = {
  searchWikipedia,
  getWikipediaPage,
};
