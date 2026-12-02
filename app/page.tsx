"use client";

import { useEffect, useMemo, useState } from "react";

/* ---------- color math (WCAG 2.1) ---------- */

function normalizeHex(input: string): string | null {
  let h = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(h)) {
    h = h.split("").map((c) => c + c).join("");
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return "#" + h.toLowerCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

/** Find the nearest color (same hue/saturation, lightness adjusted) that reaches `target` ratio vs `bg`. */
function fixColor(fg: string, bg: string, target: number): string | null {
  if (contrastRatio(fg, bg) >= target) return fg;
  const [h, s, l] = hexToHsl(fg);
  // Try both directions; keep the smallest lightness change that passes.
  let best: { hex: string; dist: number } | null = null;
  for (const dir of [1, -1]) {
    for (let step = 1; step <= 100; step++) {
      const nl = l + dir * step;
      if (nl < 0 || nl > 100) break;
      const candidate = hslToHex(h, s, nl);
      if (contrastRatio(candidate, bg) >= target) {
        if (!best || step < best.dist) best = { hex: candidate, dist: step };
        break;
      }
    }
  }
  return best ? best.hex : null;
}

function randomHex(): string {
  return "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0");
}

/* ---------- presets ---------- */

const PRESETS: { name: string; fg: string; bg: string }[] = [
  { name: "Classic", fg: "#111827", bg: "#ffffff" },
  { name: "Midnight", fg: "#f8fafc", bg: "#0f172a" },
  { name: "Forest", fg: "#14532d", bg: "#f0fdf4" },
  { name: "Ocean", fg: "#0c4a6e", bg: "#f0f9ff" },
  { name: "Sunset", fg: "#7c2d12", bg: "#fff7ed" },
  { name: "Grape", fg: "#4c1d95", bg: "#f5f3ff" },
  { name: "Rose", fg: "#881337", bg: "#fff1f2" },
  { name: "Slate", fg: "#e2e8f0", bg: "#1e293b" },
  { name: "Mint", fg: "#064e3b", bg: "#ecfdf5" },
  { name: "Gold", fg: "#451a03", bg: "#fefce8" },
];

type Pair = { fg: string; bg: string };

const RECENT_KEY = "contrast-checker-recent";

/* ---------- verdict helpers ---------- */

function verdict(ratio: number, threshold: number) {
  return ratio >= threshold;
}

function grade(ratio: number): { label: string; color: string; blurb: string } {
  if (ratio >= 7)
    return {
      label: "Excellent — AAA",
      color: "bg-emerald-600",
      blurb: "Passes the strictest WCAG level for all text sizes. Ship it.",
    };
  if (ratio >= 4.5)
    return {
      label: "Good — AA",
      color: "bg-green-600",
      blurb: "Passes WCAG AA for normal text. Fine for body copy everywhere.",
    };
  if (ratio >= 3)
    return {
      label: "Only large text — AA Large",
      color: "bg-amber-500",
      blurb: "OK for big headings (18pt+) and bold large text only — not body copy.",
    };
  return {
    label: "Fail — hard to read",
    color: "bg-red-600",
    blurb: "Too low for any text. Many readers will struggle — fix it below.",
  };
}

/* ---------- component ---------- */

