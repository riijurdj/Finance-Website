---
version: "alpha"
name: "Futuristic UI Glassmorphism"
description: "Glassmorphism landing page, futuristic glass ui, transparent panels, blur effects, glowing edges, dark background, 3d interface. Ideal for landing pages, modern websites. AI-ready template."
colors:
  primary: "#020814"
  secondary: "#FFFFFF"
  tertiary: "#00F0FF"
  neutral: "#000000"
typography:
  h1:
    fontFamily: Exo 2
    fontSize: 2.5rem
    fontWeight: 700
  body-md:
    fontFamily: Exo 2
    fontSize: 1rem
    fontWeight: 400
rounded:
  sm: 16px
  md: 32px
  lg: 48px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral}"
    rounded: "{rounded.sm}"
    padding: 12px
---

## Overview

Glassmorphism landing page, futuristic glass ui, transparent panels, blur effects, glowing edges, dark background, 3d interface. Ideal for landing pages, modern websites, AI-ready template. Glassmorphism didn't emerge from nowhere. It's the logical endpoint of a decades-long oscillation between flat and dimensional UI. Apple's iOS 7 introduced translucent panels in 2013 — a quiet rebellion against skeuomorphism that planted the seed. But the futuristic variant? That owes more to science fiction than to Cupertino. Think Minority Report interfaces, holographic HUDs in Iron Man, the layered transparency of Blade Runner 2049's data screens. Designers watched those films and thought: what if software actually felt like that?

The technical unlock came around 2020 when backdrop-filter finally shipped across browsers without catastrophic performance hits. Suddenly you could layer frosted panels over dynamic backgrounds without faking it with static blurs. The aesthetic exploded on Dribbble, got a name, got overused, got dismissed — and then matured.

What survived the hype cycle is the futuristic strain. Not the soft pastel cards of 2021, but something harder-edged. Panels with subtle luminous borders, dark substrates, chromatic refractions at the edges. It stopped trying to look like frosted glass and started looking like engineered light. That's where it lives now — at the intersection of material honesty and speculative fiction.

- Density: 5/10 — Balanced
- Variance: 4/10 — Moderate
- Motion: 8/10 — Cinematic

- **Style:** Futuristic, Analytical, Cinematic
- **Keywords:** glassmorphism, futuristic, ui, glass, transparent, blur, glowing, 3d
- **Era:** Future Glass
- **Light/Dark:** ✗ No / ✓ Full

## Colors

