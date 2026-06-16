# ResumeFit AI — Design System

This project must feel like a premium, modern SaaS: dark-mode-first, minimalist, generous spacing, excellent typography, and subtle but high-quality motion.

## Principles

- **Dark-first**: all pages default to a dark UI. Avoid `dark:` variants unless a future light mode is explicitly added.
- **Clarity over decoration**: every UI element should increase comprehension and conversion.
- **Content density is intentional**: prefer whitespace, short lines, and scannable sections.
- **Performance first**: keep JavaScript in React Islands only. Everything else should be Astro-rendered.

## Layout

- Max readable content width: `max-w-6xl` for marketing pages; tighter `max-w-5xl` for long-form SEO pages.
- Section spacing: `py-16` mobile, `py-24` desktop.
- Use clear hierarchy: big headline, short subhead, then CTAs.

## Typography

- Use system font stack via Tailwind defaults (`font-sans`).
- Headings: `tracking-tight`, balanced line length, avoid all-caps.
- Body: `text-zinc-300` with strong contrast and comfortable line-height.

## Color & Surfaces (Tailwind primitives only)

- Background: `bg-zinc-950`
- Surface: `bg-white/5` and borders `border-white/10`
- Text: `text-zinc-50` / `text-zinc-300` / muted `text-zinc-400`
- Primary accent: indigo/violet spectrum (use Tailwind opacity + gradients; do not introduce custom hex colors).
- Success: emerald; Warning: amber; Error: rose.

## Gradients

- Gradients should be soft and low opacity; prefer background glows over heavy fills.
- Use `from-indigo-500/20 via-fuchsia-500/10 to-emerald-500/10` patterns.

## Motion

- Default transitions: `transition` + `duration-200` / `duration-300`.
- Use subtle float/shine effects for hero preview only.
- Respect reduced motion: keep animations purely decorative.

## Components

- Buttons: clear hierarchy (`primary`, `secondary`, `ghost`).
- Cards: simple, rounded (`rounded-2xl`), thin border, slight blur only when needed.
- Inputs: large touch targets, visible focus rings (`focus-visible:ring-2`).

## Content & Conversion

- Landing page should quickly communicate “upload resume + paste JD → actionable plan”.
- Show a **sample report preview** (animated) before asking for signup.
- Defer auth gating until users feel value; use soft prompts (e.g., “Save report” requires signup).
