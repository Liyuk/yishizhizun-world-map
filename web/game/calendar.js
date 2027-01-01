(function () {
  "use strict";

  var SHICHEN_NAMES = Object.freeze("子丑寅卯辰巳午未申酉戌亥".split(""));
  var MONTH_NAMES = Object.freeze("正月 二月 三月 四月 五月 六月 七月 八月 九月 十月 冬月 腊月".split(" "));
  var DAY_NAMES = Object.freeze((
    "初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 " +
    "十一 十二 十三 十四 十五 十六 十七 十八 十九 二十 " +
    "廿一 廿二 廿三 廿四 廿五 廿六 廿七 廿八 廿九 三十"
  ).split(" "));
  var DEFAULT_START = Object.freeze({ year: 1, month: 1, day: 1, shichen: 3 });
  var PER_DAY = 12;
  var PER_MONTH = 30 * PER_DAY;
  var PER_YEAR = 12 * PER_MONTH;
  var MAX_TOTAL = Number.MAX_SAFE_INTEGER;

  function integer(value, fallback) {
    var n = value == null || value === "" ? NaN : Number(value);
    return Number.isFinite(n) ? Math.trunc(n) : fallback;
  }

  function safeTotal(total) {
    if (total === Infinity) return MAX_TOTAL;
    return Math.min(MAX_TOTAL, Math.max(0, integer(total, 0)));
  }

  function toTotalShichen(cal) {
    cal = cal || DEFAULT_START;
    var year = Math.max(1, integer(cal.year, 1));
    var month = Math.max(1, integer(cal.month, 1));
    var day = Math.max(1, integer(cal.day, 1));
    var shichen = Math.max(0, integer(cal.shichen, DEFAULT_START.shichen));
    return safeTotal((year - 1) * PER_YEAR + (month - 1) * PER_MONTH + (day - 1) * PER_DAY + shichen);
  }

  function fromTotalShichen(total) {
    total = safeTotal(total);
    return {
      year: Math.floor(total / PER_YEAR) + 1,
      month: Math.floor(total % PER_YEAR / PER_MONTH) + 1,
      day: Math.floor(total % PER_MONTH / PER_DAY) + 1,
      shichen: total % PER_DAY
    };
  }

  function normalize(cal) {
    return fromTotalShichen(toTotalShichen(cal));
  }

  function advance(cal, shichenDelta) {
    return fromTotalShichen(toTotalShichen(cal) + integer(shichenDelta, 0));
  }

  function dayNumber(cal) {
    return Math.floor(toTotalShichen(cal) / PER_DAY) + 1;
  }

  function chineseNumber(n) {
    var digits = "零一二三四五六七八九";
    var units = ["", "十", "百", "千"];
    var groups = ["", "万", "亿", "兆"];
    var parts = [];
    while (n) {
      parts.unshift(n % 10000);
      n = Math.floor(n / 10000);
    }
    var result = "";
    var gap = false;
    parts.forEach(function (part, index) {
      if (!part) {
        gap = !!result;
        return;
      }
      if (result && (gap || part < 1000)) result += "零";
      gap = false;
      for (var place = 3; place >= 0; place--) {
        var digit = Math.floor(part / Math.pow(10, place)) % 10;
        if (digit) {
          if (gap) result += "零";
          if (result || digit !== 1 || place !== 1) result += digits[digit];
          result += units[place];
          gap = false;
        } else if (part >= Math.pow(10, place) && part % Math.pow(10, place)) {
          gap = true;
        }
      }
      result += groups[parts.length - 1 - index];
    });
    return result || "零";
  }

  function formatYear(year) {
    year = Math.max(1, Math.min(MAX_TOTAL, integer(year, 1)));
    return "大晋天元" + (year === 1 ? "元" : chineseNumber(year)) + "年";
  }

  function formatDate(cal, separator) {
    return MONTH_NAMES[cal.month - 1] + DAY_NAMES[cal.day - 1] + separator + SHICHEN_NAMES[cal.shichen] + "时";
  }

  function format(cal) {
    cal = normalize(cal);
    return formatYear(cal.year) + " " + formatDate(cal, " ");
  }

  function formatShort(cal) {
    return formatDate(normalize(cal), " · ");
  }

  function formatDuration(shichenCount) {
    var count = safeTotal(shichenCount);
    if (count < PER_DAY) return count + "时辰";
    var remainder = count % PER_DAY;
    return Math.floor(count / PER_DAY) + "日" + (remainder ? remainder + "时辰" : "") + "（" + count + "时辰）";
  }

  function estimateArrival(cal, shichenDelta) {
    var arrival = advance(cal, shichenDelta);
    return {
      arrival: arrival,
      formatted: format(arrival),
      shortFormatted: formatShort(arrival),
      daysElapsed: dayNumber(arrival) - dayNumber(cal)
    };
  }

  function getPeriod(shichen) {
    var index = integer(shichen, DEFAULT_START.shichen) % PER_DAY;
    if (index < 0) index += PER_DAY;
    if (index >= 2 && index <= 3) return { id: "dawn", label: "晨", icon: "dawn" };
    if (index >= 4 && index <= 8) return { id: "day", label: "昼", icon: "sun" };
    if (index >= 9 && index <= 10) return { id: "dusk", label: "暮", icon: "dusk" };
    return { id: "night", label: "夜", icon: "moon" };
  }

  window.GameCalendar = {
    DEFAULT_START: DEFAULT_START,
    SHICHEN_NAMES: SHICHEN_NAMES,
    MONTH_NAMES: MONTH_NAMES,
    DAY_NAMES: DAY_NAMES,
    normalize: normalize,
    toTotalShichen: toTotalShichen,
    fromTotalShichen: fromTotalShichen,
    advance: advance,
    estimateArrival: estimateArrival,
    formatYear: formatYear,
    format: format,
    formatShort: formatShort,
    formatDuration: formatDuration,
    getPeriod: getPeriod,
    dayNumber: dayNumber
  };
})();
