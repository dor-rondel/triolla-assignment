/**
 * Synthetic bakery history for demos: ~3 months ending 7 Dec 2026 (review week).
 * 15-minute samples 06:00–22:00 so overnight quiet is not a reporting gap.
 * The last 7 days mix every incident kind with healthy fridges; earlier months
 * hold extra spikes, gaps, and `ERR` for reviewers who widen From/To.
 */
import { BRANCH_CATALOG } from "./branch-catalog.js";

/** First morning in the combined history. */
export const SAMPLE_START_DATE = "2026-09-08";

/** Inclusive start of the default dashboard window. */
export const SAMPLE_LAST_WEEK_FROM = "2026-12-01";

/** Inclusive end of the history (today in the assignment calendar). */
export const SAMPLE_LAST_WEEK_TO = "2026-12-07";

const START_UTC = Date.UTC(2026, 8, 8);
const END_UTC = Date.UTC(2026, 11, 7);
const LAST_WEEK_UTC = Date.UTC(2026, 11, 1);
const HOUR_START = 6;
const HOUR_END = 22;
const INTERVAL_MIN = 15;
const RELOCATE_FROM = "2026-10-01";
const RELOCATE_TO = "2026-10-03";

/**
 * Combined sheet: logger, branch, fridge, time, temp.
 *
 * @returns CSV text
 */
export function buildCombinedWeekCsv(): string {
  const lines = ["Logger,Branch,Fridge,Time,Temp"];
  for (const branch of BRANCH_CATALOG) {
    for (const fridge of branch.fridges) {
      for (const loggerId of fridge.loggerIds) {
        lines.push(...rowsForLogger(loggerId, branch.name, fridge.name));
      }
    }
  }
  return `${lines.join("\n")}\n`;
}

/**
 * Raw logger dump (time + temp) matching {@link parseFile} raw detection.
 *
 * @param temps - Celsius or `ERR` / Fahrenheit-looking values
 * @returns CSV text
 */
export function buildRawLoggerCsv(temps: readonly (number | string)[]): string {
  const lines = ["Time,Temp"];
  temps.forEach((temp, index) => {
    lines.push(
      `${formatStamp(new Date(LAST_WEEK_UTC + 6 * 3600000 + index * 15 * 60000))},${temp}`,
    );
  });
  return `${lines.join("\n")}\n`;
}

function rowsForLogger(
  loggerId: string,
  catalogBranch: string,
  catalogFridge: string,
): string[] {
  const rows: string[] = [];
  for (let utc = START_UTC; utc <= END_UTC; utc += 86_400_000) {
    const date = new Date(utc);
    const iso = isoDate(date);
    const { branch, fridge } = placement(
      loggerId,
      iso,
      catalogBranch,
      catalogFridge,
    );
    for (
      let minutes = HOUR_START * 60;
      minutes < HOUR_END * 60;
      minutes += INTERVAL_MIN
    ) {
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;
      const special = specialTemp(loggerId, iso, hour, minute);
      if (special === "skip") {
        continue;
      }
      const time = `${iso} ${pad(hour)}:${pad(minute)}`;
      const stamp = haifaMessyTime(loggerId, iso, hour, minute, time);
      rows.push(`${loggerId},${branch},${fridge},${stamp},${special}`);
      if (
        loggerId === "TL-0512" &&
        iso === "2026-12-03" &&
        hour === 6 &&
        minute === 15
      ) {
        rows.push(`${loggerId},${branch},${fridge},${stamp},${special}`);
      }
    }
  }
  return rows;
}

/**
 * TL-0417 sits on Display 2 for three October days (relocation); casing is messy on purpose.
 */
function placement(
  loggerId: string,
  iso: string,
  catalogBranch: string,
  catalogFridge: string,
): { branch: string; fridge: string } {
  if (loggerId === "TL-0417" && iso >= RELOCATE_FROM && iso <= RELOCATE_TO) {
    return { branch: "tel aviv", fridge: "Display 2" };
  }
  return { branch: catalogBranch, fridge: catalogFridge };
}

function haifaMessyTime(
  loggerId: string,
  iso: string,
  hour: number,
  minute: number,
  isoStamp: string,
): string {
  if (
    loggerId === "TL-0231" &&
    iso === SAMPLE_LAST_WEEK_FROM &&
    hour === 6 &&
    minute <= 30
  ) {
    return `01/12/2026 ${pad(hour)}:${pad(minute)}`;
  }
  return isoStamp;
}

function specialTemp(
  loggerId: string,
  iso: string,
  hour: number,
  minute: number,
): string {
  if (iso >= SAMPLE_LAST_WEEK_FROM) {
    return lastWeekTemp(loggerId, iso, hour, minute);
  }
  return historyTemp(loggerId, iso, hour, minute);
}

