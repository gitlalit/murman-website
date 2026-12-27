# Instructions for Claude working on this repository

This repository is the live website for Murman Engineering India Pvt Ltd (www.murmanengineering.com, GitHub Pages). Plain static HTML, CSS and JS.

- Before any change, read PRODUCT.md (facts and claims) and DESIGN.md (design system and rules).
- The pages are generated from fragments by a small Python build kept in the Claude project "Murman" (build.py, art.py, pages/). Change the fragment and rebuild when you have the build; edit the HTML directly when you do not, and keep header and footer identical on every page.
- Reuse assets/site.css and assets/site.js. Put new components in site.css; do not add per-page stylesheets.
- Never use em dashes in site copy. Plain, direct sentences. No banyan; the brand line is "Engineering greener buildings".
- Commercial buildings only. Name no person except Murarilal Kumawat. Do not name material makers until a partnership is signed.
- Phone for all purposes: +91 88283 81670 (WhatsApp 918828381670). Email: info@murmanengineering.com.
- Check every page at 1400px and 390px wide with no sideways scroll before committing.
- Do not delete CNAME or .nojekyll.
- Every page carries the Google Analytics tag (G-ZYKR4YRTDZ) right after <head>. Events in site.js: whatsapp_click, phone_click, linkedin_click, generate_lead, meeting_request_prepared.
- Add every new page to sitemap.xml and llms.txt.
- GSAP, ScrollTrigger and Lenis are stored in assets/vendor and three.js is bundled into assets/building3d-scene.js; do not load libraries from outside servers.
- Service names in visible text: Green rating and FSI, Low-carbon materials and fit-out, Roof cooling and retrofit. The old names Plan green, Build clean and Run cool survive only in URLs.
- Copy budgets: hero lead 20 words, section lead 25, paragraph 45, bullet 9. Say what the client is handed before how it is done.
