/**
 * Algorithm Sets: every set on the site as a tile, with how many of its cases
 * are marked as learned on this device, linking straight into the set.
 *
 * Nothing is counted by hand: each total is the length of the set's own case
 * list, and each picture is a case from that list, worked out by running its
 * algorithm backwards from a solved cube, exactly as the set's own page draws it.
 */
(function () {
  "use strict";

  const C = window.CubeMath;
  const D = window.CubeDiagram;
  if (!C || !D) return;

  function read(key) {
    try { return JSON.parse(window.localStorage.getItem(key)) || {}; }
    catch (err) { return {}; }
  }
  const caseId = function (item) { return String(item.id || item.n); };
  const caseState = function (item) { return C.run(C.solved(), C.inverse(item.alg)).state; };

  const learnedCfop = read("cfop-learnt");
  const learnedAdv = read("advanced-learnt");
  const ALTS = window.CFOP_ALTS || {};

  /*
   * `pick` is the case drawn on the tile: chosen because it reads well small
   * (the Sune for OLL, the T for PLL), not because it is first.
   */
  const SETS = {
    cfop: [
      { id: "f2l", name: "F2L", full: "First two layers", list: window.F2L, pick: 1, rows: 2, mode: "colour",
        learned: learnedCfop.f2l, href: "../learn/index.html?step=f2l",
        text: "Pair a corner with its edge and put them in together." },
      { id: "oll", name: "OLL", full: "Orient the last layer", list: window.OLL, pick: 27, rows: 1, mode: "orient",
        learned: learnedCfop.oll, href: "../learn/index.html?step=oll",
        text: "Make the whole top one color." },
      { id: "pll", name: "PLL", full: "Permute the last layer", list: window.PLL, pick: "T", rows: 1, mode: "colour",
        learned: learnedCfop.pll, href: "../learn/index.html?step=pll",
        text: "Move the top pieces to where they belong. Then it is solved." },
    ],
    after: [
      { id: "wv", name: "WV", full: "Winter Variation", list: window.WV, rows: 2, mode: "colour",
        learned: learnedAdv.wv, href: "../advanced/index.html?set=wv",
        text: "Put the last pair in and make the top one color at the same time." },
      { id: "coll", name: "COLL", full: "Corners of the last layer", list: window.COLL, rows: 1, mode: "colour",
        learned: learnedAdv.coll, href: "../advanced/index.html?set=coll",
        text: "When the edges are already right, solve the corners in one go." },
      { id: "vls", name: "VLS", full: "Valk Last Slot", list: window.VLS, rows: 2, mode: "colour",
        learned: learnedAdv.vls, href: "../advanced/index.html?set=vls",
        text: "Like Winter Variation, for when the last pair is split." },
      { id: "ble", name: "BLE", full: "Brooks' Last Edge", list: window.BLE, rows: 2, mode: "colour",
        learned: learnedAdv.ble, href: "../advanced/index.html?set=ble",
        text: "Corner in, edge on top: insert the edge and fix corners on the way." },
      { id: "cls", name: "CLS", full: "Corners Last Slot", list: window.CLS, rows: 2, mode: "colour",
        learned: learnedAdv.cls, href: "../advanced/index.html?set=cls",
        text: "Edge in, corner on top: insert the corner and make the top one color." },
    ],
  };

  function pickOf(set) {
    if (set.pick === undefined) return set.list[0];
    return set.list.filter(function (item) { return caseId(item) === String(set.pick); })[0] || set.list[0];
  }

  function learnedIn(set) {
    const marks = set.learned || {};
    return set.list.filter(function (item) { return marks[caseId(item)]; }).length;
  }

  function tile(set) {
    const total = set.list.length;
    const done = learnedIn(set);
    const ways = ALTS[set.id]
      ? set.list.reduce(function (n, item) { return n + ((ALTS[set.id][caseId(item)] || []).length); }, 0)
      : 0;
    const a = document.createElement("a");
    a.className = "al-tile" + (done === total ? " is-done" : "");
    a.href = set.href;
    a.innerHTML =
      '<span class="al-pic">' + D.draw(caseState(pickOf(set)), {
        mode: set.mode, rows: set.rows, size: 13, label: "A " + set.name + " case",
      }) + "</span>" +
      '<span class="al-body">' +
        '<span class="al-name">' + set.name + '<span class="al-full">' + set.full + "</span></span>" +
        '<span class="al-text">' + set.text + "</span>" +
        '<span class="al-count"><b>' + done + "</b> / " + total + " learned" +
          (ways ? ' · <span class="al-ways">+' + ways + " other ways</span>" : "") + "</span>" +
        '<span class="al-bar" aria-hidden="true"><span style="width:' + Math.round(done / total * 100) + '%"></span></span>' +
      "</span>";
    a.setAttribute("aria-label", set.full + " (" + set.name + "): " + done + " of " + total + " learned");
    return a;
  }

  function link(o) {
    const a = document.createElement("a");
    a.className = "al-tile al-tile--plain";
    a.href = o.href;
    a.innerHTML = '<span class="al-emoji" aria-hidden="true">' + o.icon + "</span>" +
      '<span class="al-body"><span class="al-name">' + o.name + "</span>" +
      '<span class="al-text">' + o.text + "</span></span>";
    return a;
  }

  function fill(holderId, items) {
    const holder = document.getElementById(holderId);
    if (!holder) return;
    items.forEach(function (node) { holder.appendChild(node); });
  }

  fill("al-grid-cfop", SETS.cfop.map(tile));
  fill("al-grid-after", SETS.after.map(tile));
  fill("al-grid-more", [
    link({ icon: "🎯", name: "CFOP Practice", href: "../practice/index.html",
      text: "A scramble straight to any F2L, OLL or PLL case, then a timer." }),
    link({ icon: "🎲", name: "Cube Helper", href: "../helper/index.html",
      text: "Copy your cube onto the screen and it shows how to solve it, the beginner way or the CFOP way." }),
    link({ icon: "🌀", name: "Cube Patterns", href: "../patterns/index.html",
      text: (window.CUBE_PATTERNS || []).length + " pictures to make on a solved cube." }),
  ]);

  const all = SETS.cfop.concat(SETS.after);
  const total = all.reduce(function (n, s) { return n + s.list.length; }, 0);
  const done = all.reduce(function (n, s) { return n + learnedIn(s); }, 0);
  const line = document.getElementById("al-total");
  if (line) {
    line.innerHTML = done
      ? "You have learned <b>" + done + "</b> of " + total + " algorithms."
      : total + " algorithms in " + all.length + " sets. Mark a case as learned on its page and it counts here.";
  }
  const bar = document.getElementById("al-total-fill");
  if (bar) bar.style.width = Math.round(done / total * 100) + "%";

  window.AlgSets = { SETS: SETS, learnedIn: learnedIn, total: total };
})();
