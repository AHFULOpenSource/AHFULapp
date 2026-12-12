import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.join(__dirname, "../src");
const FRONTEND_DIR = path.join(__dirname, "..");

const FEATURE_PREFIXES = {
  AIChat: "aicha-",
  Auth: "auth-",
  Calendar: "cal-",
  Dashboard: "dash-",
  ExercisesCard: "execar-",
  Favorites: "fav-",
  Food: "food-",
  Gyms: "gym-",
  HistoryPRs: "hisprs-",
  MeasurementLogger: "mealog-",
  SocialWall: "socwal-",
  Tasks: "tasks-",
  Templates: "templ-",
  WorkoutLogger: "worlog-",
};

// All 14 Frontend feature directories under Frontend/src/ are fully migrated
const MIGRATED_FEATURES = Object.keys(FEATURE_PREFIXES);

// All interactive tutorial highlight routes use verified class selectors
const MIGRATED_TUTORIAL_ROUTES = ["/WorkoutLogger", "/AIChat", "/Profile", "/HistoryPRs"];

const SHELL_JSX_FILES = [
  "Main.jsx",
  "AHFULApp.jsx",
  "Layout.jsx",
  "Header.jsx",
  "navbar.jsx",
  "Footer.jsx",
  "Loading.jsx",
  "TOS.jsx",
];

const GLOBAL_LAYER_FILES = [
  "Stylesheets/Base.css",
  "Stylesheets/Layout.css",
  "Stylesheets/Components.css",
];

const ALLOWED_MEDIA_CONDITIONS = new Set([
  "(min-width: 768px)",
  "(min-width: 1200px)",
  "(prefers-reduced-motion: reduce)",
]);

function walkFiles(dir, exts) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function extractDeclaredVars(css) {
  const cleaned = stripCssComments(css);
  const vars = new Set();
  for (const match of cleaned.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
    vars.add(match[1]);
  }
  return vars;
}

function extractUsedVars(css) {
  const cleaned = stripCssComments(css);
  const vars = new Set();
  for (const match of cleaned.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) {
    vars.add(match[1]);
  }
  return vars;
}

