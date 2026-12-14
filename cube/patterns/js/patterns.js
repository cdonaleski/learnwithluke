/**
 * Cube Patterns: pick a picture, then make it on a solved cube one turn at a
 * time, and undo it the same way.
 *
 * Every picture on the page is made by doing the pattern's moves on the cube
 * model (CubeMath), so a picture and its moves can never disagree.
 */
(function () {
  "use strict";

  const C = window.CubeMath;
  const PATTERNS = window.CUBE_PATTERNS || [];
  const MADE_KEY = "cube-patterns-made";
  const SWING_MS = 320;

  /* ================= Pure helpers (also used by the test harness) ================= */

  // Yellow on top and green in front puts orange on the right and red on the
  // left, the same as Learn CFOP and CFOP Practice.
  const COLOURS = {
    U: "#ffd500", D: "#ffffff", F: "#009b48", B: "#0046ad", L: "#b71234", R: "#ff5800",
  };

  function turnsIn(moves) { return String(moves).trim().split(/\s+/).filter(Boolean); }

  function levelOf(p) {
    const n = turnsIn(p.moves).length;
    if (n <= 10) return "easy";
    if (n <= 15) return "medium";
    return "long";
  }

  const LEVELS = {
    easy: { label: "Easy", blurb: "10 turns or fewer" },
    medium: { label: "Medium", blurb: "11 to 15 turns" },
    long: { label: "Long", blurb: "16 turns or more" },
  };

  function patternState(p) { return C.run(C.solved(), p.moves).state; }

  /** True when doing the pattern a second time takes the cube back to solved. */
  function undoesItself(p) { return C.isSolved(C.run(patternState(p), p.moves).state); }

  /** The moves that take the pattern back to a solved cube. */
  function undoMoves(p) { return C.tidy(C.inverse(p.moves)); }

  /*
   * A cube seen from above the front-right corner: top, front and right.
   * Sticker order is CubeMath's: U 0-8 read with the back at the top of the
   * page, F 18-26 and R 9-17 read with the top at the top.
   */
  function iso(state, opts) {
    const o = opts || {};
    const s = o.size || 20;
    const c30 = Math.cos(Math.PI / 6);
    const w = 6 * c30 * s, h = 6 * s;
    const pt = function (x, y, z) {
      return ((x - z) * c30 * s + 3 * c30 * s).toFixed(1) + "," + ((-y + (x + z) / 2) * s + 3 * s).toFixed(1);
    };
    let out = '<svg class="pt-iso" viewBox="-2 -2 ' + (w + 4).toFixed(1) + " " + (h + 4).toFixed(1) +
      '" role="img" aria-label="' + (o.label || "The pattern") + '">';
    const quad = function (corners, sticker) {
      out += '<polygon points="' + corners.map(function (p) { return pt(p[0], p[1], p[2]); }).join(" ") +
        '" fill="' + COLOURS[state[sticker]] + '" />';
    };
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        quad([[c, 3, r], [c + 1, 3, r], [c + 1, 3, r + 1], [c, 3, r + 1]], r * 3 + c);              // U
        quad([[c, 3 - r, 3], [c + 1, 3 - r, 3], [c + 1, 2 - r, 3], [c, 2 - r, 3]], 18 + r * 3 + c); // F
        quad([[3, 3 - r, 3 - c], [3, 3 - r, 2 - c], [3, 2 - r, 2 - c], [3, 2 - r, 3 - c]], 9 + r * 3 + c); // R
      }
    }
    return out + "</svg>";
  }

  /*
   * What each turn looks like, as in CFOP Practice (each checked on the model).
   * E is the middle layer between top and bottom, and turns the way D does.
   */
  const SAY = {
    U: ["Top layer to the left", "Top layer to the right"],
    D: ["Bottom layer to the right", "Bottom layer to the left"],
    E: ["Middle layer (between top and bottom) to the right", "Middle layer (between top and bottom) to the left"],
    R: ["Right side up, away from you", "Right side down, toward you"],
    L: ["Left side down, toward you", "Left side up, away from you"],
    F: ["Front face clockwise ↻", "Front face counterclockwise ↺"],
    B: ["Back face: its top moves left", "Back face: its top moves right"],
  };

  function sayMove(text) {
    const face = text[0], how = text.slice(1);
    const words = SAY[face];
    if (!words) return text;
    if (how === "2") return words[0].replace(/ ↻$/, "").replace(/ to the (left|right)$/, "") + " — twice (a half turn, either way)";
    return how === "'" ? words[1] : words[0];
  }

  window.CubePatterns = {
    levelOf: levelOf, patternState: patternState, undoesItself: undoesItself,
    undoMoves: undoMoves, iso: iso, sayMove: sayMove,
  };

  /* ================= The page ================= */

  const $ = function (id) { return document.getElementById(id); };
  const el = {
    filters: $("pt-filters"), made: $("pt-made"), grid: $("pt-grid"),
    player: $("pt-player"), view: $("pt-3d"), netToggle: $("pt-net-toggle"), net: $("pt-net"),
    name: $("pt-name"), pic: $("pt-pic"),
    ready: $("pt-ready"), lead: $("pt-lead"), start: $("pt-start"),
    moving: $("pt-moving"), count: $("pt-count"), move: $("pt-move"), say: $("pt-say"),
    back: $("pt-back"), next: $("pt-next"), play: $("pt-play"),
    done: $("pt-done"), doneTitle: $("pt-done-title"), doneUndo: $("pt-done-undo"),
    madeBtn: $("pt-made-btn"), undoBtn: $("pt-undo"), againBtn: $("pt-again"), closeBtn: $("pt-close"),
    strip: $("pt-strip"),
  };
  if (!el.grid || !C) return;

  const state = {
    filter: "all",
    pattern: null,
    undoing: false,   // walking the pattern back to solved
    start: null,      // the cube before the first move
    moves: [],
    at: 0,
    busy: false,
    playing: false,
    phase: "ready",
  };

  function made() {
    try { return JSON.parse(window.localStorage.getItem(MADE_KEY)) || {}; }
    catch (err) { return {}; }
  }
  function setMade(id, yes) {
    const all = made();
    if (yes) all[id] = true; else delete all[id];
    try { window.localStorage.setItem(MADE_KEY, JSON.stringify(all)); } catch (err) { /* private mode */ }
  }

  /* ---- the cards ---- */

  const ORDERED = PATTERNS.slice().sort(function (a, b) {
    return turnsIn(a.moves).length - turnsIn(b.moves).length;
  });

  function drawFilters() {
    el.filters.innerHTML = "";
    const add = function (id, text) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (state.filter === id ? " is-on" : "");
      b.textContent = text;
      b.setAttribute("aria-pressed", String(state.filter === id));
      b.addEventListener("click", function () { state.filter = id; drawFilters(); drawGrid(); });
      el.filters.appendChild(b);
    };
    add("all", "All " + PATTERNS.length);
    Object.keys(LEVELS).forEach(function (id) {
      const n = PATTERNS.filter(function (p) { return levelOf(p) === id; }).length;
      add(id, LEVELS[id].label + " · " + n);
    });
    add("made", "✓ Made");
  }

  function drawGrid() {
    const done = made();
    const list = ORDERED.filter(function (p) {
      if (state.filter === "all") return true;
      if (state.filter === "made") return done[p.id];
      return levelOf(p) === state.filter;
    });
    el.grid.innerHTML = "";
    if (!list.length) {
      el.grid.innerHTML = '<p class="pt-empty">Nothing here yet. Make a pattern and press “I made it!” to see it here.</p>';
    }
    list.forEach(function (p) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "pt-card" + (done[p.id] ? " is-made" : "") + (state.pattern === p ? " is-open" : "");
      card.innerHTML = iso(patternState(p), { size: 18, label: p.name }) +
        '<span class="pt-card-name">' + p.name + "</span>" +
        '<span class="pt-card-meta">' + turnsIn(p.moves).length + " turns · " + LEVELS[levelOf(p)].label + "</span>" +
        '<span class="pt-card-moves">' + p.moves + "</span>" +
        (done[p.id] ? '<span class="pt-badge" aria-label="Made">✓</span>' : "");
      card.addEventListener("click", function () { open(p); });
      el.grid.appendChild(card);
    });
    const count = PATTERNS.filter(function (p) { return done[p.id]; }).length;
    el.made.textContent = count ? "You have made " + count + " of " + PATTERNS.length + " patterns." : "";
  }

  /* ---- the player ---- */

  let view = null;

  function stateAt(n) {
    return n ? C.run(state.start, state.moves.slice(0, n).join(" ")).state : state.start.slice();
  }

  function paint() {
    const s = stateAt(state.at);
    if (view) view.paint(s);
    if (window.CubeDiagram && !el.net.hidden) {
      el.net.innerHTML = window.CubeDiagram.draw(s, { net: true, size: 16, label: "All six sides, opened out flat" });
    }
  }

  function swing(text, backwards, done) {
    const parts = C.parse(text).moves.map(function (m) {
      return backwards ? { name: m.name, back: !m.back } : m;
    });
    if (!view) { done(); return; }
    let i = 0;
    (function go() {
      if (i >= parts.length) { done(); return; }
      const m = parts[i++];
      view.animate(m, parts.length > 1 ? SWING_MS * 0.7 : SWING_MS, go);
    })();
  }

  function step(dir) {
    if (state.busy) return;
    if (dir > 0 && state.at >= state.moves.length) return;
    if (dir < 0 && state.at <= 0) { stopPlay(); setPhase("ready"); return; }
    const text = state.moves[dir > 0 ? state.at : state.at - 1];
    state.busy = true;
    if (dir < 0) state.at -= 1;
    drawMove(state.at);
    swing(text, dir < 0, function () {
      if (dir > 0) state.at += 1;
      state.busy = false;
      paint();
      if (dir > 0 && state.at >= state.moves.length) { stopPlay(); setPhase("done"); return; }
      drawMove(state.at);
      if (state.playing) window.setTimeout(function () { if (state.playing) step(1); }, 450);
    });
  }

  function drawMove(n) {
    const text = state.moves[n];
    el.move.textContent = text || "";
    el.say.textContent = text ? sayMove(text) : "";
    el.count.textContent = "Turn " + Math.min(n + 1, state.moves.length) + " of " + state.moves.length;
    Array.prototype.forEach.call(el.strip.children, function (chip, i) {
      chip.className = "cp-chip" + (i < n ? " is-done" : i === n ? " is-now" : "");
    });
  }

  function drawStrip() {
    el.strip.innerHTML = "";
    state.moves.forEach(function (m, i) {
      const chip = document.createElement("span");
      chip.className = "cp-chip";
      chip.textContent = m;
      chip.title = (i + 1) + ". " + sayMove(m);
      el.strip.appendChild(chip);
    });
  }

  function togglePlay() {
    if (state.playing) { stopPlay(); return; }
    state.playing = true;
    el.play.textContent = "⏸ Pause";
    step(1);
  }
  function stopPlay() {
    state.playing = false;
    el.play.textContent = "▶ Play it all";
  }

  function setPhase(phase) {
    const p = state.pattern;
    state.phase = phase;
    el.ready.hidden = phase !== "ready";
    el.moving.hidden = phase !== "moving";
    el.done.hidden = phase !== "done";
    if (phase === "ready") {
      state.at = 0;
      drawStrip();
      el.lead.textContent = state.undoing
        ? "Your cube shows " + p.name + ". These " + state.moves.length + " turns take it back to solved."
        : state.moves.length + " turns, starting from a solved cube.";
      el.start.textContent = state.undoing ? "Start undoing ▶" : "Start ▶";
    }
    if (phase === "moving") drawMove(state.at);
    if (phase === "done") {
      Array.prototype.forEach.call(el.strip.children, function (chip) { chip.className = "cp-chip is-done"; });
      if (state.undoing) {
        el.doneTitle.textContent = "Solved again!";
        el.doneUndo.textContent = "Your cube is back to solved, ready for the next pattern.";
        el.undoBtn.hidden = true;
        el.madeBtn.hidden = true;
      } else {
        el.doneTitle.textContent = "🎉 That is " + p.name + "!";
        el.doneUndo.innerHTML = undoesItself(p)
          ? "To undo it, do the same turns again."
          : "To undo it: <strong>" + undoMoves(p) + "</strong>";
        el.undoBtn.hidden = false;
        el.madeBtn.hidden = false;
        drawMadeBtn();
      }
    }
    paint();
  }

  function drawMadeBtn() {
    const yes = Boolean(made()[state.pattern.id]);
    el.madeBtn.textContent = yes ? "✓ Made it" : "I made it!";
    el.madeBtn.classList.toggle("is-on", yes);
    el.madeBtn.setAttribute("aria-pressed", String(yes));
  }

  function load(undoing) {
    const p = state.pattern;
    stopPlay();
    state.undoing = undoing;
    state.start = undoing ? patternState(p) : C.solved();
    state.moves = turnsIn(undoing ? undoMoves(p) : p.moves);
    setPhase("ready");
  }

  function open(p) {
    state.pattern = p;
    el.player.hidden = false;
    el.name.textContent = p.name;
    el.pic.innerHTML = iso(patternState(p), { size: 12, label: "What " + p.name + " looks like" });
    if (!view && window.CFOP3D) {
      view = window.CFOP3D.makeView(el.view);
      if (view) {
        (function loop() { view.tick(); window.requestAnimationFrame(loop); })();
        window.addEventListener("resize", function () { view.resize(); });
      }
    }
    load(false);
    drawGrid();
    el.player.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function close() {
    stopPlay();
    state.pattern = null;
    el.player.hidden = true;
    drawGrid();
  }

  /* ---- wiring ---- */

  el.start.addEventListener("click", function () { setPhase("moving"); });
  el.next.addEventListener("click", function () { stopPlay(); step(1); });
  el.back.addEventListener("click", function () { stopPlay(); step(-1); });
  el.play.addEventListener("click", togglePlay);
  el.undoBtn.addEventListener("click", function () { load(true); setPhase("moving"); });
  el.againBtn.addEventListener("click", function () { load(false); });
  el.closeBtn.addEventListener("click", close);
  el.madeBtn.addEventListener("click", function () {
    const id = state.pattern.id;
    setMade(id, !made()[id]);
    drawMadeBtn();
    drawGrid();
  });
  el.netToggle.addEventListener("click", function () {
    el.net.hidden = !el.net.hidden;
    el.netToggle.setAttribute("aria-expanded", String(!el.net.hidden));
    el.netToggle.textContent = el.net.hidden ? "Show all six sides" : "Hide the six sides";
    paint();
  });

  document.addEventListener("keydown", function (e) {
    if (el.player.hidden || state.phase !== "moving") return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    if (e.key === " " || e.key === "ArrowRight") { e.preventDefault(); stopPlay(); step(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); stopPlay(); step(-1); }
  });

  drawFilters();
  drawGrid();
})();
