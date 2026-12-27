# Murman website design system (December 2026)

Read this before adding or changing any page. Every page uses `assets/site.css` and `assets/site.js`.

## World
The drawing set a developer and an architect read every day: sections, schedules, area statements. One drawn commercial building appears through the site and changes with the work being described.

## Colour (brand kit only)
| Token | Value | Role |
|---|---|---|
| `--navy` | #070F5A | headings, primary buttons, the line in drawings, navy bands |
| `--blue` | #004AAD | links, focus, "cool" and "after" in drawings, figures on light grounds |
| `--tan` | #B8987F | "heat" and "before" in drawings, markers, accents on navy. Never text on white |
| `--tan-deep` | #7A5C43 | tan that passes contrast as small text on white |
| `--tan-tint` | #F5F0EC | warm section ground |
| `--cool` | #E6EEF9 | pale blue section ground |
| `--ink`, `--ink-2` | #15183A, #4A4D66 | body and secondary text |
| `--line` | #D9DBE7 | hairlines |
Tan always means heat or before. Blue always means cool or after. Do not swap them.

## Type
Montserrat (600, 700, 800) for headings and figures. DM Sans (400, 500, 700) for reading. Sentence case everywhere. No all-caps labels, no small label above a heading.

## Layout
1200px wrap. Sections alternate white, `sec tint`, `sec cool`, `sec navy`; never two navy in a row; each page ends with the navy enquiry band. Radius 6px on controls, 14px on panels. Hairlines before shadows.

## Components
See the class list at the top of each block in `site.css`: `page-hero`, `sec-head`, `split`, `tiles`, `sched`, `steps`, `stmt` (statement of returns), `table-wrap`, `ba` (before and after), `draw`, `plain`, `person`, `faq`, `jump`, `cta-band`, `form-card`, `walk` (the building walkthrough on the home page), `calc` (quick FSI estimate), `logos`.

## Rules
- One bold element per page: the drawing. Everything else stays quiet.
- Numbered markers only for real sequences (`steps`).
- Every figure carries its source beside it (`src`).
- Drawings of buildings are labelled "Illustrative building, not a Murman project". No stock or AI photographs of buildings other than the home cover illustration, which is labelled "Concept illustration".
- Motion (assets/motion.css, motion.js): things are drawn in once (rules extend, drawings stroke in, sheets of paper settle); the next section's ground arrives on the letterhead diagonal; Lenis smooth scrolling on fine pointers; a reading-progress line; a journey rail on the home page; page changes use view transitions. With reduced motion or no script, everything is simply there.
- The home page building is a three.js model (assets/building3d.js loads assets/building3d-scene.js only where `.walk-fig` exists; source in src3d/). The SVG drawing stays as the fallback.
- Services are told as three moments: Before you build (Green rating and FSI), While you build (Low-carbon materials and fit-out), After you build (Roof cooling and retrofit). Lead each with what the client is handed, drawn as an `.artefact` tagged Example (assets/extra.css).
- Contrast at least 4.5:1 for text. Every page works at 390px with no sideways scroll.
