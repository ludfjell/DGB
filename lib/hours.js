// Opening hours: the weekly table, upcoming exceptions and the schema.org versions of both.
import { pick } from "./i18n.js";
import { DAYS } from "./validate.js";

const SCHEMA_DAYS = { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" };

const capitalize = (text) => text.charAt(0).toLocaleUpperCase() + text.slice(1);
const utcDate = (date) => new Date(`${date}T00:00:00Z`);
const normalize = (hours) => (hours.closed === true ? { closed: true } : { closed: false, opens: hours.opens, closes: hours.closes });
const sameHours = (a, b) => a.closed === b.closed && a.opens === b.opens && a.closes === b.closes;

// "YYYY-MM-DD" for today in the given time zone.
export function todayIn(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date, days) {
  const result = utcDate(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

// Exceptions that have not ended and start within the window. Past ones disappear by themselves.
export function upcomingExceptions(exceptions, today, windowDays) {
  const last = addDays(today, windowDays);
  return exceptions
    .filter((exception) => (exception.to || exception.from) >= today && exception.from <= last)
    .sort((a, b) => a.from.localeCompare(b.from));
}

// separator replaces the locale's ":" between hours and minutes ("12.00" in Norwegian, from the language file).
export function formatTime(time, locale, separator) {
  const [hour, minute] = time.split(":").map(Number);
  const text = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
  return separator ? text.replace(/[:.]/, separator) : text;
}

const hoursText = (hours, locale, closedLabel, separator) => (hours.closed ? closedLabel : `${formatTime(hours.opens, locale, separator)}–${formatTime(hours.closes, locale, separator)}`);

// Gregorian Easter Sunday (Meeus/Jones/Butcher) as "YYYY-MM-DD".
function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4);
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(Date.UTC(year, 2, h + l - 7 * m + 22)).toISOString().slice(0, 10);
}

// Days when the regular hours are not confirmed (fakta.yml → callAheadOnHolidays): January and February,
// Palm Sunday to Easter Monday, 1 and 17 May, Ascension Day, Whit Saturday to Whit Monday, 24–31 December.
export function isCallAheadDay(date) {
  const [year, month, day] = date.split("-").map(Number);
  if (month <= 2 || (month === 12 && day >= 24) || (month === 5 && (day === 1 || day === 17))) return true;
  const fromEaster = (utcDate(date) - utcDate(easterSunday(year))) / 86400000;
  return (fromEaster >= -7 && fromEaster <= 1) || [39, 48, 49, 50].includes(fromEaster);
}

// What the page says about one day, for each of the next `days` days, so the visitor sees
// today's hours even if the nightly rebuild has not run. An exception always wins.
export function schedule(fakta, today, days, { labels, closed, separator }, locale) {
  const result = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const weekday = DAYS[(utcDate(date).getUTCDay() + 6) % 7];
    const exception = fakta.exceptions.find((entry) => entry.from <= date && date <= (entry.to || entry.from));
    const regular = !exception && !(fakta.callAheadOnHolidays && isCallAheadDay(date));
    const hours = exception ? normalize(exception) : regular ? normalize(fakta.openingHours[weekday]) : null;
    const text = !hours ? labels.call : hours.closed ? labels.closed : `${labels.open} ${hoursText(hours, locale, closed, separator)}`;
    result.push({ date, weekday, text, known: Boolean(hours), regular });
  }
  return result;
}

// One row per weekday, for the opening-hours panel.
export function dailyRows(openingHours, { days, closed, separator }, locale) {
  return DAYS.map((day) => ({ day, label: capitalize(days[day]), text: hoursText(normalize(openingHours[day]), locale, closed, separator) }));
}

// Consecutive days with the same hours share a row: "Tirsdag–torsdag 12:00–19:00".
export function weeklyRows(openingHours, { days, closed, separator }, locale) {
  const groups = [];
  for (const day of DAYS) {
    const hours = normalize(openingHours[day]);
    const previous = groups.at(-1);
    if (previous && sameHours(previous.hours, hours)) previous.days.push(day);
    else groups.push({ days: [day], hours });
  }
  return groups.map(({ days: group, hours }) => ({
    label: capitalize(group.length > 1 ? `${days[group[0]]}–${days[group.at(-1)]}` : days[group[0]]),
    text: hoursText(hours, locale, closed, separator),
    days: group,
  }));
}

export function exceptionRows(exceptions, chain, { closed, separator }, locale) {
  return exceptions.map((exception) => {
    const to = exception.to || exception.from;
    const single = to === exception.from;
    const format = new Intl.DateTimeFormat(locale, single ? { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" } : { day: "numeric", month: "long", timeZone: "UTC" });
    return {
      from: exception.from,
      to,
      label: capitalize(single ? format.format(utcDate(exception.from)) : format.formatRange(utcDate(exception.from), utcDate(to))),
      text: hoursText(normalize(exception), locale, closed, separator),
      note: pick(exception.note, chain) ?? null,
    };
  });
}

// Days with the same hours are combined; closed days are left out.
export function openingHoursSpecification(openingHours) {
  const byHours = new Map();
  for (const day of DAYS) {
    const hours = normalize(openingHours[day]);
    if (hours.closed) continue;
    const key = `${hours.opens}-${hours.closes}`;
    if (!byHours.has(key)) byHours.set(key, { "@type": "OpeningHoursSpecification", dayOfWeek: [], opens: hours.opens, closes: hours.closes });
    byHours.get(key).dayOfWeek.push(SCHEMA_DAYS[day]);
  }
  return [...byHours.values()];
}

// Closed all day is written as opens = closes = "00:00", as Google documents it.
export function specialOpeningHoursSpecification(exceptions) {
  return exceptions.map((exception) => ({
    "@type": "OpeningHoursSpecification",
    validFrom: exception.from,
    validThrough: exception.to || exception.from,
    opens: exception.closed ? "00:00" : exception.opens,
    closes: exception.closed ? "00:00" : exception.closes,
  }));
}
