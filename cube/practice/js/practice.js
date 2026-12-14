/**
 * CFOP Practice -- a scramble that lands on the step you want to practice.
 *
 * Pick a step (the whole solve, the first two layers, OLL or PLL) and, for
 * the last two, a case or "any". The page builds a cube that is exactly at
 * that step, then asks the fewest-moves solver how to get from there back to
 * solved. Turned around, that answer is a scramble: about twenty ordinary
 * face turns that take a solved cube to the chosen position -- the kind of
 * scramble a competition hands you, not the case's algorithm run backwards
 * (which would give the answer away).
 *
 * The scramble is then walked through one turn at a time on a cube that
 * turns, with each move said in plain words, so it can be copied onto a real
 * cube without a slip. Then the timer, and the answer if you want it.
 *
 *   How the target is built (yellow on top, green in front):
 *     PLL   top turn, a PLL backwards, top turn
 *     OLL   a random PLL backwards, then an OLL backwards, with top turns
 *     F2L   a random last layer, then each of the four slots knocked out by
 *           an F2L case run backwards -- the cross is never touched
 *     whole a random cube, every position equally likely
 *
 * Every scramble is checked before it is shown: run on a solved cube it must
 * land exactly on the target. The arithmetic is on window.CFOPPractice so it
 * can be checked headless.
 */
