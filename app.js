(function () {
  "use strict";

  var CHUNK = 48;
  var DATA = null;
  var state = { q: "", cat: "all", onlyok: false, sort: "default", shown: CHUNK };

  var CP = {
    tested_ok: ["实测可用", "ok"],
    tested_incompatible: ["实测不兼容", "bad"],
    tested_pending: ["兼容待定", "pend"],
    untested: ["未测", "untested"]
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function fmt(n) {
    n = Number(n) || 0;
    if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k";
    return String(n);
  }
  function fmtDate(ts) {
    if (!ts) return "";
    var d = new Date(ts * 1000);
    return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
  }

  function matches(p, tokens) {
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if ((p.n + " " + p.d + " " + p.au + " " + p.r + " " + p.c).toLowerCase().indexOf(t) === -1) return false;
    }
    return true;
  }

  function filtered() {
    var tokens = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    var out = DATA.plugins.filter(function (p) {
      if (state.onlyok && p.cp !== "tested_ok") return false;
      if (state.cat !== "all" && p.c !== state.cat) return false;
      if (tokens.length && !matches(p, tokens)) return false;
      return true;
    });
    if (state.sort === "stars") out.sort(function (a, b) { return (b.s || 0) - (a.s || 0); });
    else if (state.sort === "dl") out.sort(function (a, b) { return (b.dl || 0) - (a.dl || 0); });
    else if (state.sort === "recent") out.sort(function (a, b) { return (b.t || 0) - (a.t || 0); });
    else out.sort(function (a, b) { return a.n.localeCompare(b.n); });
    return out;
  }

  function cardHtml(p) {
    var cp = CP[p.cp] || CP.untested;
    var cmd = "dsh plugin --profile web add " + p.n;
    var desc = p.d || "（暂无描述）";
    var meta = [];
    if (p.s) meta.push("★ " + fmt(p.s));
    if (p.dl) meta.push("⬇ " + fmt(p.dl) + " / 30d");
    if (p.v) meta.push("v" + esc(p.v));
    if (p.t) meta.push(fmtDate(p.t));
    var repo = p.r ? '<div class="repo"><a href="https://github.com/' + esc(p.r) + '" target="_blank" rel="noopener">' + esc(p.r) + '</a></div>' : "";
    return '<article class="card">' +
      '<div class="head"><span class="name">' + esc(p.n) + '</span><span class="badge ' + cp[1] + '">' + cp[0] + '</span></div>' +
      '<div class="desc">' + esc(desc) + '</div>' +
      '<div class="meta">' + meta.map(esc).join(" · ") + '</div>' +
      repo +
      '<div class="foot"><code title="' + esc(cmd) + '">' + esc(cmd) + '</code>' +
      '<button type="button" data-copy="' + esc(cmd) + '">复制</button></div>' +
      '</article>';
  }

  function render(reset) {
    var items = filtered();
    if (reset) state.shown = CHUNK;
    var grid = $("grid");
    grid.innerHTML = items.slice(0, state.shown).map(cardHtml).join("");
    if (!items.length) grid.innerHTML = '<p style="color:var(--muted)">没有匹配的插件，换个关键词试试。</p>';
    $("count").textContent = "共 " + items.length + " 个插件" + (items.length > state.shown ? "，已显示前 " + state.shown + " 个" : "（已全部显示）");
    $("morewrap").hidden = items.length <= state.shown;
  }

  function buildChips() {
    var counts = {};
    DATA.plugins.forEach(function (p) { if (p.c) counts[p.c] = (counts[p.c] || 0) + 1; });
    var cats = DATA.categories.slice().sort(function (a, b) { return (counts[b.id] || 0) - (counts[a.id] || 0); });
    var html = '<button class="chip active" data-cat="all">全部<span class="c">' + DATA.plugins.length + '</span></button>';
    cats.forEach(function (c) {
      if (!counts[c.id]) return;
      html += '<button class="chip" data-cat="' + esc(c.id) + '">' + esc(c.title || c.id) + '<span class="c">' + counts[c.id] + '</span></button>';
    });
    $("chips").innerHTML = html;
    $("chips").addEventListener("click", function (e) {
      var el = e.target.closest(".chip");
      if (!el) return;
      document.querySelectorAll(".chip").forEach(function (c) { c.classList.remove("active"); });
      el.classList.add("active");
      state.cat = el.getAttribute("data-cat");
      render(true);
    });
  }

  function boot(data) {
    DATA = data;
    var s = data.stats || {};
    $("stat-total").textContent = fmt(s.total || data.plugins.length);
    $("stat-ok").textContent = fmt(s.tested_ok || 0);
    $("stat-bad").textContent = fmt(s.tested_incompatible || 0);
    $("stat-pend").textContent = fmt(s.tested_pending || 0);
    $("stat-untested").textContent = fmt(s.untested || 0);
    $("snap").textContent = data.radar_snapshot ? data.radar_snapshot.slice(0, 4) + "-" + data.radar_snapshot.slice(4, 6) + "-" + data.radar_snapshot.slice(6, 8) : "未知";
    $("generated").textContent = "数据生成时间：" + (data.generated_at || "…").replace("T", " ").replace("Z", " UTC");

    var params = new URLSearchParams(location.search);
    if (params.get("q")) { $("q").value = params.get("q"); state.q = params.get("q"); }

    buildChips();
    render(true);

    var timer = null;
    $("q").addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = $("q").value; render(true); }, 120);
    });
    $("sort").addEventListener("change", function () { state.sort = $("sort").value; render(true); });
    $("onlyok").addEventListener("change", function () { state.onlyok = $("onlyok").checked; render(true); });
    $("more").addEventListener("click", function () { state.shown += CHUNK; render(false); });

    document.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-copy]");
      if (!b) return;
      var text = b.getAttribute("data-copy");
      var done = function () { var o = b.textContent; b.textContent = "已复制"; setTimeout(function () { b.textContent = o; }, 1200); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
      else done();
    });
  }

  fetch("data.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(boot)
    .catch(function (err) {
      $("grid").innerHTML = '<p style="color:var(--bad-fg)">数据加载失败：' + esc(err.message) + '</p>';
    });
})();
