// Builds everything the templates need: a front page, a menu page and a history page per language.
// Templates only render this data; all text comes from content/.
import { defaultLanguage, fallbackChain, interpolate, mergeTrees, pick } from "./i18n.js";
import { dailyRows, exceptionRows, openingHoursSpecification, schedule, specialOpeningHoursSpecification, todayIn, upcomingExceptions, weeklyRows } from "./hours.js";
import { largestRendition, pictureHtml, processImages } from "./images.js";
import { menuJsonLd, restaurantJsonLd } from "./jsonld.js";
import { buildLlms } from "./llms.js";
import { resolveMenu } from "./menu.js";

// The page script looks up today's hours in this many days ahead, so the site stays right
// for a while even if the nightly rebuild stops.
const SCHEDULE_DAYS = 60;
const PHOTO_SIZES = "(max-width: 650px) 76vw, (max-width: 820px) 50vw, 40vw";

// Text tree for one language with fallback filled in (English, then Norwegian).
export function textFor(code, content) {
  return mergeTrees(fallbackChain(code, content.fakta).map((c) => content.tekst[c]));
}

// Print pages and PDF file names per language – used by scripts/pdf.js.
export function printTargets(content) {
  return content.fakta.languages.map((lang) => ({
    code: lang.code,
    printPath: `print/${lang.code}/`,
    pdfFile: `${textFor(lang.code, content).print.pdfFilename}.pdf`,
  }));
}