(function () {
  "use strict";

  const C = window.CubeMath;
  const STAGES = {
    whole: { label: "Whole solve", step: "a full scramble", short: "the whole solve" },
    f2l: { label: "F2L", step: "the first two layers", short: "F2L" },
    oll: { label: "OLL", step: "OLL", short: "OLL" },
    pll: { label: "PLL", step: "PLL", short: "PLL" },
  };
  const TOPS = ["", "U", "U2", "U'"];

  /* ---------------- Building a target ---------------- */

  function pick(list, rnd) { return list[Math.floor(rnd() * list.length)]; }

  /** Runs each piece in order on `state`; empty pieces are skipped. */
  function apply(state, pieces) {
    return pieces.reduce(function (s, text) { return text ? C.run(s, text).state : s; }, state);
  }

  /** A last layer: any permutation, then `oll` (or any orientation) on top. */
  function lastLayer(state, rnd, oll, pll) {
    const p = pll || pick(window.PLL, rnd);
    let s = apply(state, [pick(TOPS, rnd), C.inverse(p.alg), pick(TOPS, rnd)]);
    if (oll !== false) {
      const o = oll || pick(window.OLL, rnd);
      s = apply(s, [C.inverse(o.alg), pick(TOPS, rnd)]);
    }
    return s;
  }

  /**
   * The cube exactly at the start of a step. `caseItem` is an OLL or PLL entry,
   * or null for any. Returns sticker letters in the CubeMath order.
   */
  function target(stage, caseItem, rnd) {
    rnd = rnd || Math.random;
    const solved = C.solved();
    if (stage === "pll") {
      const p = caseItem || pick(window.PLL, rnd);
      return apply(solved, [pick(TOPS, rnd), C.inverse(p.alg), pick(TOPS, rnd)]);
    }
    if (stage === "oll") return lastLayer(solved, rnd, caseItem || null, null);
    if (stage === "f2l") {
      let s = lastLayer(solved, rnd, null, null);
      // Each slot in turn brought to the front right, knocked out, put back.
      ["", "y", "y2", "y'"].forEach(function (turn) {
        const back = turn ? C.inverse(turn) : "";
        s = apply(s, [turn, C.inverse(pick(window.F2L, rnd).alg), pick(TOPS, rnd), back]);
      });
      return s;
    }
    return null;                                     // "whole": a random cube, from the solver library
  }

  /** Is the cube really at the start of that step -- not past it by luck? */
  function isAt(stage, state) {
    const S = window.CFOPSolver;
    const s = forSolver(state);
    if (stage === "pll") return S.topOriented(s) && !C.isSolved(s);
    if (stage === "oll") return S.firstTwoDone(s) && !S.topOriented(s);
    if (stage === "f2l") return S.crossDone(s) && !S.firstTwoDone(s);
    return !S.crossDone(s);
  }

  /**
   * The CFOP solver was written for the Cube Helper, whose letter U is white:
   * it wants the U-lettered centre underneath. Here U is yellow, on top, so
   * the two letters are swapped before asking -- same cube, same places, just
   * named the way the solver expects. It then solves with white down and
   * yellow up, exactly as you are holding it.
   */
  function forSolver(state) {
    return state.map(function (x) { return x === "U" ? "D" : x === "D" ? "U" : x; });
  }

  /** The answer, stage by stage, for a cube held yellow up, green in front. */
  function answer(state) {
    const out = window.CFOPSolver.solve(forSolver(state));
    if (!out) return null;
    return out.stages.filter(function (st) { return st.moves.length; }).map(function (st) {
      return { id: st.id, label: st.label, moves: C.tidy(st.moves.join(" ")) };
    });
  }

  /** The cube as it stands when only the last step (PLL) is left. */
  function beforePLL(state, steps) {
    let s = state.slice();
    steps.forEach(function (st) { if (st.id !== "pll") s = C.run(s, st.moves).state; });
    return s;
  }

  /** A solver's answer from `state` to solved, turned round into a scramble. */
  function scrambleFrom(solution) {
    return C.tidy(C.inverse(solution)).split(" ").filter(Boolean);
  }

  /** Does this scramble, done on a solved cube, land exactly on `state`? */
  function landsOn(moves, state) {
    const end = C.run(C.solved(), moves.join(" "));
    return !end.error && end.state.join("") === state.join("");
  }

  /* ---------------- PLL in two looks ---------------- */

  /*
   * Corners first, then edges: six algorithms instead of twenty-one. Each
   * rule below was checked on the cube model against every PLL from every
   * angle (336 starts) and always finishes the cube.
   *
   *   Headlights -- the two corner stickers on one side the same color.
   *     on one side      turn the top so they are on your LEFT, then T
   *     on no side       the corners swap across a diagonal: Y, from anywhere
   *     on every side    the corners are already right
   *   Edges, judged against each side's corners:
   *     one side complete, held at the back: front edge belongs right -> Ua,
   *       belongs left -> Ub
   *     no side complete, every edge belongs opposite -> H
   *     no side complete, edges swap with a neighbor -> Z
   */
  const SIDE_STICKERS = { F: [18, 19, 20], R: [9, 10, 11], B: [45, 46, 47], L: [36, 37, 38] };
  const SIDE_NAME = { F: "front", R: "right", B: "back", L: "left" };

  function headlightSides(s) {
    return Object.keys(SIDE_STICKERS).filter(function (k) {
      const a = SIDE_STICKERS[k];
      return s[a[0]] === s[a[2]];
    });
  }

  function pllAlg(id) { return window.PLL.filter(function (p) { return p.id === id; })[0].alg; }
  function runOn(s, text) { return text ? C.run(s, text).state : s; }
  function solvedUpToTop(s) { return TOPS.some(function (t) { return C.isSolved(runOn(s, t)); }); }
  function topToSolve(s) { return TOPS.filter(function (t) { return C.isSolved(runOn(s, t)); })[0]; }

  const EDGE_WHY = {
    Ua: "One side is complete — hold it at the back. The front edge belongs on the right: that is Ua.",
    Ub: "One side is complete — hold it at the back. The front edge belongs on the left: that is Ub.",
    H: "No side is complete, and every edge belongs on the opposite side: that is H.",
    Z: "No side is complete, and the edges swap with a neighbor: that is Z.",
  };

  /**
   * The last layer in two looks, for a cube with the first two layers and the
   * top color done. Returns [corners, edges], each { why, moves }, or null.
   */
  function twoLook(state) {
    let s = state.slice();
    const steps = [];
    const lights = headlightSides(s);
    if (lights.length === 4) {
      steps.push({ title: "Corners", why: "Headlights on every side — the corners are already right.", moves: "" });
    } else if (lights.length) {
      let turn = "";
      for (let k = 0; k < 4 && headlightSides(runOn(s, turn)).indexOf("L") === -1; k++) turn = TOPS[k + 1];
      s = runOn(runOn(s, turn), pllAlg("T"));
      steps.push({ title: "Corners", moves: (turn ? turn + "  then  " : "") + pllAlg("T"),
        why: "Headlights (two matching corners) on the " + SIDE_NAME[lights[0]] + " side" +
             (turn ? " — turn the top so they are on your left" : ", already on your left") + ", then T." });
    } else {
      s = runOn(s, pllAlg("Y"));
      steps.push({ title: "Corners", moves: pllAlg("Y"),
        why: "No two corners match on any side — the corners swap across a diagonal. Do Y, holding it any way round." });
    }
    if (headlightSides(s).length !== 4) return null;

    if (solvedUpToTop(s)) {
      const t = topToSolve(s);
      steps.push({ title: "Edges", why: "The edges are already right" + (t ? " — just turn the top." : "."), moves: t || "" });
      return steps;
    }
    for (let x = 0; x < 4; x++) {
      const ids = ["Ua", "Ub", "H", "Z"];
      for (let i = 0; i < ids.length; i++) {
        const after = runOn(runOn(s, TOPS[x]), pllAlg(ids[i]));
        const y = topToSolve(after);
        if (y === undefined) continue;
        steps.push({ title: "Edges", why: EDGE_WHY[ids[i]],
          moves: (TOPS[x] ? TOPS[x] + "  then  " : "") + pllAlg(ids[i]) + (y ? "  then  " + y : "") });
        return steps;
      }
    }
    return null;
  }

  /* ---------------- Saying a move ---------------- */

  /*
   * Each checked on the cube model: U moves the front of the top layer to the
   * left, R lifts the front of the right side up, L brings the front of the
   * left side down, D moves the front of the bottom layer to the right, and B
   * moves the top of the back to the left (as you look from the front).
   */
  const SAY = {
    U: ["Top layer to the left", "Top layer to the right"],
    D: ["Bottom layer to the right", "Bottom layer to the left"],
    R: ["Right side up, away from you", "Right side down, toward you"],
    L: ["Left side down, toward you", "Left side up, away from you"],
    F: ["Front face clockwise ↻", "Front face counterclockwise ↺"],
    B: ["Back face: its top moves left", "Back face: its top moves right"],
  };

  function sayMove(text) {
    const face = text[0], how = text.slice(1);
    const words = SAY[face];
    if (!words) return text;
    if (how === "2") return words[0].replace(/ ↻$/, "") + " — twice (a half turn, either way)";
    return how === "'" ? words[1] : words[0];
  }

  window.CFOPPractice = {
    STAGES: STAGES, target: target, isAt: isAt, forSolver: forSolver, answer: answer,
    twoLook: twoLook, headlightSides: headlightSides, beforePLL: beforePLL,
    scrambleFrom: scrambleFrom, landsOn: landsOn, sayMove: sayMove,
  };

  /* ================= The page ================= */

  if (typeof document === "undefined" || !document.getElementById("cp-stage")) return;
  const $ = function (id) { return document.getElementById(id); };
  const Cube = window.Cube;
  const LEARNT_KEY = "cfop-learnt";                  // shared with Learn CFOP
  const TIMES_KEY = "cfop-practice-times";
  const SWING_MS = 320;

  const el = {
    stages: $("cp-stage"), caseRow: $("cp-case-row"), caseSel: $("cp-case"), newBtn: $("cp-new"),
    status: $("cp-status"), view: $("cp-3d"), net: $("cp-net"), netToggle: $("cp-net-toggle"),
    ready: $("cp-ready"), moving: $("cp-moving"), done: $("cp-done"),
    start: $("cp-start"), move: $("cp-move"), say: $("cp-say"), count: $("cp-count"),
    back: $("cp-back"), next: $("cp-next"), strip: $("cp-strip"),
    doneStep: $("cp-done-step"), clock: $("cp-clock"), timerBtn: $("cp-timer"),
    again: $("cp-again"), next2: $("cp-next-scramble"), showAnswer: $("cp-show-answer"),
    answer: $("cp-answer"), times: $("cp-times"), lead: $("cp-lead"), rules: $("cp-rules"),
  };

  const state = {
    // A link can pick the step: index.html?stage=oll
    stage: (function () {
      try {
        const asked = new URLSearchParams(window.location.search).get("stage");
        if (STAGES[asked]) return asked;
      } catch (err) { /* fine */ }
      return "pll";
    })(),
    caseId: "any", moves: [], at: 0, target: null, busy: false,
    phase: "ready", timer: null, startedAt: 0, lastMs: null,
  };

  /* ---- the solver, in a worker where the browser allows ---- */

  let solverReady = false, useWorker = false;

  function runSolver(facelets, done) {
    if (useWorker) {
      try { Cube.fromString(facelets).asyncSolve(done); } catch (err) { done(null); }
      return;
    }
    window.setTimeout(function () {
      try { done(Cube.fromString(facelets).solve()); } catch (err) { done(null); }
    }, 20);
  }

  function solverUp() {
    solverReady = true;
    el.newBtn.disabled = false;
    newScramble();
  }

  function startSolver() {
    el.newBtn.disabled = true;
    setStatus("Getting scrambles ready…");
    let settled = false;
    function here() {
      if (settled) return;
      settled = true;
      window.setTimeout(function () {
        try { Cube.initSolver(); solverUp(); } catch (err) { setStatus("The scrambler did not start. Please refresh the page."); }
      }, 30);
    }
    if (!Cube || !Cube.asyncOK || typeof Cube.asyncInit !== "function") { here(); return; }
    try {
      Cube.asyncInit("../../vendor/cubejs/worker.js", function () {
        if (settled) return;
        settled = true;
        useWorker = true;
        solverUp();
      });
      if (Cube._worker) Cube._worker.addEventListener("error", here);
    } catch (err) { here(); return; }
    window.setTimeout(here, 20000);
  }

  function setStatus(text) {
    el.status.textContent = text || "";
    el.status.hidden = !text;
  }

  /* ---- cases ---- */

  function learnt(stage) {
    try { return (JSON.parse(window.localStorage.getItem(LEARNT_KEY)) || {})[stage] || {}; }
    catch (err) { return {}; }
  }

  function casesFor(stage) {
    return stage === "pll" ? window.PLL : stage === "oll" ? window.OLL : [];
  }
  function idOf(item) { return String(item.id || item.n); }
  function nameOf(item) { return item.id ? item.name : item.n + ". " + item.name; }

  function chosenCase(rnd) {
    const list = casesFor(state.stage);
    if (!list.length || state.caseId === "any") return null;
    if (state.caseId === "learnt") {
      const mine = learnt(state.stage);
      const pool = list.filter(function (c) { return mine[idOf(c)]; });
      return pool.length ? pick(pool, rnd) : null;
    }
    return list.filter(function (c) { return idOf(c) === state.caseId; })[0] || null;
  }

  function drawCaseSelect() {
    const list = casesFor(state.stage);
    el.caseRow.hidden = !list.length;
    if (!list.length) return;
    const mine = learnt(state.stage);
    const count = list.filter(function (c) { return mine[idOf(c)]; }).length;
    el.caseSel.innerHTML = "";
    const add = function (value, text, disabled) {
      const o = document.createElement("option");
      o.value = value; o.textContent = text; o.disabled = !!disabled;
      el.caseSel.appendChild(o);
    };
    add("any", "Any " + STAGES[state.stage].short + " case");
    add("learnt", count ? "Any I have marked as learned (" + count + ")" : "Any I have marked as learned (none yet)", !count);
    list.forEach(function (c) { add(idOf(c), nameOf(c)); });
    if (state.caseId === "learnt" && !count) state.caseId = "any";
    el.caseSel.value = state.caseId;
  }

  function drawStages() {
    el.stages.innerHTML = "";
    Object.keys(STAGES).forEach(function (id) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (id === state.stage ? " is-on" : "");
      b.setAttribute("aria-pressed", String(id === state.stage));
      b.textContent = STAGES[id].label;
      b.addEventListener("click", function () {
        if (state.stage === id) return;
        state.stage = id;
        state.caseId = "any";
        drawStages();
        drawCaseSelect();
        newScramble();
      });
      el.stages.appendChild(b);
    });
  }

  /* ---- making a scramble ---- */

  function newScramble() {
    if (!solverReady) return;
    stopTimer(true);
    let goal = null;
    if (state.stage === "whole") {
      goal = Cube.random().asString().split("");
    } else {
      for (let tries = 0; tries < 20; tries++) {
        goal = target(state.stage, chosenCase(Math.random), Math.random);
        if (isAt(state.stage, goal)) break;
      }
    }
    setStatus("Making a scramble…");
    el.newBtn.disabled = true;
    runSolver(goal.join(""), function (solution) {
      el.newBtn.disabled = false;
      setStatus("");
      const moves = solution ? scrambleFrom(solution) : [];
      if (!moves.length || !landsOn(moves, goal)) {
        setStatus("That scramble did not check out. Try New scramble.");
        return;
      }
      state.target = goal;
      state.moves = moves;
      state.busy = false;
      setPhase("ready");
    });
  }

  /* ---- walking through it ---- */

  let view = null;

  function stateAt(n) {
    return n ? C.run(C.solved(), state.moves.slice(0, n).join(" ")).state : C.solved();
  }

  function paint() {
    const s = stateAt(state.at);
    if (view) view.paint(s);
    if (window.CubeDiagram && !el.net.hidden) {
      el.net.innerHTML = window.CubeDiagram.draw(s, { net: true, size: 16, label: "All six sides, opened out flat" });
    }
  }

  /** Plays one written move ("R2" is two quarter swings) then calls back. */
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
    if (dir < 0 && state.at <= 0) { setPhase("ready"); return; }
    const text = state.moves[dir > 0 ? state.at : state.at - 1];
    state.busy = true;
    if (dir < 0) state.at -= 1;
    drawMove(dir > 0 ? state.at : state.at);
    swing(text, dir < 0, function () {
      if (dir > 0) state.at += 1;
      state.busy = false;
      paint();
      if (dir > 0 && state.at >= state.moves.length) setPhase("done");
      else drawMove(state.at);
    });
  }

  /** Shows move `n` (the next one to do) as the big instruction. */
  function drawMove(n) {
    const text = state.moves[n];
    el.move.textContent = text || "";
    el.say.textContent = text ? sayMove(text) : "";
    el.count.textContent = "Move " + Math.min(n + 1, state.moves.length) + " of " + state.moves.length;
    el.back.disabled = false;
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

  function setPhase(phase) {
    state.phase = phase;
    el.ready.hidden = phase !== "ready";
    el.moving.hidden = phase !== "moving";
    el.done.hidden = phase !== "done";
    el.answer.hidden = true;
    el.answer.innerHTML = "";
    if (phase === "ready") {
      state.at = 0;
      drawStrip();
      el.start.disabled = !state.moves.length;
      el.lead.textContent = state.moves.length ? state.moves.length + " moves to " + STAGES[state.stage].step + "." : "";
    }
    if (phase === "moving") drawMove(state.at);
    if (phase === "done") {
      el.rules.open = state.stage === "pll";
      el.doneStep.textContent = state.stage === "whole"
        ? "That is the scramble. Now solve the whole cube."
        : "That is the scramble. Your cube is now at " + STAGES[state.stage].step + " — solve it from here.";
      el.clock.textContent = "0.00";
      drawTimes();
    }
    paint();
  }

  /* ---- the timer ---- */

  function fmt(ms) {
    const s = ms / 1000;
    if (s < 60) return s.toFixed(2);
    const m = Math.floor(s / 60);
    return m + ":" + (s - m * 60).toFixed(2).padStart(5, "0");
  }

  function times() {
    try { return (JSON.parse(window.localStorage.getItem(TIMES_KEY)) || {})[state.stage] || []; }
    catch (err) { return []; }
  }

  function saveTime(ms) {
    let all = {};
    try { all = JSON.parse(window.localStorage.getItem(TIMES_KEY)) || {}; } catch (err) { all = {}; }
    const list = (all[state.stage] || []).concat([ms]).slice(-12);
    all[state.stage] = list;
    try { window.localStorage.setItem(TIMES_KEY, JSON.stringify(all)); } catch (err) { /* fine */ }
  }

  function drawTimes() {
    const list = times();
    if (!list.length) { el.times.textContent = ""; return; }
    const best = Math.min.apply(null, list);
    let text = "Best " + fmt(best);
    if (list.length >= 5) {
      // The usual average of five: drop the best and the worst, average the rest.
      const five = list.slice(-5).sort(function (a, b) { return a - b; }).slice(1, 4);
      text += " · Average of 5: " + fmt(five.reduce(function (a, b) { return a + b; }, 0) / 3);
    }
    el.times.textContent = text + " · " + STAGES[state.stage].label + " practice on this device";
  }

  function tickClock() {
    el.clock.textContent = fmt(performance.now() - state.startedAt);
    state.timer = window.requestAnimationFrame(tickClock);
  }

  function startTimer() {
    state.startedAt = performance.now();
    el.timerBtn.textContent = "■ Stop";
    el.clock.classList.add("is-running");
    tickClock();
  }

  function stopTimer(quiet) {
    if (!state.timer) return;
    window.cancelAnimationFrame(state.timer);
    state.timer = null;
    el.timerBtn.textContent = "▶ Start the timer";
    el.clock.classList.remove("is-running");
    if (quiet) return;
    const ms = performance.now() - state.startedAt;
    el.clock.textContent = fmt(ms);
    saveTime(ms);
    drawTimes();
  }

  function toggleTimer() {
    if (state.phase !== "done") return;
    if (state.timer) stopTimer(false); else startTimer();
  }

  function showAnswer() {
    const steps = answer(state.target);
    el.answer.innerHTML = "";
    if (!steps) { el.answer.textContent = "No answer was found for this one."; el.answer.hidden = false; return; }
    const h = document.createElement("p");
    h.className = "cp-answer-lead";
    h.textContent = "One way to solve it, holding yellow on top and green in front:";
    el.answer.appendChild(h);
    const ol = document.createElement("ol");
    steps.forEach(function (st) {
      const li = document.createElement("li");
      const b = document.createElement("b");
      b.textContent = st.label;
      const code = document.createElement("code");
      code.textContent = st.moves;
      li.appendChild(b);
      li.appendChild(code);
      ol.appendChild(li);
    });
    el.answer.appendChild(ol);

    // The last step in two looks: corners, then edges, with the reason.
    if (steps.some(function (st) { return st.id === "pll"; })) {
      const two = twoLook(beforePLL(state.target, steps));
      if (two) {
        const h2 = document.createElement("p");
        h2.className = "cp-answer-lead";
        h2.textContent = "Or the last step in two looks — corners, then edges:";
        el.answer.appendChild(h2);
        const ol2 = document.createElement("ol");
        two.forEach(function (st) {
          const li = document.createElement("li");
          const b = document.createElement("b");
          b.textContent = st.title;
          const why = document.createElement("span");
          why.className = "cp-why";
          why.textContent = st.why;
          li.appendChild(b);
          li.appendChild(why);
          if (st.moves) {
            const code = document.createElement("code");
            code.textContent = st.moves;
            li.appendChild(code);
          }
          ol2.appendChild(li);
        });
        el.answer.appendChild(ol2);
      }
    }
    el.answer.hidden = false;
  }

  /* ---- wiring ---- */

  el.caseSel.addEventListener("change", function () { state.caseId = el.caseSel.value; newScramble(); });
  el.newBtn.addEventListener("click", newScramble);
  el.next2.addEventListener("click", newScramble);
  el.start.addEventListener("click", function () { setPhase("moving"); });
  el.next.addEventListener("click", function () { step(1); });
  el.back.addEventListener("click", function () { step(-1); });
  el.again.addEventListener("click", function () { stopTimer(true); setPhase("ready"); });
  el.timerBtn.addEventListener("click", toggleTimer);
  el.showAnswer.addEventListener("click", showAnswer);
  el.netToggle.addEventListener("click", function () {
    el.net.hidden = !el.net.hidden;
    el.netToggle.textContent = el.net.hidden ? "Show all six sides" : "Hide the six sides";
    el.netToggle.setAttribute("aria-expanded", String(!el.net.hidden));
    paint();
  });

  window.addEventListener("keydown", function (e) {
    const t = e.target && e.target.tagName;
    if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " " || e.key === "ArrowRight") {
      if (state.phase === "ready") { e.preventDefault(); setPhase("moving"); return; }
      if (state.phase === "moving") { e.preventDefault(); step(1); return; }
      if (state.phase === "done" && e.key === " ") { e.preventDefault(); toggleTimer(); return; }
    }
    if (e.key === "ArrowLeft" && state.phase === "moving") { e.preventDefault(); step(-1); }
  });

  // The cube that turns.
  view = window.CFOP3D && window.CFOP3D.makeView(el.view);
  if (view) {
    (function loop() { view.tick(); window.requestAnimationFrame(loop); })();
    window.addEventListener("resize", function () { view.resize(); });
  } else {
    el.view.textContent = "The turning cube needs a newer browser — the moves below still work.";
  }

  drawStages();
  drawCaseSelect();
  setPhase("ready");
  startSolver();
  window.CFOPPractice.page = { state: state, newScramble: newScramble, step: step };
})();
