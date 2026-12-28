// Readability checks for the theme file. Run with `npm test`; no dependencies.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const theme = JSON.parse(fs.readFileSync(path.join(root, "themes/win95-color-theme.json"), "utf8"));
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
const { colors, tokenColors, semanticTokenColors } = theme;

const TEXT_MIN = 4.5; // WCAG 2.2 SC 1.4.3, normal text
const GRAPHIC_MIN = 3; // WCAG 2.2 SC 1.4.11, squiggles and other graphics
const PAIR_MIN = 10; // CIEDE2000 distance between main colors: a project target, not a standard

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);

// Paints a #RRGGBB or #RRGGBBAA color over an opaque one, as the editor does with highlights.
function over(top, bottom) {
  const alpha = top.length === 9 ? parseInt(top.slice(7), 16) / 255 : 1;
  const under = channels(bottom);
  const mixed = channels(top).map((v, i) => Math.round(v * alpha + under[i] * (1 - alpha)));
  return "#" + mixed.map((v) => v.toString(16).padStart(2, "0")).join("");
}

function contrast(a, b) {
  const [hi, lo] = [a, b]
    .map((hex) => channels(hex).map(linear))
    .map(([r, g, bl]) => 0.2126 * r + 0.7152 * g + 0.0722 * bl)
    .sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Machado et al. 2009, full severity, applied to linear RGB.
const VISION = {
  typical: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  "red-blind": [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  "green-blind": [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  "blue-blind": [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

function lab(hex, matrix) {
  const rgb = channels(hex).map(linear);
  const [r, g, b] = matrix.map((row) => Math.min(1, Math.max(0, row.reduce((sum, w, i) => sum + w * rgb[i], 0))));
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function ciede2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const meanC = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(meanC ** 7 / (meanC ** 7 + 25 ** 7)));
  const [A1, A2] = [a1 * (1 + G), a2 * (1 + G)];
  const [C1, C2] = [Math.hypot(A1, b1), Math.hypot(A2, b2)];
  const hue = (a, b) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const [h1, h2] = [hue(A1, b1), hue(A2, b2)];
  let dh = 0;
  let h = h1 + h2;
  if (C1 * C2 !== 0) {
    dh = h2 - h1;
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    h = Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2;
  }
  const L = (L1 + L2) / 2;
  const C = (C1 + C2) / 2;
  const cos = (deg) => Math.cos(deg * rad);
  const T = 1 - 0.17 * cos(h - 30) + 0.24 * cos(2 * h) + 0.32 * cos(3 * h + 6) - 0.2 * cos(4 * h - 63);
  const SL = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
  const dl = (L2 - L1) / SL;
  const dc = (C2 - C1) / (1 + 0.045 * C);
  const dH = (2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad)) / (1 + 0.015 * C * T);
  const RT = -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad);
  return Math.sqrt(dl ** 2 + dc ** 2 + dH ** 2 + RT * dc * dH);
}

const scopesOf = (rule) => [].concat(rule.scope ?? []);
const token = (scope) => tokenColors.findLast((rule) => scopesOf(rule).includes(scope))?.settings.foreground;

// Every background that code can sit on, with see-through highlights painted over what is below them.
function codeBackgrounds() {
  const editor = colors["editor.background"];
  const need = (key, bottom = editor) => {
    assert.ok(colors[key], `${key} is not set, so VS Code's default for white editors applies`);
    return over(colors[key], bottom);
  };
  const line = need("editor.lineHighlightBackground");
  const inserted = need("diffEditor.insertedLineBackground");
  const removed = need("diffEditor.removedLineBackground");
  const result = {
    editor,
    "current line": line,
    selection: need("editor.selectionBackground"),
    "find match": need("editor.findMatchBackground"),
    "inserted line": inserted,
    "inserted text": need("diffEditor.insertedTextBackground", inserted),
    "removed line": removed,
    "removed text": need("diffEditor.removedTextBackground", removed),
  };
  for (const key of [
    "editor.findMatchHighlightBackground",
    "editor.selectionHighlightBackground",
    "editor.wordHighlightBackground",
    "editor.wordHighlightStrongBackground",
    "editor.wordHighlightTextBackground",
    "editor.linkedEditingBackground",
  ]) {
    result[key] = need(key);
    result[`${key} on current line`] = need(key, line);
  }
  return result;
}

function assertReadable(foregrounds, backgrounds, min) {
  const failures = [];
  for (const [name, fg] of foregrounds) {
    for (const [where, bg] of Object.entries(backgrounds)) {
      const ratio = contrast(fg, bg);
      if (ratio < min) failures.push(`${name} ${fg} on ${where} ${bg}: ${ratio.toFixed(2)}`);
    }
  }
  assert.equal(failures.length, 0, `${failures.length} below ${min}:1\n${failures.slice(0, 40).join("\n")}`);
}

test("the color formulas match published reference values", () => {
  assert.equal(contrast("#000000", "#FFFFFF"), 21);
  assert.equal(ciede2000([50, 2.6772, -79.7751], [50, 0, -82.7485]).toFixed(4), "2.0425");
});

test("the editor stays silver", () => {
  assert.equal(colors["editor.background"].toUpperCase(), "#C0C0C0");
});

test("every token color is readable on every code background", () => {
  const rules = tokenColors
    .filter((rule) => rule.settings.foreground)
    .map((rule) => [rule.name ?? scopesOf(rule)[0], rule.settings.foreground]);
  const semantic = Object.entries(semanticTokenColors).map(([name, value]) => [name, value.foreground ?? value]);
  const text = [["editor text", colors["editor.foreground"]]];
  assertReadable([...text, ...rules, ...semantic], codeBackgrounds(), TEXT_MIN);
});

test("brackets and editor hints are readable", () => {
  const keys = [
    "editorBracketHighlight.foreground1",
    "editorBracketHighlight.foreground2",
    "editorBracketHighlight.foreground3",
    "editorBracketHighlight.unexpectedBracket.foreground",
    "editorCodeLens.foreground",
    "editorInlayHint.foreground",
    "editorGhostText.foreground",
    "editorLink.activeForeground",
  ];
  for (const key of keys) assert.ok(colors[key], `${key} is not set`);
  const hint = over(colors["editorInlayHint.background"], colors["editor.background"]);
  const editor = colors["editor.background"];
  assertReadable(keys.map((key) => [key, colors[key]]), { editor, "inlay hint": hint }, TEXT_MIN);
});

test("line numbers are readable", () => {
  const keys = ["editorLineNumber.foreground", "editorLineNumber.activeForeground"];
  for (const key of keys) assert.ok(colors[key], `${key} is not set`);
  assertReadable(keys.map((key) => [key, colors[key]]), { gutter: colors["editorGutter.background"] }, TEXT_MIN);
});

test("squiggles are visible", () => {
  const keys = ["editorError", "editorWarning", "editorInfo", "editorHint"].map((name) => `${name}.foreground`);
  for (const key of keys) assert.ok(colors[key], `${key} is not set`);
  assertReadable(keys.map((key) => [key, colors[key]]), codeBackgrounds(), GRAPHIC_MIN);
});

test("the main colors stay distinct, including with color blindness", () => {
  const main = {
    text: colors["editor.foreground"],
    keyword: token("keyword"),
    string: token("string"),
    number: token("constant.numeric"),
    comment: token("comment"),
    type: token("entity.name.type"),
  };
  const names = Object.keys(main);
  const failures = [];
  for (const [vision, matrix] of Object.entries(VISION)) {
    names.forEach((a, i) => {
      for (const b of names.slice(i + 1)) {
        const distance = ciede2000(lab(main[a], matrix), lab(main[b], matrix));
        if (distance < PAIR_MIN) failures.push(`${vision}: ${a}/${b} ${distance.toFixed(1)}`);
      }
    });
  }
  assert.deepEqual(failures, []);
});

test("each scope is defined once", () => {
  const seen = new Set();
  const repeated = tokenColors.flatMap(scopesOf).filter((scope) => seen.size === seen.add(scope).size);
  assert.deepEqual(repeated, []);
});

test("semantic colors are switched on and agree with the token colors", () => {
  assert.equal(theme.semanticHighlighting, true);
  const pairs = { keyword: "keyword", string: "string", number: "constant.numeric", comment: "comment", type: "entity.name.type", function: "entity.name.function", variable: "variable" };
  for (const [semantic, scope] of Object.entries(pairs)) {
    const value = semanticTokenColors[semantic];
    assert.equal(value.foreground ?? value, token(scope), semantic);
  }
});

test("the README palette matches the theme", () => {
  const listed = (label) => {
    const row = readme.split("\n").find((line) => line.startsWith(`| ${label}`));
    assert.ok(row, `README has no "${label}" row`);
    return row.match(/#[0-9A-Fa-f]{6}/g).map((hex) => hex.toUpperCase());
  };
  const expected = {
    "Editor background": [colors["editor.background"]],
    "Editor text": [colors["editor.foreground"]],
    "Activity bar": [colors["activityBar.background"]],
    "Status bar": [colors["statusBar.background"]],
    "Tab bar": [colors["editorGroupHeader.tabsBackground"]],
    "Inactive tabs": [colors["tab.inactiveBackground"]],
    Selection: [colors["editor.selectionBackground"]],
    "Current line": [colors["editor.lineHighlightBackground"]],
    "Line numbers": [colors["editorLineNumber.foreground"]],
    "Errors / warnings / info": ["Error", "Warning", "Info"].map((name) => colors[`editor${name}.foreground`]),
    Comments: [token("comment")],
    Keywords: [token("keyword")],
    Strings: [token("string")],
    Numbers: [token("constant.numeric")],
    "Function names": [token("entity.name.function")],
    "Types and classes": [token("entity.name.type")],
    Operators: [token("keyword.operator")],
    Punctuation: [token("punctuation")],
  };
  for (const [label, hexes] of Object.entries(expected)) {
    assert.deepEqual(listed(label), hexes.map((hex) => hex.toUpperCase()), label);
  }
});
