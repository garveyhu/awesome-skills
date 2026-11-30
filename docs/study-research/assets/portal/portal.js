/* 文档门户 · 行为：读库清单 → 逐个读各库登记表 → 搜索 / 库 / 类型 / 标签筛选 / 排序 / 卡片·列表视图 / 按月分组
   两层登记，都是纯静态文件，不需要任何服务：
   1. 库清单：门户目录的 libraries.json（人读人改）→ portal.py 生成 <资源目录>/libraries.js（本地双击打开时用，window.HUB）
      单个学习库自带的首页也是这个门户，只是清单里只有它自己（base 为空）
   2. 每个库的登记表：<库>/portal/registry.json + registry.js（portal.py build 扫描该库各目录的 doc.json 生成，window.PORTAL）
   本地双击打开（file://）浏览器不让读 json，只能用 <script> 加载 .js；经 http 打开时优先读 json（最新） */
(async () => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const root = document.documentElement;
  const HTTP = location.protocol.startsWith("http");
  const getJson = async u => { try { const r = await fetch(u, { cache: "no-store" }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  const loadScript = src => new Promise(ok => { const s = document.createElement("script"); s.src = src; s.onload = () => { s.remove(); ok(true); }; s.onerror = () => { s.remove(); ok(false); }; document.head.append(s); });

  // 1 库清单
  let H = window.HUB || { site: {}, libraries: [] };
  if (HTTP && H.source) { const j = await getJson(H.source); if (j) H = { ...H, ...j }; }
  const libs = (H.libraries || []).filter(l => !l.hidden);

  // 2 逐个库读登记表（按顺序加载，每次读完 window.PORTAL 再加载下一个，避免互相覆盖）
  const all = [], failed = [];
  let firstSite = null;
  for (const l of libs) {
    // 经网址打开时用 url（门户按库 id 映射的网址路径，如 /me/），本地双击打开用 base（相对门户目录的文件路径）
    const b0 = HTTP && l.url ? l.url : l.base;
    const base = b0 ? b0.replace(/\/?$/, "/") : "";
    let reg = HTTP ? await getJson(base + "portal/registry.json") : null;
    if (!reg) { window.PORTAL = undefined; if (await loadScript(base + "portal/registry.js")) reg = window.PORTAL; }
    if (!reg) { failed.push(l); continue; }
    firstSite = firstSite || reg.site;
    const name = l.name || reg.site?.title || l.id;
    (reg.docs || []).filter(d => !d.hidden).forEach(d => all.push({
      ...d, lib: l.id, libName: name, author: d.author || l.owner || "",
      href: /^(\/|[a-z]+:)/i.test(d.href) ? d.href : base + (HTTP && l.url ? d.href.replace(/^docs\//, "") : d.href), thumb: d.thumb ? base + d.thumb : "",
      route: libs.length === 1 && !H.source ? d.route : "",   // 短路由只在单库站点（库根自带首页）部署时有意义，门户里走相对路径
    }));
  }
  const site = { ...(libs.length === 1 && !H.source ? firstSite : {}), ...(H.site || {}) };
  const multi = libs.length > 1;
  const VD = { 采用: "use", 试用: "try", 观望: "", 不采用: "no" };

  // 主题（和阅读器共用同一个开关记忆）
  $("#p-theme").addEventListener("click", () => { const t = root.dataset.theme === "dark" ? "light" : "dark"; root.dataset.theme = t; try { localStorage.setItem("reader-theme", t); } catch (e) {} });

  // 页头
  document.title = site.title || "文档";
  $("#p-name").textContent = site.title || "文档";
  $("#p-title").textContent = site.title || "文档";
  $("#p-desc").textContent = site.description || "";
  const authors = new Set(all.map(d => d.author).filter(Boolean));
  const latest = all.map(d => d.updated || d.date).filter(Boolean).sort().pop();
  $("#p-stats").innerHTML = (multi ? `<span><b>${libs.length - failed.length}</b>个库</span>` : "") + `<span><b>${all.length}</b>篇文档</span>${authors.size ? `<span><b>${authors.size}</b>位作者</span>` : ""}${latest ? `<span>最近更新 <b>${esc(latest)}</b></span>` : ""}`;
  if (failed.length) {
    const w = $("#p-warn"); w.hidden = false;
    w.textContent = "这些库没读到登记表：" + failed.map(l => `${l.name || l.id}（${l.base}portal/registry.js）`).join("、") + "。检查路径，或在该库跑一次 study.py build。";
  }

  // 状态（同步到地址栏 #lib=..&kind=..&tag=..，方便分享筛选结果；兼容旧的 #k- / #t-）
  const st = { q: "", lib: "", kind: "", tag: "", sort: "new", view: "grid" };
  try { st.view = localStorage.getItem("portal-view") || "grid"; } catch (e) {}
  const fromHash = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith("k-")) Object.assign(st, { lib: "", kind: h.slice(2), tag: "" });
    else if (h.startsWith("t-")) Object.assign(st, { lib: "", kind: "", tag: h.slice(2) });
    else { const p = new URLSearchParams(location.hash.slice(1)); Object.assign(st, { lib: p.get("lib") || "", kind: p.get("kind") || "", tag: p.get("tag") || "" }); }
  };
  const toHash = () => { const p = new URLSearchParams(); ["lib", "kind", "tag"].forEach(k => st[k] && p.set(k, st[k])); const s = p.toString(); history.replaceState(null, "", s ? "#" + s : location.pathname + location.search); };
  fromHash(); addEventListener("hashchange", () => { fromHash(); render(); });

  const inLib = d => !st.lib || d.lib === st.lib;
  // 库（多于一个才显示）
  const drawLibs = () => {
    const el = $("#p-libs"); if (!multi) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<span class="p-libs-l">库</span>` + [["", "全部", all.length], ...libs.filter(l => !failed.includes(l)).map(l => [l.id, l.name || l.id, all.filter(d => d.lib === l.id).length])]
      .map(([k, t, n]) => `<button data-l="${esc(k)}" aria-pressed="${st.lib === k}">${esc(t)}<i>${n}</i></button>`).join("");
    $$("#p-libs button").forEach(b => b.onclick = () => { st.lib = b.dataset.l; st.kind = ""; st.tag = ""; toHash(); render(); });
  };
  // 类型（随所选库变化）
  const drawKinds = () => {
    const pool = all.filter(inLib), kinds = [...new Set(pool.map(d => d.kind).filter(Boolean))];
    $("#p-kinds").innerHTML = [["", "全部", pool.length], ...kinds.map(k => [k, k, pool.filter(d => d.kind === k).length])]
      .map(([k, t, n]) => `<button data-k="${esc(k)}" aria-pressed="${st.kind === k}">${esc(t)}<i>${n}</i></button>`).join("");
    $$("#p-kinds button").forEach(b => b.onclick = () => { st.kind = b.dataset.k; st.tag = ""; toHash(); render(); });
  };
  // 标签：所选库里出现最多的 16 个
  const drawTags = () => {
    const tagCount = {}; all.filter(inLib).forEach(d => (d.tags || []).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1));
    const tags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 16).map(x => x[0]);
    $("#p-tags").innerHTML = tags.map(t => `<button data-t="${esc(t)}" aria-pressed="${st.tag === t}">#${esc(t)}</button>`).join("");
    $$("#p-tags button").forEach(b => b.onclick = () => { st.tag = st.tag === b.dataset.t ? "" : b.dataset.t; toHash(); render(); });
  };
  // 排序 / 视图
  const SORTS = { new: "最新在前", old: "最早在前", title: "按标题" };
  $("#p-sort").onclick = () => { const ks = Object.keys(SORTS); st.sort = ks[(ks.indexOf(st.sort) + 1) % ks.length]; render(); };
  $$(".p-view button").forEach(b => b.onclick = () => { st.view = b.dataset.v; try { localStorage.setItem("portal-view", st.view); } catch (e) {} render(); });
  // 搜索
  const q = $("#p-q");
  q.addEventListener("input", () => { st.q = q.value.trim().toLowerCase(); render(); });
  addEventListener("keydown", e => {
    const typing = /input|textarea/i.test(document.activeElement.tagName);
    if ((e.key === "/" && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); q.focus(); q.select(); }
    if (e.key === "Escape" && document.activeElement === q) { q.value = ""; st.q = ""; q.blur(); render(); }
  });

  const hl = s => { const t = esc(s); if (!st.q) return t; const i = t.toLowerCase().indexOf(st.q); return i < 0 ? t : t.slice(0, i) + "<mark>" + t.slice(i, i + st.q.length) + "</mark>" + t.slice(i + st.q.length); };
  const month = d => { const m = /^(\d{4})-(\d{2})/.exec(d || ""); return m ? `${m[1]} 年 ${+m[2]} 月` : "未注明日期"; };
  const initial = s => (s || "?").trim().slice(0, 1).toUpperCase();
  // 单库站点部署到服务器且登记了 route 就走短路由，其余走相对路径
  const link = d => HTTP && d.route ? d.route.replace(/\/$/, "") + "/" : HTTP ? d.href.replace(/(^|\/)index\.html$/, "$1") : d.href;
  const vd = v => v ? `<span class="p-vd ${VD[v] ?? ""}" title="${esc(v)}">${esc(v)}</span>` : "";
  const libTag = d => multi ? `<span class="p-lib">${hl(d.libName)}</span>` : "";

  const card = (d, i) => `<a class="p-card" href="${esc(link(d))}" style="animation-delay:${Math.min(i, 12) * 40}ms">
    <div class="p-cover">${d.thumb ? `<img src="${esc(d.thumb)}" alt="" loading="lazy">` : `<div class="p-ph"><span>${esc(initial(d.title))}</span></div>`}</div>
    <div class="p-body"><div class="p-kicker">${d.kind ? `<span class="p-kind">${hl(d.kind)}</span>` : ""}${vd(d.verdict)}${libTag(d)}</div>
      <h3>${hl(d.title)}</h3>${d.summary ? `<p>${hl(d.summary)}</p>` : ""}
      <div class="p-meta">${d.author ? `<span class="p-av">${esc(initial(d.author))}</span><span>${hl(d.author)}</span><span class="dot">·</span>` : ""}<span>${esc(d.date || "")}</span>
        <span class="p-t">${(d.tags || []).slice(0, 3).map(t => `<em>#${hl(t)}</em>`).join("")}</span></div></div></a>`;
  const row = d => `<a class="p-row" href="${esc(link(d))}"><div><h3>${hl(d.title)} ${vd(d.verdict)}</h3>${d.summary ? `<p>${hl(d.summary)}</p>` : ""}</div>
    <span class="c k">${hl(d.kind || "")}</span><span class="c">${hl(multi ? d.libName : d.author || "")}</span><span class="d">${esc(d.date || "")}</span></a>`;

  function render() {
    drawLibs(); drawKinds(); drawTags();
    $("#p-sort").textContent = SORTS[st.sort];
    $$(".p-view button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === st.view)));
    let list = all.filter(d => inLib(d) && (!st.kind || d.kind === st.kind) && (!st.tag || (d.tags || []).includes(st.tag))
      && (!st.q || [d.title, d.summary, d.kind, d.author, d.libName, ...(d.tags || [])].join(" ").toLowerCase().includes(st.q)));
    list.sort((a, b) => st.sort === "title" ? String(a.title).localeCompare(String(b.title), "zh")
      : st.sort === "old" ? String(a.date).localeCompare(String(b.date)) : String(b.date).localeCompare(String(a.date)));
    $("#p-empty").hidden = list.length > 0;
    let html = "";
    if (st.sort === "title") html = st.view === "grid" ? `<div class="p-grid">${list.map(card).join("")}</div>` : `<div class="p-rows">${list.map(row).join("")}</div>`;
    else {
      const groups = []; list.forEach(d => { const m = month(d.date); const g = groups.find(x => x[0] === m); g ? g[1].push(d) : groups.push([m, [d]]); });
      html = groups.map(([m, ds]) => `<h2 class="p-month">${m}<span>${ds.length}</span></h2>` + (st.view === "grid" ? `<div class="p-grid">${ds.map(card).join("")}</div>` : `<div class="p-rows">${ds.map(row).join("")}</div>`)).join("");
    }
    $("#p-list").innerHTML = html;
  }
  render();
})();
