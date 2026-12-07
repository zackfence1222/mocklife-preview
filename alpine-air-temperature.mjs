import {getJourneyClimate, getTimeOfDay, GAME_MINUTES_PER_ACTIVE_SECOND} from './journey-time.mjs?build=khumbu-field-30';

const calendarCache = new WeakMap();
export function summerFraction(departure, climateSeconds) {
  if (!departure) return 0; // Undated test journeys retain the season-neutral baseline.
  let calendar = calendarCache.get(departure);
  if (!calendar || calendar.date !== departure.date || calendar.time !== departure.time) {
    const day = Date.parse(departure.date + 'T00:00:00Z');
    const year = Number(departure.date.slice(0, 4));
    const jan1 = Date.UTC(year, 0, 1);
    const [hour, minute] = departure.time.split(':').map(Number);
    calendar = {date:departure.date, time:departure.time, days:(Date.UTC(year+1, 0, 1) - jan1) / 86400000,
      startDay:(day - jan1) / 86400000 + (hour*60 + minute) / 1440};
    calendarCache.set(departure, calendar);
  }
  const day = calendar.startDay + climateSeconds * GAME_MINUTES_PER_ACTIVE_SECOND / 1440;
  return Math.cos(2 * Math.PI * (day - 171) / calendar.days);
}

// Marked elevations from the two endpoint POIs in the pinned mandatory-everest
// manifest. The forecast need not fetch the terrain. The offline check compares both.
const previewBaseM = 5364, previewSummitM = 8848.86;
export function airAt(snapshot, climbM, summer, climate, bowlShelter=0) {
  const baseC = snapshot.forecast === 'cold' ? -15 : -8;
  return baseC + (snapshot.temperatureOffset ?? 0) + 5*summer - 0.00649*climbM +
    climate.temperatureDelta + 2.5*climate.daylight*bowlShelter;
}

/** Outward-rounded whole-route air-temperature bounds for the LOCAL DEPARTURE DAY,
 * plus the unrounded base-camp value at departure. Weather variants must already
 * have been applied to the snapshot's forecast and temperature offset. */
export function metricAirTemperature(snapshot, elapsedRealS, heightAboveStartM, sheltered=false){
  const ticks=elapsedRealS/(60*GAME_MINUTES_PER_ACTIVE_SECOND);
  return airAt(snapshot, heightAboveStartM, summerFraction(snapshot.departure,ticks), getJourneyClimate(snapshot,ticks),sheltered?1:0);
}
export function getAlpineOutlook(snapshot, reliefM=previewSummitM-previewBaseM) {
  const {departure} = snapshot;
  const startTempC = airAt(snapshot, 0, summerFraction(departure, 0), getJourneyClimate(snapshot, 0));
  const climbM = reliefM;
  if (!departure) {
    // Without a clock the run remains in the season-neutral, steady daylight baseline.
    const peak = airAt(snapshot, climbM, 0, getJourneyClimate(snapshot, 0));
    return {minTempC:Math.floor(peak), maxTempC:Math.ceil(startTempC), startTempC};
  }
  // The diurnal extrema are at 02:00 and 14:00. The seasonal cosine can move
  // by at most pi / 365 in either half-day from noon. Basin warming <=2.5°C is
  // smaller than the lapse to C1, so no interior station exceeds base camp.
  const noonSeason = summerFraction({date:departure.date, time:'12:00'}, 0);
  const halfDayDrift = Math.PI/365;
  const lower = airAt(snapshot, climbM, Math.max(-1,noonSeason-halfDayDrift), getTimeOfDay(2));
  const upper = airAt(snapshot, 0, Math.min(1,noonSeason+halfDayDrift), getTimeOfDay(14));
  return {minTempC:Math.floor(lower), maxTempC:Math.ceil(upper), startTempC};
}

