/* App shell: state, host bridge, gestures, settings sheet, recommendation, rewards. */
(function () {
  "use strict";
  var query = new URLSearchParams(location.search), overlay = query.get("mode") === "overlay", host = window.AndroidHost || null;
  var $ = function (id) { return document.getElementById(id); }, body = document.body;
  // ?now=2026-12-31T23:59:50 shifts the clock; used by the automated tests only
  var skew = query.get("now") ? new Date(query.get("now")).getTime() - Date.now() : 0;
  function now() { return new Date(Date.now() + skew); }
  function today() { return Lunar.stampOf(now()); }

  var state = {
    effect: "", paused: false, opacity: 0.8, opacitySet: false, intensity: "normal", fireworksBackdrop: "soft", overlayActive: false,
    pack: "auto", systemLocale: navigator.language || "zh-CN", autoRecommend: true, recommendKey: "", haptics: true, tilt: true, shareEdition: "newyear",
    musicApp: true, musicOverlay: true, extraPacks: false
  };
  var pack = null, engine, slice, day = 0, toastTimer = 0, rewardTimer = 0, cardTimer = 0, ready = false, interact = false, windowAlpha = 1;
  // The overlay page may load behind the app: it stays still and silent until the service says it is on screen.
  var awake = !(overlay && host);
  var music = new Music.Player();
  body.className = overlay ? "overlay" : "app";

  function store(key, value) {
    try { if (value === undefined) return JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify(value)); } catch (e) { return null; }
  }
  function sync() {
    if (host && host.syncFromWeb) host.syncFromWeb(JSON.stringify(state));
    else store("state", state);
  }
  function haptic(kind) {
    if (!state.haptics || kind === "none") return;
    if (host && host.haptic) host.haptic(kind);
  }
  function toast(text) {
    if (overlay || !text) return;
    $("toast").textContent = text; $("toast").classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { $("toast").classList.remove("on"); }, 2600);
  }
  function T(key, vars) { return Packs.format(pack.ui[key], vars); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  /* ---------- Pack, effect, recommendation ---------- */
  function applyPack() {
    var next = Packs.get(Packs.resolveId(state.pack, state.systemLocale, state.extraPacks));
    if (next === pack) return false;
    pack = next; engine.env.pack = pack;
    document.documentElement.lang = pack.htmlLang; document.title = pack.appName;
    Object.keys(pack.theme).forEach(function (k) { document.documentElement.style.setProperty("--" + k, pack.theme[k]); });
    return true;
  }
  function ensureEffect() { if (!Packs.effect(pack, state.effect)) state.effect = pack.effects[0].id; }
  /* Applies once per festival occurrence, so a later manual choice is respected. */
  function recommend() {
    var a = Festival.active(pack, today());
    if (!state.autoRecommend || !a || state.recommendKey === a.key) return false;
    state.recommendKey = a.key; state.effect = a.festival.recommend;
    toast(T("recommended", { name: a.festival.name, effect: Packs.effect(pack, state.effect).name }));
    return true;
  }
  function show(force) {
    engine.env.intensity = { soft: 0.7, normal: 1, vivid: 1.35 }[state.intensity] || 1;
    applyOpacity();
    body.dataset.effect = state.effect; body.dataset.sky = state.fireworksBackdrop;
    if (force || engine.activeId !== state.effect) {
      engine.start(state.effect);
      $("reward").hidden = true;
    }
    engine.setPaused(state.paused);
    tiltOn();
    updateMusic();
    renderUi();
  }
  /* The one place that decides whether music plays. Hidden or asleep covers: app in the background, overlay stopped or
   * covered by the app, screen off, low battery. Pausing the effects pauses the music too. */
  function updateMusic() {
    music.set(ready && awake && !document.hidden && !state.paused && (overlay ? state.musicOverlay : state.musicApp), Festival.mood(pack, today()));
  }
  function setMusic(on) {
    state.musicApp = on; if (on) state.paused = false; // asking for music while paused means "play"
    show(); sync();
  }
  /* The overlay window has its own alpha (Android 12+ allows at most 0.8 while touches pass through). Divide it out, so the
   * setting is what the user really sees; a setting above the window's limit ends up at that limit. */
  function applyOpacity() { $("stage").style.opacity = Math.min(1, state.opacity / windowAlpha); }
  function tiltOn() {
    var on = state.tilt && !state.paused && engine.awake && !!(engine.active && engine.active.usesTilt);
    if (!on) engine.setTilt(0, 1);
    if (host && host.setTiltEnabled) host.setTiltEnabled(on);
  }
  function choose(id, silent) {
    state.effect = id; state.paused = false; show(true); sync();
    if (!silent) toast(Packs.effect(pack, id).hint);
  }
  function stepEffect(dir) {
    var ids = pack.effects.map(function (e) { return e.id; }), i = ids.indexOf(state.effect);
    choose(ids[(i + dir + ids.length) % ids.length]);
  }

  /* ---------- Rewards ---------- */
  function money(v) { var r = pack.reward; return r.prefix + v.toLocaleString("en-US", { minimumFractionDigits: r.decimals, maximumFractionDigits: r.decimals }); }
  // smaller amounts are more common; big ones stay a surprise
  function pickGift() {
    var vals = pack.reward && pack.reward.values, v;
    if (!vals) return null;
    v = vals[Math.floor(Math.pow(Math.random(), 1.6) * vals.length)];
    return { value: v, amount: money(v), blessing: pack.blessings[Math.floor(Math.random() * pack.blessings.length)] };
  }
  function tallyKey() { return "tally." + pack.id; }
  function renderCounter() {
    var on = pack.reward && (state.effect === "envelope" || state.effect === "bokjumeoni");
    $("counter").hidden = !on;
    if (!on) return;
    var t = store(tallyKey()) || { n: 0, sum: 0 };
    $("counter").textContent = T("counter", { n: t.n, total: money(t.sum) });
    $("counter").appendChild(el("small", "", T("counterNote")));
  }
  function gift() {
    var g = pickGift(), t = store(tallyKey()) || { n: 0, sum: 0 };
    t.n++; t.sum = Math.round((t.sum + g.value) * 100) / 100; store(tallyKey(), t);
    var box = $("reward"), parts = box.children;
    box.hidden = true; void box.offsetWidth;
    parts[0].textContent = g.amount; parts[1].textContent = g.blessing; parts[2].textContent = "";
    box.hidden = false;
    clearTimeout(rewardTimer); rewardTimer = setTimeout(function () { box.hidden = true; }, 1900);
    renderCounter();
  }

  /* ---------- UI ---------- */
  function renderUi() {
    renderCounter();
    if (overlay) return;
    var e = Packs.effect(pack, state.effect), ts = today(), c = Festival.countdown(pack, ts), a = Festival.active(pack, ts);
    document.querySelectorAll("[data-t]").forEach(function (n) { n.textContent = T(n.dataset.t); });
    $("festival-line").textContent = Festival.lunarText(pack, ts) + " · " + (c.newYear ? a ? a.festival.greeting : pack.share.newyearTitle
      : c.days ? T("daysTo", { name: c.name, n: c.days }) : T("today", { name: c.name }));
    $("switcher-icon").src = "icons/" + e.id + ".svg"; $("switcher-name").textContent = e.name; $("switcher-hint").textContent = T("switchHint");
    $("switcher").setAttribute("aria-label", e.name + " · " + T("switchHint"));
    var dots = $("switcher-dots"); dots.textContent = "";
    pack.effects.forEach(function (x) { dots.appendChild(el("i", x.id === e.id ? "on" : "")); });
    $("pause-path").setAttribute("d", state.paused ? "M7 4.8v14.4L19 12z" : "M6 5h4v14H6zM14 5h4v14h-4z");
    $("btn-pause").lastElementChild.textContent = T(state.paused ? "resume" : "pause");
    $("btn-music").lastElementChild.textContent = T("music"); $("btn-music").setAttribute("aria-pressed", String(state.musicApp));
    $("btn-settings").lastElementChild.textContent = T("settings"); $("btn-share").lastElementChild.textContent = T("share");
    $("btn-close").setAttribute("aria-label", T("close"));
    var grid = $("effect-grid"); grid.textContent = "";
    pack.effects.forEach(function (x) {
      var b = el("button", x.id === e.id ? "on" : ""), img = el("img"); img.src = "icons/" + x.id + ".svg"; img.alt = "";
      b.type = "button"; b.dataset.effect = x.id; b.appendChild(img); b.appendChild(el("span", "", x.short));
      b.onclick = function () { closeSheet(); choose(x.id); }; grid.appendChild(b);
    });
    $("btn-overlay").textContent = T(state.overlayActive ? "overlayOff" : "overlayOn");
    $("btn-demo").disabled = !(engine.active && engine.active.demo); $("btn-reset").disabled = !engine.active;
    var all = Festival.list(pack, ts), f = a ? a.festival : all[0].festival, box = $("festival-now").children;
    $("brand").textContent = pack.appName;
    box[0].textContent = $("festival-line").textContent; box[1].textContent = T("recommended", { name: f.name, effect: Packs.effect(pack, f.recommend).name });
    var ul = $("festival-list"); ul.textContent = "";
    all.forEach(function (n) {
      var li = el("li"), d = new Date(n.date); li.appendChild(el("span", "", n.festival.name));
      li.appendChild(el("span", "", d.getUTCFullYear() + "." + (d.getUTCMonth() + 1) + "." + d.getUTCDate() + " · " + (n.days ? T("days", { n: n.days }) : T("today", { name: n.festival.name })))); ul.appendChild(li);
    });
    var list = $("pack-list"); list.textContent = "";
    ["auto"].concat(Packs.IDS).filter(function (id) { return state.extraPacks || !Packs.isExtra(id); }).forEach(function (id) {
      var p = Packs.get(id), b = el("button", state.pack === id ? "on" : ""); b.type = "button"; b.dataset.pack = id;
      b.appendChild(el("span", "", p ? p.packName : T("packAuto"))); b.appendChild(el("small", "", p ? p.langName : pack.langName));
      b.onclick = function () { state.pack = id; changePack(); }; list.appendChild(b);
    });
    var y = ShareCard.years(ts, pack);
    document.querySelectorAll(".seg").forEach(function (s) {
      Array.prototype.forEach.call(s.children, function (b) {
        if (s.dataset.key === "shareEdition") b.textContent = T(b.dataset.val === "spring" ? "editionSpring" : "editionNewyear", { year: y[b.dataset.val] });
        b.classList.toggle("on", state[s.dataset.key] === b.dataset.val); b.setAttribute("aria-pressed", String(state[s.dataset.key] === b.dataset.val));
      });
    });
    ["autoRecommend", "haptics", "tilt", "musicApp", "musicOverlay", "extraPacks"].forEach(function (k) { $("opt-" + k).checked = state[k]; });
    $("opt-opacity").value = Math.round(state.opacity * 100); $("opacity-out").textContent = Math.round(state.opacity * 100) + "%";
  }
  function changePack() {
    applyPack(); ensureEffect(); recommend(); show(true); sync();
  }
  /* Hiding the pack in use falls back to zh-CN; with "follow system" resolveId() does the same. */
  function setExtraPacks(on) {
    state.extraPacks = on;
    if (!on && Packs.isExtra(state.pack)) state.pack = "zh-CN";
    if (applyPack()) { ensureEffect(); recommend(); show(true); } else renderUi();
    sync();
  }
  function openSheet() { $("sheet").hidden = false; $("scrim").hidden = false; }
  function closeSheet() { $("sheet").hidden = true; $("scrim").hidden = true; }

  function bindUi() {
    $("btn-pause").onclick = function () { state.paused = !state.paused; show(); sync(); };
    $("btn-music").onclick = function () { setMusic(!state.musicApp); };
    $("opt-musicApp").onchange = function () { setMusic(this.checked); };
    $("opt-musicOverlay").onchange = function () { state.musicOverlay = this.checked; sync(); };
    $("opt-extraPacks").onchange = function () { setExtraPacks(this.checked); };
    $("btn-settings").onclick = openSheet; $("btn-close").onclick = closeSheet; $("scrim").onclick = closeSheet;
    $("btn-share").onclick = share;
    $("btn-overlay").onclick = function () { if (host && host.toggleOverlay) host.toggleOverlay(); };
    $("btn-demo").onclick = function () { closeSheet(); if (state.paused) { state.paused = false; show(); sync(); } engine.active.demo(); };
    $("btn-reset").onclick = function () { closeSheet(); if (engine.active.reset) engine.active.reset(); else engine.start(state.effect); engine.drawOnce(); };
    $("btn-rehearse").onclick = function () { closeSheet(); slice.rehearse(10); };
    ["autoRecommend", "haptics", "tilt"].forEach(function (k) {
      $("opt-" + k).onchange = function () { state[k] = this.checked; if (k === "autoRecommend" && this.checked) { state.recommendKey = ""; recommend(); } show(); sync(); };
    });
    $("opt-opacity").oninput = function () { state.opacity = this.value / 100; state.opacitySet = true; show(); }; $("opt-opacity").onchange = sync;
    document.querySelectorAll(".seg").forEach(function (s) {
      s.onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; state[s.dataset.key] = b.dataset.val; show(s.dataset.key === "intensity"); sync(); };
    });
    bindSwitcher();
  }

  /* Effect switching lives on a dedicated strip: canvas swipes belong to the effect, the strip keeps 48 px clear of both
   * edges (system back) and sits above the bottom inset (system home), so the three gestures never compete. */
  function bindSwitcher() {
    var s = $("switcher"), inner = $("switcher-body"), start = null;
    function settle() { inner.style.transform = ""; inner.style.opacity = ""; start = null; }
    s.addEventListener("pointerdown", function (e) { start = { x: e.clientX, y: e.clientY, t: e.timeStamp }; s.setPointerCapture(e.pointerId); });
    s.addEventListener("pointermove", function (e) {
      if (!start) return;
      var dx = e.clientX - start.x; inner.style.transform = "translateX(" + dx * 0.6 + "px)"; inner.style.opacity = String(Math.max(0.3, 1 - Math.abs(dx) / 220));
    });
    s.addEventListener("pointerup", function (e) {
      if (!start) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y, v = Math.abs(dx) / Math.max(1, e.timeStamp - start.t); settle();
      if (Math.abs(dx) > Math.abs(dy) && (Math.abs(dx) > 44 || (Math.abs(dx) > 18 && v > 0.4))) { haptic("tick"); stepEffect(dx < 0 ? 1 : -1); }
      else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) openSheet();
    });
    s.addEventListener("pointercancel", settle);
    s.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") stepEffect(1); else if (e.key === "ArrowLeft") stepEffect(-1); else if (e.key === "Enter") openSheet(); });
  }
  function bindStage() {
    var fingers = {}, stage = $("stage");
    function send(type, e, vx, vy) {
      if (state.paused || engine.env.auto || !engine.active || !engine.active.pointer) return;
      engine.active.pointer(type, e.clientX, e.clientY, vx || 0, vy || 0);
    }
    stage.addEventListener("pointerdown", function (e) { fingers[e.pointerId] = { x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0 }; send("down", e); });
    stage.addEventListener("pointermove", function (e) {
      var f = fingers[e.pointerId]; if (!f) return;
      var dt = Math.max(4, e.timeStamp - f.t) / 1000;
      f.vx += ((e.clientX - f.x) / dt - f.vx) * 0.5; f.vy += ((e.clientY - f.y) / dt - f.vy) * 0.5; f.x = e.clientX; f.y = e.clientY; f.t = e.timeStamp;
      send("move", e, f.vx, f.vy);
    });
    // pointercancel arrives when the system takes over (edge-back): just let go, nothing is half-triggered
    ["pointerup", "pointercancel"].forEach(function (n) { stage.addEventListener(n, function (e) { if (fingers[e.pointerId]) { delete fingers[e.pointerId]; send("up", e); } }); });
  }

  function share() {
    toast(T("sharing"));
    setTimeout(function () {
      try {
        var url = ShareCard.render(pack, state.shareEdition, today()).toDataURL("image/jpeg", 0.92);
        if (host && host.shareImage) host.shareImage(url, pack.share.chooser); else window.__lastShare = url;
      } catch (e) { toast(T("shareFail")); }
    }, 60);
  }

  /* ---------- New Year slice ---------- */
  function card(small, big, line, done) {
    var b = $("countdown"), c = b.children; b.hidden = false; b.classList.toggle("done", !!done);
    c[0].textContent = small; c[1].textContent = big; c[2].textContent = line; clearTimeout(cardTimer);
  }
  function makeSlice() {
    return new NewYear.Slice({
      now: now,
      celebrated: function (y) { return store("celebrated") === y; },
      markCelebrated: function (y) { store("celebrated", y); },
      tick: function (sec, year) { closeSheet(); card(T("countdownTitle", { year: year }), sec, "", false); if (sec <= 10) haptic("tick"); },
      cancel: function () { $("countdown").hidden = true; },
      midnight: function (year, rehearsal) {
        card("", year, pack.share.newyearTitle, true); cardTimer = setTimeout(function () { $("countdown").hidden = true; }, 9000);
        engine.celebrate(18); haptic("midnight");
        if (!rehearsal) refreshDay();
      }
    });
  }
  function refreshDay() {
    if (today() === day) return;
    day = today();
    if (recommend()) { show(); sync(); } else { updateMusic(); renderUi(); }
  }

  /* ---------- Overlay modes ----------
   * passthrough (default): the window takes no touches, effects play by themselves (env.auto).
   * interact: the host made the window touchable, so touches drive the effect and auto-play stops. */
  function applyInteract() {
    body.classList.toggle("interact", overlay && interact);
    engine.env.auto = overlay && !interact;
    if (!interact && overlay) { $("reward").hidden = true; if (engine.active && engine.active.pointer) engine.active.pointer("up", 0, 0, 0, 0); }
  }

  /* ---------- Host API ---------- */
  function merge(s) { Object.keys(state).forEach(function (k) { if (s[k] !== undefined && s[k] !== null) state[k] = s[k]; }); }
  function insets(t, b) {
    if (typeof t !== "number" || typeof b !== "number") return;
    document.documentElement.style.setProperty("--safe-top", t + "px"); document.documentElement.style.setProperty("--safe-bottom", b + "px");
    var changed = engine.env.safeTop !== t || engine.env.safeBottom !== b; engine.env.safeTop = t; engine.env.safeBottom = b;
    if (changed && ready) engine.start(state.effect);
  }
  window.FestivalApp = {
    applyHostState: function (json) {
      if (!ready) return; // start-up reads getInitialState() instead
      var s = typeof json === "string" ? JSON.parse(json) : json, before = state.intensity; merge(s); insets(s.safeTopPx, s.safeBottomPx);
      var changed = applyPack(); ensureEffect();
      day = today(); if (recommend()) sync();
      show(changed || before !== state.intensity);
    },
    setSafeInsets: insets,
    setOverlayActive: function (v) { state.overlayActive = !!v; if (ready) renderUi(); },
    // alpha: the overlay window's own alpha; top: free spot for the running total, px from the top
    setInteract: function (v, alpha, top) {
      interact = !!v;
      if (alpha > 0) windowAlpha = Math.min(1, alpha);
      if (top >= 0) document.documentElement.style.setProperty("--counter-top", top + "px");
      if (ready && overlay) { applyOpacity(); applyInteract(); }
    },
    setScreenAwake: function (v) {
      awake = !!v; // may arrive before the packs are loaded
      if (!ready) return;
      engine.setAwake(awake); tiltOn(); updateMusic();
      if (v) { refreshDay(); slice.check(); } else slice.stop();
    },
    setTilt: function (x, y) { if (state.tilt && engine) engine.setTilt(x, y); },
    onBack: function () { if ($("sheet").hidden) return false; closeSheet(); return true; },
    toast: toast,
    debug: function () { return { state: state, engine: engine, slice: slice, pack: pack, music: music }; }
  };

  Packs.load().then(function () {
    var init = host && host.getInitialState ? JSON.parse(host.getInitialState()) : store("state");
    if (init) merge(init);
    ["pack", "effect"].forEach(function (k) { if (query.get(k)) state[k] = query.get(k); });
    if (Packs.isExtra(query.get("pack"))) state.extraPacks = true; // ?pack=ja is for the automated tests
    engine = new Engine($("stage"), overlay);
    // effects that perform by themselves must not buzz the phone; the midnight show still may
    engine.env.haptic = function (kind) { if (!engine.env.auto || engine.celebration) haptic(kind); };
    engine.env.gift = pickGift;
    engine.env.event = function (type) { if (type === "gift" && !engine.env.auto && pack.reward) gift(); if (type === "complete") toast(T("completed")); };
    if (init) insets(init.safeTopPx, init.safeBottomPx);
    applyPack(); ensureEffect(); day = today();
    if (!query.get("effect") && recommend()) sync();
    ready = true; engine.awake = awake;
    if (!overlay) bindUi();
    bindStage(); // on the overlay the window itself takes no touches unless interact mode is on
    applyInteract();
    show(true);
    slice = makeSlice(); if (awake) slice.check();
    setInterval(function () { if (engine.awake) refreshDay(); }, 60000);
    window.addEventListener("resize", function () { engine.resize(); renderUi(); });
    // the app and the overlay are two pages sharing one tally
    window.addEventListener("storage", function (e) { if (e.key === tallyKey()) renderCounter(); });
    document.addEventListener("visibilitychange", updateMusic);
    document.addEventListener("pointerup", function () { music.unlock(); }, true); // if the web view wants a touch first; it only counts on release
    if (!host) document.addEventListener("visibilitychange", function () { window.FestivalApp.setScreenAwake(!document.hidden); });
    body.dataset.ready = "1";
  });
})();
