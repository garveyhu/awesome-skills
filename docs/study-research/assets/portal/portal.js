/* 文档网关 · 行为：读登记表 → 搜索 / 类型 / 标签筛选 / 排序 / 卡片·列表视图 / 按月分组
   登记表由 portal.py build 扫描各目录的 doc.json 生成：portal/registry.json（服务器上优先读，最新）+ registry.js（本地双击打开时用） */
(async () => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const root = document.documentElement;
  let R = window.PORTAL || { site: {}, docs: [] };
  if (location.protocol.startsWith("http")) {
    try { const r = await fetch("portal/registry.json", { cache: "no-store" }); if (r.ok) R = await r.json(); } catch (e) {}
  }
  const site = R.site || {}, all = (R.docs || []).filter(d => !d.hidden);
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
  $("#p-stats").innerHTML = `<span><b>${all.length}</b>篇文档</span>${authors.size ? `<span><b>${authors.size}</b>位作者</span>` : ""}${latest ? `<span>最近更新 <b>${esc(latest)}</b></span>` : ""}`;

  // 状态（同步到地址栏，方便分享筛选结果）
  const st = { q: "", kind: "", tag: "", sort: "new", view: localStorage.getItem("portal-view") || "grid" };
  const fromHash = () => { const h = decodeURIComponent(location.hash.slice(1)); st.kind = h.startsWith("k-") ? h.slice(2) : ""; st.tag = h.startsWith("t-") ? h.slice(2) : ""; };
  fromHash(); addEventListener("hashchange", () => { fromHash(); render(); });

  // 类型
  const kinds = [...new Set(all.map(d => d.kind).filter(Boolean))];
  const drawKinds = () => {
    $("#p-kinds").innerHTML = [["", "全部", all.length], ...kinds.map(k => [k, k, all.filter(d => d.kind === k).length])]
      .map(([k, t, n]) => `<button data-k="${esc(k)}" aria-pressed="${st.kind === k}">${esc(t)}<i>${n}</i></button>`).join("");
    $$("#p-kinds button").forEach(b => b.onclick = () => { st.kind = b.dataset.k; st.tag = ""; history.replaceState(null, "", st.kind ? "#k-" + encodeURIComponent(st.kind) : location.pathname); render(); });
  };
  // 标签：出现最多的 16 个
  const tagCount = {}; all.forEach(d => (d.tags || []).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1));
  const tags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 16).map(x => x[0]);
  const drawTags = () => {
    $("#p-tags").innerHTML = tags.map(t => `<button data-t="${esc(t)}" aria-pressed="${st.tag === t}">#${esc(t)}</button>`).join("");
    $$("#p-tags button").forEach(b => b.onclick = () => { st.tag = st.tag === b.dataset.t ? "" : b.dataset.t; history.replaceState(null, "", st.tag ? "#t-" + encodeURIComponent(st.tag) : location.pathname); render(); });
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
  // 部署到服务器且登记了 route 就走短路由，本地双击打开走相对路径
  const link = d => location.protocol.startsWith("http") && d.route ? d.route.replace(/\/$/, "") + "/" : d.href;
  const vd = v => v ? `<span class="p-vd ${VD[v] ?? ""}" title="${esc(v)}">${esc(v)}</span>` : "";

  const card = (d, i) => `<a class="p-card" href="${esc(link(d))}" style="animation-delay:${Math.min(i, 12) * 40}ms">
    <div class="p-cover">${d.thumb ? `<img src="${esc(d.thumb)}" alt="" loading="lazy">` : `<div class="p-ph"><span>${esc(initial(d.title))}</span></div>`}</div>
    <div class="p-body"><div class="p-kicker">${d.kind ? `<span class="p-kind">${hl(d.kind)}</span>` : ""}${vd(d.verdict)}</div>
      <h3>${hl(d.title)}</h3>${d.summary ? `<p>${hl(d.summary)}</p>` : ""}
      <div class="p-meta">${d.author ? `<span class="p-av">${esc(initial(d.author))}</span><span>${hl(d.author)}</span><span class="dot">·</span>` : ""}<span>${esc(d.date || "")}</span>
        <span class="p-t">${(d.tags || []).slice(0, 3).map(t => `<em>#${hl(t)}</em>`).join("")}</span></div></div></a>`;
  const row = d => `<a class="p-row" href="${esc(link(d))}"><div><h3>${hl(d.title)} ${vd(d.verdict)}</h3>${d.summary ? `<p>${hl(d.summary)}</p>` : ""}</div>
    <span class="c k">${hl(d.kind || "")}</span><span class="c">${hl(d.author || "")}</span><span class="d">${esc(d.date || "")}</span></a>`;

  function render() {
    drawKinds(); drawTags();
    $("#p-sort").textContent = SORTS[st.sort];
    $$(".p-view button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === st.view)));
    let list = all.filter(d => (!st.kind || d.kind === st.kind) && (!st.tag || (d.tags || []).includes(st.tag))
      && (!st.q || [d.title, d.summary, d.kind, d.author, ...(d.tags || [])].join(" ").toLowerCase().includes(st.q)));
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
