# Design

The portal shares one look with [www.nyc-dssg.org](https://www.nyc-dssg.org): navy night,
orange sun. The code is the source of truth. If this page disagrees with
`src/app/index.css` or `src/app/neon.css`, the code wins and this page needs a fix.

## Two layers

- `src/app/index.css` holds the tokens and base styles (the light version, used in print).
- `src/app/neon.css` re-points those colours for screens, which gives the dark neon look.

Use the existing Tailwind colour utilities and both layers keep working. A hard-coded hex in
a component will not follow the theme.

## Colour (screen)

| Role | Value |
|---|---|
| Background | `#03132e` rising to `#0d396a` |
| Card surface | `#0a2146`, border `#2c5288` |
| Body text | `#d7e7fc`, headings `#fff` |
| Blue accent | `#4c9bff` |
| Orange accent | `#ff9c54` |

Brand colours in print and logos: blue `#002D72`, orange `#F47E2D`.

## Type

- Headings: Orbitron, uppercase.
- Body: Inter.
- Small arcade labels: VT323.

## Signature pieces

- **Matrix rain** in the side margins only, never over text (`components/layout/MarginRain.tsx`).
- **Vitruvian Sun** beside the sign-in forms (`components/auth/AuthBrand.tsx`).
- **Fade up on scroll** for cards and sections (`components/layout/RevealOnScroll.tsx`).

## Rules

- Motion respects `prefers-reduced-motion`.
- Keep the visible focus outline and label every control. Dialogs close with Escape.
- Check every visual change at phone and desktop widths.
- Say what happens next in plain words. No invented numbers or people.
- **(draft proposal)** New screens reuse `bento-card` and the button classes before adding
  new styles.
