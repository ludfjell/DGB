# CLAUDE.md – DGB – Mat & Vinstue

Static, multilingual site (front page, menu page and history page per language) for the restaurant DGB – Mat & Vinstue (also known as Det gamle bageri) in Drøbak. Eleventy 3, Nunjucks, plain CSS, GitHub Pages via GitHub Actions. README.md explains the system and the launch checklist.

## Rules

- **Menu changes are made only in `content/meny.yml`.** It is the single source for the website menu, the PDF menus and the structured data. Never create other copies of menu data (no JSON exports, no hardcoded dishes, no menu images).
- **Never hardcode copy in templates.** Every visible string, alt text and fact lives in `content/`: page text and labels in `content/tekst/<lang>.yml`, facts in `content/fakta.yml`, the menu in `content/meny.yml`. Templates only render data.
- **Every content change updates all languages in the same commit.** Translate it yourself and tell the user which translations you are unsure of.
- **Never guess prices or allergens.** If something is unclear, leave it out, mark it `TODO` and ask the user.
- **The Norwegian menu text is the proofread summer 2026 version** (handoff from 2026-10-26). Never revert it towards the old PowerPoint menu, and do not reword it without the user. Translations into other languages are ours to write.
- **Opening hour exceptions go in `content/fakta.yml` → `exceptions`** (from/to, closed or opens/closes, optional note per language). The site shows the next 60 days and hides past exceptions; the nightly workflow rebuilds the site so this stays correct.
- **Design changes happen only in templates (`src/`) and CSS (`src/assets/`).** Content files must not need changes for a redesign.
- **Before committing:** run `npm run validate` and `npm run build` (and `npm run pdf` when the menu or print template changed). Then commit with a clear message and push to `main`. Deployment is automatic.
- Placeholders are written `[PLACEHOLDER: …]`. The build lists the remaining ones.

## How to add a language (example: German)

1. `content/fakta.yml` → `languages`: add `{ code: "de", htmlLang: "de", locale: "de-DE", path: "/de/" }`.
2. Create `content/tekst/de.yml` with the same keys as `no.yml` (new slugs, `print.pdfFilename: speisekarte-de`).
3. Add `de:` to the text fields in `content/meny.yml` (and optionally to `cuisine` and exception notes in `fakta.yml`).
4. If Pages CMS is in use, add a `de` field to the `tekst` and `tekstlang` components in `.pages.yml`.

Missing translations fall back to English, then Norwegian, and are listed as warnings. No template changes.

## Structure

- `content/` – fakta.yml, meny.yml, tekst/no.yml, tekst/en.yml, media/ (images, downloaded from the old Squarespace site)
- `lib/` – `content.js` (YAML loading), `validate.js` (all checks; errors stop the build), `i18n.js` (fallback, `{phone}`-style tokens), `menu.js`, `hours.js`, `images.js` (eleventy-img), `jsonld.js` (Restaurant on the front page, Menu on the menu page), `llms.js`, `site.js` (builds the page objects – front page, menu page and history page per language – for the templates), `webmenu.js` (groups menu sections into the tabs from `src/_data/webLayout.js`)
- `src/` – `base.njk` layout (header, footer, the dialog for booking/opening hours/photos), `macros.njk` (menu tabs, dishes, drawings), `index.njk` (front page per language), `meny.njk` (menu page per language, at the menu section's slug: /meny/, /en/menu/), `historie.njk` (history page at `historyPage.slug`: /historie/, /en/history/), `manifest.njk`, `print.njk` (print menu → PDF), `redirect.njk`, `sitemap.njk`, `robots.njk`, `llms.njk`, `assets/` (CSS, `site.js` – dialog, today's hours, menu tabs, photo strip – and the language-switch script), `static/` (favicons, copied to the site root)
- `scripts/validate.js`, `scripts/pdf.js` (Puppeteer; serves `_site` under the path prefix and prints `/print/<lang>/` to `/pdf/<pdfFilename>.pdf`; stops if a sheet's content does not fit on A4)
- `src/_data/printLayout.js` – which menu sections go on which A4 sheet of the PDF (design only); `lib/print.js` turns it into sheets. Sections not placed there land on an extra sheet.
- Fonts: website – Newsreader (headings, serif), Bricolage Grotesque (navigation, menu), Schibsted Grotesk (body text) and DM Mono; print menu – Fraunces and Archivo. All self-hosted from `@fontsource` via `src/assets/fonts.css`. The accent colour is `--aksent` at the top of `src/assets/style.css`.
- `src/_data/webLayout.js` – website design choices: which menu sections go under which tab (front page: a selection; menu page: everything with `web: true`, unplaced sections get their own tab), the photo strip, and which family drawing goes where. Tab names are in `menu.groups` in the language files. `src/assets/img/tegninger/` – the family drawings (coloured with the accent by an SVG filter).
- `site.config.js` – `siteUrl` (the single setting for domain + path prefix), time zone, exception window, old-URL redirects
- Today's opening hours: the build writes the next 60 days into each page (`#hours-data`), and `src/assets/site.js` shows today's line. With `callAheadOnHolidays: true` in fakta.yml, holidays and January–February say «Ring for dagens tider» unless an exception says otherwise.
- `.github/workflows/deploy.yml` – push to main, nightly cron, manual: install → validate → build → PDFs → deploy

## Commands

- `npm run validate` – check content only
- `npm start` – dev server at http://localhost:8080/DGB/
- `npm run build` – Eleventy build (validates first) into `_site/`
- `npm run pdf` – PDFs from the built print pages (run after build)
- `BUILD_DATE=YYYY-MM-DD npm run build` – build as if it were another day (test opening-hour exceptions)

## Conventions

- Translatable fields in fakta.yml/meny.yml: `{ no: "...", en: "..." }`. Norwegian (the default language) is required.
- Language files share the same keys. Tokens `{name}`, `{phone}`, `{email}`, `{address}` are filled in from fakta.yml; `{amount}` in `menu.price`.
- Allergen codes are the restaurant's own 17 codes, the same in every language; only the legend is translated.
- Nunjucks runs with `throwOnUndefined`, so a template that refers to a missing text key fails the build.
- While `launched: false`, every page gets `noindex`. At launch: `siteUrl` → `https://www.detgamlebageri.no/` and `launched: true` (see README).
- Open questions (allergens) are marked `TODO` at the top of `content/meny.yml`.