export default function Home() {
  const [fg, setFg] = useState("#1e293b");
  const [bg, setBg] = useState("#f8fafc");
  const [fgInput, setFgInput] = useState("#1e293b");
  const [bgInput, setBgInput] = useState("#f8fafc");
  const [fgError, setFgError] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [recent, setRecent] = useState<Pair[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [fixedNote, setFixedNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) setRecent(JSON.parse(raw).slice(0, 8));
    } catch {
      /* ignore */
    }
  }, []);

  const ratio = useMemo(() => contrastRatio(fg, bg), [fg, bg]);
  const g = useMemo(() => grade(ratio), [ratio]);

  const remember = (pair: Pair) => {
    setRecent((prev) => {
      const next = [pair, ...prev.filter((p) => !(p.fg === pair.fg && p.bg === pair.bg))].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  useEffect(() => {
    const t = setTimeout(() => remember({ fg, bg }), 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fg, bg]);

  const applyHex = (which: "fg" | "bg", value: string) => {
    const norm = normalizeHex(value);
    if (which === "fg") {
      setFgInput(value);
      if (norm) {
        setFg(norm);
        setFgError(false);
      } else setFgError(true);
    } else {
      setBgInput(value);
      if (norm) {
        setBg(norm);
        setBgError(false);
      } else setBgError(true);
    }
  };

  const setPair = (pair: Pair) => {
    setFg(pair.fg);
    setBg(pair.bg);
    setFgInput(pair.fg);
    setBgInput(pair.bg);
    setFgError(false);
    setBgError(false);
    setFixedNote(null);
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(label);
    setTimeout(() => setCopied(null), 1800);
  };

  const fixTo = (target: number, label: string) => {
    const fixed = fixColor(fg, bg, target);
    if (fixed) {
      setPair({ fg: fixed, bg });
      setFixedNote(`Text color adjusted to ${fixed} — now passes ${label} (${contrastRatio(fixed, bg).toFixed(2)}:1). Same hue, only lightness changed.`);
    } else {
      setFixedNote("Could not reach that level by adjusting the text color alone — try a darker or lighter background too.");
    }
  };

  const swap = () => setPair({ fg: bg, bg: fg });

  const randomPair = () => {
    let a = randomHex();
    let b = randomHex();
    let guard = 0;
    while (contrastRatio(a, b) < 1.6 && guard < 50) {
      b = randomHex();
      guard++;
    }
    setPair({ fg: a, bg: b });
  };

  const cssSnippet = `/* Contrast ${ratio.toFixed(2)}:1 — ${g.label} */\ncolor: ${fg};\nbackground-color: ${bg};`;

  const ratioPct = Math.min(100, (ratio / 21) * 100);

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600">
            WCAG 2.1 · AA / AAA
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Color Contrast Checker
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Is your text actually readable? Pick a text color and a background color and get the
            exact contrast ratio, the WCAG verdict for normal and large text — and a one-click fix
            when your colors fail. Free, instant, nothing uploaded.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Controls */}
          <section className="space-y-6 lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Your colors
              </h2>

              {/* Text color */}
              <div className="mt-4">
                <label className="text-sm font-semibold text-slate-700">Text color</label>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    type="color"
                    value={fg}
                    onChange={(e) => setPair({ fg: e.target.value, bg })}
                    className="h-12 w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                    aria-label="Pick text color"
                  />
                  <input
                    value={fgInput}
                    onChange={(e) => applyHex("fg", e.target.value)}
                    spellCheck={false}
                    className={`h-12 flex-1 rounded-lg border px-3 font-mono text-sm uppercase ${
                      fgError ? "border-red-400 bg-red-50" : "border-slate-300"
                    }`}
                    aria-label="Text color hex"
                  />
                  <button
                    onClick={() => copy(fg, "Text hex copied")}
                    className="h-12 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Copy
                  </button>
                </div>
                {fgError && (
                  <p className="mt-1 text-xs text-red-600">Enter a valid hex, e.g. #1e293b or 1e293b.</p>
                )}
              </div>

              {/* Swap */}
              <div className="mt-4 flex justify-center">
                <button
                  onClick={swap}
                  className="rounded-full border border-slate-300 px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  ⇅ Swap colors
                </button>
              </div>

              {/* Background color */}
              <div className="mt-4">
                <label className="text-sm font-semibold text-slate-700">Background color</label>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    type="color"
                    value={bg}
                    onChange={(e) => setPair({ fg, bg: e.target.value })}
                    className="h-12 w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                    aria-label="Pick background color"
                  />
                  <input
                    value={bgInput}
                    onChange={(e) => applyHex("bg", e.target.value)}
                    spellCheck={false}
                    className={`h-12 flex-1 rounded-lg border px-3 font-mono text-sm uppercase ${
                      bgError ? "border-red-400 bg-red-50" : "border-slate-300"
                    }`}
                    aria-label="Background color hex"
                  />
                  <button
                    onClick={() => copy(bg, "Background hex copied")}
                    className="h-12 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Copy
                  </button>
                </div>
                {bgError && (
                  <p className="mt-1 text-xs text-red-600">Enter a valid hex, e.g. #f8fafc or f8fafc.</p>
                )}
              </div>

              <div className="mt-5 flex gap-2">
                <button
                  onClick={randomPair}
                  className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  🎲 Random pair
                </button>
                <button
                  onClick={() => copy(cssSnippet, "CSS copied")}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Copy CSS
                </button>
              </div>
              {copied && <p className="mt-2 text-center text-xs font-semibold text-emerald-600">✓ {copied}</p>}
            </div>

            {/* Presets */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Accessible pairs to try
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.name}
                    onClick={() => setPair({ fg: p.fg, bg: p.bg })}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-2 py-2 text-left hover:border-indigo-400"
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-base font-bold"
                      style={{ backgroundColor: p.bg, color: p.fg }}
                    >
                      Aa
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-slate-800">{p.name}</span>
                      <span className="block truncate font-mono text-[10px] text-slate-500">
                        {contrastRatio(p.fg, p.bg).toFixed(1)}:1
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Results */}
          <section className="space-y-6 lg:col-span-3">
            {/* Score */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold uppercase tracking-wide text-slate-500">
                    Contrast ratio
                  </p>
                  <p className="mt-1 text-5xl font-extrabold tracking-tight text-slate-900">
                    {ratio.toFixed(2)}
                    <span className="text-2xl text-slate-400"> : 1</span>
                  </p>
                  <span
                    className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-bold text-white ${g.color}`}
                  >
                    {g.label}
                  </span>
                  <p className="mt-2 max-w-md text-sm text-slate-600">{g.blurb}</p>
                </div>
                <div className="w-full sm:w-56">
                  <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${g.color}`}
                      style={{ width: `${ratioPct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] font-semibold text-slate-500">
                    <span>1:1</span>
                    <span>3:1</span>
                    <span>4.5:1</span>
                    <span>7:1</span>
                    <span>21:1</span>
                  </div>
                </div>
              </div>

              {/* Verdict table */}
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Normal text · AA (4.5:1)
                  </p>
                  <p className={`mt-1 text-lg font-extrabold ${verdict(ratio, 4.5) ? "text-emerald-600" : "text-red-600"}`}>
                    {verdict(ratio, 4.5) ? "✓ Pass" : "✗ Fail"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Normal text · AAA (7:1)
                  </p>
                  <p className={`mt-1 text-lg font-extrabold ${verdict(ratio, 7) ? "text-emerald-600" : "text-red-600"}`}>
                    {verdict(ratio, 7) ? "✓ Pass" : "✗ Fail"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Large text · AA (3:1)
                  </p>
                  <p className={`mt-1 text-lg font-extrabold ${verdict(ratio, 3) ? "text-emerald-600" : "text-red-600"}`}>
                    {verdict(ratio, 3) ? "✓ Pass" : "✗ Fail"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Large text · AAA (4.5:1)
                  </p>
                  <p className={`mt-1 text-lg font-extrabold ${verdict(ratio, 4.5) ? "text-emerald-600" : "text-red-600"}`}>
                    {verdict(ratio, 4.5) ? "✓ Pass" : "✗ Fail"}
                  </p>
                </div>
              </div>

              {/* Auto-fix */}
              {ratio < 7 && (
                <div className="mt-5 rounded-xl bg-indigo-50 p-4">
                  <p className="text-sm font-bold text-indigo-900">
                    {ratio < 4.5
                      ? "This pair fails AA — fix it in one click:"
                      : "Good — but you can reach AAA in one click:"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {ratio < 4.5 && (
                      <button
                        onClick={() => fixTo(4.5, "AA")}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
                      >
                        Fix to pass AA (4.5:1)
                      </button>
                    )}
                    <button
                      onClick={() => fixTo(7, "AAA")}
                      className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-indigo-700 ring-1 ring-indigo-300 hover:bg-indigo-100"
                    >
                      Fix to pass AAA (7:1)
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-indigo-700">
                    The fix keeps your hue and only adjusts lightness — the smallest change that passes.
                  </p>
                  {fixedNote && <p className="mt-2 text-sm font-semibold text-indigo-900">{fixedNote}</p>}
                </div>
              )}
            </div>

            {/* Live preview */}
            <div
              className="rounded-2xl border border-slate-200 p-6 shadow-sm transition-colors"
              style={{ backgroundColor: bg, color: fg }}
            >
              <p className="text-xs font-bold uppercase tracking-widest opacity-70">Live preview — your colors</p>
              <h2 className="mt-3 text-3xl font-extrabold leading-tight">
                Design is how it works — and how it reads.
              </h2>
              <p className="mt-3 text-base leading-relaxed opacity-90">
                This is what body copy looks like in your colors. If you can read this sentence
                comfortably at a glance, your users probably can too. Roughly 1 in 12 men and
                1 in 200 women have some form of color vision deficiency — contrast is what keeps
                text readable for everyone.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <span
                  className="rounded-full px-4 py-2 text-sm font-bold"
                  style={{ backgroundColor: fg, color: bg }}
                >
                  Button in your colors
                </span>
                <span className="rounded-full px-4 py-2 text-sm font-bold underline">A link in your colors</span>
              </div>
              <p className="mt-5 text-sm opacity-75">
                Small text · 14px — the hardest size to read when contrast is low.
              </p>
            </div>

            {/* CSS snippet */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Copy the CSS</h2>
                <button
                  onClick={() => copy(cssSnippet, "CSS copied")}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Copy
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-sm text-emerald-300">
                {cssSnippet}
              </pre>
            </div>
          </section>
        </div>

        {/* Recent pairs */}
        {recent.length > 0 && (
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              Recently checked pairs
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {recent.map((p, i) => (
                <button
                  key={`${p.fg}-${p.bg}-${i}`}
                  onClick={() => setPair(p)}
                  className="flex items-center gap-2 rounded-full border border-slate-200 py-1.5 pl-1.5 pr-3 text-xs font-semibold text-slate-700 hover:border-indigo-400"
                  title={`${p.fg} on ${p.bg} — ${contrastRatio(p.fg, p.bg).toFixed(2)}:1`}
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ring-1 ring-slate-300"
                    style={{ backgroundColor: p.bg, color: p.fg }}
                  >
                    Aa
                  </span>
                  {p.fg} on {p.bg}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Explainer */}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">What do AA and AAA actually mean?</h2>
          <div className="mt-4 grid gap-4 text-sm leading-relaxed text-slate-600 md:grid-cols-3">
            <div>
              <p className="font-bold text-slate-900">WCAG AA — the standard</p>
              <p className="mt-1">
                Normal text needs a contrast ratio of at least <strong>4.5:1</strong>; large text
                (18pt, or 14pt bold) needs <strong>3:1</strong>. This is the level most laws and
                company policies require.
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-900">WCAG AAA — the gold level</p>
              <p className="mt-1">
                Normal text needs <strong>7:1</strong>, large text <strong>4.5:1</strong>. Aim for
                this for body copy when you can — it is noticeably easier to read for everyone.
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-900">Why it matters</p>
              <p className="mt-1">
                Low contrast is the most common accessibility failure on the web. It affects
                people with low vision, older readers, and anyone reading on a phone in bright
                sunlight.
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-8 text-center text-xs text-slate-400">
          Built with Next.js + TypeScript + Tailwind CSS · 100% client-side — your colors never
          leave your browser.
        </footer>
      </div>
    </main>
  );
}
