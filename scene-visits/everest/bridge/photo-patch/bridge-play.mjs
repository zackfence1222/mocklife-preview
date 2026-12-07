const frameStep = 1 / 60;
const pace = 1.6;
const safeBalance = 0.29;
const lateralSupport = 0.50;

export function createBridgePlay(steps, snowSteps = 0) {
  let planted = 0;
  let phase = 0;
  let balance = 0;
  let balanceRate = 0;
  let elapsed = 0;
  let reserve = 0;
  let gustAge = 0;
  let exposedSteps = 0;
  let moving = false;
  let started = false;
  let gust = 0;
  let pendingStep = false;
  let tapLean = 0;
  let leanTime = 0;

  function stepOnce() {
    if (!moving && planted < steps) {
      pendingStep = true;
      started = true;
    }
  }
  function adjust(direction) {
    if (planted === steps) return;
    started = true;
    tapLean = Math.sign(direction);
    leanTime = 0.54;
  }

  function update(seconds, { forward, reverse, lateral }) {
    if (planted === steps || seconds <= 0) return snapshot();
    if (forward || reverse || lateral) started = true;
    if (!started) return snapshot();
    reserve += Math.min(0.08, seconds);
    while (reserve >= frameStep) {
      reserve -= frameStep;
      leanTime = Math.max(0, leanTime - frameStep);
      const lean = Math.sign(lateral || (leanTime > 0 ? tapLean : 0));
      if (planted >= 4 + snowSteps && planted < steps - 4 && !reverse) {
        const windSide = Math.floor(exposedSteps / 2) % 2 ? -1 : 1;
        gustAge += frameStep;
        gust = windSide * (0.54 + 0.06 * Math.sin(gustAge * 2.4));
      } else gust = 0;

      const target = gust + lean * lateralSupport;
      const acceleration = (target - balance) * 26 - balanceRate * 8;
      balanceRate += acceleration * frameStep;
      balance = Math.max(-0.94, Math.min(0.94, balance + balanceRate * frameStep));
      elapsed += frameStep;

      if (reverse && !moving && planted > 0) {
        planted--;
        phase = 1;
        moving = true;
      } else if (!moving && (forward || pendingStep) && Math.abs(balance) <= safeBalance) {
        pendingStep = false;
        moving = true;
      }
      if (!moving) continue;

      phase += (reverse ? -1 : 1) * pace * frameStep;
      if (reverse && phase <= 1e-7) {
        phase = 0;
        moving = false;
      } else if (phase >= 1 - 1e-7) {
        phase = 0;
        moving = false;
        planted++;
        if (planted >= 5 + snowSteps && planted < steps - 3) exposedSteps++;
        if (planted >= steps) break;
      }
    }
    return snapshot();
  }

  function snapshot() {
    const offCenter = Math.abs(balance) > safeBalance;
    const prompt = planted === steps
      ? "landed"
      : moving
        ? "stepping"
        : offCenter
          ? balance > 0 ? "left" : "right"
          : "forward";
    return { planted, steps, time: planted + phase, balance, gust, elapsed, prompt, started };
  }

  return { update, snapshot, stepOnce, adjust };
}
