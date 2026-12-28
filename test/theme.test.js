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
    "merge.currentHeaderBackground",
    "merge.currentContentBackground",
    "merge.incomingHeaderBackground",
    "merge.incomingContentBackground",
    "peekViewEditor.background",
    "peekViewEditor.matchHighlightBackground",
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

// VS Code warns about an opaque value here, because it hides the text or selection below it.
test("overlays are see-through", () => {
  const overlay = /^(editor\.(findMatchHighlight|selectionHighlight|wordHighlight\w*|linkedEditing)Background|merge\.\w+(Header|Content)Background|chat\.request(Bubble\w*Background|CodeBorder)|diffEditor\.(inserted|removed)(Text|Line)Background)$/;
  const keys = Object.keys(colors).filter((key) => overlay.test(key));
  assert.ok(keys.length >= 16, `only ${keys.length} overlays found`);
  assert.deepEqual(keys.filter((key) => !/^#[0-9a-f]{6}(?!ff)[0-9a-f]{2}$/i.test(colors[key])), []);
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

// Interface text and the surface it sits on. Both must be set, or VS Code's modern default shows.
const TEXT_ON_SURFACE = {
  "editor.background": ["foreground", "descriptionForeground", "errorForeground", "icon.foreground", "textLink.foreground", "textLink.activeForeground", "breadcrumb.foreground", "breadcrumb.focusForeground", "tab.activeForeground", "pickerGroup.foreground", "settings.headerForeground"],
  "sideBar.background": ["sideBar.foreground", "sideBarTitle.foreground", "list.highlightForeground", "list.errorForeground", "list.warningForeground", "list.deemphasizedForeground", "gitDecoration.addedResourceForeground", "gitDecoration.modifiedResourceForeground", "gitDecoration.deletedResourceForeground", "gitDecoration.renamedResourceForeground", "gitDecoration.untrackedResourceForeground", "gitDecoration.ignoredResourceForeground", "gitDecoration.conflictingResourceForeground", "gitDecoration.stageModifiedResourceForeground", "gitDecoration.stageDeletedResourceForeground", "gitDecoration.submoduleResourceForeground"],
  "sideBarSectionHeader.background": ["sideBarSectionHeader.foreground"],
  "list.hoverBackground": ["list.hoverForeground", "list.errorForeground", "list.warningForeground", "gitDecoration.modifiedResourceForeground", "gitDecoration.ignoredResourceForeground"],
  "list.inactiveSelectionBackground": ["list.inactiveSelectionForeground", "list.errorForeground", "list.warningForeground", "gitDecoration.modifiedResourceForeground", "gitDecoration.untrackedResourceForeground"],
  "list.activeSelectionBackground": ["list.activeSelectionForeground", "list.focusHighlightForeground"],
  "tab.inactiveBackground": ["tab.inactiveForeground", "tab.unfocusedInactiveForeground"],
  "tab.hoverBackground": ["tab.hoverForeground"],
  "editorGroupHeader.tabsBackground": ["tab.inactiveForeground", "tab.unfocusedActiveForeground"],
  "titleBar.activeBackground": ["titleBar.activeForeground"],
  "titleBar.inactiveBackground": ["titleBar.inactiveForeground"],
  "commandCenter.background": ["commandCenter.foreground"],
  "panel.background": ["panelTitle.activeForeground", "panelTitle.inactiveForeground"],
  "menu.background": ["menu.foreground"],
  "menu.selectionBackground": ["menu.selectionForeground"],
  "menubar.selectionBackground": ["menubar.selectionForeground"],
  "input.background": ["input.foreground", "input.placeholderForeground"],
  "dropdown.background": ["dropdown.foreground"],
  "checkbox.background": ["checkbox.foreground"],
  "inputValidation.errorBackground": ["inputValidation.errorForeground"],
  "inputValidation.warningBackground": ["inputValidation.warningForeground"],
  "inputValidation.infoBackground": ["inputValidation.infoForeground"],
  "button.background": ["button.foreground"],
  "button.hoverBackground": ["button.foreground"],
  "button.secondaryBackground": ["button.secondaryForeground"],
  "button.secondaryHoverBackground": ["button.secondaryForeground"],
  "badge.background": ["badge.foreground"],
  "activityBarBadge.background": ["activityBarBadge.foreground"],
  "editorWidget.background": ["editorWidget.foreground", "textLink.foreground"],
  "editorHoverWidget.background": ["editorHoverWidget.foreground"],
  "editorSuggestWidget.background": ["editorSuggestWidget.foreground", "editorSuggestWidget.highlightForeground"],
  "editorSuggestWidget.selectedBackground": ["editorSuggestWidget.selectedForeground", "editorSuggestWidget.focusHighlightForeground"],
  "quickInput.background": ["quickInput.foreground", "pickerGroup.foreground"],
  "quickInputList.focusBackground": ["quickInputList.focusForeground"],
  "notifications.background": ["notifications.foreground", "notificationLink.foreground"],
  "notificationCenterHeader.background": ["notificationCenterHeader.foreground"],
  "keybindingLabel.background": ["keybindingLabel.foreground"],
  "peekViewTitle.background": ["peekViewTitleLabel.foreground", "peekViewTitleDescription.foreground"],
  "peekViewResult.background": ["peekViewResult.fileForeground", "peekViewResult.lineForeground"],
  "peekViewResult.selectionBackground": ["peekViewResult.selectionForeground"],
  "statusBar.background": ["statusBar.foreground"],
  "statusBar.noFolderBackground": ["statusBar.noFolderForeground"],
  "statusBar.debuggingBackground": ["statusBar.debuggingForeground"],
  "statusBarItem.remoteBackground": ["statusBarItem.remoteForeground"],
  "statusBarItem.errorBackground": ["statusBarItem.errorForeground"],
  "statusBarItem.warningBackground": ["statusBarItem.warningForeground"],
  "banner.background": ["banner.foreground"],
  "terminalStickyScrollHover.background": ["terminal.foreground"],
  "debugView.valueChangedHighlight": ["debugTokenExpression.value", "debugTokenExpression.string", "debugTokenExpression.boolean", "debugTokenExpression.number"],
  "terminal.background": ["terminal.foreground", ...["Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White"].flatMap((name) => [`terminal.ansi${name}`, `terminal.ansiBright${name}`])],
};

// Edges a user needs to see to find a control.
const CONTROL_EDGES = {
  "input.border": ["input.background", "sideBar.background"],
  "dropdown.border": ["dropdown.background", "editor.background"],
  "checkbox.border": ["checkbox.background", "editor.background"],
  "button.border": ["button.background", "editor.background"],
  "widget.border": ["editorWidget.background", "editor.background"],
  "menu.border": ["menu.background", "editor.background"],
  focusBorder: ["editor.background", "input.background"],
  "activityBar.foreground": ["activityBar.background"],
  "activityBar.inactiveForeground": ["activityBar.background"],
};

function surface(key) {
  assert.ok(colors[key], `${key} is not set`);
  return over(colors[key], colors["editor.background"]);
}

test("interface text is readable on its surface", () => {
  const failures = [];
  for (const [bg, foregrounds] of Object.entries(TEXT_ON_SURFACE)) {
    for (const fg of foregrounds) {
      if (!colors[fg] || !colors[bg]) failures.push(`${colors[fg] ? bg : fg} is not set`);
      else if (contrast(over(colors[fg], surface(bg)), surface(bg)) < TEXT_MIN) failures.push(`${fg} on ${bg}: ${contrast(colors[fg], surface(bg)).toFixed(2)}`);
    }
  }
  assert.deepEqual([...new Set(failures)], []);
});

// VS Code keeps the match text in the file color on the navy selected row, so the highlight must not let navy through.
test("a peek match looks the same on a selected result", () => {
  const match = colors["peekViewResult.matchHighlightBackground"];
  assert.equal(over(match, colors["peekViewResult.selectionBackground"]), over(match, colors["peekViewResult.background"]));
  assertReadable([["peekViewResult.fileForeground", colors["peekViewResult.fileForeground"]]], { match }, TEXT_MIN);
});

test("control edges are visible", () => {
  const failures = [];
  for (const [edge, surfaces] of Object.entries(CONTROL_EDGES)) {
    for (const bg of surfaces) {
      const ratio = contrast(over(surface(edge), surface(bg)), surface(bg));
      if (ratio < GRAPHIC_MIN) failures.push(`${edge} on ${bg}: ${ratio.toFixed(2)}`);
    }
  }
  assert.deepEqual(failures, []);
});

test("window surfaces are silver", () => {
  const silver = ["sideBar.background", "panel.background", "titleBar.activeBackground", "editorGroupHeader.tabsBackground", "tab.activeBackground", "menu.background", "button.background", "editorWidget.background", "editorHoverWidget.background", "editorSuggestWidget.background", "quickInput.background", "notifications.background", "terminal.background", "breadcrumb.background"];
  for (const key of silver) assert.equal(surface(key).toUpperCase(), "#C0C0C0", key);
  for (const key of ["input.background", "dropdown.background", "checkbox.background", "tab.inactiveBackground", "list.hoverBackground", "list.inactiveSelectionBackground", "terminalStickyScrollHover.background"]) {
    const [r, g, b] = channels(surface(key));
    assert.ok(r === g && g === b && r >= 0xa8 && r <= 0xd4, `${key} ${colors[key]} is not a light gray`);
  }
});

test("selected items are navy with white text", () => {
  for (const name of ["list.activeSelection", "menu.selection", "menubar.selection", "quickInputList.focus", "peekViewResult.selection"]) {
    assert.equal(colors[`${name}Background`], "#000080", name);
    assert.equal(colors[`${name}Foreground`], "#FFFFFF", name);
  }
});

test("the activity bar stays navy and the status bar stays teal", () => {
  assert.equal(colors["activityBar.background"], "#00007F");
  assert.equal(colors["statusBar.background"], "#018283");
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
    Sidebar: [colors["sideBar.background"]],
    "Tab bar": [colors["editorGroupHeader.tabsBackground"]],
    "Selected items": [colors["list.activeSelectionBackground"], colors["list.activeSelectionForeground"]],
    "Input fields": [colors["input.background"], colors["input.border"]],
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
