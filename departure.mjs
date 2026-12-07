// Versioned game forecast, deliberately independent of live weather and device timezone.
import {getJourneyTime, normalizeDeparture} from './journey-time.mjs?build=khumbu-field-30';
export const DEPARTURE_VERSION = 'everest-v4-diurnal-forecast-1';
const hash = text => {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0;
  return value;
};
export function getDeparturePlan(dateISO = '2026-11-02', hour = '06:00') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateISO))) throw new RangeError('日期格式应为 YYYY-MM-DD');
  const [year, month, day] = dateISO.split('-').map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day)
    throw new RangeError('日期不存在');
  const time = typeof hour === 'number' ? `${String(hour).padStart(2, '0')}:00` : String(hour);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new RangeError('时间格式应为 HH:MM');
  const departure=normalizeDeparture({date:dateISO,time});
  // One date has one forecast base. Choosing another hour changes light and the
  // continuous day/night cycle rather than randomly exchanging the weather.
  const key = `${DEPARTURE_VERSION}|${dateISO}`;
  const forecast = hash(`${key}|weather`) % 2 ? 'cold' : 'clear';
  const minutes=Number(time.slice(0,2))*60+Number(time.slice(3));
  const offset = (hash(`${key}|wind`)%72+Math.round(minutes/2))%72;
  const temperatureOffset = [-2, 0, 2][hash(`${key}|temperature`) % 3];
  const atDeparture=getJourneyTime({departure,time:0});
  const afterThreeHours=getJourneyTime({departure,time:90});
  const cold = forecast === 'cold';
  const temperatureRange = `${(cold ? -48 : -38) + temperatureOffset - 4}～${(cold ? -35 : -18) + temperatureOffset + 4}°C`;
  return {
    forecast, offset, temperatureOffset, surfaceReport: forecast, departure,
    version: DEPARTURE_VERSION, date: dateISO, time,
    planLabel: `${month}月${day}日 ${time} · ${cold ? '风寒' : '晴冷'}`,
    preview: {
      temperatureRange,
      windTrend: cold ? '高处阵风上限约34.8米/秒，午后通常更强' : '高处阵风上限约30.3米/秒，强弱风交替，午后通常更强',
      surface: cold ? '较粗糙冰面 · 抓地较好，气温更低' : '硬冰 · 梯桥与陡冰片需留意脚下',
      summary: cold ? '更冷，受冷积累更快；冰面较粗糙。' : '气温相对温和；硬冰使抓地更重要。',
      departureLight:atDeparture.lightLabel,
      departureTime:time,
      afterThreeHours:{time:afterThreeHours.time,dayLabel:afterThreeHours.dayLabel,
        light:afterThreeHours.light,lightLabel:afterThreeHours.lightLabel,
        temperatureChange:+(afterThreeHours.temperatureDelta-atDeparture.temperatureDelta).toFixed(1),
        windMultiplier:+afterThreeHours.windMultiplier.toFixed(2)},
      timeTrend:`${time} ${atDeparture.lightLabel}出发 → ${afterThreeHours.dayLabel}${afterThreeHours.time} ${afterThreeHours.lightLabel}`,
      clockNote:'压缩行程：游玩1秒推进2分钟；休息与失误耗时，暂停不走时。',
    },
  };
}