function lastWeekTemp(
  loggerId: string,
  iso: string,
  hour: number,
  minute: number,
): string {
  const hm = hour * 60 + minute;
  if (loggerId === "TL-0231" && iso === "2026-12-01") {
    if (hm === 6 * 60) {
      return "38.3";
    }
    if (hm === 6 * 60 + 15) {
      return "39.0";
    }
    if (hm === 6 * 60 + 30) {
      return "ERR";
    }
  }
  if (loggerId === "TL-0417" && iso === "2026-12-01") {
    if (hm === 6 * 60) {
      return "4.1";
    }
    if (hm === 6 * 60 + 15) {
      return "9.4";
    }
    if (hm === 6 * 60 + 30) {
      return "4.3";
    }
    if (hm === 6 * 60 + 45) {
      return "ERR";
    }
  }
  if (loggerId === "TL-0233" && iso === "2026-12-01") {
    if (hm === 6 * 60 + 30) {
      return "ERR";
    }
    if (hm === 6 * 60 + 45) {
      return "8.2";
    }
    if (hm === 7 * 60) {
      return "8.7";
    }
    if (hm === 7 * 60 + 15) {
      return "4.1";
    }
  }
  if (loggerId === "TL-0388" && iso === "2026-12-02") {
    if (hm === 6 * 60) {
      return "4.6";
    }
    if (hm === 6 * 60 + 15) {
      return "5.4";
    }
    if (hm === 6 * 60 + 30) {
      return "6.3";
    }
    if (hm === 6 * 60 + 45) {
      return "7.1";
    }
  }
  if (
    loggerId === "TL-0512" &&
    iso === "2026-12-03" &&
    hm >= 6 * 60 + 30 &&
    hm <= 8 * 60 + 15
  ) {
    return "skip";
  }
  if (loggerId === "TL-1102" && iso === "2026-12-04" && hm === 10 * 60) {
    return "9.1";
  }
  if (loggerId === "TL-0801" && iso === "2026-12-05" && hm === 14 * 60) {
    return "ERR";
  }
  if (loggerId === "TL-1001" && iso === "2026-12-06") {
    if (hm === 6 * 60) {
      return "6.1";
    }
    if (hm === 6 * 60 + 15) {
      return "6.4";
    }
  }
  if (
    loggerId === "TL-0901" &&
    iso === "2026-12-02" &&
    hm >= 9 * 60 &&
    hm <= 11 * 60
  ) {
    return "skip";
  }
  if (loggerId === "TL-0601" && iso === "2026-12-07") {
    if (hm === 6 * 60) {
      return "5.2";
    }
    if (hm === 6 * 60 + 15) {
      return "6.0";
    }
    if (hm === 6 * 60 + 30) {
      return "6.8";
    }
  }
  if (loggerId === "TL-1301" && iso === "2026-12-07") {
    if (hm === 6 * 60) {
      return "ERR";
    }
    if (hm === 6 * 60 + 30) {
      return "9.6";
    }
    if (hm >= 10 * 60 && hm <= 11 * 60 + 45) {
      return "skip";
    }
  }
  return baseline(hour, minute);
}

function historyTemp(
  loggerId: string,
  iso: string,
  hour: number,
  minute: number,
): string {
  const hm = hour * 60 + minute;
  if (loggerId === "TL-0231" && iso === "2026-09-14") {
    if (hm === 6 * 60) {
      return "38.3";
    }
    if (hm === 6 * 60 + 15) {
      return "39.0";
    }
    if (hm === 6 * 60 + 30) {
      return "ERR";
    }
  }
  if (loggerId === "TL-0417" && iso === "2026-09-14" && hm === 6 * 60 + 15) {
    return "9.4";
  }
  if (
    loggerId === "TL-0388" &&
    iso === "2026-09-14" &&
    hour >= 6 &&
    hour <= 9
  ) {
    return String(Math.round((5.4 + (hour - 6) * 0.5) * 10) / 10);
  }
  if (
    loggerId === "TL-0512" &&
    iso === "2026-09-14" &&
    hour >= 7 &&
    hour <= 8
  ) {
    return "skip";
  }
  if (loggerId === "TL-0701" && iso === "2026-10-12" && hm === 11 * 60) {
    return "9.2";
  }
  if (
    loggerId === "TL-0901" &&
    iso === "2026-11-20" &&
    hour >= 9 &&
    hour <= 11
  ) {
    return "skip";
  }
  if (loggerId === "TL-1202" && iso === "2026-11-03" && hm === 15 * 60) {
    return "ERR";
  }
  if (
    loggerId === "TL-1001" &&
    iso === "2026-10-25" &&
    hour >= 6 &&
    hour <= 8
  ) {
    return String(Math.round((5.3 + (hour - 6) * 0.6) * 10) / 10);
  }
  if (loggerId === "TL-0802" && iso === "2026-11-10" && hm === 12 * 60) {
    return "9.0";
  }
  if (loggerId === "TL-0602" && iso === "2026-10-05" && hm === 8 * 60) {
    return "ERR";
  }
  if (
    loggerId === "TL-1302" &&
    iso === "2026-11-15" &&
    hour >= 10 &&
    hour <= 12
  ) {
    return "skip";
  }
  return baseline(hour, minute);
}

function baseline(hour: number, minute: number): string {
  const value = 3.6 + ((hour + minute) % 5) * 0.1;
  return (Math.round(value * 10) / 10).toString();
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatStamp(date: Date): string {
  return `${isoDate(date)} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
