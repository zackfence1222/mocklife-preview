// Read-only local conditions for the simulated South Col itinerary. Game and source
// horizontal stations, cumulative walking distance and local collision height are distinct.
import {environment, MAP} from './model.mjs?build=khumbu-field-30';
import {getJourneyClimate, getTimeOfDay, GAME_MINUTES_PER_ACTIVE_SECOND} from './journey-time.mjs?build=khumbu-field-30';
import {terrainWindShelter} from './terrain-wind-shelter.mjs?build=khumbu-field-30';
import {TIDE_BRIDGE_RULES} from './alpine-field-bridge.mjs?build=khumbu-field-30';
import {nearestChallengePath} from './passage-everest-journey-challenges.mjs?build=everest-required-passages-v1';

export const ROUTE_CLIMATE_RATE = 0.25;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => {t = clamp(t, 0, 1); return t*t*(3 - 2*t);};

// Authored, dimensionless site exposures at camp stations, independent of travel direction.
// The bowl between C1 and C2 has an additional smoothly sheltered interior.
const exposureAtCamp = [0.57, 0.86, 0.69, 0.85, 0.98, 1.0];
const sections = {
  'bc-c1':'昆布冰瀑 · 冰雪地形', 'c1-c2':'西冰斗 · 雪盆地',
  'c2-c3':'洛子壁 · 冰雪坡', 'c3-c4':'南坳下方 · 高处雪坡',
  'c4-summit':'东南脊 · 岩雪山脊'
};
const trackCache = new WeakMap();
function trackFacts(manifest) {
  if (trackCache.has(manifest)) return trackCache.get(manifest);
  const camps = manifest.camps;
  if (camps.length !== exposureAtCamp.length || camps.some((camp, i) =>
    !Number.isFinite(camp.gameStationM) || !Number.isFinite(camp.sourcePOI?.taggedElevationM) ||
    (i > 0 && camp.gameStationM <= camps[i-1].gameStationM))) {
    throw new RangeError('南坳环境采样需要依次登记的六个营地站位与历史标高');
  }
  const facts = {camps, basePressure: pressureAt(camps[0].sourcePOI.taggedElevationM),
    bridge: manifest.challenges.find(site => site.kind === 'bridge'),
    ridge: manifest.challenges.find(site => site.kind === 'ridge')};
  trackCache.set(manifest, facts);
  return facts;
}

// NASA Glenn metric troposphere fit, 0 to 11,000 m. This is absolute standard
// atmosphere pressure, not a weather station observation or a bodily oxygen reading.
// https://www.grc.nasa.gov/www/k-12/airplane/atmosmet.html
function pressureAt(altitudeM) {
  if (altitudeM < 0 || altitudeM > 11000) throw new RangeError('海拔超出对流层气压近似的范围');
  const standardTempC = 15.04 - 0.00649 * altitudeM;
  return 101.29 * ((standardTempC + 273.1) / 288.08) ** 5.256;
}

