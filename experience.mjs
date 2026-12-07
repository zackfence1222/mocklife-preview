// Presentation summaries. Gameplay outcomes continue to be decided only by model.mjs.
import { MAP, environment, getCapabilities, ridgeBudget, returnSeconds } from './model.mjs?build=khumbu-field-30';

const stageNames = { bridge: '冰瀑梯桥', wall: '洛子冰壁', ridge: '顶峰山脊' };
const nonnegative = value => Math.max(0, Number(value) || 0);
const inRange = (event, startedAt) => Number(event.time) >= startedAt - 1e-6;
const secondsLabel = seconds => Math.round(nonnegative(seconds));

export function getSetbackAdvice(event){
 const context=event?.failureContext;
 if(context?.kind==='bridge-balance'&&context.footing&&context.lean)return `重心持续偏${context.lean>0?'右':'左'}，下次向${context.lean>0?'左':'右'}轻拖；看身体往哪边晃，松手后先踩稳这一步，再扶绳站住。安全绳仍会回桥头。`;
 if(context?.kind==='ridge-wind'&&context.posture&&context.wind)return `风把身体推向${context.wind>0?'右':'左'}侧，失衡累积到10；下次向${context.wind>0?'左':'右'}逆风拖或松手原地支撑。可先看低姿预算：更稳但慢、整段更耗氧。`;
 if(context?.kind==='bridge-balance'&&context.lean)return `重心持续偏${context.lean>0?'右':'左'}，下次向${context.lean>0?'左':'右'}拖；回中后收小拖幅，也可先松手稳住。`;
 if(context?.kind==='ridge-wind'&&context.wind)return `风把身体推向${context.wind>0?'右':'左'}侧，失衡累积到10；下次向${context.wind>0?'左':'右'}逆风拖，或提前松手压低身体。`;
 return String(event?.reason||'身体未稳住')+'；先站稳，再决定继续或返回。';
}

export function getOutcomeReason(run,{practice=null,passed=false}={}){
 const names={cold:'受冷',oxygen:'氧气',stamina:'体力'};
 if(run.criticalReason)return ({cold:'受冷程度达到80，已由队伍接应。',oxygen:'供氧耗尽，已由队伍接应。',stamina:'体力不足，已由队伍接应。'})[run.criticalReason]||'身体状态已不支持继续，已由队伍接应。';
 if(practice&&passed)return '本关目标已完成，已结算返回。';
 const reason=String(run.stopReason||'');
 if(reason==='等待已触及返程余量')return '继续等待会耗尽返回所需余量，已自动开始下撤。';
 if(reason.startsWith('下一段与返程余量不足')){
  const resources=reason.slice('下一段与返程余量不足'.length).trim().split('/').map(x=>names[x]||x).filter(Boolean).join('、');
  return `${resources||'身体与供氧'}余量不足以继续并安全返回，已按提示${practice?'结束练习':'下撤'}。`;
 }
 if(practice&&['主动下撤','休整中主动下撤','撤回后主动下撤','回入口后主动下撤'].includes(reason))return '你主动结束了本关练习。';
 if(reason)return reason.replace(/cold|oxygen|stamina/g,x=>names[x])+'。';
 return practice?'本关练习已结束，尚未完成目标。':'';
}

export function getPracticeResult(stage, run, startedAt = 0) {
  const start = nonnegative(startedAt);
  const events = (run.events || []).filter(event => inRange(event, start));
  const passed = stage === 'bridge' ? events.some(event => event.type === 'bridgePassed')
    : stage === 'wall' ? events.filter(event => event.type === 'wallGroupPassed').length >= 3 || run.stage === 'camp'
    : stage === 'ridge' ? Boolean(run.summit) : false;
  const name = stageNames[stage] || '本关';
  const assisted = ['assisted', 'summit_assisted'].includes(run.outcome);
  return {
    title: passed ? `${name}练习通过` : `${name}练习中止`,
    description: passed
      ? `${name}的目标已完成。${assisted ? '返回时由队伍接应。' : '已结束本次单关练习。'}这次不计作完整旅程通关。`
      : `这次尚未完成${name}。${assisted ? '队伍已接应你。' : '可以调整身体或装备，再练一次。'}`,
    passed,
    seconds: Math.max(0, (Number(run.time) || 0) - start),
  };
}

