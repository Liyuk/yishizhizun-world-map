(function () {
  "use strict";

  var GOLD = "#a48048";
  var GLYPHS = {
    samsara: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 2c0 5.5-4.5 5.5-4.5 10s4.5 4.5 4.5 10M12 2c0 5.5 4.5 5.5 4.5 10s-4.5 4.5-4.5 10", "M2 12h20"],
    map: ["M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16", "M5 14l2-2m4 1 2 1m4-3 2-2"],
    battle: ["M4 3l5 2 11 13-2 2L5 9Zm16 0-5 2-3 4m-3 3-5 6 2 2 4-5", "m3 16 5 5m8 0 5-5"],
    arena: ["M3 19h18M5 19V9m14 10V9M2 9h20c-4-1-8-3-10-6-2 3-6 5-10 6Zm7 10v-6h6v6", "M7 16h2m6 0h2"],
    codex: ["M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 14h14M7 3v14", "M10 7h6m-6 3h4"],
    scroll: ["M7 4h13a2 2 0 0 1 0 4h-3v10a2 2 0 0 1-2 2H4a2 2 0 0 1 0-4h3Zm0 12h8a2 2 0 0 0 0 4M17 8V6a2 2 0 0 1 2-2", "M10 8h4m-4 4h4"],
    party: ["M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20v-3a6 6 0 0 1 12 0v3Z", "M15 5a3 3 0 0 1 0 5m3 10h3v-3a6 6 0 0 0-4-5"],
    soundOn: ["M3 9h4l5-4v14l-5-4H3Z", "M15 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"],
    soundOff: ["M3 9h4l5-4v14l-5-4H3Z", "m16 9 5 6m0-6-5 6"],
    calendar: ["M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4", "M8 14h2m4 0h2m-8 3h2m4 0h2"],
    dawn: ["M3 18h18M6 16a6 6 0 0 1 12 0", "M12 4v3M5 8l2 2m12-2-2 2M5 21h14"],
    sun: ["M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z", "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"],
    dusk: ["M3 15h18M6 13a6 6 0 0 1 12 0", "M6 19h12m-9 3h6M12 2v2m-7 1 2 2m12-2-2 2"],
    moon: ["M19 16A9 9 0 1 1 9 4a8 8 0 0 0 10 12Z", "M17 3v6m-3-3h6"],
    silver: ["M3 9c3 2 5 1 6-3h6c1 4 3 5 6 3l-2 6-4 3H9l-4-3Z", "M6 13h12m-8-4h4"],
    rations: ["M8 7 6 3h12l-2 4 4 8c1 4-2 6-8 6s-9-2-8-6Z", "M7 8h10m-6 0-2 4m4-4 2 3"],
    merit: ["M12 2 22 12 12 22 2 12Zm0 5 5 5-5 5-5-5Z", "M12 10v4m-2-2h4"],
    weapon: ["M8 16 18 4l3-1-1 4-10 11m-6 2 4-4", "m5 13 6 6"],
    weaponShort: ["M8 15 14 7l6-2-1 5-9 7m-7 4 5-5", "m5 13 6 6"],
    weaponMid: ["M7 15 17 4l4-1-1 4-11 10m-6 4 4-4", "m5 13 6 6m10-12-7 7"],
    weaponLong: ["M3 21 17 7m-1-1 6-4-4 6Z", "m14 8 2 2m-4 0 2 2"],
    blade: ["M6 15 15 5l7-2-3 7-11 7m-5 4 4-4", "m4 13 7 6m8-12-5 5"],
    sword: ["M8 14 18 4l3-1-1 3-10 10m-7 5 5-5", "m5 12 7 7m6-13-6 6"],
    qin: ["M3 16 17 3l4 4-14 14Z", "m6 16 11-11M8 18 19 7m-7 2 4 4"],
    staff: ["M4 21 19 6m-2-2 2-2 3 3-2 2Z", "m5 17 2 2m0-4 2 2"],
    armor: ["m4 6 5-3 3 3 3-3 5 3 2 6-4 2v7H6v-7l-4-2Z", "M9 9h6m-7 7h8"],
    treasure: ["M7 8h10l3 4-3 7H7l-3-7Zm2 0V5h6v3M2 12h2m16 0h2", "m10 13 2-2 2 2-2 2Z"],
    accessory: ["M12 3a3 3 0 0 0-3 3c0 3 3 4 3 4s3-1 3-4a3 3 0 0 0-3-3Zm0 7 5 5-5 5-5-5Z", "M12 13v4m0 3v2"],
    mask: ["M3 5c5 3 13 3 18 0l-1 8c-1 4-4 5-8 6-4-1-7-2-8-6Z", "m6 11 3 1m9-1-3 1m-4 3h2"],
    pill: ["M8 5a5 5 0 0 0-4 8l7 7a5 5 0 0 0 7-7l-7-7a5 5 0 0 0-3-1Z", "m8 17 7-7m-9 1 2 2"],
    inn: ["M2 10c5-1 8-4 10-7 2 3 5 6 10 7Zm3 0v11m14-11v11M3 21h18", "M9 21v-7h6v7"],
    shop: ["M3 5h18l1 6H2Zm2 6v10h14V11M5 17h14", "M8 5l-1 6m5-6v6m4-6 1 6"],
    apothecary: ["M4 11h16l-2 7-3 2H9l-3-2Zm9 0 5-7a2 2 0 0 1 3 2l-4 5", "M8 15h8"],
    feedback: ["M4 5h16v11H9l-5 4V5Z", "M8 9h8M8 12h5"],
    quest: ["M5 3h12l3 3v15H5ZM17 3v4h3", "M8 9h7m-7 4h5m-5 4 2 2 4-4"],
    breakthrough: ["M3 20h18M6 16l6-6 6 6M7 10l5-5 5 5", "M12 2v1m-8 9 2 1m14-1-2 1"],
    save: ["M4 4h13l3 3v13H4Zm4 16v-7h8v7", "M8 4v5h8V4m-2 1v2"],
    load: ["M3 8V5h7l2 3h9v12H3Z", "M12 10v7m-3-3 3 3 3-3"],
    cloud: ["M6 18a4 4 0 0 1-1-8 5 5 0 0 1 10-2 5 5 0 1 1 3 10Z", "M8 14h7a2 2 0 0 0 2-2"],
    settings: ["m10 3-.7 3-2 .9-2.7-1.5-2 3.4L5 11v2l-2.4 2.2 2 3.4 2.7-1.5 2 .9.7 3h4l.7-3 2-.9 2.7 1.5 2-3.4L19 13v-2l2.4-2.2-2-3.4-2.7 1.5-2-.9L14 3Z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"],
    close: ["m6 6 12 12M18 6 6 18", "M12 2v2m0 16v2"],
    exit: ["M13 4H4v16h9m4-12 4 4-4 4m-8-4h12", "M13 4v3m0 10v3"],
    credits: ["M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM8 14l-2 7 6-3 6 3-2-7", "m12 6 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z"],
    compass: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4 6-2 6-6 2 2-6Z", "m10 10 4 4"],
    road: ["M5 22c0-7 7-10 7-20m7 20c0-7-3-10-3-20", "M12 20l.5-2m1-3 .5-2m.5-3V8"],
    water: ["M2 8c3-4 6 4 10 0s7 4 10 0M2 13c3-4 6 4 10 0s7 4 10 0", "M2 18c3-4 6 4 10 0s7 4 10 0"],
    portal: ["M4 21h16M6 21V9a6 6 0 0 1 12 0v12M9 21V9a3 3 0 0 1 6 0v12", "m12 11 2 3-2 3-2-3Z"],
    hp: ["M12 20C1 13 2 7 6 5c2-1 4 0 6 3 2-3 4-4 6-3 4 2 5 8-6 15Z", "M5 12h4l2-3 2 6 2-3h4"],
    guard: ["M4 7l8-4 8 4v6c0 4-5 7-8 8-3-1-8-4-8-8Z", "M8 12h8m-6-3h4m-4 6h4"],
    qi: ["M4 17c6 2 14 2 14-3 0-4-7-3-7-6 0-2 3-3 6-3", "M6 13c2 0 2-2 1-3m7 12c5 0 8-3 8-5"],
    stance: ["M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM5 8l6 2 7-3m-7 3-2 5-5 5m5-5 7 1 3 5", "M2 22h20"],
    distance: ["M3 12h18m-15-3-3 3 3 3m12-6 3 3-3 3", "M8 11v2m4-2v2m4-2v2"],
    shield: ["M4 5l8-2 8 2v7c0 5-4 8-8 10-4-2-8-5-8-10Z", "M12 6v12m-5-7 5 3 5-3"],
    footwork: ["M5 16c2 2 6-1 7-4l-3-2-3 3c-2 0-3 2-1 3Zm7-7c2 2 6-1 7-4l-3-2-3 3c-2 0-3 2-1 3Z", "M4 20h7m4-4h5"],
    meditate: ["M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 6c-3 0-3 3-5 5l-3 1m8-6c3 0 3 3 5 5l3 1m-10 0-5 3c-1 1 0 3 2 3h10c2 0 3-2 2-3l-5-3", "M12 11v6"],
    spark: ["M12 3c0 6 3 9 9 9-6 0-9 3-9 9 0-6-3-9-9-9 6 0 9-3 9-9Z", "m4 4 2 2m12-2 2 2m0 12-2 2M6 18l-2 2"],
    trophy: ["M7 4h10v7a5 5 0 0 1-10 0Zm5 12v4m-4 1h8", "M7 6H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4"],
    skull: ["M5 15C1 10 5 3 12 3s11 7 7 12l-3 2v4H8v-4ZM10 18v3m4-3v3", "M8 10h2m4 0h2m-5 4h2"],
    arrowUp: ["M12 20V4m-6 6 6-6 6 6", "M8 20h8"],
    arrowDown: ["M12 4v16m-6-6 6 6 6-6", "M8 4h8"],
    back: ["M10 5l-7 7 7 7m-7-7h18", "M16 8h4m-4 8h4"],
    book: ["M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 2Zm0 0v14", "M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1"],
    user: ["M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21a8 7 0 0 1 16 0Z", "M9 18h6"],
    lock: ["M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3", "M12 14v3"],
    check: ["m5 12 5 5 9-10", "M5 21h14"],
    pause: ["M7 5h3v14H7Zm7 0h3v14h-3Z", "M6 4h12M6 20h12"],
    play: ["M7 5l12 7-12 7Z", "M5 5v14"],
    speed: ["M4 6l7 6-7 6Zm9 0l7 6-7 6Z", "M4 19h16"],
    advance: ["M4 12h14m-5-5 5 5-5 5", "M19 6v12"],
    hold: ["M6 7h12v10H6Z", "M12 4v16M4 12h16"],
    retreat: ["M20 12H6m5-5-5 5 5 5", "M5 6v12"]
  };

  function escapeXml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function svgRoot(name, cls, viewBox) {
    var classes = "gi gi-" + name + (cls ? " " + escapeXml(cls) : "");
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + viewBox +
      '" class="' + classes + '" aria-hidden="true" focusable="false">';
  }

  function has(name) {
    return Object.prototype.hasOwnProperty.call(GLYPHS, name) ||
      Object.prototype.hasOwnProperty.call(TITLE_ART, name);
  }

  var TITLE_ART = {
    "ink-wash": ["0 0 440 104",
      '<path fill="currentColor" d="M4 57 41 45 27 44 84 29 76 28 146 20 199 12 268 13 308 8 366 15 353 20 414 23 404 27 438 34 416 38 428 40 413 48 421 50 394 57 426 56 387 69 404 70 337 79 294 89 225 86 185 95 133 91 148 86 83 91 94 84 42 87 60 78 11 79 37 70 1 70 23 63Z"/>' +
      '<path fill="currentColor" opacity=".44" d="m19 37 58-14 75-9-48 9Zm296-29 50-6 43 11-53-5ZM16 91l74-8-31 9Zm176 9 124-15-38 10Zm155-21 70-14-11 7Z"/>'],
    "title-seal": ["0 0 48 48",
      '<path fill="#a73025" d="M1 2 46 1l1 45-45 1Z"/>' +
      '<path fill="none" stroke="#f5d5a5" stroke-width="1.15" d="M5 12V5h37v37H5V15m2 25h6m26-33v5"/>' +
      '<text x="24" y="21" text-anchor="middle" fill="#ffe2b8" font-size="17">彼</text>' +
      '<text x="24" y="38" text-anchor="middle" fill="#ffe2b8" font-size="17">岸</text>']
  };

  function svg(name, cls) {
    if (!has(name)) return "";
    if (Object.prototype.hasOwnProperty.call(TITLE_ART, name)) {
      return svgRoot(name, cls, TITLE_ART[name][0]) + TITLE_ART[name][1] + "</svg>";
    }
    var glyph = GLYPHS[name];
    return svgRoot(name, cls, "0 0 24 24") +
      '<g fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path stroke="currentColor" d="' + glyph[0] + '"/>' +
      '<path stroke="' + GOLD + '" d="' + glyph[1] + '"/></g></svg>';
  }

  function sealArtwork(label) {
    var safeLabel = (String(label == null ? "" : label).match(/\p{Script=Han}/gu) || ["印"]).slice(0, 2);
    var size = safeLabel.length === 1 ? 45 : 28;
    return '<rect x="2" y="2" width="68" height="68" rx="5" fill="#87291f" stroke="#d6ad69" stroke-width="2"/>' +
      '<path d="M8 19V8h56v56H8V27m2 33h12m35-50v8M12 12h16m34 45h-5" fill="none" stroke="#e1bc7b" stroke-width="1.4"/>' +
      '<path d="m6 35 5-2m48 29 2-4M34 8l4 2M8 51l2 3" fill="none" stroke="#622018" stroke-width="1.4"/>' +
      '<text x="36" y="36" dy=".34em" text-anchor="middle" font-family="Songti SC, STSong, SimSun, serif" font-weight="700" font-size="' +
      size + '" fill="#f1c983">' + escapeXml(safeLabel.join("")) + "</text>";
  }

  function seal(label, cls) {
    return svgRoot("seal", cls, "0 0 72 72") + sealArtwork(label) + "</svg>";
  }

  function logo(cls) {
    var trigrams = ["111", "110", "101", "100", "000", "001", "010", "011"];
    var bagua = trigrams.map(function (trigram, index) {
      var lines = trigram.split("").map(function (solid, line) {
        var y = 26 + line * 4;
        return "M81 " + y + (solid === "1" ? "h18" : "h7m4 0h7");
      }).join("");
      return '<path transform="rotate(' + index * 45 + ' 90 90)" d="' + lines + '"/>';
    }).join("");
    var petals = [0, 60, 120, 180, 240, 300].map(function (angle) {
      return '<path transform="rotate(' + angle + ' 90 90)" d="M90 42c-14 13-16 27 0 42 16-15 14-29 0-42Zm0 6v16"/>';
    }).join("");
    var cloud = "M8 96c-5-6-4-12 3-15 4-1 8 1 8 5 0 3-4 4-5 1m-6 9c3 3 9 2 11-2 4-5 9-5 14-2M8 104h14c6 0 9-3 13-7m-24 13h11";
    var blade = "M54 129l62-76 14-7-5 15-67 73Zm-8-2 15 12m-7-6-9 12m-3 1 4 3 4-5";
    return svgRoot("logo", cls, "0 0 180 180") +
      '<g stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="90" cy="90" r="79" fill="#211a14" stroke="#795533" stroke-width="2"/>' +
      '<circle cx="90" cy="90" r="75" fill="none" stroke="#d4ac65" stroke-width="1.5"/>' +
      '<circle cx="90" cy="90" r="71" fill="none" stroke="#aa7b42" stroke-dasharray="1 3"/>' +
      '<circle cx="90" cy="90" r="51" fill="#312318" stroke="#d4ac65" stroke-width="1.4"/>' +
      '<circle cx="90" cy="90" r="47" fill="none" stroke="#795533"/>' +
      '<g fill="none" stroke="#d0a660" stroke-width="2">' + bagua + "</g>" +
      '<g fill="#503525" stroke="#ac8147" stroke-width="1.2">' + petals + "</g>" +
      '<g fill="#593b27" stroke="#dfba76" stroke-width="1.6"><path d="' + blade + '"/><path transform="translate(180 0) scale(-1 1)" d="' + blade + '"/></g>' +
      '<g fill="none" stroke="#cfaa69" stroke-width="1.6"><path d="' + cloud + '"/><path transform="translate(180 0) scale(-1 1)" d="' + cloud + '"/></g>' +
      '<circle cx="90" cy="90" r="34" fill="#24180f" stroke="#bc9255" stroke-width="1.2"/>' +
      '<g transform="translate(62.64 62.64) scale(.76)">' + sealArtwork("一世") + "</g></g></svg>";
  }

  window.GameIcons = {
    svg: svg,
    logo: logo,
    seal: seal,
    has: has,
    names: function () { return Object.keys(GLYPHS).concat(Object.keys(TITLE_ART)); }
  };
})();
