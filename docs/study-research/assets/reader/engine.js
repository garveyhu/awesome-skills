/* ============================================================
   study-research 阅读器 · 交互引擎 v3（只管行为，不管长相）
   页面约定（都可选，缺了就跳过）：
     #tree 目录树   #doc 正文   #toc 本页导航   #tree-filter 目录筛选框
     [data-cmdk] 打开搜索   [data-theme-toggle] 切主题   [data-tree-toggle] 窄屏开目录
   内容：window.READER = { title, library: [条目], docs: { id: { title, kind, html, mindmaps, codeBase } }, current }
         library.js（脚本生成）给 library；每篇的 content.js 往 docs 里登记自己并设 current
   路径：页面先设 window.READER_ROOT（文章页是 "../../"，首页是 ""），引擎据此拼所有链接
   主题：<html data-theme="light|dark">，记在 localStorage「reader-theme」，默认亮色
   ============================================================ */
(() => {
  const R = window.READER; if (!R) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const smooth = reduce ? "auto" : "smooth";

  /* ---------- 0 选文章、注入 ---------- */
  // 站内切换会改网址，相对路径会跟着漂，所以经网址打开时先换成绝对地址
  const ROOT = location.protocol.startsWith("http") ? new URL(window.READER_ROOT || ".", location.href).href : window.READER_ROOT || "";
  R.vendor = R.vendor || ROOT + "reader/vendor/";
  const params = new URLSearchParams(location.search);
  let docId = R.current && R.docs[R.current] ? R.current : R.docs[params.get("doc")] ? params.get("doc") : Object.keys(R.docs)[0];
  // 分类可在学习库的 library.json 里自定义（kinds），技术以外的主题换一套名字即可
  const KINDS = (R.kinds || ["项目拆解", "原理精讲", "领域地图", "方法"]).map(k => typeof k === "string" ? k : k.name);
  const KIND_ICON = Object.fromEntries((R.kinds || []).filter(k => typeof k === "object").map(k => [k.name, k.icon]));
  ["box", "atom", "map", "book"].forEach((ic, i) => { if (KINDS[i] && !KIND_ICON[KINDS[i]]) KIND_ICON[KINDS[i]] = ic; });
  // 隐藏的文章（草稿、样张）build 时就不写进 library.js，这里再兜一层
  const LIB = (R.library || []).filter(e => !e.hidden);
  const entryOf = id => LIB.find(e => e.id === id);
  const TOPICS = (R.topics || []).filter(t => t && t.id && t.title);
  const topicMode = TOPICS.length > 0;
  root.classList.toggle("reader-topics", topicMode);
  const topicOf = id => entryOf(id)?.topic || R.docs[id]?.topic;
  let currentTopic = topicOf(docId);
  // 元数据中的顺序才是篇序；不从标题或目录名猜主题。缺 order 的老数据保持原顺序。
  const topicEntries = topic => LIB.filter(e => e.topic === topic && !e.id.startsWith("_"))
    .sort((a, b) => (Number.isFinite(a.order) ? a.order : Infinity) - (Number.isFinite(b.order) ? b.order : Infinity));
  // 部署到服务器且登记了短路由（doc.json 的 route）就走短路由，本地打开走相对路径——和网关首页同一规则
  const HTTP = location.protocol.startsWith("http");
  // 经网址打开、库登记在门户时，网址里不带 docs/ 和 index.html（/<库 id>/<文章>/），nginx 负责映射回文件
  const webPath = p => HTTP && R.homeUrl ? p.replace(/^docs\//, "") : p;
  const urlOf = e => HTTP && e.route ? e.route.replace(/\/$/, "") + "/" : HTTP ? (ROOT + webPath(e.href)).replace(/(^|\/)index\.html$/, "$1") : ROOT + e.href;
  // 首页：学习库登记到门户（hub）后，library.js 的 home 指向门户并带上本库筛选；没登记就是库根的 index.html
  // 经网址打开且库登记在门户时用 homeUrl（门户网址，如 /#lib=me），本地打开用 home（相对路径）
  // 网址 → 文章 id；兼容带 docs/、index.html 的老写法
  const normPath = u => new URL(u, location.href).pathname.replace(/index\.html$/, "").replace(/\/docs\//, "/").replace(/\/?$/, "/");
  const idByPath = new Map(LIB.flatMap(e => [urlOf(e), ROOT + e.href].map(u => [normPath(u), e.id])));
  const idOfUrl = u => { const x = new URL(u, location.href); return x.origin === location.origin ? idByPath.get(normPath(x)) : undefined; };
  const HOME = HTTP && R.homeUrl ? R.homeUrl : ROOT + (R.home || "index.html");
  const homeAt = kind => { const [u, h] = HOME.split("#"); const q = new URLSearchParams(h || ""); if (kind) q.set("kind", kind); const s = q.toString(); return s ? u + "#" + s : u; };
  let D = R.docs[docId];
  const docEl = $("#doc");
  const label = h => { const c = h.cloneNode(true); $$(".no, .anchor", c).forEach(x => x.remove()); return c.textContent.trim(); };
  const libraryTitle = R.title || "学习库";
  /* ---------- 1 图标 ---------- */
  const ICON = {
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6"/>',
    box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    atom: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
    map: '<path d="M9 4l-6 2v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z"/><path d="M8 7h7"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    hash: '<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/>',
    text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h8"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    folder: '<path d="M3 6.5A1.5 1.5 0 014.5 5H9l2 2h8.5A1.5 1.5 0 0121 8.5v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5z"/>',
    file: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  };
  const icon = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[k] || ""}</svg>`;
  window.READER_ICON = icon;

  /* ---------- 2 轻提示 ---------- */
  const toast = document.createElement("div"); toast.className = "toast"; document.body.append(toast);
  let toastT; const say = m => { toast.textContent = m; toast.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove("on"), 1600); };

  /* ---------- 3 主题 ---------- */
  const setTheme = t => {
    root.dataset.theme = t; try { localStorage.setItem("reader-theme", t); } catch (e) {}
    $$("[data-theme-toggle]").forEach(b => b.setAttribute("aria-label", t === "dark" ? "切到亮色" : "切到深色"));
    document.dispatchEvent(new CustomEvent("reader:theme", { detail: t }));
  };
  $$("[data-theme-toggle]").forEach(b => b.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark")));
  setTheme(root.dataset.theme || "light");

  // 换一篇文章时只重填正文；目录树、顶栏不重建
  const fillDoc = () => {
  if (docEl) docEl.innerHTML = D.html.replaceAll("{{A}}", D.assetBase || "");
  document.title = docId === "home" || !D.title || D.title === libraryTitle ? libraryTitle : `${D.title} · ${libraryTitle}`;
  document.body.dataset.doc = docId;

  /* ---------- 3b 上一篇 / 下一篇：学习库模式下按库里的顺序自动补 ---------- */
  if (docEl && LIB.length && docId !== "home" && !$(".pager", docEl)) {
    const seq = topicMode ? topicEntries(currentTopic) : LIB.filter(e => !e.id.startsWith("_") || e.id === docId);   // 下划线开头的样张 / 示例不进翻页
    const i = seq.findIndex(e => e.id === docId), prev = seq[i - 1], next = seq[i + 1];
    const a = (e, t, right) => e ? `<a href="${urlOf(e)}"${right ? ' style="text-align:right"' : ""}><span>${t}</span>${esc(e.title)}</a>` : "<span></span>";
    if (i >= 0 && (prev || next)) docEl.insertAdjacentHTML("beforeend", `<nav class="pager">${a(prev, "上一篇")}${a(next, "下一篇", true)}</nav>`);
  }

  /* ---------- 3c 结论标签：悬停给一句解释 ---------- */
  const VERDICT_TIP = { 采用: "采用：现在就值得用在手上的事里", 试用: "试用：找个小场景跑一次再定", 观望: "观望：方向对，现在不碰，过段时间再看", 不采用: "不采用：看过了，不适合" };
  $$(".verdict").forEach(v => { const t = VERDICT_TIP[v.textContent.trim()]; if (t) v.title = t; });

  /* ---------- 4 代码出处 / 外链 ---------- */
  if (docEl) $$("a[data-f]", docEl).forEach(a => {
    const [p, l] = a.dataset.f.split("#L");
    a.href = (D.codeBase || "") + p.split("/").map(encodeURIComponent).join("/") + (l ? "#L" + l : "");
    a.target = "_blank"; a.rel = "noopener";
    a.textContent = p.split("/").pop() + (l ? ":" + l : "");
  });
  if (docEl) $$('a[href^="http"]', docEl).filter(a => a.origin !== location.origin || !idOfUrl(a.href)).forEach(a => { a.target = "_blank"; a.rel = "noopener"; });
  };
  fillDoc();

  /* ---------- 5 目录树 ---------- */
  const tree = $("#tree");
  // 同一主题文章多时可分组：doc.json 写 section，相邻且同名的归成一类；不写就平铺（顶部菜单用小标题，左侧目录树用可折叠分类）
  const sectionHead = (items, k, tag) => items[k].section && items[k].section !== items[k - 1]?.section ? `<${tag} class="tree-sec">${esc(items[k].section)}</${tag}>` : "";
  const topicTree = () => TOPICS.filter(t => t.id === currentTopic).map(t => ({ group: t.title, icon: t.icon || "book", items: topicEntries(t.id) }));
  if (topicMode) R.tree = topicTree();
  if (!R.tree && LIB.length) R.tree = [
    { group: "总览", icon: "radar", items: [{ title: R.title || "学习库", id: "home", href: R.home || "index.html" }] },
    ...KINDS.map(k => ({ group: k, icon: KIND_ICON[k], items: LIB.filter(e => e.kind === k).map(e => ({ title: e.title, id: e.id, href: e.href, route: e.route, badge: e.verdict })) })).filter(g => g.items.length),
  ];
  R.tree = R.tree || [];
  const hrefOf = i => i.doc ? `?doc=${i.doc}` : i.id ? (i.id === "home" ? homeAt() : urlOf(i)) : i.href;
  const seg = $("#seg");
  const landing = entryOf(R.landingId);
  const overviewUrl = landing ? urlOf(landing) : homeAt();
  const brandPortal = $(".brand-portal") || $("a.brand");
  const brandTitle = $("a#brand-title");
  if (ROOT || R.home || R.homeUrl || landing) {
    if (brandPortal) brandPortal.href = HTTP && R.homeUrl ? "/" : ROOT + (R.home || "index.html").split("#")[0];
    if (brandTitle) brandTitle.href = overviewUrl;
  }
  if (seg && topicMode) {
    seg.innerHTML = `<a href="${esc(overviewUrl)}"${docId === R.landingId ? ' class="on" aria-current="page"' : ""}>总览</a>` +
      TOPICS.filter(t => t.id !== landing?.topic && t.id !== "overview").map((t, i) => {
        const entries = topicEntries(t.id), first = entries[0];
        if (!first) return "";
        return `<div class="topic-nav">
          <a class="topic-title${currentTopic === t.id ? " on" : ""}" href="${esc(urlOf(first))}"${first.id === docId ? ' aria-current="page"' : ""}>${esc(t.title)}</a>
          <button type="button" class="topic-trigger" aria-label="展开${esc(t.title)}文档列表" aria-expanded="false" aria-controls="topic-menu-${i}">${icon("chev", "chev")}</button>
          <div class="topic-menu" id="topic-menu-${i}" hidden>${entries.map((e, k) => `${sectionHead(entries, k, "span")}<a href="${esc(urlOf(e))}"${e.id === docId ? ' aria-current="page"' : ""}>${esc(e.title)}</a>`).join("")}</div></div>`;
      }).join("");
    const groups = $$(".topic-nav", seg);
    const closeTopics = except => groups.forEach(g => {
      if (g === except) return;
      $("button", g).setAttribute("aria-expanded", "false"); $(".topic-menu", g).hidden = true;
    });
    groups.forEach(g => {
      const b = $("button", g), menu = $(".topic-menu", g), links = $$("a", menu);
      const show = () => { closeTopics(g); menu.hidden = false; b.setAttribute("aria-expanded", "true"); };
      b.addEventListener("click", () => menu.hidden ? show() : closeTopics());
      g.addEventListener("keydown", e => {
        const active = document.activeElement, i = links.indexOf(active);
        if (e.key === "Escape" && !menu.hidden) { e.preventDefault(); closeTopics(); b.focus({ preventScroll: true }); }
        else if ((active === b || i !== -1) && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault(); show();
          const n = e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : i < 0 ? (e.key === "ArrowUp" ? links.length - 1 : 0) : (i + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
          links[n]?.focus({ preventScroll: true });
        }
      });
      g.addEventListener("focusout", e => { if (!g.contains(e.relatedTarget)) closeTopics(); });
    });
    document.addEventListener("click", e => { if (!seg.contains(e.target)) closeTopics(); });
    document.addEventListener("reader:escape", () => closeTopics());
  } else if (seg && LIB.length) seg.innerHTML = [["总览", homeAt(), docId === "home"], ...KINDS.filter(k => LIB.some(e => e.kind === k)).map(k => [k, homeAt(k), D.kind === k])]
    .map(([t, h, on]) => `<a href="${esc(h)}"${on ? ' class="on"' : ""}>${esc(t)}</a>`).join("");
  const renderTree = () => {
    if (!tree) return;
    $$(".tree-topic, .tree-group", tree).forEach(e => e.remove());
    const leaf = (g, i) => `<li data-k="${esc((i.title + g.group).toLowerCase())}"><a href="${hrefOf(i)}"${(i.doc || i.id) === docId ? ' class="current" aria-current="page"' : ""}><span>${esc(i.title)}</span></a></li>`;
    const folder = (g, ic, name, items, key) => {
      const here = items.some(i => (i.doc || i.id) === docId);          // 当前文章所在分类总是展开
      const open = here || !key || shut[key] !== 1;
      return `<div class="tree-group${key ? " is-sec" : ""}${open ? " open" : ""}"${key ? ` data-key="${esc(key)}"` : ""}>
        <button class="tree-head" aria-expanded="${open}">${icon("chev", "chev")}${icon(ic)}<span>${esc(name)}</span><em>${items.length}</em></button>
        <div class="tree-items"><ul>${items.map(i => leaf(g, i)).join("")}</ul></div></div>`;
    };
    // 写了 section 的主题：主题名当标题，每个 section 是一个可折叠的分类；没写的还是一个主题一组
    let shut = {}; try { shut = JSON.parse(localStorage.getItem("reader-tree-shut") || "{}"); } catch {}
    tree.insertAdjacentHTML("beforeend", R.tree.map(g => {
      if (!g.items.some(i => i.section)) return folder(g, g.icon, g.group, g.items);
      const secs = []; g.items.forEach(i => { const n = i.section || "其他"; if (secs.at(-1)?.n !== n) secs.push({ n, items: [] }); secs.at(-1).items.push(i); });
      return `<div class="tree-topic">${icon(g.icon)}<span>${esc(g.group)}</span></div>` + secs.map(s => folder(g, "folder", s.n, s.items, `${g.group}/${s.n}`)).join("");
    }).join(""));
    $$(".tree-head", tree).forEach(b => b.addEventListener("click", () => {
      const box = b.parentElement, on = box.classList.toggle("open"); b.setAttribute("aria-expanded", on);
      if (box.dataset.key) { on ? delete shut[box.dataset.key] : shut[box.dataset.key] = 1; try { localStorage.setItem("reader-tree-shut", JSON.stringify(shut)); } catch {} }
    }));
  };
  renderTree();
  // 切到另一篇：同主题只挪高亮，跨主题才换目录内容
  const markNav = topicChanged => {
    const current = (a, on, cls) => { if (cls) a.classList.toggle(cls, on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); };
    const here = a => idOfUrl(a.href) === docId;
    if (seg) {
      $$(":scope > a", seg).forEach(a => current(a, here(a), "on"));
      $$(".topic-nav", seg).forEach(g => {
        const title = $(".topic-title", g), links = $$(".topic-menu a", g);
        links.forEach(a => current(a, here(a))); current(title, here(title)); title.classList.toggle("on", links.some(here));
      });
      document.dispatchEvent(new Event("reader:escape"));   // 收起展开着的主题菜单
    }
    if (!tree) return;
    if (topicChanged) { if (topicMode) R.tree = topicTree(); if (tf) tf.value = ""; renderTree(); tree.scrollTop = 0; return; }
    $$(".tree-items a", tree).forEach(a => {
      const on = here(a); current(a, on, "current");
      if (on) { const g = a.closest(".tree-group"); g.classList.add("open"); $(".tree-head", g).setAttribute("aria-expanded", "true"); }
    });
  };
  const tf = $("#tree-filter");
  if (tf && tree) tf.addEventListener("input", () => {
    const q = tf.value.trim().toLowerCase();
    $$(".tree-group", tree).forEach(g => {
      let any = false;
      $$("li[data-k]", g).forEach(li => { const hit = !q || li.dataset.k.includes(q); li.classList.toggle("hidden", !hit); any = any || hit; });
      g.classList.toggle("hidden", !any); if (q) g.classList.add("open");
    });
  });
  const scrim = document.createElement("div"); scrim.className = "scrim"; ($(".shell") || document.body).append(scrim);   // 和目录放同一层，否则遮罩会盖住目录
  $$("[data-tree-toggle]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); document.body.classList.toggle("tree-open"); }));
  scrim.addEventListener("click", () => document.body.classList.remove("tree-open"));

  let mermaidN = 0;
  const initBody = () => {
    if (!docEl) return {};
    // 每篇文章一套监听和浮层，换篇时由 leave() 一次清掉
    const ac = new AbortController(), on = { signal: ac.signal }, mounted = [], observers = [];
    const mount = (el, to = document.body) => { mounted.push(el); to.append(el); return el; };
    const observe = (fn, el) => { const o = new ResizeObserver(fn); o.observe(el); observers.push(o); };
    /* ---------- 5b 左右侧栏收起：宽屏收起 / 窄屏左侧走抽屉；状态记在 localStorage；[ 与 ] 快捷键 ---------- */
    const narrow = () => matchMedia("(max-width: 1200px)").matches;
    const setSide = (side, open) => {
      root.classList.toggle(side + "-collapsed", !open);
      try { localStorage.setItem("reader-" + side, open ? "1" : "0"); } catch (e) {}
      $$(`[data-${side}-collapse]`).forEach(b => b.setAttribute("aria-pressed", String(!open)));
    };
    const toggleTree = () => narrow() ? document.body.classList.toggle("tree-open") : setSide("tree", root.classList.contains("tree-collapsed"));
    const toggleToc = () => setSide("toc", root.classList.contains("toc-collapsed"));
    $$("[data-tree-collapse]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); toggleTree(); }, on));
    $$("[data-toc-collapse]").forEach(b => b.addEventListener("click", toggleToc, on));
    setTimeout(() => root.classList.add("side-anim"), 80);   // 首屏不播收起动画，之后的切换才有过渡
    // 右侧收起后悬停展开：卡片宽度按正文右边的空位来，不压到正文上
    const tocNav = $("#toc");
    const fitCard = () => {
      if (!tocNav || !root.classList.contains("toc-collapsed")) return;
      const free = innerWidth - docEl.getBoundingClientRect().right - 28;
      tocNav.style.setProperty("--card-w", Math.max(150, Math.min(300, free)) + "px");
    };
    tocNav?.addEventListener("mouseenter", fitCard, on); addEventListener("resize", fitCard, on);

    /* ---------- 5c 正文边缘调宽：两侧拖动围绕版心对称，不挤进侧栏 ---------- */
    const main = docEl.closest("main");
    const availableWidth = () => {
      if (!main) return innerWidth - 48;
      const css = getComputedStyle(main);
      return main.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    };
    const clampWidth = w => Math.round(Math.min(Math.max(0, availableWidth()), 1440, Math.max(640, w)));
    const resizeHandles = [];
    const applyWidth = w => {
      const width = clampWidth(w);
      root.style.setProperty("--measure", width + "px");
      resizeHandles.forEach(h => { h.setAttribute("aria-valuenow", width); h.setAttribute("aria-valuemax", Math.min(1440, Math.floor(availableWidth()))); });
      fitCard();
      return width;
    };
    const saveWidth = w => { try { localStorage.setItem("reader-measure", String(w)); } catch (e) {} };
    ["left", "right"].forEach(side => {
      const h = document.createElement("div");
      h.className = "reader-resize"; h.dataset.readerResize = side; h.tabIndex = 0;
      h.setAttribute("role", "separator"); h.setAttribute("aria-orientation", "vertical");
      h.setAttribute("aria-label", side === "left" ? "从左侧调整正文宽度" : "从右侧调整正文宽度");
      h.setAttribute("aria-valuemin", "640"); h.setAttribute("aria-valuemax", "1440");
      h.setAttribute("aria-valuenow", Math.round(docEl.getBoundingClientRect().width));
      h.title = "拖动调宽；方向键微调；双击恢复默认";
      docEl.append(h); resizeHandles.push(h);
      let drag = null;
      h.addEventListener("pointerdown", e => {
        if (e.button !== 0 || e.isPrimary === false) return;
        e.preventDefault(); drag = { x: e.clientX, width: docEl.getBoundingClientRect().width };
        h.setPointerCapture(e.pointerId); root.classList.add("reader-resizing");
      });
      h.addEventListener("pointermove", e => {
        if (drag) applyWidth(drag.width + 2 * (e.clientX - drag.x) * (side === "right" ? 1 : -1));
      });
      const finish = () => {
        if (!drag) return;
        drag = null; root.classList.remove("reader-resizing"); saveWidth(Math.round(docEl.getBoundingClientRect().width));
      };
      h.addEventListener("pointerup", finish); h.addEventListener("pointercancel", finish); h.addEventListener("lostpointercapture", finish);
      h.addEventListener("dblclick", () => { applyWidth(960); saveWidth(960); });
      h.addEventListener("keydown", e => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        const delta = (e.key === "ArrowRight" ? 1 : -1) * (side === "right" ? 1 : -1) * (e.shiftKey ? 80 : 20);
        saveWidth(applyWidth(e.key === "Home" ? 640 : e.key === "End" ? 1440 : docEl.getBoundingClientRect().width + delta));
      });
    });

    /* ---------- 5d 右侧本页目录：贴右固定，左边缘拖动调宽 ---------- */
    const tocCol = tocNav?.closest(".toc-col"), shell = tocCol?.closest(".shell");
    if (tocCol && shell) {
      const handle = document.createElement("div"), key = "reader-toc-width";
      handle.className = "toc-resize"; handle.dataset.tocResize = ""; handle.tabIndex = 0;
      handle.setAttribute("role", "separator"); handle.setAttribute("aria-orientation", "vertical");
      handle.setAttribute("aria-controls", tocNav.id); handle.setAttribute("aria-label", "调整本页目录宽度");
      handle.title = "拖动调整本页目录宽度；方向键微调；双击恢复默认";
      mount(handle, tocCol);

      const width = () => Math.round(tocCol.getBoundingClientRect().width);
      const limits = () => {
        const css = getComputedStyle(shell), px = name => parseFloat(css.getPropertyValue(name));
        const min = px("--toc-min"), limit = px("--toc-limit");
        return { min, max: Math.max(min, Math.min(limit, Math.floor(innerWidth - px("--tw") - px("--toc-main-min")))) };
      };
      const update = () => {
        if (!handle.getClientRects().length) return;
        const { min, max } = limits();
        const current = Math.max(min, Math.min(max, width()));
        handle.setAttribute("aria-valuemin", min); handle.setAttribute("aria-valuemax", max);
        handle.setAttribute("aria-valuenow", current); handle.setAttribute("aria-valuetext", current + " 像素");
      };
      if (typeof ResizeObserver !== "undefined") observe(update, tocCol);
      addEventListener("resize", update, on); update();
      const apply = (w, remember = false) => {
        root.classList.add("toc-sizing");
        if (w === null) root.style.removeProperty("--toc-width");
        else {
          const { min, max } = limits();
          w = Math.round(Math.max(min, Math.min(max, w)));
          root.style.setProperty("--toc-width", w + "px");
        }
        update(); // Flush the immediate resize before restoring the collapse animation.
        if (!drag) root.classList.remove("toc-sizing");
        if (remember) try { w === null ? localStorage.removeItem(key) : localStorage.setItem(key, String(w)); } catch (e) {}
      };
      let drag = null;
      handle.addEventListener("pointerdown", e => {
        if (e.button !== 0 || e.isPrimary === false) return;
        e.preventDefault(); drag = { id: e.pointerId, x: e.clientX, width: width(), moved: false };
        handle.setPointerCapture(e.pointerId); root.classList.add("toc-sizing", "toc-resizing");
      });
      handle.addEventListener("pointermove", e => {
        if (drag?.id !== e.pointerId || e.clientX === drag.x && !drag.moved) return;
        drag.moved = true; apply(drag.width + drag.x - e.clientX);
      });
      const finish = e => {
        if (drag?.id !== e.pointerId) return;
        const moved = drag.moved; drag = null;
        if (moved && handle.getClientRects().length) apply(width(), true);
        root.classList.remove("toc-sizing", "toc-resizing");
      };
      for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) handle.addEventListener(event, finish);
      handle.addEventListener("dblclick", () => apply(null, true));
      handle.addEventListener("keydown", e => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        const { min, max } = limits(), step = e.shiftKey ? 60 : 20;
        apply(e.key === "Home" ? min : e.key === "End" ? max : width() + (e.key === "ArrowLeft" ? step : -step), true);
      });
    }

    /* ---------- 6 标题锚点 ---------- */
    const heads = $$(".sec > h2, h3[id]", docEl);
    const idOf = h => h.id || h.parentElement.id;
    heads.forEach(h => {
      const a = document.createElement("a"); a.className = "anchor"; a.href = "#" + idOf(h); a.textContent = "#"; a.setAttribute("aria-label", "复制本节链接");
      a.addEventListener("click", e => { e.preventDefault(); history.replaceState(null, "", "#" + idOf(h)); navigator.clipboard?.writeText(location.href); $("#" + CSS.escape(idOf(h))).scrollIntoView({ behavior: smooth }); say("已复制本节链接"); });
      h.prepend(a);
    });

    /* ---------- 7 代码块：Prism 高亮 + 行号 + 高亮行 + 复制 ---------- */
    // 把高亮后的 HTML 按行拆开，跨行的 span 在行尾闭合、下一行重新打开
    const splitLines = html => {
      const out = []; let cur = "", stack = [];
      const re = /(<span[^>]*>)|(<\/span>)|(\n)|([^<\n]+)|(<)/g; let m;
      while ((m = re.exec(html))) {
        if (m[1]) { stack.push(m[1]); cur += m[1]; }
        else if (m[2]) { stack.pop(); cur += m[2]; }
        else if (m[3]) { cur += "</span>".repeat(stack.length); out.push(cur); cur = stack.join(""); }
        else cur += m[4] || m[5];
      }
      out.push(cur + "</span>".repeat(stack.length)); return out;
    };
    const rangeSet = s => { const w = new Set(); (s || "").split(",").forEach(r => { const [a, z] = r.split("-").map(Number); if (!isNaN(a)) for (let n = a; n <= (z || a); n++) w.add(n); }); return w; };
    const highlight = (text, lang) => (window.Prism && Prism.languages[lang]) ? Prism.highlight(text, Prism.languages[lang], lang) : esc(text);
    const copyBtn = () => `<button class="copy" aria-label="复制代码" title="复制">${icon("copy")}</button>`;
    const bindCopy = (box, text) => $(".copy", box).addEventListener("click", e => {
      navigator.clipboard?.writeText(text); const b = e.currentTarget; b.innerHTML = icon("check"); b.classList.add("done"); setTimeout(() => { b.innerHTML = icon("copy"); b.classList.remove("done"); }, 1400);
    });
    $$("pre[data-lang]", docEl).forEach(pre => {
      const lang = pre.dataset.lang, text = pre.textContent.replace(/^\n/, "").replace(/\s+$/, "");
      const start = +(pre.dataset.start || 1), hl = rangeSet(pre.dataset.hl), ln = pre.hasAttribute("data-ln");
      const isDiff = lang === "diff", raw = text.split("\n");
      const lines = isDiff ? raw.map(esc) : splitLines(highlight(text, lang));
      const cls = i => (hl.has(start + i) ? " hl" : "") + (isDiff ? (raw[i].startsWith("+") ? " add" : raw[i].startsWith("-") ? " del" : "") : "");
      const box = document.createElement("div"); box.className = "code" + (ln ? " ln" : "");
      box.innerHTML = `<div class="code-head">${pre.dataset.file ? `<span class="file">${esc(pre.dataset.file)}</span>` : ""}<span class="lang">${esc(lang)}</span>${copyBtn()}</div>
        <pre><code>${lines.map((l, i) => `<span class="line${cls(i)}" data-n="${start + i}">${l || " "}</span>`).join("")}</code></pre>`;
      pre.replaceWith(box); bindCopy(box, text);
    });
    // 终端：$ 开头是命令，# 开头是注释，其余是输出
    $$("pre[data-term]", docEl).forEach(pre => {
      const text = pre.textContent.replace(/^\n/, "").replace(/\s+$/, "");
      const cmds = []; const html = text.split("\n").map(l => {
        if (l.startsWith("$ ")) { cmds.push(l.slice(2)); return `<span class="line"><span class="prompt">$ </span>${esc(l.slice(2))}</span>`; }
        if (l.startsWith("# ")) return `<span class="line cmt">${esc(l)}</span>`;
        return `<span class="line out">${esc(l) || " "}</span>`;
      }).join("");
      const box = document.createElement("div"); box.className = "code terminal";
      box.innerHTML = `<div class="code-head"><span class="dots"><i></i><i></i><i></i></span><span class="file">${esc(pre.dataset.term || "终端")}</span>${copyBtn()}</div><pre><code>${html}</code></pre>`;
      pre.replaceWith(box); bindCopy(box, cmds.join("\n"));
    });
    // 目录结构树：缩进两格一层；名字以 / 结尾是目录；* 开头是重点；# 后面是注释
    $$("pre.filetree", docEl).forEach(pre => {
      const rows = pre.textContent.replace(/^\n/, "").replace(/\s+$/, "").split("\n").map(l => {
        const depth = (l.match(/^ */)[0].length) / 2; let s = l.trim(); const hot = s.startsWith("*"); if (hot) s = s.slice(1).trim();
        const [name, ...c] = s.split(/\s+#\s*/); const dir = name.endsWith("/");
        return `<div class="ft-row${dir ? " dir" : ""}${hot ? " hot" : ""}" style="padding-left:${12 + depth * 20}px">${icon(dir ? "folder" : "file")}<span class="ft-n">${esc(name)}</span>${c.length ? `<span class="ft-c">${esc(c.join(" # "))}</span>` : ""}</div>`;
      }).join("");
      const box = document.createElement("div"); box.className = "filetree"; box.innerHTML = rows; pre.replaceWith(box);
    });

    /* ---------- 8 代码导读 ---------- */
    $$(".walk", docEl).forEach(w => {
      const code = $("pre code", w), start = +(w.dataset.start || 1), lang = w.dataset.lang || "python";
      const text = code.textContent.replace(/\n$/, "");
      const lines = splitLines(highlight(text, lang));
      code.innerHTML = lines.map((l, i) => `<span class="line" data-n="${start + i}">${l || " "}</span>`).join("");
      const head = document.createElement("div"); head.className = "code-head";
      head.innerHTML = `<span class="file">${esc(w.dataset.file || "")}</span><span class="lang">${lang}</span>${copyBtn()}`;
      $("pre", w).before(head); bindCopy(head.parentElement.querySelector(".code-head").parentElement, text);
      const note = $(".walk-note", w), chips = $$(".walk-chips button", w), spans = $$(".line", code), pre = $("pre", w);
      const pick = b => {
        chips.forEach(c => c.setAttribute("aria-pressed", c === b));
        const want = rangeSet(b.dataset.lines); w.classList.add("focus"); let first = null;
        spans.forEach(s => { const on = want.has(+s.dataset.n); s.classList.toggle("hl", on); if (on && !first) first = s; });
        note.textContent = b.dataset.note;
        if (first) pre.scrollTo({ top: first.getBoundingClientRect().top - pre.getBoundingClientRect().top + pre.scrollTop - 24, behavior: smooth });
      };
      chips.forEach(c => c.addEventListener("click", () => pick(c)));
      if (chips[0]) pick(chips[0]);
    });

    /* ---------- 9 标签页 ---------- */
    $$(".tabs", docEl).forEach(t => {
      const btns = $$(".tab-list button", t), panels = $$(".tab-panel", t);
      const show = i => { btns.forEach((b, j) => { b.setAttribute("aria-selected", i === j); b.tabIndex = i === j ? 0 : -1; }); panels.forEach((p, j) => p.hidden = i !== j); };
      btns.forEach((b, i) => { b.addEventListener("click", () => show(i)); b.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const n = (i + (e.key === "ArrowRight" ? 1 : -1) + btns.length) % btns.length; show(n); btns[n].focus(); } }); });
      show(0);
    });

    /* ---------- 9b 分步图解：点步骤换图 + 说明，←/→ 也能切 ---------- */
    $$(".stepper", docEl).forEach(f => {
      const tabs = $$(".stepper-tabs button", f), img = $(".plate img", f), note = $(".stepper-note", f), count = $(".stepper-count", f);
      tabs.forEach(b => { const p = new Image(); p.src = b.dataset.img; });
      let cur = -1;
      const show = i => { if (i === cur) return; cur = i; const b = tabs[i];
        tabs.forEach((t, j) => t.setAttribute("aria-pressed", i === j));
        if (count) count.textContent = `${i + 1} / ${tabs.length}`;
        if (note) note.innerHTML = b.dataset.note || "";
        if (img && !img.src.endsWith(b.dataset.img)) { img.classList.add("fading"); setTimeout(() => { img.src = b.dataset.img; img.onload = () => img.classList.remove("fading"); }, 160); } };
      tabs.forEach((b, i) => b.addEventListener("click", () => show(i)));
      f.tabIndex = 0; f.addEventListener("keydown", e => { if (e.key === "ArrowRight") show(Math.min(cur + 1, tabs.length - 1)); if (e.key === "ArrowLeft") show(Math.max(cur - 1, 0)); });
      $$(".stepper-nav button", f).forEach(b => b.addEventListener("click", () => show(Math.max(0, Math.min(tabs.length - 1, cur + (+b.dataset.d))))));
      if (tabs.length) show(0);
    });

    /* ---------- 9c 选型问答：<div class="picker" data-tree="id"> + <script type="application/json" id="id"> ---------- */
    $$(".picker[data-tree]", docEl).forEach(pk => {
      const src = document.getElementById(pk.dataset.tree); if (!src) return;
      const rootNode = JSON.parse(src.textContent);
      const render = (node, trail) => {
        const t = trail.map(x => `<span>${esc(x)}</span>`).join("");
        pk.innerHTML = node.go
          ? `<div class="pk-trail">${t}</div><div class="pk-result"><b>${esc(node.title || "推荐")}</b><p>${esc(node.say || "")}</p><a href="${node.go}">看这个选项 →</a></div><button class="pk-reset">重新选</button>`
          : `<div class="pk-trail">${t}</div><p class="pk-q">${esc(node.q)}</p><div class="pk-opts">${node.opts.map((o, i) => `<button data-i="${i}">${esc(o.a)}</button>`).join("")}</div>`;
        $$(".pk-opts button", pk).forEach(b => b.addEventListener("click", () => { const o = node.opts[+b.dataset.i]; render(o.next || o, [...trail, o.a]); }));
        $(".pk-reset", pk)?.addEventListener("click", () => render(rootNode, []));
      };
      render(rootNode, []);
    });

    /* ---------- 9d 热点贴图片定位：图片被限高缩小、居中时圆点也不跑偏 ---------- */
    $$(".plate", docEl).forEach(pl => {
      const spots = $$(":scope > .spot", pl), img = $(":scope > img", pl); if (!spots.length || !img) return;
      const w = document.createElement("span"); w.className = "hotwrap"; img.before(w); w.append(img, ...spots);
    });

    /* ---------- 10 全屏看图：默认全景，按需查看细节；图片、SVG 和导图共用 ---------- */
    const lb = document.createElement("div"); lb.className = "lightbox";
    lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "查看图像");
    lb.innerHTML = `<div class="viewer-toolbar"><button type="button" data-viewer-zoom aria-pressed="false">放大细节</button><button type="button" data-viewer-close aria-label="关闭看图" title="关闭 (Esc)">×</button></div><div class="viewer-stage"><div class="viewer-frame"><div class="viewer-media"></div><p class="viewer-caption" id="reader-viewer-caption" hidden></p></div></div>`;
    mount(lb);
    const stage = $(".viewer-stage", lb), caption = $(".viewer-caption", lb);
    let viewerSource = null, viewerN = 0, viewerSize = null;
    const fitViewer = () => {
      if (!viewerSize) return;
      const { width, height, raster } = viewerSize;
      const usableHeight = stage.clientHeight - (caption.hidden ? 0 : caption.offsetHeight + 10);
      const fitted = Math.max(1, Math.floor(Math.min(stage.clientWidth, usableHeight * width / height, 1600, raster ? width : Infinity)));
      lb.style.setProperty("--viewer-fit", fitted + "px");
      lb.style.setProperty("--viewer-width", Math.max(960, width, fitted * 2) + "px");
    };
    if (typeof ResizeObserver !== "undefined") observe(() => { if (!lb.classList.contains("zoomed")) fitViewer(); }, stage);
    const closeLb = () => {
      if (!lb.classList.contains("on")) return;
      lb.classList.remove("on", "zoomed"); document.body.classList.remove("viewer-open"); root.classList.remove("viewer-lock");
      $(".viewer-media", lb).replaceChildren(); viewerSource?.focus({ preventScroll: true }); viewerSource = null; viewerSize = null;
    };
    const openLb = media => {
      viewerSource = media; const copy = media.cloneNode(true), wrap = $(".viewer-media", lb);
      wrap.className = "viewer-media " + (media.closest(".mindmap") ? "mindmap" : media.closest(".mermaid") ? "mermaid" : media.closest(".arch") ? "arch" : "");
      const raster = media.tagName.toLowerCase() === "img", rect = media.getBoundingClientRect();
      if (raster && !media.naturalWidth) return;
      const width = Math.max(1, raster ? media.naturalWidth : media.viewBox?.baseVal.width || rect.width);
      const height = Math.max(1, raster ? media.naturalHeight : media.viewBox?.baseVal.height || rect.height);
      viewerSize = { width, height, raster };
      if (!raster) {
        // Mermaid 自带的行内 max-width 只服务正文，不能限制全屏的实际放大。
        ["max-width", "width", "height"].forEach(p => copy.style.removeProperty(p));
        // 避免同页 SVG marker/clipPath ID 重复，并保留 Mermaid 内部样式的引用。
        const prefix = "viewer" + (++viewerN) + "-", nodes = [copy, ...$$("*", copy)];
        const ids = new Map(nodes.filter(e => e.id).map(e => [e.id, prefix + e.id]));
        // Imported, scoped diagrams lose their article-specific palette when moved to the modal.
        if (media.closest(".sandbox-report")) [media, ...$$("*", media)].forEach((node, i) => {
          const css = getComputedStyle(node);
          for (const key of ["fill", "stroke", "stroke-width", "font-family", "font-size", "font-weight", "color"]) {
            const value = css.getPropertyValue(key);
            if (value && !value.includes("url(")) nodes[i].style.setProperty(key, value);
          }
        });
        const refs = value => value.replace(/url\(\s*(['"]?)#([^\s)'";]+)\1\s*\)/g, (all, q, id) => ids.has(id) ? `url(#${ids.get(id)})` : all);
        nodes.forEach(node => {
          if (node.id) node.id = ids.get(node.id);
          [...node.attributes].forEach(attr => {
            if (attr.localName === "href" && attr.value.startsWith("#") && ids.has(attr.value.slice(1))) attr.value = "#" + ids.get(attr.value.slice(1));
            else if (["aria-labelledby", "aria-describedby"].includes(attr.name)) attr.value = attr.value.split(/\s+/).map(id => ids.get(id) || id).join(" ");
            else attr.value = refs(attr.value);
          });
        });
        // 只重写 CSS 选择器和 URL 引用，不在标签名、说明文字里全局替换短 ID。
        const pattern = [...ids.keys()].sort((a, b) => b.length - a.length).map(id => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
        $$("style", copy).forEach(style => {
          style.textContent = refs(style.textContent);
          if (pattern) style.textContent = style.textContent.replace(new RegExp("#(" + pattern + ")(?=[\\s.,:{>+~\\[]|$)", "g"), (all, id) => "#" + ids.get(id));
        });
        wrap.replaceChildren(copy);
      } else {
        copy.removeAttribute("tabindex"); copy.removeAttribute("srcset"); copy.removeAttribute("sizes");
        copy.src = media.currentSrc || media.src; wrap.replaceChildren(copy);
      }
      $$("[tabindex]", wrap).forEach(e => e.removeAttribute("tabindex"));
      caption.textContent = (media.closest("figure")?.querySelector("figcaption")?.textContent || media.getAttribute("alt") || media.getAttribute("aria-label") || "").trim();
      caption.hidden = !caption.textContent;
      if (caption.hidden) lb.removeAttribute("aria-describedby"); else lb.setAttribute("aria-describedby", caption.id);
      lb.classList.remove("zoomed"); $("[data-viewer-zoom]", lb).setAttribute("aria-pressed", "false");
      $("[data-viewer-zoom]", lb).textContent = "放大细节";
      lb.classList.add("on"); document.body.classList.add("viewer-open"); root.classList.add("viewer-lock");
      fitViewer(); stage.scrollTo(0, 0);
      $("[data-viewer-close]", lb).focus({ preventScroll: true });
    };
    $("[data-viewer-close]", lb).addEventListener("click", closeLb);
    $("[data-viewer-zoom]", lb).addEventListener("click", e => {
      const zoom = lb.classList.toggle("zoomed"); e.currentTarget.setAttribute("aria-pressed", String(zoom));
      e.currentTarget.textContent = zoom ? "查看全图" : "放大细节";
      if (!zoom) fitViewer();
      stage.scrollTo(0, 0);
    });
    lb.addEventListener("click", e => {
      if (!e.target.closest(".viewer-media > img, .viewer-media > svg, button, .viewer-caption")) closeLb();
    });
    lb.addEventListener("keydown", e => {
      if (e.key !== "Tab") return;
      const buttons = $$("button", lb), i = buttons.indexOf(document.activeElement);
      e.preventDefault(); buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
    });
    const mediaSelector = "img, .mermaid svg, .mindmap svg, figure.arch > svg, figure.seq > svg, svg.dpx, .sandbox-report svg[role='img'][viewBox]";
    const enableMedia = media => { if (media && !media.closest("a")) { media.tabIndex = 0; media.setAttribute("aria-haspopup", "dialog"); } };
    $$(mediaSelector, docEl).forEach(enableMedia);
    docEl.addEventListener("click", e => {
      if (e.target.closest(".spot, a, .mm-node.clk, .an")) return;
      const media = e.target.closest(mediaSelector); if (media) openLb(media);
    }, on);
    docEl.addEventListener("keydown", e => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches(mediaSelector)) { e.preventDefault(); openLb(e.target); }
    }, on);
    document.addEventListener("reader:theme", closeLb, on);

    /* ---------- 11 悬浮提示：架构图节点 / 脚注预览 ---------- */
    const tip = document.createElement("div"); tip.className = "tip"; mount(tip);
    const showTip = (t, e) => { tip.textContent = t; tip.classList.add("on"); moveTip(e); };
    const moveTip = e => { const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 12); tip.style.left = x + "px"; tip.style.top = e.clientY + 18 + "px"; };
    $$("figure.arch", docEl).forEach(fig => $$(".an", fig).forEach(n => {
      n.addEventListener("mouseenter", e => { fig.classList.add("focus"); n.classList.add("on"); showTip(n.dataset.tip, e); });
      n.addEventListener("mousemove", moveTip);
      n.addEventListener("mouseleave", () => { fig.classList.remove("focus"); n.classList.remove("on"); tip.classList.remove("on"); });
      n.addEventListener("click", () => $(n.dataset.go)?.scrollIntoView({ behavior: smooth }));
    }));
    $$("sup.fn a", docEl).forEach(a => {
      const li = $(a.getAttribute("href"), docEl); if (!li) return;
      a.addEventListener("mouseenter", e => showTip(li.textContent.replace("↩", "").trim(), e));
      a.addEventListener("mousemove", moveTip); a.addEventListener("mouseleave", () => tip.classList.remove("on"));
    });

    /* ---------- 12 思维导图 ---------- */
    const mctx = document.createElement("canvas").getContext("2d");
    // 版式：根（墨色实底）→ 分支（浅色胶囊）→ 叶子（文字 + 下划线，连线接到下划线起点）
    function renderMindmap(box) {
      const data = (D.mindmaps || {})[box.dataset.mm]; if (!data) return;
      const maxDepth = +(box.dataset.depth || 9), fam = getComputedStyle(box).fontFamily;
      const F = [[600, 15], [600, 14], [400, 13.5]], P = [[18, 10], [14, 7], [2, 6]];
      const tw = (t, d) => { mctx.font = `${F[d][0]} ${F[d][1]}px ${fam}`; return mctx.measureText(t).width; };
      const st = box._st || (box._st = { closed: new Set(), seen: null });
      const nodes = [];
      (function walk(n, d, parent, id) {
        const k = Math.min(d, 2), node = { id, t: n.t, d, k, w: tw(n.t, k) + P[k][0] * 2, h: F[k][1] + P[k][1] * 2, parent, kids: [], count: (n.c || []).length };
        nodes.push(node); if (parent) parent.kids.push(node);
        const hide = st.closed.has(id) || d >= maxDepth; node.folded = node.count > 0 && hide;
        if (!hide) (n.c || []).forEach((c, i) => walk(c, d + 1, node, id + "." + i));
      })(data, 0, null, "0");
      const colW = []; nodes.forEach(n => colW[n.d] = Math.max(colW[n.d] || 0, n.w + (n.folded ? 40 : 0)));
      const gap = [56, 44, 44], colX = [0]; for (let i = 1; i < colW.length; i++) colX[i] = colX[i - 1] + colW[i - 1] + (gap[i - 1] || 44);
      let y = 0;
      (function place(n) {
        if (!n.kids.length) { n.y = y + n.h / 2; y += Math.max(32, n.h + 8); return; }
        n.kids.forEach((k, i) => { if (n.d === 0 && i > 0) y += 18; place(k); });
        n.y = (n.kids[0].y + n.kids[n.kids.length - 1].y) / 2;
      })(nodes[0]);
      nodes.forEach(n => n.x = colX[n.d]);
      const W = colX[colX.length - 1] + colW[colW.length - 1] + 12, H = y + 6;
      const br = n => { let p = n; while (p.d > 1) p = p.parent; return p.d === 1 ? p.parent.kids.indexOf(p) : -1; };
      const isNew = n => st.seen && !st.seen.has(n.id);
      const s = [`<svg viewBox="-6 -6 ${W + 12} ${H + 12}" width="${W + 12}" role="img" aria-label="思维导图">`];
      nodes.forEach(n => { if (!n.parent) return; const a = n.parent;
        const x1 = a.x + a.w, y1 = a.y, x2 = n.x, y2 = n.k === 2 ? n.y + n.h / 2 : n.y, dx = Math.max(18, (x2 - x1) * .5);
        s.push(`<path class="mm-link d${n.d}${isNew(n) ? " new" : ""}" pathLength="1" data-b="${br(n)}" d="M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}"/>`); });
      nodes.forEach(n => { const clk = n.count > 0 && n.d > 0;
        s.push(`<g class="mm-node d${n.k}${n.folded ? " folded" : ""}${clk ? " clk" : ""}" data-id="${n.id}" data-b="${br(n)}" transform="translate(${n.x},${n.y - n.h / 2})"${clk ? ` tabindex="0" role="button" aria-expanded="${!n.folded}"` : ""}>
          <g class="mm-body${isNew(n) ? " new" : ""}"><rect width="${n.w}" height="${n.h}" rx="${n.k === 0 ? 11 : n.k === 1 ? 9 : 0}"/>
          <text x="${n.k === 2 ? P[2][0] : n.w / 2}" y="${n.h / 2 + (n.k === 2 ? -1 : 0)}" dominant-baseline="central" text-anchor="${n.k === 2 ? "start" : "middle"}">${esc(n.t)}</text>
          ${n.k === 2 ? `<line class="mm-ul" x1="0" y1="${n.h}" x2="${n.w}" y2="${n.h}"/>` : ""}
          ${n.folded ? `<g class="mm-more" transform="translate(${n.w + 8},${n.h / 2})"><rect x="0" y="-10" width="30" height="20" rx="10"/><text x="15" y="0.5" dominant-baseline="central" text-anchor="middle">+${n.count}</text></g>` : ""}</g></g>`); });
      s.push("</svg>"); box.innerHTML = s.join(""); enableMedia($("svg", box));
      st.seen = new Set(nodes.map(n => n.id));
      $$(".mm-node.clk", box).forEach(g => { const tog = () => { st.closed.has(g.dataset.id) ? st.closed.delete(g.dataset.id) : st.closed.add(g.dataset.id); renderMindmap(box); box.querySelector(`[data-id="${g.dataset.id}"]`)?.focus({ preventScroll: true }); };
        g.addEventListener("click", tog); g.addEventListener("keydown", e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), tog())); });
      // 悬停：同一支点亮，其余淡下去
      $$(".mm-node", box).forEach(g => {
        g.addEventListener("mouseenter", () => { if (g.dataset.b === "-1") return; $$("[data-b]", box).forEach(el => { const same = el.dataset.b === g.dataset.b; el.classList.toggle("hot", same); el.classList.toggle("dim", !same && el.dataset.b !== "-1"); }); });
        g.addEventListener("mouseleave", () => $$(".hot, .dim", box).forEach(el => el.classList.remove("hot", "dim")));
      });
    }
    (document.fonts?.ready || Promise.resolve()).then(() => { if (!ac.signal.aborted) $$(".mindmap[data-mm]").forEach(renderMindmap); });

    /* ---------- 13 按需加载：Mermaid / KaTeX ---------- */
    const load = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = R.vendor + src; s.onload = ok; s.onerror = no; document.head.append(s); });
    const loadCss = href => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = R.vendor + href; document.head.append(l); };
    const mers = $$("pre.mermaid", docEl);
    mers.forEach(m => { m.dataset.src = m.textContent; });
    const mermaidTheme = () => {
      const css = getComputedStyle(root), v = k => css.getPropertyValue(k).trim(), dark = root.dataset.theme === "dark";
      return { startOnLoad: false, securityLevel: "strict", theme: "base", fontFamily: v("--sans"),
        themeVariables: { fontFamily: v("--sans"), fontSize: "13.5px", background: "transparent",
          primaryColor: v("--bg"), primaryTextColor: v("--hi"), primaryBorderColor: v("--line-3"),
          secondaryColor: v("--bg-2"), tertiaryColor: v("--bg-1"), lineColor: v("--dim"), textColor: v("--text"),
          clusterBkg: dark ? "#111317" : "#fafafa", clusterBorder: v("--line-2"), titleColor: v("--mute"), edgeLabelBackground: v("--bg"),
          actorBkg: v("--bg"), actorBorder: v("--line-3"), actorTextColor: v("--hi"), actorLineColor: v("--line-2"),
          signalColor: v("--text"), signalTextColor: v("--text"), labelBoxBkgColor: v("--bg-2"), labelBoxBorderColor: v("--line-3"), labelTextColor: v("--hi"),
          loopTextColor: v("--mute"), noteBkgColor: v("--bg-2"), noteBorderColor: v("--line-3"), noteTextColor: v("--text"),
          activationBkgColor: v("--bg-2"), activationBorderColor: v("--line-3"), sequenceNumberColor: v("--bg") } };
    };
    let mermaidRevision = 0, mermaidDrawing = false, mermaidReady;
    const drawMermaid = async () => {
      if (!mers.length) return;
      ++mermaidRevision;
      if (mermaidDrawing) return;
      mermaidDrawing = true;
      try {
        if (!window.mermaid) await (mermaidReady ||= load("mermaid/mermaid.min.js"));
        // 串行渲染，快速切换只保留最新一轮；旧结果绝不覆盖新主题。
        let drawn;
        do {
          drawn = mermaidRevision; const theme = root.dataset.theme;
          mermaid.initialize(mermaidTheme());
          for (const m of mers) {
            if (ac.signal.aborted) return;
            if (drawn !== mermaidRevision) break;
            try {
              const { svg } = await mermaid.render("mmd" + (++mermaidN), m.dataset.src);
              if (drawn !== mermaidRevision) break;
              m.innerHTML = svg; m.dataset.done = "1"; m.dataset.theme = theme; enableMedia($("svg", m));
            } catch (e) {
              if (drawn !== mermaidRevision) break;
              m.innerHTML = `<p class="diagram-error">图渲染失败：${esc(e.message || e)}</p>`; m.dataset.done = "1"; m.dataset.theme = theme;
            }
          }
        } while (drawn !== mermaidRevision);
      } catch (e) {
        mers.forEach(m => { m.innerHTML = '<p class="diagram-error">图组件加载失败，请重新打开页面</p>'; m.dataset.done = "1"; });
        mermaidReady = null;
      } finally { mermaidDrawing = false; }
    };
    drawMermaid();
    document.addEventListener("reader:theme", drawMermaid, on);
    if (/\$\$|\\\(/.test(D.html)) {
      const runMath = () => renderMathInElement(docEl, {
        delimiters: [{ left: "$$", right: "$$", display: true }, { left: "\\(", right: "\\)", display: false }], throwOnError: false,
        ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"] });
      if (window.renderMathInElement) runMath();   // 单文件导出时 KaTeX 已内嵌
      else { loadCss("katex/katex.min.css"); load("katex/katex.min.js").then(() => load("katex/auto-render.min.js")).then(() => { if (!ac.signal.aborted) runMath(); }); }
    }

    /* ---------- 14 本页导航：滑动指示 + 进度 + 剩余时间 ---------- */
    const toc = $("#toc");
    const totalMin = Math.max(1, Math.round(docEl.textContent.replace(/\s+/g, "").length / 420));
    if (toc) {
      toc.innerHTML = `<ol class="toc-list">${heads.map(h => `<li class="${h.tagName === "H3" ? "sub" : ""}"><a href="#${idOf(h)}" data-t="${idOf(h)}">${esc(label(h))}</a></li>`).join("")}<i class="toc-ind"></i></ol>
        <div class="toc-meta"><span class="toc-pct">0%</span><span class="toc-left">约 ${totalMin} 分钟</span></div><div class="toc-bar"><i></i></div>`;
    }
    const topBtn = document.createElement("button"); topBtn.className = "to-top"; topBtn.setAttribute("aria-label", "回到顶部"); topBtn.innerHTML = icon("up");
    topBtn.addEventListener("click", () => scrollTo({ top: 0, behavior: smooth })); mount(topBtn);
    const ind = toc && $(".toc-ind", toc);
    const bar = document.createElement("div"); bar.className = "read-progress"; bar.innerHTML = "<i></i>"; mount(bar);
    let lastY = scrollY, curId = null;
    const onScroll = () => {
      const h = root, max = h.scrollHeight - h.clientHeight, pct = max > 0 ? Math.min(100, Math.round(h.scrollTop / max * 100)) : 0;
      bar.firstChild.style.width = pct + "%";
      topBtn.classList.toggle("on", pct > 15);
      let cur = null, best = -1e9;
      for (const hd of heads) { const t = hd.getBoundingClientRect().top; if (t < innerHeight * .28 && t > best) { best = t; cur = hd; } }
      const id = cur ? idOf(cur) : null;
      if (toc) {
        $(".toc-pct", toc).textContent = pct + "%";
        $(".toc-left", toc).textContent = pct >= 99 ? "读完了" : pct === 0 ? `约 ${totalMin} 分钟` : `剩约 ${Math.max(1, Math.round(totalMin * (1 - pct / 100)))} 分钟`;
        $(".toc-bar i", toc).style.width = pct + "%";
        if (id !== curId) {
          $$("a[data-t]", toc).forEach(a => a.classList.toggle("on", a.dataset.t === id));
          const a = id && $(`a[data-t="${CSS.escape(id)}"]`, toc);
          if (a && ind) { ind.style.opacity = 1; ind.style.height = a.offsetHeight - 8 + "px"; ind.style.transform = `translateY(${a.offsetTop + 4}px)`; // 只滚 TOC 自己，不能让 scrollIntoView 滚动文档祖先、取消正文锚点跳转。
            const ar = a.getBoundingClientRect(), tr = toc.getBoundingClientRect();
            if (ar.top < tr.top + 12) toc.scrollTop -= tr.top + 12 - ar.top;
            else if (ar.bottom > tr.bottom - 12) toc.scrollTop += ar.bottom - tr.bottom + 12;
          }
          else if (ind) ind.style.opacity = 0;
        }
      }
      curId = id;
      document.dispatchEvent(new CustomEvent("reader:section", { detail: { id, pct } }));
      const y = scrollY; document.body.classList.toggle("scrolled", y > 8);
      if (Math.abs(y - lastY) > 6) { document.body.classList.toggle("dir-down", y > lastY && y > 160); lastY = y; }
    };
    addEventListener("scroll", onScroll, { passive: true, signal: ac.signal }); addEventListener("resize", () => { curId = "_"; onScroll(); }, on);

    /* ---------- 15 进场 ---------- */
    if (!reduce) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
      $$(".sec > *:not(h2), .fig, .stats, .brief, .why", docEl)
        .filter(el => el.getBoundingClientRect().top > innerHeight)   // 首屏内容直接显示，不做淡入，切换时才不会闪
        .forEach(el => { el.classList.add("rv"); io.observe(el); });
      observers.push(io);
    }

    onScroll();
    const leave = () => { closeLb(); ac.abort(); observers.forEach(o => o.disconnect()); mounted.forEach(e => e.remove()); };
    return { toggleTree, toggleToc, closeLb, renderMindmap, leave };
  };
  let body = initBody();

  /* ---------- 16 搜索：标题 / 全文 / 文章 ---------- */
  const strip = html => { const t = document.createElement("template"); t.innerHTML = html.replaceAll("{{A}}", ""); return t.content; };
  const loadAbs = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const docHref = id => id === docId ? "" : entryOf(id) ? urlOf(entryOf(id)) : `?doc=${id}`;
  let index = [], indexed = null;
  const buildIndex = () => indexed || (indexed = (async () => {
    // 学习库模式：把其他文章的 content.js 按需载进来，做跨文章全文搜索
    await Promise.all(LIB.filter(e => e.id !== docId && !R.docs[e.id] && e.src).map(e => loadAbs(ROOT + webPath(e.src)).catch(() => {})));
    index = [];
    Object.entries(R.docs).forEach(([id, d]) => {
      if (id === "home" || (R.library?.length && !entryOf(id))) return;
      const frag = id === docId && docEl ? docEl : strip(d.html);
      index.push({ kind: "doc", t: d.title, sub: d.kind || "文章", href: id === docId ? "#" : docHref(id), text: "" });
      $$(".sec", frag).forEach(sec => {
        const h2 = $("h2", sec); if (!h2) return;
        const title = label(h2), href = docHref(id) + "#" + sec.id;
        index.push({ kind: "sec", t: title, sub: d.title, href, text: sec.textContent.replace(/\s+/g, " ").replace(title, "").trim(), here: id === docId });
      });
    });
    LIB.forEach(e => { if (!R.docs[e.id]) index.push({ kind: "doc", t: e.title, sub: e.kind, href: urlOf(e), text: "" }); });
    R.tree.forEach(g => g.items.forEach(i => { if (!i.doc && !i.id) index.push({ kind: "link", t: i.title, sub: g.group, href: i.href, text: "" }); }));
    if (docId !== "home") index.push({ kind: "link", t: R.title || "学习库", sub: "总览", href: topicMode ? overviewUrl : homeAt(), text: "" });
  })());
  const pal = document.createElement("div"); pal.className = "cmdk";
  pal.innerHTML = `<div class="cmdk-box" role="dialog" aria-modal="true" aria-label="搜索">
    <div class="cmdk-in">${icon("search")}<input placeholder="搜索小节、正文、文章…" aria-label="搜索" autocomplete="off" spellcheck="false"><span class="kbd">esc</span></div>
    <div class="cmdk-list" role="listbox"></div>
    <div class="cmdk-foot"><span><span class="kbd">↑</span><span class="kbd">↓</span>选择</span><span><span class="kbd">↵</span>打开</span><span><span class="kbd">⌘K</span>开关</span></div></div>`;
  document.body.append(pal);
  const inp = $("input", pal), list = $(".cmdk-list", pal); let sel = 0, flat = [];
  const hi = (s, q) => q ? esc(s).replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), m => `<mark>${m}</mark>`) : esc(s);
  const snippet = (text, q) => { const i = text.toLowerCase().indexOf(q); if (i < 0) return ""; const a = Math.max(0, i - 24); return (a > 0 ? "…" : "") + text.slice(a, i + q.length + 48) + "…"; };
  const draw = () => {
    const q = inp.value.trim().toLowerCase(); let groups;
    if (!q) groups = [["本页小节", index.filter(x => x.kind === "sec" && x.here).map(x => ({ ...x, ic: "hash" }))], ["文章与资料", index.filter(x => x.kind !== "sec").map(x => ({ ...x, ic: "doc" }))]];
    else groups = [
      ["标题", index.filter(x => x.t.toLowerCase().includes(q)).map(x => ({ ...x, ic: x.kind === "sec" ? "hash" : "doc" }))],
      ["正文", index.filter(x => x.kind === "sec" && !x.t.toLowerCase().includes(q) && x.text.toLowerCase().includes(q)).map(x => ({ ...x, ic: "text", snip: snippet(x.text, q) }))]];
    flat = []; let html = "";
    groups.forEach(([name, items]) => { if (!items.length) return; html += `<div class="cmdk-group">${name}</div>`;
      items.slice(0, 8).forEach(x => { const i = flat.push(x) - 1;
        html += `<a class="cmdk-item${i === sel ? " on" : ""}" data-i="${i}" href="${x.href}" role="option"><span class="ci">${icon(x.ic)}</span><span class="ct"><b>${hi(x.t, q)}</b>${x.snip ? `<small>${hi(x.snip, q)}</small>` : ""}</span><span class="cr">${esc(x.sub)}</span></a>`; }); });
    list.innerHTML = html || `<div class="cmdk-empty">没有找到「${esc(inp.value)}」</div>`;
    $$(".cmdk-item", list).forEach(a => a.addEventListener("mousemove", () => { if (sel !== +a.dataset.i) { sel = +a.dataset.i; mark(); } }));
  };
  const mark = () => $$(".cmdk-item", list).forEach(a => { const on = +a.dataset.i === sel; a.classList.toggle("on", on); if (on) a.scrollIntoView({ block: "nearest" }); });
  const open = () => { pal.classList.add("on"); inp.value = ""; sel = 0; draw(); setTimeout(() => inp.focus(), 20); buildIndex().then(draw); };
  const close = () => pal.classList.remove("on");
  const go = x => { close(); if (x.href === "#") return; if (x.href.startsWith("#")) { history.replaceState(null, "", x.href); $(x.href)?.scrollIntoView({ behavior: smooth }); } else if (!visit(x.href)) location.href = x.href; };
  inp.addEventListener("input", () => { sel = 0; draw(); });
  inp.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { sel = Math.min(sel + 1, flat.length - 1); mark(); e.preventDefault(); }
    if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); mark(); e.preventDefault(); }
    if (e.key === "Enter" && flat[sel]) { e.preventDefault(); go(flat[sel]); }
  });
  list.addEventListener("click", e => { const a = e.target.closest(".cmdk-item"); if (!a) return; e.preventDefault(); go(flat[+a.dataset.i]); });
  pal.addEventListener("click", e => { if (e.target === pal) close(); });
  $$("[data-cmdk]").forEach(b => b.addEventListener("click", open));
  addEventListener("keydown", e => {
    const typing = /input|textarea/i.test(document.activeElement.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.classList.contains("on") ? close() : open(); }
    else if (e.key === "/" && !typing) { e.preventDefault(); open(); }
    else if (e.key === "[" && !typing && !e.metaKey && !e.ctrlKey) body.toggleTree?.();
    else if (e.key === "]" && !typing && !e.metaKey && !e.ctrlKey) body.toggleToc?.();
    else if (e.key === "Escape") { close(); body.closeLb?.(); document.body.classList.remove("tree-open"); document.dispatchEvent(new Event("reader:escape")); }
  });

  /* 可点开的数字：同时只开一个，点别处或按 Esc 收起 */
  const closeStats = keep => $$("details.stat[open]").forEach(d => { if (d !== keep) d.open = false; });
  document.addEventListener("click", e => closeStats(e.target.closest?.("details.stat")));
  document.addEventListener("reader:escape", () => closeStats());

  /* ---------- 17 站内切换：只换正文，目录和顶栏不动；拿不到内容就退回普通跳转 ---------- */
  const byHash = h => { try { return h.length > 1 ? document.getElementById(decodeURIComponent(h.slice(1))) : null; } catch { return null; } };
  const jump = y => scrollTo({ top: y, behavior: "instant" });
  const spa = HTTP && docEl && LIB.length && !params.has("doc") && idOfUrl(location.href) === docId;
  const loading = {};
  const fetchDoc = id => R.docs[id] ? Promise.resolve() : loading[id] ||= loadAbs(ROOT + webPath(entryOf(id).src))
    .then(() => { if (!R.docs[id]) throw new Error("内容缺失"); }).catch(e => { delete loading[id]; throw e; });
  let turn = 0;
  const swap = async (url, id, y) => {           // y 有值 = 前进 / 后退，回到原来的位置
    const mine = ++turn, back = y !== undefined;
    try { await fetchDoc(id); } catch { if (mine === turn) back ? location.reload() : location.href = url.href; return; }
    if (mine !== turn) return;
    if (!back) { keepY(); history.pushState({ y: 0 }, "", url.href); }
    if (id !== docId) {
      body.leave();
      const was = currentTopic; docId = id; D = R.docs[id]; currentTopic = topicOf(id); indexed = null; index = [];
      fillDoc(); markNav(was !== currentTopic); document.body.classList.remove("tree-open", "dir-down");
      body = initBody(); window.READER_API.docId = id; window.READER_API.renderMindmap = body.renderMindmap;
    }
    const to = !back && byHash(url.hash);
    to ? to.scrollIntoView({ behavior: "instant" }) : jump(y || 0);
  };
  const visit = href => {
    if (!spa) return false;
    const url = new URL(href, location.href), id = idOfUrl(url);
    if (!id || !entryOf(id).src) return false;
    if (id === docId && url.hash) return false;                // 本页小节走浏览器自带的锚点
    swap(url, id); return true;
  };
  const keepY = () => { if (spa && idOfUrl(location.href) === docId) history.replaceState({ y: scrollY }, ""); };
  if (spa) {
    const linkOf = e => { const a = e.target.closest?.("a[href]"); return a && !a.target && !a.hasAttribute("download") && a.origin === location.origin ? a : null; };
    document.addEventListener("click", e => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = linkOf(e); if (!a || a.getAttribute("href").startsWith("#")) return;
      if (visit(a.href)) e.preventDefault();
    });
    // 指到链接就先取内容，点下去基本不用等
    document.addEventListener("pointerover", e => { const a = linkOf(e), id = a && idOfUrl(a.href); if (id && id !== docId && entryOf(id).src) fetchDoc(id).catch(() => {}); });
    history.scrollRestoration = "manual";
    let t; addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(keepY, 150); }, { passive: true });
    addEventListener("popstate", e => {
      const id = idOfUrl(location.href); if (!id) return location.reload();
      if (id === docId && !e.state) { turn++; return; }     // 本页小节跳转，浏览器自己会滚
      swap(new URL(location.href), id, e.state?.y ?? 0);
    });
  }
  window.READER_API = { setTheme, say, icon, docId, renderMindmap: body.renderMindmap };
  const kept = spa ? history.state?.y : undefined;
  if (kept !== undefined) { jump(kept); setTimeout(() => { if (Math.abs(scrollY - kept) > 4 && !turn) jump(kept); }, 250); }
  else if (docEl && location.hash) setTimeout(() => byHash(location.hash)?.scrollIntoView(), 60);
  document.documentElement.classList.add("reader-ready");   // 外壳在此之前不显示新页面，见 shell.html
})();
