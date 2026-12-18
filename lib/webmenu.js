// Turns the resolved web menu (lib/menu.js) and a tab layout (src/_data/webLayout.js) into tabs for the templates.

const FALLBACK_DRAWING = "mimmi15";

// A section that holds only subsections (wine, spirits) is replaced by them; its footnote follows the tab.
function parts(sections) {
  const result = [];
  const footnotes = [];
  for (const section of sections) {
    if (!section.items.length && section.sections.length) {
      result.push(...section.sections);
      if (section.note) footnotes.push(section.note);
    } else result.push(section);
    if (section.footnote) footnotes.push(section.footnote);
  }
  return { parts: result, footnotes };
}

function tab({ key, title = null, sections, drawing, note = null }) {
  const { parts: list, footnotes } = parts(sections);
  const single = list.length === 1 ? list[0] : null;
  return { key, title, drawing: drawing ?? FALLBACK_DRAWING, note, single, parts: list, footnotes };
}

// complete = true: every section the website shows ends up in a tab (the full menu page).
export function menuTabs(sections, groups, { complete = false } = {}) {
  const byId = new Map(sections.map((section) => [section.id, section]));
  const placed = new Set();
  const tabs = [];
  for (const group of groups) {
    const found = group.sections.map((id) => byId.get(id)).filter(Boolean);
    for (const section of found) placed.add(section.id);
    if (found.length) tabs.push(tab({ ...group, sections: found }));
  }
  if (complete) {
    for (const section of sections) {
      if (!placed.has(section.id)) tabs.push(tab({ key: section.id, title: section.title, sections: [section] }));
    }
  }
  return tabs;
}
