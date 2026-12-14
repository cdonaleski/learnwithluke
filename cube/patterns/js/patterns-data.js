/**
 * Pretty patterns: what to do to a SOLVED cube to make a picture on it.
 *
 * The pictures on the page are not drawn by hand. Each one is made by doing
 * the moves on the cube model, so a picture can never disagree with its moves.
 * The test (tests in the harness) checks every pattern still makes a picture
 * that matches what its name says it is.
 *
 * Most come from a printed patterns poster. Every one was done on the cube
 * model and looked at, and three of the poster's were misprinted:
 *   Six Spot  printed "U D' R L' F B U D" -- needs B' and D' to give six spots
 *   Cross     printed "... F B L2 ..."    -- needs B' to give a cross
 *   Gift Box  printed "... D' F L2 ..."   -- needs F2 to give the ribbon
 * Two more were left out because the poster gave them the same moves as
 * another pattern (Union Jack = Cross, Yan Ying = Tetris).
 */
(function () {
  "use strict";

  window.CUBE_PATTERNS = [
    // ---- Only half turns: the easiest ones to do and to undo ----
    { id: "checker", name: "Checkerboard", moves: "F2 B2 R2 L2 U2 D2",
      note: "Every side turns into a checkerboard of two colors." },
    { id: "facing-checkers", name: "Facing Checkerboards", moves: "U2 F2 U2 F2 B2 U2 F2 D2" },
    { id: "picnic", name: "Picnic", moves: "D2 R2 L2 F2 B2" },
    { id: "hi-all-around", name: "Hi All Around", moves: "U2 R2 F2 U2 D2 F2 L2 U2" },
    { id: "four-quotes", name: "Four Quotes", moves: "U2 F2 D2 B2 R2 U2 B2 R2 U2 R2" },
    { id: "two-eyes", name: "Two Eyes",
      moves: "U2 D2 L2 U2 D2 R2 F2 B2 L2 F2 B2 R2 U2 D2 F2 U2 D2 B2" },
    { id: "henrys-snake", name: "Henry's Snake", moves: "R2 F2 U' D' B2 L2 F2 L2 U D R2 F2" },
    { id: "flower", name: "Flower", moves: "R2 D2 R2 U2 R2 F2 U2 D2 F2 U2" },
    { id: "speedsolving", name: "Speedsolving", moves: "R' L' U2 F2 D2 F2 R L B2 U2 B2 U2" },
    { id: "opposite-corners", name: "Opposite Corners", moves: "R L U2 F2 D2 F2 R L F2 D2 B2 D2" },
    { id: "mirror", name: "Mirror", moves: "U D F2 B2 U' D' R2 L2 B2" },
    { id: "rockets", name: "Rockets", moves: "U R2 F2 R2 U' D F2 R2 F2 D" },
    { id: "dont-cross-line", name: "Don't Cross the Line", moves: "F2 L2 R2 B2 E2" },

    // ---- Short ones ----
    { id: "six-spot", name: "Six Spot", moves: "U D' R L' F B' U D'" },
    { id: "tetris", name: "Tetris", moves: "L R F B U' D' L' R'" },
    { id: "slash", name: "Slash", moves: "R L F B R L F B R L F B" },
    { id: "glitch", name: "Glitch", moves: "F' L' B' R' U' R B L F U" },
    { id: "yin-yang", name: "Yin Yang", moves: "R L B F R L U' D' F' B' U D" },
    { id: "six-ts", name: "Six T's", moves: "F2 R2 U2 F' B D2 L2 F B" },
    { id: "cross", name: "Cross", moves: "U F B' L2 U2 L2 F' B U2 L2 U" },
    { id: "four-wires", name: "Four Wires", moves: "R L F B R L F B R L F B R2 B2 L2 R2 B2 L2" },
    { id: "tangled", name: "Tangled", moves: "F B U D F B U D F B U D F2 B2" },

    // ---- Long ones ----
    { id: "cube-in-cube", name: "Cube in a Cube", moves: "F L F U' R U F2 L2 U' L' B D' B' L2 U" },
    { id: "rons-cube-in-cube", name: "Ron's Cube in a Cube",
      moves: "F D' F' R D F' R' D R D L' F L D R' F D'" },
    { id: "cube-in-cube-in-cube", name: "Cube in a Cube in a Cube",
      moves: "U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'" },
    { id: "stripes", name: "Stripes", moves: "F U F R L2 B D' R D2 L D' B R2 L F U F" },
    { id: "gift-box", name: "Gift Box",
      moves: "U B2 R2 B2 L2 F2 R2 D' F2 L2 B F' L F2 D U' R2 F' L' R'" },
    { id: "superflip", name: "Superflip",
      moves: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2" },
    { id: "four-plus-two", name: "Four Plus Two Dots",
      moves: "F U2 D2 R L U' D F B R U2 R2 U2 F2 L2 U2 F2 L2 B2" },
    { id: "c-u-around", name: "C U Around",
      moves: "U' B2 U L2 D L2 R2 D' B' R D' L R' B2 U2 F' L' U'" },
    { id: "deckerwood", name: "Deckerwood", moves: "U D R L' F' B U D' R2 U R2 L2 D2 F2 B2 D" },
    { id: "fruit-bowl", name: "Fruit Bowl", moves: "B2 L2 F2 R2 F2 R2 D U B2 U2 B' F' L' R' D' U'" },
    { id: "anaconda", name: "Anaconda", moves: "L U B' U' R L' B R' F B' D R D' F'" },
    { id: "python", name: "Python", moves: "F2 R' B' U R' L F' L F' B D' R B L2" },
    { id: "spiral", name: "Spiral", moves: "L' B' D U R U' R' D2 R2 D L D' L' R' F U" },
    { id: "tablecloth", name: "Tablecloth",
      moves: "R L U2 F' U2 D2 R2 L2 F' D2 F2 D R2 L2 F2 B2 D B2 L2" },
    { id: "pyraminx", name: "Pyraminx", moves: "D L' U R' B' R B U2 D B D' B' L U D'" },
    { id: "megatron", name: "Megatron",
      moves: "U L D R' F D2 R2 F2 R' F D2 B L2 U2 D' R2 U R2 B2 L2" },
  ];
})();
