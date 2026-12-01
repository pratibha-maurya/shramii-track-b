import { localTime } from './catalog/openingHours.js';
import { config } from './config.js';

/** Where "now" comes from. The app gets the real clock; tests pass a fixed one so opening hours are predictable. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

/** Current local time 'HH:MM' in the restaurants' time zone, for opening-hours checks. */
export const localNow = (clock: Clock): string => localTime(clock(), config.timeZone);
