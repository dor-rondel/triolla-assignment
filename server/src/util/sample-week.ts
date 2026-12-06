/**
 * Synthetic combined-week CSV (~3k rows) plus tiny raw dumps for the weekly form.
 * NOTES hardware gets the documented oddities; other loggers stay healthy.
 */
import { BRANCH_CATALOG } from "./branch-catalog.js";

const START = Date.UTC(2026, 8, 14, 6, 0, 0);
const DAYS = 5;
const SAMPLES_PER_DAY = 24;
const INTERVAL_MIN = 15;

/**
 * Combined sheet: logger, branch, fridge, time, temp.
 *
 * @returns CSV text (~3,000 data rows)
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
    lines.push(`${formatTime(index * INTERVAL_MIN)},${temp}`);
  });
  return `${lines.join("\n")}\n`;
}

function rowsForLogger(
  loggerId: string,
  branch: string,
  fridge: string,
): string[] {
  const rows: string[] = [];
  for (let day = 0; day < DAYS; day += 1) {
    for (let sample = 0; sample < SAMPLES_PER_DAY; sample += 1) {
      const minute = day * 24 * 60 + sample * INTERVAL_MIN;
      const time = formatTime(minute);
      const special = specialTemp(loggerId, day, sample);
      if (special === "skip") {
        continue;
      }
      rows.push(`${loggerId},${branch},${fridge},${time},${special}`);
      if (loggerId === "TL-0512" && day === 0 && sample === 1) {
        rows.push(`${loggerId},${branch},${fridge},${time},${special}`);
      }
    }
  }
  return rows;
}

function specialTemp(loggerId: string, day: number, sample: number): string {
  if (day === 0 && loggerId === "TL-0231") {
    if (sample === 0) {
      return "38.3";
    }
    if (sample === 1) {
      return "39.0";
    }
    if (sample === 2) {
      return "ERR";
    }
  }
  if (day === 0 && loggerId === "TL-0417") {
    if (sample === 0) {
      return "4.1";
    }
    if (sample === 1) {
      return "9.4";
    }
    if (sample === 2) {
      return "4.3";
    }
  }
  if (day === 0 && loggerId === "TL-0388") {
    if (sample === 0) {
      return "4.6";
    }
    if (sample === 1) {
      return "5.4";
    }
    if (sample === 2) {
      return "6.3";
    }
    if (sample === 3) {
      return "7.1";
    }
  }
  if (day === 0 && loggerId === "TL-0512") {
    if (sample > 1 && sample < 10) {
      return "skip";
    }
  }
  const baseline = 3.6 + (sample % 5) * 0.1;
  return (Math.round(baseline * 10) / 10).toString();
}

function formatTime(minutesFromStart: number): string {
  const date = new Date(START + minutesFromStart * 60 * 1000);
  const year = date.getUTCFullYear();
  const month = pad(date.getUTCMonth() + 1);
  const day = pad(date.getUTCDate());
  const hour = pad(date.getUTCHours());
  const minute = pad(date.getUTCMinutes());
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
