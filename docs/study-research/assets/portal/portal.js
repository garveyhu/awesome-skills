/* 文档门户 · 行为：读库清单 → 逐个读各库登记表 → 搜索 / 类型 / 来源 / 标签筛选 → 每份资料一行，带 contents 的可就地展开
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
    // 库内相对路径 → 门户里可点的地址；以 / 或协议开头的原样保留（托管在别处的站点）
    const resolve = h => /^(\/|[a-z]+:)/i.test(h) ? h : base + (HTTP && l.url ? h.replace(/^docs\//, "") : h);
    let reg = HTTP ? await getJson(base + "portal/registry.json") : null;
    if (!reg) { window.PORTAL = undefined; if (await loadScript(base + "portal/registry.js")) reg = window.PORTAL; }
    if (!reg) { failed.push(l); continue; }
    firstSite = firstSite || reg.site;
    const name = l.name || reg.site?.title || l.id;
    // 合集迁移时仅从本门户移除旧卡，不改源库登记表和其他文章。
    const excluded = new Set(Array.isArray(l.exclude_docs) ? l.exclude_docs : []);
    (reg.docs || []).filter(d => !d.hidden && !excluded.has(d.id)).forEach(d => all.push({
      ...d, lib: l.id, libName: name, author: d.author || l.owner || "",
      href: resolve(d.href), thumb: d.thumb ? base + d.thumb : "",
      contents: Array.isArray(d.contents) ? d.contents.map(g => ({ name: g.name, items: (g.items || []).map(a => ({ ...a, href: resolve(a.href) })) })).filter(g => g.items.length) : [],
      route: libs.length === 1 && !H.source ? d.route : "",   // 短路由只在单库站点（库根自带首页）部署时有意义，门户里走相对路径
    }));
  }
  const site = { ...(libs.length === 1 && !H.source ? firstSite : {}), ...(H.site || {}) };
  const shownLibs = libs.filter(l => !failed.includes(l) && all.some(d => d.lib === l.id));
  const multi = shownLibs.length > 1;
  const VD = { 采用: "use", 试用: "try", 观望: "", 不采用: "no" };

  // 主题（和阅读器共用同一个开关记忆）
  $("#p-theme").addEventListener("click", () => { const t = root.dataset.theme === "dark" ? "light" : "dark"; root.dataset.theme = t; try { localStorage.setItem("reader-theme", t); } catch (e) {} });

  // 页头
  const shortDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return !m ? "" : +m[1] === new Date().getFullYear() ? `${m[2]}-${m[3]}` : s.slice(0, 10); };
  const when = d => d.updated || d.date || "";
  document.title = site.title || "文档";
  $("#p-name").textContent = site.title || "文档";
  $("#p-title").textContent = site.title || "文档";
  $("#p-desc").textContent = site.description || "";
  const latest = all.map(when).filter(Boolean).sort().pop();
  $("#p-stats").textContent = `${all.length} 份${latest ? ` · 最近更新 ${shortDate(latest)}` : ""}`;
  if (failed.length) {
    const w = $("#p-warn"); w.hidden = false;
    w.textContent = "这些库没读到登记表：" + failed.map(l => `${l.name || l.id}（${l.base}portal/registry.js）`).join("、") + "。检查路径，或在该库跑一次 study.py build。";
  }

  // 状态（同步到地址栏 #lib=..&kind=..&tag=..，方便分享筛选结果；兼容旧的 #k- / #t-）
  const st = { q: "", lib: "", kind: "", tag: "" };
  const open = new Set();   // 展开的条目（按 lib/id）
  const fromHash = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith("k-")) Object.assign(st, { lib: "", kind: h.slice(2), tag: "" });
    else if (h.startsWith("t-")) Object.assign(st, { lib: "", kind: "", tag: h.slice(2) });
    else { const p = new URLSearchParams(location.hash.slice(1)); Object.assign(st, { lib: p.get("lib") || "", kind: p.get("kind") || "", tag: p.get("tag") || "" }); }
  };
  const toHash = () => { const p = new URLSearchParams(); ["lib", "kind", "tag"].forEach(k => st[k] && p.set(k, st[k])); const s = p.toString(); history.replaceState(null, "", s ? "#" + s : location.pathname + location.search); };
  fromHash(); addEventListener("hashchange", () => { fromHash(); render(); });

  const inLib = d => !st.lib || d.lib === st.lib;
  const opts = (el, items, key) => {
    el.innerHTML = items.map(([k, t, n]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${st[key] === k}">${esc(t)}<i>${n}</i></button>`).join("");
    el.querySelectorAll("button").forEach(b => b.onclick = () => { st[key] = b.dataset.v; if (key === "lib") { st.kind = ""; st.tag = ""; } toHash(); render(); });
  };
  // 来源：多于一个才显示；类型随所选来源变化；标签只在资料多时显示（出现最多的 16 个）
  const drawFilters = () => {
    $("#p-libs-wrap").hidden = !multi;
    if (multi) opts($("#p-libs"), [["", "全部", all.length], ...shownLibs.map(l => [l.id, l.name || l.id, all.filter(d => d.lib === l.id).length])], "lib");
    const pool = all.filter(inLib), kinds = [...new Set(pool.map(d => d.kind).filter(Boolean))];
    opts($("#p-kinds"), [["", "全部", pool.length], ...kinds.map(k => [k, k, pool.filter(d => d.kind === k).length])], "kind");
    const tagCount = {}; pool.forEach(d => (d.tags || []).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1));
    const tags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 16).map(x => x[0]);
    $("#p-tags-wrap").hidden = pool.length <= 6 || !tags.length;
    $("#p-tags").innerHTML = tags.map(t => `<button type="button" data-t="${esc(t)}" aria-pressed="${st.tag === t}">${esc(t)}</button>`).join("");
    $$("#p-tags button").forEach(b => b.onclick = () => { st.tag = st.tag === b.dataset.t ? "" : b.dataset.t; toHash(); render(); });
  };

  // 搜索：标题、摘要、类型、作者、来源、标签，以及展开目录里的篇名；命中篇名时自动展开该条
  const q = $("#p-q");
  q.addEventListener("input", () => { st.q = q.value.trim().toLowerCase(); render(); });
  addEventListener("keydown", e => {
    const typing = /input|textarea/i.test(document.activeElement.tagName);
    if ((e.key === "/" && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); q.focus(); q.select(); }
    if (e.key === "Escape" && document.activeElement === q) { q.value = ""; st.q = ""; q.blur(); render(); }
  });

  const hl = s => { const t = esc(s); if (!st.q) return t; const i = t.toLowerCase().indexOf(st.q); return i < 0 ? t : t.slice(0, i) + "<mark>" + t.slice(i, i + st.q.length) + "</mark>" + t.slice(i + st.q.length); };
  const initial = s => (s || "?").trim().slice(0, 1).toUpperCase();
  // 单库站点部署到服务器且登记了 route 就走短路由，其余走相对路径
  const link = d => HTTP && d.route ? d.route.replace(/\/$/, "") + "/" : HTTP ? d.href.replace(/(^|\/)index\.html$/, "$1") : d.href;
  const vd = v => v ? `<span class="p-vd ${VD[v] ?? ""}">${esc(v)}</span>` : "";
  const key = d => `${d.lib}/${d.id}`;
  const total = d => d.contents.reduce((n, g) => n + g.items.length, 0);
  const hitInside = d => st.q && d.contents.some(g => g.items.some(a => String(a.title).toLowerCase().includes(st.q)));
  const chevron = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;

  const entry = (d, i) => {
    const n = total(d), isOpen = open.has(key(d)) || hitInside(d);
    const meta = [n ? `${n} 篇` : "", when(d) ? `更新 ${shortDate(when(d))}` : "", multi ? hl(d.libName) : "", d.author ? hl(d.author) : ""].filter(Boolean).join(" · ");
    return `<article class="p-entry${n ? " has-contents" : ""}${isOpen ? " is-open" : ""}" data-key="${esc(key(d))}" style="animation-delay:${Math.min(i, 10) * 40}ms">
      <div class="p-entry__head">
        <a class="p-thumb" href="${esc(link(d))}" tabindex="-1" aria-hidden="true">${d.thumb ? `<img src="${esc(d.thumb)}" alt="" loading="lazy">` : `<div class="p-ph">${esc(initial(d.title))}</div>`}</a>
        <div>
          <div class="p-top-line">${d.kind ? `<span class="p-kind">${hl(d.kind)}</span>` : ""}${vd(d.verdict)}<span>${meta}</span></div>
          <h3><a href="${esc(link(d))}">${hl(d.title)}</a></h3>
          ${d.summary ? `<p class="p-summary">${hl(d.summary)}</p>` : ""}
        </div>
        ${n ? `<button type="button" class="p-toggle" aria-expanded="${isOpen}">全部 ${n} 篇${chevron}</button>` : "<span></span>"}
      </div>
      ${n ? `<div class="p-entry__body"><div class="p-entry__inner"><div class="p-groups">${d.contents.map(g => `<section class="p-grp"><h4>${esc(g.name)}<span>${g.items.length}</span></h4><ul>${g.items.map(a => `<li><a href="${esc(link(a))}">${a.no ? `<i>${esc(a.no)}</i>` : ""}<span>${hl(a.title)}</span></a></li>`).join("")}</ul></section>`).join("")}</div></div></div>` : ""}
    </article>`;
  };

  function render() {
    drawFilters();
    const list = all.filter(d => inLib(d) && (!st.kind || d.kind === st.kind) && (!st.tag || (d.tags || []).includes(st.tag))
      && (!st.q || [d.title, d.summary, d.kind, d.author, d.libName, ...(d.tags || [])].join(" ").toLowerCase().includes(st.q) || hitInside(d)))
      .sort((a, b) => String(when(b)).localeCompare(String(when(a))));
    $("#p-empty").hidden = list.length > 0;
    $("#p-list").innerHTML = list.map(entry).join("");
  }
  // 点按钮或条目行的空白处都能展开 / 收起；点缩略图、标题等链接照常跳转，拖选文字时不触发
  $("#p-list").addEventListener("click", e => {
    if (e.target.closest("a")) return;
    const head = e.target.closest(".p-entry__head"); if (!head) return;
    const b = head.querySelector(".p-toggle"); if (!b) return;
    if (!e.target.closest(".p-toggle") && String(getSelection()).trim()) return;
    const el = head.closest(".p-entry"), k = el.dataset.key, isOpen = el.classList.toggle("is-open");
    isOpen ? open.add(k) : open.delete(k);
    b.setAttribute("aria-expanded", String(isOpen));
  });
  // 默认全部收起；搜索命中篇名时自动展开对应条目
  render();
})();
