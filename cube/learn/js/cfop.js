/**
 * Walking through CFOP.
 *
 * cube.js runs the notation, diagram.js draws it, and the four algorithm files
 * hold the cases. This puts them together: pick a stage, pick a case, and step
 * through the algorithm one move at a time watching the cube change.
 *
 * Every picture on the page is worked out by running the algorithm rather than
 * stored, so nothing on screen can be out of step with the moves beside it.
 */
(function () {
  "use strict";

  const stageEl = document.getElementById("stages");
  if (!stageEl) return;
  const C = window.CubeMath;
  const D = window.CubeDiagram;

  const LEARNT_KEY = "cfop-learnt";
  const MY_WAY_KEY = "cfop-my-way";     // {stage: {caseId: the algorithm chosen}}
  const STAGE_KEY = "cfop-stage";       // the step you were last looking at
  const ALTS = window.CFOP_ALTS || {};

  const STAGES = {
    cross: {
      label: "1 · Cross", short: "Cross",
      blurb: "Four edges around one center, matched to the sides. No algorithms — " +
             "this one is worked out by looking.",
      cases: null,
    },
    f2l: {
      label: "2 · First two layers", short: "F2L",
      blurb: "Pair each corner with its edge and put the two in together. " +
             "Two layers finished at once, which is what makes CFOP quick.",
      cases: function () { return window.F2L; }, rows: 2, mode: "colour",
    },
    oll: {
      label: "3 · Orient the last layer", short: "OLL",
      blurb: "Make the whole top face one color, never mind which piece is where. " +
             "Fifty-seven cases — and it really is fifty-seven, no more.",
      cases: function () { return window.OLL; }, rows: 1, mode: "orient",
    },
    pll: {
      label: "4 · Permute the last layer", short: "PLL",
      blurb: "Slide the top-layer pieces round to where they belong. " +
             "Twenty-one cases, and then the cube is done.",
      cases: function () { return window.PLL; }, rows: 1, mode: "colour",
    },
  };

  const CROSS_TIPS = [
    { title: "Do it on the bottom", text: "Beginners build the cross on top and then turn the " +
      "cube over. Building it on the bottom from the start saves that, and you can see the " +
      "first two layers coming while you do it." },
    { title: "Match the sides, not just the top", text: "An edge is only right when its other " +
      "color matches the middle of the face it is on. A cross that looks finished from above " +
      "but has its sides all over the place is not a cross." },
    { title: "Look for the easy ones first", text: "Some edges drop straight in with one turn. " +
      "Do those, and the awkward ones will have moved while you were not looking." },
    { title: "Eight moves is plenty", text: "Every cross can be done in eight moves or fewer, " +
      "and most in six. If you are using more than that, there is a shorter way you have not seen." },
    { title: "Plan it before you start", text: "You get as long as you like to look before the " +
      "clock starts. Spend it on the cross — it is the only part you can plan the whole of." },
  ];

  const el = {
    stages: stageEl,
    blurb: document.getElementById("stage-blurb"),
    cases: document.getElementById("cases"),
    tips: document.getElementById("tips"),
    player: document.getElementById("player"),
    board: document.getElementById("player-board"),
    caseName: document.getElementById("case-name"),
    algText: document.getElementById("alg-text"),
    setup: document.getElementById("setup-text"),
    note: document.getElementById("case-note"),
    where: document.getElementById("player-where"),
    board3d: document.getElementById("player-3d"),
    speed: document.getElementById("speed"),
    mirrorText: document.getElementById("mirror-text"),
    back: document.getElementById("btn-back"),
    next: document.getElementById("btn-next"),
    play: document.getElementById("btn-play"),
    learnt: document.getElementById("btn-learnt"),
    close: document.getElementById("btn-close"),
    progress: document.getElementById("progress"),
    search: document.getElementById("search"),
    prevCase: document.getElementById("btn-prev-case"),
    nextCase: document.getElementById("btn-next-case"),
    ways: document.getElementById("ways"),
    waysChips: document.getElementById("ways-chips"),
    myWay: document.getElementById("btn-my-way"),
    net: document.getElementById("btn-net"),
    sheetBack: document.getElementById("sheet-back"),
  };

  function savedStage() {
    // A link can open a step directly: index.html?step=oll
    try {
      const asked = new URLSearchParams(window.location.search).get("step");
      if (STAGES[asked]) return asked;
    } catch (err) { /* fine */ }
    try {
      const s = window.localStorage.getItem(STAGE_KEY);
      return STAGES[s] ? s : "f2l";
    } catch (err) { return "f2l"; }
  }

  const state = {
    stage: savedStage(),
    list: [],          // the cases on the wall right now, for Previous / Next
    ways: [],          // the algorithms for the open case: the main one, then the others
    way: 0,
    view3d: null,
    animating: false,
    open: null,        // the case being stepped through
    moves: [],
    at: 0,
    from: null,        // the cube as the case starts
    playing: null,
    only: null,        // {ids, why} when the path narrows the wall to one batch
  };

  // Whoever wants to know when the wall is redrawn -- the guided path listens,
  // so marking a case learnt lights up the right step without a reload.
  const listeners = [];

  /* ---------------- Cases ---------------- */

  function caseId(item) {
    return String(item.id || item.n);
  }

  /** The cube as this case looks, worked out by running the algorithm backwards. */
  function caseState(item) {
    return C.run(C.solved(), C.inverse(item.alg)).state;
  }

  function learnt() {
    try { return JSON.parse(window.localStorage.getItem(LEARNT_KEY)) || {}; }
    catch (err) { return {}; }
  }

  function markLearnt(stage, id, yes) {
    const all = learnt();
    all[stage] = all[stage] || {};
    if (yes) all[stage][id] = true; else delete all[stage][id];
    try { window.localStorage.setItem(LEARNT_KEY, JSON.stringify(all)); } catch (err) { /* fine */ }
  }

  /** Every way to do a case: the one in the case list first, then the others. */
  function waysFor(stage, item) {
    return [item.alg].concat((ALTS[stage] || {})[caseId(item)] || []);
  }

  function myWays() {
    try { return JSON.parse(window.localStorage.getItem(MY_WAY_KEY)) || {}; }
    catch (err) { return {}; }
  }

  function setMyWay(stage, id, alg) {
    const all = myWays();
    all[stage] = all[stage] || {};
    if (alg) all[stage][id] = alg; else delete all[stage][id];
    try { window.localStorage.setItem(MY_WAY_KEY, JSON.stringify(all)); } catch (err) { /* fine */ }
  }

  /* ---------------- Drawing ---------------- */

  function drawStages() {
    el.stages.innerHTML = "";
    Object.keys(STAGES).forEach(function (id) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip" + (state.stage === id ? " is-on" : "");
      // The long name on a wide screen, the short one on a phone.
      button.innerHTML = '<span class="chip-long">' + STAGES[id].label + "</span>" +
        '<span class="chip-short" aria-hidden="true">' + STAGES[id].label.split(" · ")[0] + " · " +
        STAGES[id].short + "</span>";
      button.setAttribute("aria-pressed", String(state.stage === id));
      button.addEventListener("click", function () {
        state.stage = id;
        try { window.localStorage.setItem(STAGE_KEY, id); } catch (err) { /* fine */ }
        state.only = null;     // picking a stage yourself means the whole wall
        closeCase();
        drawStages();
        drawStage();
      });
      el.stages.appendChild(button);
    });
  }

  function drawStage() {
    const stage = STAGES[state.stage];
    el.blurb.textContent = stage.blurb;
    el.cases.innerHTML = "";
    el.tips.innerHTML = "";
    if (el.search) el.search.hidden = !stage.cases;

    if (!stage.cases) {
      CROSS_TIPS.forEach(function (tip) {
        const box = document.createElement("div");
        box.className = "tip";
        const head = document.createElement("h3");
        head.textContent = tip.title;
        const body = document.createElement("p");
        body.textContent = tip.text;
        box.appendChild(head);
        box.appendChild(body);
        el.tips.appendChild(box);
      });
      drawProgress();
      return;
    }

    const done = learnt()[state.stage] || {};
    const mine = myWays()[state.stage] || {};
    const hunt = (el.search && el.search.value || "").trim().toLowerCase();
    state.list = [];
    let lastGroup = null;
    const only = state.only && state.only.stage === state.stage ? state.only : null;
    drawOnlyBanner(only, stage);
    stage.cases().forEach(function (item) {
      const id = caseId(item);
      const label = (item.n ? item.n + ". " : "") + (item.name || item.id);
      if (only && only.ids.indexOf(id) === -1) return;
      const ways = waysFor(state.stage, item);
      if (hunt && label.toLowerCase().indexOf(hunt) === -1 &&
          !ways.some(function (w) { return w.toLowerCase().indexOf(hunt) !== -1; })) return;
      state.list.push(item);

      // A heading wherever the group changes, so the wall reads in sections.
      if (item.group && item.group !== lastGroup) {
        const head = document.createElement("h3");
        head.className = "case-group";
        head.textContent = item.group;
        el.cases.appendChild(head);
      }
      lastGroup = item.group || null;

      const card = document.createElement("button");
      card.type = "button";
      card.className = "case" + (done[id] ? " is-learnt" : "");
      card.innerHTML = D.draw(caseState(item), {
        mode: stage.mode, rows: stage.rows, size: 16,
        label: label + ". Set up with " + C.setupFor(item.alg),
      }) + '<span class="case-label">' + label + "</span>" +
        (ways.length > 1
          ? '<span class="case-ways">' + (mine[id] ? "★ " : "") + ways.length + " ways</span>"
          : "");
      card.addEventListener("click", function () { openCase(item); });
      el.cases.appendChild(card);
    });
    drawProgress();
    listeners.forEach(function (fn) { try { fn(); } catch (err) { /* a listener's problem */ } });
  }

  /**
   * When the path has narrowed the wall to one batch, say so above it, and
   * give the way back -- a kid who cannot see the other 37 cases needs to
   * know they exist and that this is on purpose.
   */
  function drawOnlyBanner(only, stage) {
    const holder = document.getElementById("only-banner");
    if (!holder) return;
    holder.innerHTML = "";
    holder.hidden = !only;
    if (!only) return;
    const total = stage.cases().length;
    const words = document.createElement("span");
    words.textContent = "Showing " + only.ids.length + " of " + total +
      (only.why ? " — " + only.why : "");
    const all = document.createElement("button");
    all.type = "button";
    all.className = "btn btn-secondary btn-small";
    all.textContent = "Show all " + total;
    all.addEventListener("click", clearOnly);
    holder.appendChild(words);
    holder.appendChild(all);
  }

  /** Narrow the wall to one batch of cases -- how the path hands over. */
  function showOnly(stageId, ids, why) {
    if (!STAGES[stageId]) return;
    state.stage = stageId;
    state.only = { stage: stageId, ids: ids.map(String), why: why || "" };
    closeCase();
    drawStages();
    drawStage();
    const wall = document.getElementById("cases-title");
    try { if (wall) wall.parentNode.scrollIntoView({ block: "start", behavior: "smooth" }); }
    catch (err) { /* fine */ }
  }

  function clearOnly() {
    state.only = null;
    drawStage();
  }

  function drawProgress() {
    if (!el.progress) return;
    const stage = STAGES[state.stage];
    if (!stage.cases) { el.progress.textContent = ""; return; }
    const all = stage.cases();
    const done = learnt()[state.stage] || {};
    const count = all.filter(function (item) { return done[caseId(item)]; }).length;
    el.progress.textContent = count + " of " + all.length + " marked as learned";
  }

  /* ---------------- Stepping through ---------------- */

  /**
   * Put any sequence of moves on the turning cube, from any starting state.
   * A case is the usual thing to show, but the first lesson wants to show the
   * set-up moves being made FROM a solved cube -- so the pair is seen coming
   * out of its slot, which is how "a pair" stops being a word and becomes a
   * thing -- and that is not a case, it is the road to one.
   */
  function openSequence(opts) {
    stopPlaying();
    state.open = opts.item || null;
    state.from = opts.from;
    state.moves = C.parse(opts.alg).moves || [];
    state.at = 0;
    const wasHidden = el.player.hidden;
    el.player.hidden = false;
    document.body.classList.add("cf-sheet-open");
    if (el.ways) el.ways.hidden = !opts.item || state.ways.length < 2;
    if (el.myWay) el.myWay.hidden = !opts.item || state.ways.length < 2;
    if (el.prevCase) el.prevCase.hidden = !opts.item;
    if (el.nextCase) el.nextCase.hidden = !opts.item;
    el.caseName.textContent = opts.name || "";
    el.algText.textContent = C.tidy(opts.alg);
    el.setup.textContent = opts.setup || "";
    if (el.setup.parentNode) el.setup.parentNode.hidden = !opts.setup;
    el.note.textContent = opts.note || "";
    if (el.mirrorText) {
      el.mirrorText.textContent = C.mirror(opts.alg);
      el.mirrorText.parentNode.hidden = !opts.item;
    }
    if (el.learnt) el.learnt.hidden = !opts.item;
    wake3d();
    if (opts.item) {
      const done = learnt()[state.stage] || {};
      setLearntButton(Boolean(done[caseId(opts.item)]));
    }
    if (state.view3d && wasHidden) state.view3d.resize();
    drawPlayer();
    if (wasHidden && el.close) { try { el.close.focus({ preventScroll: true }); } catch (err) { /* fine */ } }
  }

  /** Opens a case, on the way you starred for it if you have one. */
  function openCase(item, way) {
    state.ways = waysFor(state.stage, item);
    const mine = (myWays()[state.stage] || {})[caseId(item)];
    state.way = typeof way === "number" ? way : Math.max(0, state.ways.indexOf(mine));
    openSequence({
      item: item,
      from: caseState(item),
      alg: state.ways[state.way],
      name: (item.n ? item.n + ". " : "") + (item.name || item.id),
      setup: C.setupFor(item.alg),
      note: item.note || (item.group ? item.group : ""),
    });
    drawWays();
  }

  function drawWays() {
    if (!el.waysChips || !state.open) return;
    const mine = (myWays()[state.stage] || {})[caseId(state.open)];
    el.waysChips.innerHTML = "";
    state.ways.forEach(function (alg, i) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (i === state.way ? " is-on" : "");
      b.textContent = (alg === mine ? "★ " : "") + "Way " + (i + 1);
      b.title = C.tidy(alg);
      b.setAttribute("aria-pressed", String(i === state.way));
      b.addEventListener("click", function () { openCase(state.open, i); });
      el.waysChips.appendChild(b);
    });
    if (el.myWay) {
      const yes = state.ways[state.way] === mine;
      el.myWay.textContent = yes ? "★ My way" : "☆ Make this my way";
      el.myWay.classList.toggle("is-on", yes);
      el.myWay.setAttribute("aria-pressed", String(yes));
    }
  }

  /** The case before or after this one on the wall, as it is filtered now. */
  function stepCase(by) {
    if (!state.open || !state.list.length) return;
    const at = state.list.indexOf(state.open);
    const next = state.list[(at + by + state.list.length) % state.list.length];
    if (next) openCase(next);
  }

  function closeCase() {
    stopPlaying();
    const was = state.open;
    state.open = null;
    if (el.player.hidden) return;
    el.player.hidden = true;
    document.body.classList.remove("cf-sheet-open");
    // Back to the card you came from, so the place on the wall is never lost.
    if (was) {
      const i = state.list.indexOf(was);
      const card = i === -1 ? null : el.cases.querySelectorAll(".case")[i];
      if (card) { try { card.focus({ preventScroll: true }); } catch (err) { /* fine */ } }
    }
  }

  /* ---------------- The turning cube ---------------- */

  /** How long one swing takes, from the speed slider. Slow is for learning. */
  function swingMs() {
    const setting = el.speed ? Number(el.speed.value) : 3;
    return [1400, 950, 650, 420, 240][Math.max(0, Math.min(4, setting - 1))] || 650;
  }

  function still() {
    try {
      return Boolean(window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (err) { return false; }
  }

  function wake3d() {
    if (!window.CFOP3D || !el.board3d) return;
    if (!state.view3d) {
      state.view3d = window.CFOP3D.makeView(el.board3d);
      if (state.view3d) {
        const loop = function () {
          state.view3d.tick();
          window.requestAnimationFrame(loop);
        };
        window.requestAnimationFrame(loop);
        window.addEventListener("resize", function () { state.view3d.resize(); });
      }
    }
    if (state.view3d) state.view3d.paint(nowState());
  }

  /**
   * One step, swung on the cube rather than snapped -- forwards plays the
   * move, backwards plays its undoing, and the books are only touched when
   * the swing lands, so the picture and the count always agree.
   */
  function stepAnimated(by, done) {
    if (state.animating) return false;
    const forwards = by > 0;
    const at = forwards ? state.at : state.at - 1;
    if (at < 0 || at >= state.moves.length) { if (done) done(); return false; }
    const move = state.moves[at];
    const played = forwards ? move : { name: move.name, back: !move.back };

    if (!state.view3d || still()) {
      state.at += by;
      drawPlayer();
      if (state.view3d) state.view3d.paint(nowState());
      if (done) done();
      return true;
    }

    state.animating = true;
    state.view3d.animate(played, swingMs(), function () {
      state.animating = false;
      state.at += by;
      drawPlayer();
      state.view3d.paint(nowState());
      if (done) done();
    });
    // The highlight moves as the swing begins, so you watch the move you read.
    if (forwards) {
      state.at += by;
      drawPlayer();
      state.at -= by;
    }
    return true;
  }

  /** The cube after however many moves have been stepped through. */
  function nowState() {
    let here = state.from;
    for (let i = 0; i < state.at; i++) here = C.step(here, state.moves[i]);
    return here;
  }

  function drawPlayer() {
    const stage = STAGES[state.stage];
    if (!el.board.hidden) el.board.innerHTML = D.draw(nowState(), {
      mode: "colour", net: true, size: 30,
      label: "The whole cube unfolded, after " + state.at + " of " + state.moves.length + " moves",
    });
    void stage;
    el.where.textContent = state.at + " / " + state.moves.length;
    el.back.disabled = state.at === 0;
    el.next.disabled = state.at >= state.moves.length;

    // Show the algorithm with the move you are on picked out.
    el.algText.innerHTML = "";
    state.moves.forEach(function (move, i) {
      const bit = document.createElement("span");
      bit.className = "move" + (i === state.at - 1 ? " is-now" : "") +
        (i < state.at ? " is-done" : "");
      bit.textContent = move.name + (move.back ? "'" : "");
      el.algText.appendChild(bit);
    });
  }

  function move(by) {
    state.at = Math.max(0, Math.min(state.moves.length, state.at + by));
    drawPlayer();
  }

  function stopPlaying() {
    if (typeof state.playing === "number") window.clearTimeout(state.playing);
    state.playing = null;
    if (el.play) el.play.textContent = "▶ Play";
  }

  /**
   * Plays the algorithm through, each move swinging at the chosen speed and
   * booking the next when it lands -- so slowing the slider mid-play slows
   * the very next turn, which is what a learner following along wants.
   */
  function play() {
    if (state.playing) { stopPlaying(); return; }
    if (state.at >= state.moves.length) {
      state.at = 0;
      drawPlayer();
      if (state.view3d) state.view3d.paint(nowState());
    }
    el.play.textContent = "⏸ Pause";
    state.playing = true;
    const breath = function () { return Math.round(swingMs() * 0.3); };
    const next = function () {
      if (!state.playing || state.at >= state.moves.length) { stopPlaying(); return; }
      stepAnimated(1, function () {
        if (!state.playing) return;
        if (state.at >= state.moves.length) { stopPlaying(); return; }
        state.playing = window.setTimeout(next, breath()) || true;
      });
    };
    next();
  }

  function setLearntButton(yes) {
    if (!el.learnt) return;
    el.learnt.textContent = yes ? "✓ Learned" : "Mark as learned";
    el.learnt.classList.toggle("is-on", yes);
    el.learnt.setAttribute("aria-pressed", String(yes));
  }

  /* ---------------- Wiring ---------------- */

  if (el.back) el.back.addEventListener("click", function () { stopPlaying(); stepAnimated(-1); });
  if (el.next) el.next.addEventListener("click", function () { stopPlaying(); stepAnimated(1); });
  if (el.play) el.play.addEventListener("click", play);
  if (el.close) el.close.addEventListener("click", closeCase);
  if (el.learnt) el.learnt.addEventListener("click", function () {
    if (!state.open) return;
    const id = caseId(state.open);
    const was = Boolean((learnt()[state.stage] || {})[id]);
    markLearnt(state.stage, id, !was);
    setLearntButton(!was);
    drawStage();
  });
  if (el.search) el.search.addEventListener("input", drawStage);
  if (el.prevCase) el.prevCase.addEventListener("click", function () { stepCase(-1); });
  if (el.nextCase) el.nextCase.addEventListener("click", function () { stepCase(1); });
  if (el.sheetBack) el.sheetBack.addEventListener("click", closeCase);
  if (el.myWay) el.myWay.addEventListener("click", function () {
    if (!state.open) return;
    const id = caseId(state.open);
    const now = state.ways[state.way];
    const mine = (myWays()[state.stage] || {})[id];
    setMyWay(state.stage, id, mine === now ? null : now);
    drawWays();
    drawStage();
  });
  if (el.net) el.net.addEventListener("click", function () {
    el.board.hidden = !el.board.hidden;
    el.net.setAttribute("aria-expanded", String(!el.board.hidden));
    el.net.textContent = el.board.hidden ? "Show all six sides" : "Hide the six sides";
    drawPlayer();
  });

  window.addEventListener("keydown", function (event) {
    if (event.target && event.target.tagName === "INPUT") return;
    if (!state.open) return;
    if (event.key === "ArrowRight") { stopPlaying(); stepAnimated(1); event.preventDefault(); }
    if (event.key === "ArrowLeft") { stopPlaying(); stepAnimated(-1); event.preventDefault(); }
    if (event.key === "Escape") { closeCase(); event.preventDefault(); }
    if (event.key === "PageDown" || event.key === "]") { stepCase(1); event.preventDefault(); }
    if (event.key === "PageUp" || event.key === "[") { stepCase(-1); event.preventDefault(); }
  });

  drawStages();
  drawStage();

  // From the Cube page's "Start Learn CFOP": open the path and go to it.
  try {
    if (new URLSearchParams(window.location.search).get("start")) {
      const box = document.getElementById("path-box");
      if (box) {
        box.open = true;
        window.setTimeout(function () { box.scrollIntoView({ block: "start" }); }, 50);
      }
    }
  } catch (err) { /* fine */ }

  window.CFOPApp = {
    state: state, STAGES: STAGES, C: C, D: D,
    caseState: caseState, openCase: openCase, closeCase: closeCase,
    move: move, play: play, nowState: nowState, drawStage: drawStage,
    stepAnimated: stepAnimated, swingMs: swingMs,
    caseId: caseId, learnt: learnt, markLearnt: markLearnt,
    showOnly: showOnly, clearOnly: clearOnly, openSequence: openSequence,
    waysFor: waysFor, myWays: myWays, stepCase: stepCase,
    onChange: function (fn) { listeners.push(fn); },
  };
})();
