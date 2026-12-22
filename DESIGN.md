# ORBE: design system

Quiet-luxury watch house at night, told in chapters. Product photos carry the story; a real-time 3D watch appears only in the configurator. Dark vitrines alternate with ivory editorial spreads. Reference grammar: chaptered luxury watch sites (hero product, material chooser, full-bleed macro film, ivory history spread, numbered detail list, movement seal). No brand identity is borrowed.

## Color
| Token | Value | Use |
|---|---|---|
| night | #070B14 | ground, dark chapters |
| night-2 / night-3 | #0C1322 / #16213A | configurator panel, radial glow behind the watch |
| ivory / ivory-2 | #F2ECE0 / #E6DECE | atelier, details, FAQ |
| ink | #141A26 | text on ivory |
| copper | #C98D66 | eyebrows, active states, seconds hand on dark |
| copper-deep | #8A5233 | the same on ivory |
| gray / gray-deep | #A8A197 / #5B554C | secondary text |

Copper is the only accent.

## Type
- Plus Jakarta Sans only (variable 300–600, self-hosted), chosen by the user. Its word space is narrow, so body gets word-spacing .04em and display .1em.
- Every title (display, h2, h3, step titles) is uppercase, tracking -0.015em; sizes are smaller than they would be in lowercase.
- Hero h1: uppercase, weight 700, two lines, clamp(2rem, 4.5vw, 5.5rem). Other display titles stay at weight 300.
- H2: 300, clamp(1.9rem, 3.7vw, 4rem).
- Eyebrows and labels: 500, caps, .74rem, tracking .18em.
- Body: 400, 1rem/1.6, at 74% ivory.

## Signature
- Photo-led: the hero, the manifesto and the finale use AI product photos (Figma). The 3D watch lives only in the configurator, where it earns its place. The user rejected the 3D watch flying through the page and the dawn/orbit backgrounds as strange.

## Components
- Buttons: pill, fixed 3.25rem height, inline-flex centered. Paired CTAs sit in one `.cta` flex row, so they always share a baseline. Entrance motion moves the whole group, never one button.
- Options: real radio inputs under 6px-radius tiles and swatch rows with a copper border when checked.
- 3D watch: `src/scene.js`. Sections mark `[data-watch-slot]` boxes (width = case diameter, `data-rot` = angle). The watch flies to the slot nearest the viewport center and fades out where there is none.
- Product photos for collections are rendered from the same 3D model (`assets/media/models`).

- Case back: `yawTarget` in `src/scene.js` is the only front/back state; the button label follows `onFace`.
- Concept seal (`.seal-tag`) sits in the header; every WhatsApp button opens the `#demo` dialog.
- Uppercase titles use line-height 1.16 to 1.18 so accents never clip.

## Motion
- Lenis smooth scroll plus GSAP ScrollTrigger, `expo.out` entrances.
- Titles rise line by line from a mask (SplitText).
- Scrubbed reveals: film frame opens to full bleed, movement photo grows from a circle, atelier photo zooms out, collections track runs horizontally.
- Reduced motion: no Lenis, no scrubs, watch shows a fixed 10:09, film does not autoplay.