function extractClassDefinitions(css) {
  const cleaned = stripCssComments(css);
  // Strip @keyframes blocks so percentage stops are ignored, keep @media contents
  const withoutKeyframes = cleaned.replace(
    /@keyframes\s+[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,
    ""
  );
  const classes = new Set();
  for (const match of withoutKeyframes.matchAll(/(^|[,\s{}>+~:(])\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g)) {
    classes.add(match[2]);
  }
  return classes;
}

function extractSelectorGroups(css) {
  const cleaned = stripCssComments(css);
  const groups = [];
  let i = 0;

  function scanBlock(endLimit) {
    let headerStart = i;
    while (i < endLimit) {
      const ch = cleaned[i];
      if (ch === "{") {
        const header = cleaned.slice(headerStart, i).trim();
        i++;
        if (header.startsWith("@keyframes")) {
          // Skip entire keyframes block
          let depth = 1;
          while (i < endLimit && depth > 0) {
            if (cleaned[i] === "{") depth++;
            else if (cleaned[i] === "}") depth--;
            i++;
          }
        } else if (header.startsWith("@media") || header.startsWith("@supports")) {
          scanBlock(endLimit);
        } else {
          if (header && !header.startsWith("@")) {
            for (const part of header.split(",")) {
              const sel = part.trim();
              if (sel) groups.push(sel);
            }
          }
          let depth = 1;
          while (i < endLimit && depth > 0) {
            if (cleaned[i] === "{") depth++;
            else if (cleaned[i] === "}") depth--;
            i++;
          }
        }
        headerStart = i;
      } else if (ch === "}") {
        i++;
        return;
      } else {
        i++;
      }
    }
  }

  scanBlock(cleaned.length);
  return groups;
}

const NAMED_COLOR_RE =
  /(?:color|background|background-color|border|border-color|fill|stroke)\s*:[^;]*(?<![a-zA-Z0-9_-])(?:white|black|red|green|blue|gray|grey|yellow|orange|purple|pink|brown|cyan|magenta)(?![a-zA-Z0-9_-])/i;

function stripVarCalls(css) {
  return css.replace(/var\([^)]*\)/g, "");
}

function existsExactCase(targetPath) {
  const rel = path.relative(SRC_DIR, targetPath);
  if (rel.startsWith("..")) return fs.existsSync(targetPath);
  const segments = rel.split(path.sep);
  let current = SRC_DIR;
  for (const seg of segments) {
    if (!seg || seg === ".") continue;
    if (!fs.existsSync(current)) return false;
    const entries = fs.readdirSync(current);
    if (!entries.includes(seg)) return false;
    current = path.join(current, seg);
  }
  return true;
}

test("CSS Standard - Theme tokens, global layers, and legacy cleanup", async (t) => {
  await t.test("Lightmode.css and Darkmode.css have 1:1 custom property parity", () => {
    const lightCss = fs.readFileSync(
      path.join(SRC_DIR, "Stylesheets/Themes/Lightmode.css"),
      "utf8"
    );
    const darkCss = fs.readFileSync(
      path.join(SRC_DIR, "Stylesheets/Themes/Darkmode.css"),
      "utf8"
    );
    const lightVars = extractDeclaredVars(lightCss);
    const darkVars = extractDeclaredVars(darkCss);

    const onlyInLight = [...lightVars].filter((v) => !darkVars.has(v));
    const onlyInDark = [...darkVars].filter((v) => !lightVars.has(v));

    assert.deepEqual(onlyInLight, [], `Tokens missing from Darkmode.css: ${onlyInLight.join(", ")}`);
    assert.deepEqual(onlyInDark, [], `Tokens missing from Lightmode.css: ${onlyInDark.join(", ")}`);
  });

  await t.test("Every var(--...) reference in CSS resolves in theme tokens or locally", () => {
    const lightVars = extractDeclaredVars(
      fs.readFileSync(path.join(SRC_DIR, "Stylesheets/Themes/Lightmode.css"), "utf8")
    );
    const darkVars = extractDeclaredVars(
      fs.readFileSync(path.join(SRC_DIR, "Stylesheets/Themes/Darkmode.css"), "utf8")
    );

    const cssFiles = walkFiles(SRC_DIR, [".css"]);
    const unresolved = [];

    for (const file of cssFiles) {
      const content = fs.readFileSync(file, "utf8");
      const localVars = extractDeclaredVars(content);
      for (const v of extractUsedVars(content)) {
        if ((!lightVars.has(v) || !darkVars.has(v)) && !localVars.has(v)) {
          unresolved.push(`${path.relative(SRC_DIR, file)}: ${v}`);
        }
      }
    }

    assert.deepEqual(unresolved, [], `Unresolved CSS custom properties:\n${unresolved.join("\n")}`);
  });

  await t.test("Legacy siteStyles.css and biome.json are removed", () => {
    assert.strictEqual(fs.existsSync(path.join(SRC_DIR, "siteStyles.css")), false);
    assert.strictEqual(fs.existsSync(path.join(FRONTEND_DIR, "biome.json")), false);
  });

  await t.test("Global Stylesheets/* are imported only in Main.jsx in strict Layer 1-3 order", () => {
    const jsFiles = walkFiles(SRC_DIR, [".js", ".jsx"]);
    const offenders = [];

    for (const file of jsFiles) {
      const rel = path.relative(SRC_DIR, file);
      const content = fs.readFileSync(file, "utf8");
      if (content.includes("siteStyles")) {
        offenders.push(`${rel}: references siteStyles`);
      }
      if (rel !== "Main.jsx" && /Stylesheets\/.+\.css/.test(content)) {
        offenders.push(`${rel}: imports global Stylesheets/*.css outside Main.jsx`);
      }
    }
    assert.deepEqual(offenders, []);

    const mainSrc = fs.readFileSync(path.join(SRC_DIR, "Main.jsx"), "utf8");
    const expectedOrder = [
      "./Stylesheets/Themes/Lightmode.css",
      "./Stylesheets/Themes/Darkmode.css",
      "./Stylesheets/Base.css",
      "./Stylesheets/Layout.css",
      "./Stylesheets/Components.css",
    ];
    let lastIdx = -1;
    for (const imp of expectedOrder) {
      const idx = mainSrc.indexOf(imp);
      assert.ok(idx > lastIdx, `Main.jsx must import ${imp} in Layer 1-3 order`);
      lastIdx = idx;
    }
  });

  await t.test("Layer 2-3 stylesheets have zero hardcoded colors, !important, or non-standard breakpoints", () => {
    for (const relPath of GLOBAL_LAYER_FILES) {
      const cleaned = stripCssComments(fs.readFileSync(path.join(SRC_DIR, relPath), "utf8"));
      assert.strictEqual(
        /#[0-9a-fA-F]{3,8}\b/.test(cleaned),
        false,
        `${relPath} contains hardcoded hex color`
      );
      assert.strictEqual(
        /\brgba?\s*\(/i.test(cleaned),
        false,
        `${relPath} contains hardcoded rgb/rgba color`
      );
      assert.strictEqual(
        /!important/i.test(cleaned),
        false,
        `${relPath} contains !important`
      );
      for (const m of cleaned.matchAll(/@media\s*([^{]+)\{/g)) {
        const cond = m[1].trim();
        assert.ok(
          ALLOWED_MEDIA_CONDITIONS.has(cond),
          `${relPath} has non-standard @media condition: ${cond}`
        );
      }
    }
  });

  await t.test("Root shell JSX files contain zero inline styles", () => {
    for (const relPath of SHELL_JSX_FILES) {
      const content = fs.readFileSync(path.join(SRC_DIR, relPath), "utf8");
      assert.strictEqual(/style\s*=\s*\{\{/.test(content), false, `${relPath} contains inline style={{`);
    }
  });
});

test("CSS Standard - Naming, Case-Sensitive Imports, Feature Scoping & Tutorial Selectors", async (t) => {
  await t.test("All CSS files in Stylesheets/ and feature folders use PascalCase filenames", () => {
    const cssFiles = walkFiles(SRC_DIR, [".css"]);
    const badNames = cssFiles
      .map((f) => path.basename(f))
      .filter((name) => !/^[A-Z][A-Za-z0-9]*\.css$/.test(name));
    assert.deepEqual(badNames, [], `Non-PascalCase CSS files: ${badNames.join(", ")}`);
  });

  await t.test("All relative JS/JSX/CSS/asset imports resolve with exact case sensitivity", () => {
    const codeFiles = walkFiles(SRC_DIR, [".js", ".jsx"]);
    const broken = [];
    for (const file of codeFiles) {
      const content = fs.readFileSync(file, "utf8");
      for (const match of content.matchAll(/(?:import|from)\s+["'](\.[^"']+)["']/g)) {
        const spec = match[1];
        const resolved = path.resolve(path.dirname(file), spec);
        const candidates = [
          resolved,
          `${resolved}.js`,
          `${resolved}.jsx`,
          path.join(resolved, "index.js"),
          path.join(resolved, "index.jsx"),
        ];
        if (!candidates.some((c) => existsExactCase(c))) {
          broken.push(`${path.relative(SRC_DIR, file)} -> ${spec}`);
        }
      }
    }
    assert.deepEqual(broken, [], `Case-mismatch or unresolved relative imports:\n${broken.join("\n")}`);
  });

  await t.test("Every feature directory under Frontend/src/ is registered in FEATURE_PREFIXES with >=1 CSS file", () => {
    const srcDirs = fs
      .readdirSync(SRC_DIR, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== "Stylesheets")
      .map((e) => e.name)
      .sort();

    assert.deepStrictEqual(
      srcDirs,
      Object.keys(FEATURE_PREFIXES).sort(),
      "All feature directories under Frontend/src/ must be registered in FEATURE_PREFIXES"
    );

    for (const feature of srcDirs) {
      const cssFiles = walkFiles(path.join(SRC_DIR, feature), [".css"]);
      assert.ok(cssFiles.length > 0, `Feature directory ${feature}/ must contain at least one .css file`);
    }
  });

  await t.test("Migrated feature folders obey prefix, color, !important, breakpoint, and inline-style rules", () => {
    const classOwners = new Map();
    for (const rel of GLOBAL_LAYER_FILES) {
      const css = fs.readFileSync(path.join(SRC_DIR, rel), "utf8");
      for (const cls of extractClassDefinitions(css)) {
        classOwners.set(cls, rel);
      }
    }

    for (const feature of MIGRATED_FEATURES) {
      const prefix = FEATURE_PREFIXES[feature];
      assert.ok(prefix, `Missing prefix mapping for ${feature}`);
      const featureDir = path.join(SRC_DIR, feature);

      for (const jsxFile of walkFiles(featureDir, [".js", ".jsx"])) {
        const content = fs.readFileSync(jsxFile, "utf8");
        assert.strictEqual(
          /(?<![a-zA-Z0-9_])style\s*=\s*\{\{/.test(content),
          false,
          `${path.relative(SRC_DIR, jsxFile)} contains inline style={{`
        );
      }

      for (const cssFile of walkFiles(featureDir, [".css"])) {
        const rel = path.relative(SRC_DIR, cssFile);
        const cleaned = stripCssComments(fs.readFileSync(cssFile, "utf8"));
        const withoutVars = stripVarCalls(cleaned);
        assert.strictEqual(/#[0-9a-fA-F]{3,8}\b/.test(cleaned), false, `${rel} has hex color`);
        assert.strictEqual(/\brgba?\s*\(/i.test(cleaned), false, `${rel} has rgb/rgba color`);
        assert.strictEqual(NAMED_COLOR_RE.test(withoutVars), false, `${rel} has named color literal`);
        assert.strictEqual(/!important/i.test(cleaned), false, `${rel} has !important`);

        for (const m of cleaned.matchAll(/@media\s*([^{]+)\{/g)) {
          const cond = m[1].trim();
          assert.ok(ALLOWED_MEDIA_CONDITIONS.has(cond), `${rel} has non-standard @media: ${cond}`);
        }

        for (const sel of extractSelectorGroups(cleaned)) {
          const normalized = sel.replace(/^(\.dark|body\.dark)\s+/, "");
          const firstClass = normalized.match(/^\.([a-zA-Z0-9_-]+)/);
          assert.ok(
            firstClass && firstClass[1].startsWith(prefix),
            `${rel} selector "${sel}" must be scoped with ".${prefix}"`
          );
        }

        for (const cls of extractClassDefinitions(cleaned)) {
          if (cls === "dark") continue;
          const prev = classOwners.get(cls);
          assert.ok(!prev || prev === rel, `Class ".${cls}" collides between ${prev} and ${rel}`);
          classOwners.set(cls, rel);
        }
      }
    }
  });

  await t.test("Migrated tutorial highlightSelector targets use classes and resolve in JSX and CSS", () => {
    const tutorialSrc = fs.readFileSync(path.join(SRC_DIR, "Auth/useTutorial.js"), "utf8");
    const allCss = walkFiles(SRC_DIR, [".css"])
      .map((f) => fs.readFileSync(f, "utf8"))
      .join("\n");
    const allJsx = walkFiles(SRC_DIR, [".jsx"])
      .map((f) => fs.readFileSync(f, "utf8"))
      .join("\n");

    const stepBlocks = [...tutorialSrc.matchAll(/page:\s*'([^']+)'[\s\S]*?highlightSelector:\s*([^\n,]+)/g)];
    assert.ok(stepBlocks.length > 0, "Expected TUTORIAL_STEPS entries in useTutorial.js");

    for (const [, route, rawSelector] of stepBlocks) {
      if (!MIGRATED_TUTORIAL_ROUTES.includes(route)) continue;
      const selector = rawSelector.trim().replace(/^['"]|['"]$/g, "");
      if (selector === "null") continue;
      assert.ok(
        selector.startsWith("."),
        `Tutorial step ${route} selector "${selector}" must be a class selector`
      );
      const clsName = selector.slice(1);
      assert.ok(allCss.includes(`.${clsName}`), `Tutorial selector .${clsName} missing from CSS`);
      assert.ok(allJsx.includes(clsName), `Tutorial selector ${clsName} missing from JSX`);
    }
  });
});
