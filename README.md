# Color Contrast Checker 🎨

**Is your text actually readable? Check any text & background color pair against WCAG — instantly.**

Pick two colors and get the exact contrast ratio, AA / AAA verdicts for normal and large text, a live preview of your colors in action — and a one-click fix when your colors fail. No sign-up, no uploads, no API keys.

👉 **Live demo:** https://color-contrast-checker-five.vercel.app/

## What it does

- **Exact WCAG contrast ratio** — computed with the official WCAG 2.1 relative-luminance formula (verified: black on white = 21.00:1).
- **AA / AAA verdicts** — separate pass/fail for normal text (AA 4.5:1, AAA 7:1) and large text (AA 3:1, AAA 4.5:1), with a plain-English explanation of what each level means.
- **One-click auto-fix** — failing AA or AAA? One click adjusts your text color (same hue, only lightness changed — the smallest change that passes) until it passes.
- **Live preview** — see a heading, body copy, button and link rendered in your exact colors, so you can judge readability with your own eyes.
- **Color pickers + hex input** — native color picker or type any hex (3- or 6-digit), with validation and copy buttons.
- **Swap & random** — swap text/background in one click, or roll a random pair to explore.
- **10 accessible starter palettes** — curated pairs that already pass, each labelled with its ratio.
- **Copy the CSS** — one click copies `color` / `background-color` plus the ratio as a comment.
- **Recently checked pairs** — your last 8 pairs are remembered locally (localStorage) for quick re-checks.
- **Private by design** — everything runs 100% client-side. Your colors never leave your browser.

## Why it exists

Low contrast is the most common accessibility failure on the web. It affects people with low vision, older readers, anyone on a phone in bright sunlight — roughly 1 in 12 men and 1 in 200 women have some form of color vision deficiency. Most designers check contrast by eye; this tool gives you the number, the verdict, and the fix.

## Tech stack

- [Next.js 14](https://nextjs.org/) (App Router) + React 18
- TypeScript
- Tailwind CSS
- Fully client-side — no backend, no API keys, no database

## Run it locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```
