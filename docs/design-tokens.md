# Design tokens

The source of truth is [`src/app/globals.css`](../src/app/globals.css). This page says where the values come from and how to use them.

## Colour

The hues come from two combinations in Figma's colour library (https://www.figma.com/resource-library/color-combinations/), which share the sky blue:

| Combination | Colours | Used for |
|---|---|---|
| Cobalt sky | cobalt `#0047AB`, sky `#82C8E5`, slate `#6D8196` | the tint, data, secondary text |
| Wildflower meadow | buttercup `#FDB813`, sky `#82C8E5` | highlights |

| Token | Light | Dark | Meaning |
|---|---|---|---|
| `--tint` | `#0047AB` | `#82C8E5` | act here, or selected |
| `--gold` | `#FDB813` | `#FDB813` | a highlight; never text on a light surface |
| `--muted` | `#55677A` | `#9DABB9` | secondary text (slate, adjusted for contrast) |
| `--ground` / `--card` / `--inset` | `#F4F6F9` / `#FFFFFF` / `#F4F6F9` | `#0A0B0D` / `#17191C` / `#202327` | page, surface, block inside a surface |
| `--fill` | `#E7EBF0` | `#26292E` | grey buttons, tracks, inputs |

Surfaces are told apart by a step in tone, not by borders or shadows. A shadow means something floats (a sheet, a control's thumb).

A lesson strip uses four colours by who is working: buttercup opens and closes, cobalt is the teacher showing, slate is the students doing, sky checks understanding.

## Type

The system face first (San Francisco on Apple devices), Inter elsewhere, with Noto Sans Devanagari, Noto Sans Tamil and Noto Nastaliq Urdu. Tracking tightens as size grows, except in Devanagari and Tamil, which also get more line height for their marks.

## Motion

- Controls answer on press (scale 0.96) and spring back.
- The house spring is critically damped: no overshoot. Only a sheet that a finger has thrown uses its velocity, projected to where it would come to rest.
- Things leave the way they came: a sheet goes back down, a disclosure closes upwards.
- `prefers-reduced-motion` replaces movement with short fades; `prefers-reduced-transparency` makes the bars solid; `prefers-contrast: more` adds outlines.

## Logo

Two people side by side whose shoulders make an open book: [`src/app/icon.svg`](../src/app/icon.svg), and `Mark` in [`src/components/brand.tsx`](../src/components/brand.tsx).