export async function buildSite(content, config, { outputDir, now = new Date() }) {
  const { fakta, meny } = content;
  const siteUrl = config.siteUrl.endsWith("/") ? config.siteUrl : `${config.siteUrl}/`;
  const prefix = new URL(siteUrl).pathname;
  const rel = (path) => `${prefix}${path.replace(/^\//, "")}`; // "/en/" → "/DGB/en/"
  const abs = (path) => new URL(rel(path), siteUrl).href; // "/en/" → "https://…/DGB/en/"

  // BUILD_DATE=YYYY-MM-DD overrides "today", for checking how exceptions will show.
  const today = process.env.BUILD_DATE ?? todayIn(config.timeZone, now);
  const upcoming = upcomingExceptions(fakta.exceptions, today, config.exceptionsWindowDays);
  const base = defaultLanguage(fakta);

  const { street, postalCode, locality } = fakta.address;
  const addressLine = `${street}, ${postalCode} ${locality}`;
  const phoneLocal = fakta.phone.replace(/^\+47\s*/, "");
  const contact = {
    street,
    postalLine: `${postalCode} ${locality}`,
    streetTown: `${street}, ${locality}`,
    addressLine,
    phone: fakta.phone,
    phoneDisplay: fakta.phone.replace(/ /g, "\u00a0"), // never wraps inside the number
    phoneLocal: phoneLocal.replace(/ /g, "\u00a0"),
    phoneHref: `tel:${fakta.phone.replace(/[^\d+]/g, "")}`,
    email: fakta.email,
    emailHref: `mailto:${fakta.email}`,
    mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressLine)}`,
  };
  const tokens = { name: fakta.name, phone: fakta.phone, email: fakta.email, address: addressLine };
  const texts = Object.fromEntries(fakta.languages.map((lang) => [lang.code, interpolate(textFor(lang.code, content), tokens)]));

  const imageData = await processImages(fakta.images, { outputDir, urlPath: prefix });
  const imageUrl = (key) => {
    const rendition = largestRendition(imageData[key]);
    return { url: new URL(rendition.url, siteUrl).href, width: rendition.width, height: rendition.height };
  };
  // The largest WebP of each photo, shown when a photo in the strip is enlarged.
  const fullImages = Object.fromEntries(Object.keys(fakta.images).map((key) => [key, (imageData[key].webp ?? imageData[key].png).at(-1).url]));
  const homePath = (lang) => lang.path;
  // The menu page lives under the menu section's slug: /meny/, /en/menu/. The history page likewise: /historie/, /en/history/.
  const menuPath = (lang) => `${lang.path}${texts[lang.code].sections.menu.slug}/`;
  const historyPath = (lang) => `${lang.path}${texts[lang.code].historyPage.slug}/`;
  const alternatesFor = (pathOf) => [
    ...fakta.languages.map((other) => ({ hreflang: other.htmlLang, url: abs(pathOf(other)) })),
    { hreflang: "x-default", url: abs(pathOf(base)) },
  ];
  const languageLinksFor = (lang, pathOf, withSections) =>
    fakta.languages.map((other) => ({
      name: texts[other.code].languageName,
      htmlLang: other.htmlLang,
      href: rel(pathOf(other)),
      current: other.code === lang.code,
      sections: withSections ? JSON.stringify({ menu: texts[other.code].sections.menu.slug }) : null,
    }));

  const pages = [];
  const menuPages = [];
  const historyPages = [];
  for (const lang of fakta.languages) {
    const chain = fallbackChain(lang.code, fakta);
    const t = texts[lang.code];
    const url = abs(lang.path);
    const menuUrl = abs(menuPath(lang));
    const menu = resolveMenu(meny, chain, { priceFormat: t.menu.price, locale: lang.locale });
    const hourLabels = { days: t.days, closed: t.hours.closed, separator: t.hours.timeSeparator };
    const days = schedule(fakta, today, SCHEDULE_DAYS, { labels: t.today, closed: t.hours.closed, separator: t.hours.timeSeparator }, lang.locale);
    const hours = {
      weekly: weeklyRows(fakta.openingHours, hourLabels, lang.locale),
      daily: dailyRows(fakta.openingHours, hourLabels, lang.locale).map((row) => ({ ...row, today: row.day === days[0].weekday })),
      today: days[0],
      // Read by src/assets/site.js: today's line and whether the regular hours apply.
      script: JSON.stringify({ days: days.map(({ date, weekday, text, known, regular }) => ({ date, weekday, text, known, regular })), call: t.today.call, varies: t.today.varies, timeZone: config.timeZone }).replace(/</g, "\\u003c"),
      exceptions: exceptionRows(upcoming, chain, hourLabels, lang.locale),
      specification: openingHoursSpecification(fakta.openingHours),
      special: specialOpeningHoursSpecification(upcoming),
    };
    const images = Object.fromEntries(
      Object.keys(fakta.images).map((key) => [key, pictureHtml(imageData[key], { alt: t.images[key], sizes: PHOTO_SIZES })]),
    );
    const pdfPath = `/pdf/${t.print.pdfFilename}.pdf`;
    const homeHref = rel(homePath(lang));
    const menuPageHref = rel(menuPath(lang));
    const historyHref = rel(historyPath(lang));
    // Shared by all pages of one language.
    const common = {
      code: lang.code,
      lang,
      htmlLang: lang.htmlLang,
      printPermalink: `/print/${lang.code}/index.html`,
      siteUrl: abs("/"),
      homeHref,
      menuPageHref,
      historyHref,
      menuUrl,
      t,
      ogLocale: lang.locale.replace("-", "_"),
      ogLocaleAlternates: fakta.languages.filter((other) => other !== lang).map((other) => other.locale.replace("-", "_")),
      cuisine: (fakta.cuisine ?? []).map((value) => pick(value, chain)),
      menu,
      hours,
      contact,
      social: Object.entries(fakta.social).map(([key, link]) => ({ key, url: link, label: t.social[key] })),
      reviewUrl: fakta.social.tripadvisor ?? null,
      reviewQuoteUrl: fakta.reviewQuoteUrl ?? null,
      drawingsBase: rel("/assets/img/tegninger/"),
      images,
      fullImages,
      og: { ...imageUrl("house"), alt: t.images.house },
      pdf: { href: rel(pdfPath), url: abs(pdfPath) },
    };
    const nav = (kind) => [
      { label: t.sections.menu.nav, href: kind === "home" ? `#${t.sections.menu.slug}` : kind === "menu" ? menuPageHref : `${homeHref}#${t.sections.menu.slug}`, current: kind === "menu" },
      { label: t.historyPage.nav, href: historyHref, current: kind === "history" },
    ];

    const home = {
      ...common,
      kind: "home",
      permalink: `${lang.path}index.html`,
      url,
      meta: t.meta,
      nav: nav("home"),
      alternates: alternatesFor(homePath),
      languageLinks: languageLinksFor(lang, homePath, true),
    };
    home.jsonld = restaurantJsonLd({ fakta, page: home, hours, images: { hero: imageUrl("house"), logo: imageUrl("logo") } });
    pages.push(home);

    const menuPage = {
      ...common,
      kind: "menu",
      permalink: `${menuPath(lang)}index.html`,
      url: menuUrl,
      meta: { title: t.menuPage.title, description: t.menuPage.description },
      nav: nav("menu"),
      alternates: alternatesFor(menuPath),
      languageLinks: languageLinksFor(lang, menuPath, false),
    };
    menuPage.jsonld = menuJsonLd({ fakta, page: menuPage, t, menu });
    menuPages.push(menuPage);

    historyPages.push({
      ...common,
      kind: "history",
      permalink: `${historyPath(lang)}index.html`,
      url: abs(historyPath(lang)),
      meta: { title: t.historyPage.title, description: t.historyPage.description },
      nav: nav("history"),
      alternates: alternatesFor(historyPath),
      languageLinks: languageLinksFor(lang, historyPath, false),
      jsonld: null,
    });
  }

  const baseText = texts[base.code];
  const redirects = (config.redirects ?? []).map((redirect) => {
    const slug = redirect.section ? baseText.sections[redirect.section]?.slug : null;
    if (redirect.section && !slug) throw new Error(`site.config.js: redirect ${redirect.from} points to unknown section "${redirect.section}"`);
    return {
      permalink: `/${redirect.from.replace(/^\/|\/$/g, "")}/index.html`,
      target: `${rel(base.path)}${slug ? `#${slug}` : ""}`,
      canonical: abs(base.path),
      htmlLang: base.htmlLang,
      title: baseText.meta.title,
      linkText: baseText.redirect.linkText,
    };
  });

  return {
    name: fakta.name,
    launched: fakta.launched,
    googleSiteVerification: config.googleSiteVerification ?? null,
    today,
    assets: {
      css: rel("/assets/style.css"),
      fontsCss: rel("/assets/fonts.css"),
      printCss: rel("/assets/print.css"),
      js: rel("/assets/lang-switch.js"),
      siteJs: rel("/assets/site.js"),
      favicon: rel("/favicon.ico"),
      faviconSvg: rel("/favicon.svg"),
      appleTouchIcon: rel("/apple-touch-icon.png"),
      icon512: rel("/icon-512.png"),
      manifest: rel("/site.webmanifest"),
    },
    homeUrl: rel(base.path),
    sitemapUrl: abs("/sitemap.xml"),
    pages,
    menuPages,
    historyPages,
    redirects,
    llms: buildLlms({ fakta, pages }),
  };
}