export function getRunFacts(run, { startedAt = 0, practice = null } = {}) {
  const start = nonnegative(startedAt);
  const events = (run.events || []).filter(event => inRange(event, start));
  const facts = [];
  const protectionCount = events.filter(event => event.type === 'protection').length;
  if (protectionCount) {
    facts.push(`安全绳救回${protectionCount}次，额外扣${protectionCount * 6}点体力、增加${protectionCount * 2}点疲劳；回退没有返还之前的消耗。`);
    const latest=events.filter(event=>event.type==='protection'&&event.failureContext).at(-1);
    if(latest)facts.push('最近一次救回：'+getSetbackAdvice(latest));
  }

  if (run.oxygenEnabled) {
    // Every model event has a resource snapshot. For practice, the start snapshot
    // excludes oxygen already spent by the simulated approach to this challenge.
    const beforeStart = (run.events || []).filter(event => Number(event.time) <= start + 1e-6 && Number.isFinite(event.oxygenSeconds));
    const baseline = beforeStart.length ? beforeStart[beforeStart.length - 1].oxygenSeconds : run.config?.oxygen;
    const used = Math.max(0, Number(baseline ?? 170) - Number(run.r?.oxygenSeconds ?? baseline ?? 170));
    const wait = nonnegative(run.ridgeWait);
    // App practice enters at the first stage entry, before any ridge waiting.
    const enteredAtStart = (run.stageEntries || []).some(entry => entry.stage === 'ridge' && Math.abs(entry.time - start) < 1e-6);
    const canScopeWait = start === 0 || (practice === 'ridge' && enteredAtStart);
    const waitDetail = canScopeWait && wait >= 1 ? `，其中在山脊旗点等风约${secondsLabel(wait)}秒` : '';
    const blocked=events.filter(event=>event.type==='upwardBlocked'&&event.reasons?.includes('oxygen')).at(-1);
    const budgetDetail=blocked&&Number.isFinite(blocked.oxygenSeconds)&&Number.isFinite(blocked.oxygenRequired)?`按提示返回时剩${secondsLabel(blocked.oxygenSeconds)}秒，下一段连同救回、返回与缓冲需约${Math.ceil(blocked.oxygenRequired)}秒。`:'';
    const postureChanges=run.config?.ridgePosture?events.filter(event=>event.type==='ridgePostureChanged'):[];
    const postureDetail=postureChanges.length?`山脊换姿${postureChanges.length}次；每次原地支撑0.4秒也计入耗氧，低姿更稳但慢。`:'';
    if (used >= .1) facts.push(`${practice ? '本次练习期间' : '启动供氧后'}共用掉约${secondsLabel(used)}秒氧气${waitDetail}；停步和返回也会耗氧。${budgetDetail}${postureDetail}`);
  }

  const choices = (run.wallChoices || []).filter(choice => Number(choice.time) >= start - 1e-6);
  if (choices.length) {
    const small = choices.filter(choice => choice.path === 'near').length;
    const large = choices.filter(choice => choice.path === 'far').length;
    const selections = [small ? `小步稳上${small}次` : '', large ? `大步跨上${large}次` : ''].filter(Boolean).join('、');
    facts.push(`冰壁选择过${selections}。沿同一根固定绳，小步每段3步，大步每段2步；选择和消耗已保留在本局记录。`);
  }
  const manualSlip = events.some(event => event.type === 'slipSaved');
  const automaticSlip = events.some(event => event.type === 'slipAutoRecovered');
  const patchPassed = events.find(event => event.type === 'patchPassed');
  if (manualSlip) facts.push('冰片抓地不足后，你完成了短时救险，随后从雪道绕行。');
  else if (automaticSlip) facts.push('冰片抓地不足时，角色自动收步后稳住，随后从雪道绕行。');
  else if (patchPassed) facts.push(patchPassed.avoidedBySlow
    ? '经过冰片前主动慢行，增加的抓地余量让角色直接通过。'
    : '经过冰片时，当前抓地达到路面要求，角色直接通过。');

  const camp = events.some(event => event.type === 'campBenefit');
  if (camp) facts.push('南坳完成了一次补给，恢复受体力上限限制；补给没有重置整局身体状态，本局也不能重复领取。');
  const rests = events.filter(event => event.type === 'restStarted').length;
  if (rests) facts.push(`在安全点开始休息${rests}次；普通休息恢复体力，但不会消除累积疲劳。`);
  return facts.slice(0, 3);
}

export function getRidgeOutlook(run, options = {}) {
  if (run.stage !== 'ridge' || !Number.isFinite(run.local?.saved)) return null;
  const budget = ridgeBudget(run, options);
  const nextPoint = Math.min(12, run.local.saved + 6);
  return {
    nextPoint,
    targetLabel: nextPoint >= 12 ? '峰顶' : '中间旗点',
    moveSeconds: budget.moveSeconds,
    posture: budget.posture,
    speedFactor: budget.speedFactor,
    windExposure: budget.windExposure,
    effort: budget.effort,
    transitionSeconds: budget.transitionSeconds,
    requiredOxygen: budget.requiredOxygen,
    oxygenSpare: Number(run.r.oxygenSeconds) - budget.requiredOxygen,
    reasons: [...budget.reasons],
    allowed: budget.allowed,
    // This is the return from the NEXT flag, matching ridgeBudget's itinerary.
    returnSeconds: returnSeconds(run, 'ridge', nextPoint),
  };
}

export function getWalkOutlook(run, { slow = false } = {}) {
  const nextStages = { approach: 'bridge', basin: 'wall', snow: 'ridge' };
  const nextStage = nextStages[run.stage];
  if (!nextStage) return null;
  const map = MAP[run.stage];
  const env = environment(run);
  const ability = getCapabilities(run.body, run.gear, run.r);
  // Matches the current walk action's speed; future fatigue and changing slope
  // may alter arrival, so the UI must label these values as estimates.
  const speed = .7 * ability.speedMultiplier * Math.max(.65, 1 - .004 * env.slope) * (slow ? .65 : 1);
  const nextRest = map.rest.find(position => position > run.p + .001);
  const atRest = map.rest.some(position => Math.abs(position - run.p) < .001);
  return {
    nextStage,
    label: `约${Math.ceil(Math.max(0, map.length - run.p) / speed)}秒后抵达${stageNames[nextStage]}`,
    secondsToNext: Math.max(0, map.length - run.p) / speed,
    restSeconds: nextRest === undefined ? null : Math.max(0, nextRest - run.p) / speed,
    nextRestLabel: atRest ? '当前就在休息点' : nextRest === undefined ? '本段已无后续休息点' : `下一处休息点约${Math.ceil((nextRest - run.p) / speed)}秒`,
  };
}