- **Background** (#020814) — Primary background surface
- **Text** (#FFFFFF) — Primary text color
- **Accent** (#00F0FF) — Primary accent, CTAs and interactive elements
- **Glass White** (#FFFFFF10) — Secondary surface
- **Border Glow** (#00F0FF80) — Extended palette, decorative use
- **Shadow** (#000000) — Extended palette, decorative use


## Typography

- **Display / Hero:** Exo 2 — Weight 700, tight tracking, used for headline impact
- **Body:** Exo 2 — Weight 400, 16px/1.6 line-height, max 72ch per line
- **UI Labels / Captions:** Exo 2 — 0.875rem, weight 500, slight letter-spacing
- **Monospace:** JetBrains Mono — Used for code, metadata, and technical values

Scale:
- Hero: clamp(2.5rem, 5vw, 4rem)
- H1: 2.25rem
- H2: 1.5rem
- Body: 1rem / 1.6
- Small: 0.875rem


## Layout

- **Grid:** CSS Grid primary. Max-width containment: 1280px centered with 1.5rem side padding.
- **Spacing rhythm:** Balanced. Base unit: 0.5rem (8px).
- **Section vertical gaps:** clamp(4rem, 8vw, 8rem).
- **Hero layout:** Split-screen (text left, visual right).
- **Feature sections:** Zig-zag alternating text+image rows. No 3-equal-columns.
- **Mobile collapse:** All multi-column layouts collapse below 768px. No horizontal overflow.
- **z-index contract:** base (0) / sticky-nav (100) / overlay (200) / modal (300) / toast (500).


## Elevation & Depth

Isometric 3D rendered assets, glowing circuit board traces, glass-like panels, luminous neon, internal luminescence.

- **Physics:** Spring — stiffness 120, damping 20. Confident, weighted transitions.
- **Entry animations:** Fade + translate-Y (16px → 0) over 540ms ease-out. Staggered cascades for lists: 120ms between items.
- **Hover states:** Scale(1.03) + shadow lift over 200ms.
- **Page transitions:** Fade + slide (300ms).
- **Performance:** Only transform and opacity animated. No layout-triggering properties.


## 3D Visual System

The interface must use genuine real-time 3D visual effects rather than
simulated 3D styling. The 3D visual layer should use WebGL/Three.js where
appropriate.

**3D Environment**
- Use a perspective camera for the primary 3D scene.
- Establish a real spatial coordinate system with foreground, midground,
  and background layers.
- Use depth-separated visual elements rather than placing everything on
  a single 2D plane.
- Use subtle camera parallax based on pointer movement.
- Camera movement must remain restrained and cinematic.
- Do not rotate the entire interface aggressively.

**Glass Depth** — glass panels must visually communicate physical depth:
layered translucent surfaces, backdrop blur, subtle internal highlights,
edge illumination, depth-aware shadows, specular highlights, controlled
refraction where technically practical, layered borders, inner glow, outer
ambient glow. Glass should not look like a flat rectangle with opacity.

**3D Glass Card Behavior** — primary cards have subtle 3D spatial behavior
on pointer movement: the card rotates subtly around X/Y axes, follows
pointer position with restrained parallax, internal lighting shifts
according to pointer position, glass highlights move across the surface,
background elements respond at a different depth, shadows respond subtly
to perceived light direction. Maximum rotation: X ±4°, Y ±4°. Do not use
excessive tilt.

**3D Layer Structure** — multiple visual depth layers, moving at different
rates to create genuine depth perception:
- *Background:* deep dark environment, extremely subtle atmospheric
  gradient, distant particles, faint technical geometry.
- *Midground:* holographic rings, floating technical elements, luminous
  traces, translucent geometric structures.
- *Foreground:* primary glass panels, interactive UI, luminous edge
  highlights.

**Ambient 3D Objects** — subtle floating 3D elements around major
interface sections: thin geometric rings, torus-like structures,
transparent spheres, wireframe geometry, holographic planes, technical
radial structures, small luminous particles, thin circuit-like paths.
These stay secondary to the actual UI — do not turn the page into visual
noise.

**Dynamic Lighting** — dynamic light sources producing cyan rim lighting,
subtle white highlights, controlled orange/amber secondary lighting,
moving light reflections across glass, depth separation. Subtle and
cinematic, never garish.

**Particle System** — a restrained GPU-friendly particle system: moves
slowly, has depth, responds subtly to pointer movement, reacts to major
assistant/interaction states where applicable, creates atmospheric depth.
Not a generic star-field effect everywhere.

**3D Animation** — communicates physical presence: slow orbital motion,
floating motion, subtle rotation, depth movement, parallax, light
movement, particle drift, spring-based interaction. Must never feel like a
decorative CSS loop.

**Interaction** — pointer movement influences the 3D environment through
camera parallax, object rotation, lighting direction, glass highlight
position, particle displacement. The response must be subtle — the UI
should feel responsive to the user's presence, not driven by the cursor.

**Performance** — 3D effects must not compromise application usability:
cap device pixel ratio, use GPU-efficient rendering, use instancing where
appropriate, dispose Three.js resources correctly, pause unnecessary
animation when elements are not visible, provide reduced-motion behavior,
provide a lower-quality fallback for weak devices, avoid unnecessary React
re-renders. The application must remain responsive while the 3D layer is
active.

**Reduced Motion** — when `prefers-reduced-motion` is enabled: disable or
significantly reduce camera movement, disable aggressive object rotation,
reduce particle movement, reduce animated lighting, while preserving glass
appearance and functionality.

**Implementation Rule** — do not interpret "3D" as `transform:
perspective()`, simple `rotateX()`/`rotateY()`, a static 3D image, a GIF, a
video, or a flat SVG pretending to be 3D. Those may be used as supporting
effects, but the primary 3D environment must use actual spatial rendering
(WebGL) where a 3D scene is specified.


## Shapes

Base corner radius: 16px. See rounded tokens in front matter for the full scale.


## Components

- **Primary Button:** Rounded (16px) shape. Accent color fill. Hover: 8% darken + subtle lift shadow. Active: -1px translate tactile press. Font weight 600. No outer glows.
- **Secondary / Ghost Button:** Outline variant. 1.5px border in muted color. Text in primary color. Hover: subtle background fill.
- **Cards:** Rounded (16px) corners. Surface background. Subtle shadow (0 2px 12px rgba(0,0,0,0.06)). 1px border stroke.
- **Inputs:** Label above input. 1px border stroke. Focus ring: 2px accent color offset 2px. Error text below in semantic red. No floating labels.
- **Navigation:** Primary surface background. Active item: accent color indicator. Font weight 500 when active.
- **Skeletons:** Shimmer animation matching component dimensions. No circular spinners.
- **Empty States:** Icon-based composition with descriptive text and action button.


## Do's and Don'ts

- No emojis in UI — use icon system only (Lucide, Heroicons)
- No pure black (#000000) — use off-black or charcoal variants
- No oversaturated accent colors (saturation cap: 80%)
- No 3-column equal-width feature layouts — use zig-zag or asymmetric grid
- No `h-screen` — use `min-h-[100dvh]`
- No AI copywriting clichés: "Elevate", "Seamless", "Unleash", "Next-Gen"
- No broken external image links — use picsum.photos or inline SVG
- No generic lorem ipsum in demos

- Do Dark background
- Do Frosted glass containers (blur)
- Do Glowing borders/edges
- Do Floating elements with depth
- Do Clean sans-serif typography


## Use Case

Landing pages, Modern websites


TECHNICAL SPECS
CSS

background-color: #020814; color: #FFFFFF; font-family: 'Exo 2', sans-serif; background: rgba(255, 255, 255, 0.05); backdrop-filter: blur(10px); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 16px;

VARIABLES

--bg-dark: #020814, --glass-fill: rgba(255,255,255,0.05), --border-glow: rgba(0,240,255,0.5), --accent-cyan: #00F0FF, --blur-amt: 12px

CHECKLIST

☐ Dark background, ☐ Frosted glass containers (blur), ☐ Glowing borders/edges, ☐ Floating elements with depth, ☐ Clean sans-serif typography


COLORS

PRIMARY

#020814
#FFFFFF
#00F0FF

SECONDARY

#FFFFFF
#00F0FF
#000000

EFFECTS

Isometric 3D rendered assets, glowing circuit board traces, glass-like panels, luminous neon, internal luminescence.

LIGHT/DARK

✗ No / ✓ Full
