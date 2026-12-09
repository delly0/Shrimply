import type { Season } from "./types";

export type DayPhase = "dawn" | "day" | "dusk" | "night";
export type Hemisphere = "north" | "south";

/** Meteorological seasons: the three-month blocks starting 1 Dec, 1 Mar, 1 Jun, 1 Sep. */
export function seasonFor(date: Date, hemisphere: Hemisphere = "north"): Season {
  const m = date.getMonth(); // 0-11, in the date's local time
  const north: Season =
    m === 11 || m <= 1 ? "winter" : m <= 4 ? "spring" : m <= 7 ? "summer" : "autumn";
  if (hemisphere === "north") return north;
  const flip: Record<Season, Season> = {
    winter: "summer",
    summer: "winter",
    spring: "autumn",
    autumn: "spring",
  };
  return flip[north];
}

/** Rough light for the local hour (0-23). */
export function phaseFor(hour: number): DayPhase {
  if (hour >= 5 && hour < 7) return "dawn";
  if (hour >= 7 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "dusk";
  return "night";
}

const SOUTH =
  /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Fiji|Tongatapu|Chatham|Apia|Noumea|Port_Moresby|Guadalcanal)|^Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane)|^America\/(Argentina|Sao_Paulo|Santiago|Lima|La_Paz|Montevideo|Asuncion|Bahia|Manaus|Cuiaba|Campo_Grande|Recife|Fortaleza|Belem)|^Indian\/(Mauritius|Reunion|Antananarivo|Maldives)|^Asia\/Dili$/;

/** A good guess from the device's time zone; most people are in the northern half. */
export function hemisphereFor(timeZone: string | undefined): Hemisphere {
  return timeZone && SOUTH.test(timeZone) ? "south" : "north";
}
