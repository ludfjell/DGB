// Website design choices (design only, no copy). Tab names are in content/tekst/<lang>.yml → menu.groups.
//
// A tab ("group") lists menu section ids from content/meny.yml. A tab with one section shows its dishes directly;
// a tab with several sections shows them as fold-out lists (the first one open). A section that only holds
// subsections (wine, spirits) is replaced by its subsections. Sections the website shows but no tab lists
// get a tab of their own at the end, so nothing on the menu goes missing.
export default {
  // The menu on the front page: a selection.
  frontMenu: [
    { key: "mains", sections: ["burgere", "pasta", "suppe"], drawing: "mimmi15" },
    { key: "lunch", sections: ["salat", "store-smorbrod"], note: "allDay", drawing: "mimmi23" },
    { key: "kids", sections: ["barnemeny"], drawing: "mimmi12" },
    { key: "dessert", sections: ["dessert-og-kaker"], drawing: "mimmi33" },
  ],
  // The menu page: everything the website shows.
  fullMenu: [
    { key: "kitchen", sections: ["burgere", "pasta", "suppe", "salat", "store-smorbrod", "forretter-og-snacks"], drawing: "mimmi15" },
    { key: "kids", sections: ["barnemeny"], drawing: "mimmi12" },
    { key: "dessert", sections: ["dessert-og-kaker"], drawing: "mimmi33" },
    { key: "drinks", sections: ["alkoholfritt", "mineralvann", "ol", "flaske-ol", "cider-og-annet", "snacks"], drawing: "mimmi23" },
    { key: "wine", sections: ["vin"], drawing: "mimmi28" },
    { key: "bar", sections: ["drinker", "varme-drinker", "sprit-og-likor"], drawing: "mimmi33" },
  ],
  // A line under the section title on the menu page: section id → key in menu.* of the language file.
  sectionNotes: { salat: "allDay", "store-smorbrod": "allDay" },
  // Drawings that are not in a tab: two beside the heading on the front page.
  heroDrawings: ["mimmi23", "mimmi12"],
  // The drawing beside the TripAdvisor review.
  reviewDrawing: "mimmi28",
  // Photos in the strip on the front page, in order (image keys from content/fakta.yml → images).
  photoStrip: ["interior2", "house", "food2", "lights"],
  // Wider photos in the strip.
  widePhotos: ["house"],
  // The family drawings (src/assets/img/tegninger/). box = the part of the drawing shown (x y width height),
  // size = the size of the image file.
  drawings: {
    mimmi12: { box: "30 46 540 690", size: [581, 800] },
    mimmi15: { box: "0 0 581 790", size: [581, 800] },
    mimmi23: { box: "51 73 476 552", size: [581, 800] },
    mimmi28: { box: "27 118 533 647", size: [581, 800] },
    mimmi33: { box: "20 51 560 704", size: [640, 800] },
  },
};