const calendarCache = new WeakMap();
function summerFraction(departure, climateSeconds) {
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
// The journey records summit and return when the walker enters an endpoint's
// standing area. Give that area one elevation, then blend back into the original
// station interpolation. This depends only on location, also on the way down.
function distanceFromLanding(stationOffsetM, camp) {
  // The archived, scaled map station may slightly exceed ground footprint radius.
  const landingM = camp.arrivalRadiusM * 1.15;
  const blendEndM = 4 * landingM;
  if (stationOffsetM <= landingM) return 0;
  if (stationOffsetM >= blendEndM) return stationOffsetM;
  const t = (stationOffsetM-landingM)/(blendEndM-landingM);
  return blendEndM * smooth(t) + (blendEndM-landingM) * t*t*(t-1);
}
function airAt(snapshot, climbM, summer, climate, bowlShelter=0) {
  const baseC = snapshot.forecast === 'cold' ? -15 : -8;
  return baseC + (snapshot.temperatureOffset ?? 0) + 5*summer - 0.00649*climbM +
    climate.temperatureDelta + 2.5*climate.daylight*bowlShelter;
}

/** Outward-rounded whole-route air-temperature bounds for the LOCAL DEPARTURE DAY,
 * plus the unrounded base-camp value at departure. Weather variants must already
 * have been applied to the snapshot's forecast and temperature offset. */
export function getAlpineOutlook(snapshot) {
  const {departure} = snapshot;
  const startTempC = airAt(snapshot, 0, summerFraction(departure, 0), getJourneyClimate(snapshot, 0));
  const climbM = previewSummitM-previewBaseM;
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

// Transition into the existing signed challenge field with a soft outer band.
// At the bridge and on the ridge the original cue, controller and air sample agree.
function routeWind(state, legacy, facts, background, climateSeconds) {
  const p = state.pose.position;
  if (legacy.bridgeSignal) return {wind:legacy.bridgeSignal.windMps, challengeWeight:1};
  const bridgeCoreRadiusM = TIDE_BRIDGE_RULES.nearRadiusM;
  const bridgeRadius = Math.hypot(p[0]-facts.bridge.position[0], p[2]-facts.bridge.position[2]);
  if (bridgeRadius < bridgeCoreRadiusM + 4) {
    const gust = environment(state.snapshot, 'bridge', climateSeconds, -1).wind;
    const challengeWeight = 1-smooth((bridgeRadius-bridgeCoreRadiusM)/4);
    return {wind:mix(background, gust, challengeWeight), challengeWeight};
  }
  if (state.challenge?.kind === 'ridge') return {wind:legacy.wind, challengeWeight:1};
  const ridgeRadius = Math.hypot(p[0]-facts.ridge.position[0], p[2]-facts.ridge.position[2]);
  if (ridgeRadius < 13) {
    const {progress} = nearestChallengePath(facts.ridge, p);
    const gust = environment(state.snapshot, 'ridge', climateSeconds, progress * MAP.ridge.length).wind;
    const challengeWeight = 1-smooth((ridgeRadius-8)/5);
    return {wind:mix(background, gust, challengeWeight), challengeWeight};
  }
  return {wind:background, challengeWeight:0};
}

/** Pure query of the current expedition pose and fixed departure snapshot. Temperatures
 * are °C, winds m/s and absolute pressure kPa. The optional clock argument uses the
 * legacy resource clock; old rules remain selectable by the caller. */
export function sampleRouteEnvironment(state, legacyEnv, climateSeconds=state.activeSeconds*ROUTE_CLIMATE_RATE) {
  const facts = trackFacts(state.manifest);
  const camps = facts.camps;
  if (!Number.isFinite(state.gameStationM) || !Number.isFinite(climateSeconds) || climateSeconds < 0) {
    throw new RangeError('环境采样缺少当前路线站位或模拟时刻');
  }
  const station = clamp(state.gameStationM, camps[0].gameStationM, camps.at(-1).gameStationM);
  let leg = 0;
  while (leg < camps.length-2 && station > camps[leg+1].gameStationM) leg++;
  const a = camps[leg], b = camps[leg+1];
  const fraction = (station-a.gameStationM) / (b.gameStationM-a.gameStationM);
  const legM = b.gameStationM-a.gameStationM;
  let heightFraction = fraction;
  if (leg === 0) heightFraction = distanceFromLanding(station-a.gameStationM, a) / legM;
  if (leg === camps.length-2) heightFraction = 1 - distanceFromLanding(b.gameStationM-station, b) / legM;
  const altitudeM = mix(a.sourcePOI.taggedElevationM, b.sourcePOI.taggedElevationM, heightFraction);
  const airPressureKPa = pressureAt(altitudeM);
  const climbM = altitudeM-camps[0].sourcePOI.taggedElevationM;
  const summer = summerFraction(state.snapshot.departure, climateSeconds);
  const climate = getJourneyClimate(state.snapshot, climateSeconds);
  const cold = state.snapshot.forecast === 'cold';
  const bowlShelter = leg === 1 ? Math.sin(Math.PI * fraction) ** 2 : 0;
  const siteExposure = mix(exposureAtCamp[leg], exposureAtCamp[leg+1], smooth(fraction)) - 0.34*bowlShelter;

  // Absolute weather values here are game calibration, never a current Everest forecast.
  // Mild daylight warming is amplified in the enclosed basin. Pressure is evaluated
  // from the standard profile above, independently of local diurnal air temperature.
  const airTemperatureC = airAt(state.snapshot, climbM, summer, climate, bowlShelter);
  const openWind = ((cold ? 11 : 8) + 0.0032*climbM - 1.5*summer) * climate.windMultiplier;
  const field = routeWind(state, legacyEnv, facts, openWind*siteExposure, state.activeSeconds*.25);
  const freeWeight = 1-field.challengeWeight;
  const shelter = freeWeight > 0 ? terrainWindShelter(state, field.wind) : {factor:1, lee:0};
  const wind = field.wind * mix(1, shelter.factor, freeWeight);
  const terrainShelter = shelter.lee * freeWeight;
  return {...legacyEnv, temp:airTemperatureC, wind, exposure:1, siteExposure, terrainShelter, altitudeM, airTemperatureC,
    airPressureKPa, windSpeedMps:Math.abs(wind), surfaceLabel:sections[state.sectionId],
    altitudeSource:'archived-camp-tags-interpolated', pressureSource:'standard-troposphere-estimate',
    // Wind is already local: do not charge shelter a second time in coldRate().
    // Authored action-cost multiplier relative to base camp, separate from bottle capacity.
    ambientLoadFactor:1 + 0.35*clamp(1 - airPressureKPa/facts.basePressure, 0, 1)};
}
