// Button, swipe and keyboard are judged against the same last displayed cursor.
// This avoids penalising an input for a position the renderer hasn't shown yet.
export function createGripTiming(element) {
  const sweepMs = 1600;
  const widths = [.28, .24, .22];
  let started = null, retryAt = 0, hit = false, position = 0;
  let begin = .36, end = .64;
  function reset() {
    started=null; retryAt=0; hit=false; position=0;
    element.dataset.state='busy';
    element.dataset.position='0';
    element.style.setProperty('--position','0%');
  }
  function update(available,group,now) {
    if (!available) {
      started=null; retryAt=0;
      element.dataset.state=hit?'hit':'busy';
      return;
    }
    hit=false;
    if (retryAt && now<retryAt) return;
    retryAt=0;
    if (started===null) started=now;
    const width=widths[group]??widths[widths.length-1];
    begin=(1-width)/2;end=1-begin;
    position=((now-started)%sweepMs)/sweepMs;
    element.dataset.state='ready';
    element.dataset.begin=begin.toFixed(3);
    element.dataset.end=end.toFixed(3);
    element.dataset.position=position.toFixed(4);
    element.style.setProperty('--begin',begin*100+'%');
    element.style.setProperty('--span',width*100+'%');
    element.style.setProperty('--position',position*100+'%');
  }
  function strike(direction,expected,now) {
    if (element.dataset.state!=='ready') return null;
    const result=direction!==expected?'wrong':position<begin?'early':position>end?'late':'hit';
    element.dataset.result=result;
    if(result==='hit') {
      hit=true; element.dataset.state='hit';
    } else {
      started=null; retryAt=now+360; element.dataset.state='retry';
    }
    return result;
  }
  reset();
  return {reset,update,strike};
}
