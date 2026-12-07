// A compressed virtual itinerary, not a prediction of real climbing duration.
// The existing run.time remains active play seconds; pauses never advance it.
export const GAME_MINUTES_PER_ACTIVE_SECOND = 2;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const pad=n=>String(n).padStart(2,'0');

export function normalizeDeparture(departure) {
  if (!departure) return null;
  const date=String(departure.date??''), time=String(departure.time??'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw new RangeError('行程出发时间应为有效的 YYYY-MM-DD / HH:MM');
  const [year,month,day]=date.split('-').map(Number), stamp=Date.UTC(year,month-1,day);
  const check=new Date(stamp);
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)
    throw new RangeError('行程出发日期不存在');
  return {date,time};
}

export function getTimeOfDay(hour) {
  if(!Number.isFinite(hour))throw new RangeError('时刻应为有限小时数');
  hour=((hour%24)+24)%24;
  const light=hour<5||hour>=19?'night':hour<7?'dawn':hour<17?'day':'dusk';
  const lightLabel={night:'夜间',dawn:'晨光',day:'白昼',dusk:'暮色'}[light];
  // Smooth brightness and a mild diurnal cycle; the expedition forecast remains
  // the much larger source of temperature/wind differences.
  const daylight=clamp((Math.cos((hour-12)*Math.PI/12)+.25)/1.25,0,1);
  const temperatureDelta=4*Math.cos((hour-14)*Math.PI/12);
  const windMultiplier=1.01+.07*Math.cos((hour-15)*Math.PI/12);
  return {hour,light,lightLabel,daylight,temperatureDelta,windMultiplier};
}

// Numeric-only path for the simulation and its frequent future-budget probes.
export function getJourneyClimate(run, activeSeconds=run?.time??0) {
  if(!run?.departure)return {hour:12,light:'day',lightLabel:'白昼',daylight:1,temperatureDelta:0,windMultiplier:1};
  const [hh,mm]=run.departure.time.split(':').map(Number);
  return getTimeOfDay((hh*60+mm+Math.max(0,Number(activeSeconds)||0)*GAME_MINUTES_PER_ACTIVE_SECOND)/60);
}

export function getJourneyTime(run, activeSeconds=run?.time??0) {
  const departure=run?.departure;
  if(!departure)return {enabled:false,date:null,time:null,dayOffset:0,dayLabel:'',elapsedMinutes:0,
    hour:12,light:'day',lightLabel:'白昼',daylight:1,temperatureDelta:0,windMultiplier:1};
  const [hh,mm]=departure.time.split(':').map(Number);
  const elapsedMinutes=Math.max(0,Number(activeSeconds)||0)*GAME_MINUTES_PER_ACTIVE_SECOND;
  const totalMinutes=hh*60+mm+elapsedMinutes;
  // Tiny numerical errors at fixed-step boundaries must not show 23:59 instead
  // of 00:00 or flicker a minute backward.
  const wholeMinutes=Math.floor(totalMinutes+1e-7),dayOffset=Math.floor(wholeMinutes/1440);
  const dayMinutes=((wholeMinutes%1440)+1440)%1440;
  const date=new Date(`${departure.date}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate()+dayOffset);
  const hour=((totalMinutes%1440)+1440)%1440/60;
  return {enabled:true,date:date.toISOString().slice(0,10),time:`${pad(Math.floor(dayMinutes/60))}:${pad(dayMinutes%60)}`,
    dayOffset,dayLabel:dayOffset===0?'当日':dayOffset===1?'次日':`第${dayOffset+1}天`,elapsedMinutes,
    ...getTimeOfDay(hour)};
}

/** Elapsed journey time, including simulation time spent at camp. Short drills retain seconds. */
export function formatJourneyDuration(value) {
  if(typeof value!=='number'||!Number.isFinite(value)||value<0)return '用时未记录';
  const sec=Math.floor(value),min=Math.floor(sec/60),hour=Math.floor(min/60);
  if(hour>0)return hour+' 小时'+(min%60?' '+min%60+' 分':'');
  if(min>0)return min+' 分'+(sec%60?' '+sec%60+' 秒':'');
  return sec+' 秒';
}
