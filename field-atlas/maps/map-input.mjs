
export function bindGeoInput(surface, actions) {
    const controller = new AbortController();
    const listen = (target, type, fn, options = {}) => target.addEventListener(type, fn, {...options, signal:controller.signal});
    const fingers = new Map();
    const position = e => {
      const box = surface.getBoundingClientRect();
      return {x:e.clientX-box.left, y:e.clientY-box.top};
    };
    const midpoint = (a,b) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
    const center = () => ({x:surface.clientWidth/2,y:surface.clientHeight/2});
    let dragging = false, multiple = false, panWithMouse = false, origin, lastTap, swallowUntil = 0;
    surface.style.touchAction = 'none';
    surface.style.userSelect = 'none';
    surface.style.webkitUserSelect = 'none';
    if (!surface.hasAttribute('tabindex')) surface.setAttribute('tabindex','0');

    function capture(id) {
      try { surface.setPointerCapture(id); } catch {}
    }
    listen(surface,'pointerdown',e => {
      const altPan = e.pointerType==='mouse' && e.button===2;
      if ((!altPan && e.button!==0) || e.target.closest('.geo-controls,button:not([data-spot])')) return;
      const point = position(e);
      if (!fingers.size) {
        origin = point; dragging = false; multiple = false; swallowUntil = 0;
        panWithMouse = altPan || (e.pointerType==='mouse' && e.shiftKey);
      }
      fingers.set(e.pointerId, point);
      if (fingers.size > 1) {
        multiple = true; dragging = true; lastTap = null;
        fingers.forEach((_,id) => capture(id));
      }
    });
    listen(surface,'pointermove',e => {
      if (!fingers.has(e.pointerId)) return;
      const prev = fingers.get(e.pointerId), current = position(e);
      const oldPair = [...fingers.values()];
      fingers.set(e.pointerId,current);
      if (fingers.size > 2) return;
      if (fingers.size === 2) {
        const pair = [...fingers.values()];
        const before = midpoint(...oldPair), after = midpoint(...pair);
        const oldGap = distance(...oldPair), gap = distance(...pair);
        if (oldGap >= 6 && gap >= 6) actions.zoom(gap/oldGap,before);
        actions.twoDrag?.(after.x-before.x,after.y-before.y,after);
      } else {
        if (!dragging && distance(origin,current) < 4) return;
        const start = dragging ? prev : origin;
        if (!dragging) capture(e.pointerId);
        dragging = true;
        const move = panWithMouse ? (actions.twoDrag || actions.drag) : actions.drag;
        move(current.x-start.x,current.y-start.y,current);
      }
      if (e.cancelable) e.preventDefault();
    });
    function finish(e) {
      if (!fingers.has(e.pointerId)) return;
      const p = position(e);
      fingers.delete(e.pointerId);
      if (dragging || multiple) {
        swallowUntil = performance.now()+420;
        lastTap = null;
      } else if (e.type === 'pointerup' && !e.target.closest('button,a,[role="button"],.geo-controls')) {
        const now = performance.now();
        if (lastTap && lastTap.type===e.pointerType && now-lastTap.time<320 && distance(p,lastTap.point)<24) {
          actions.zoom(1.65,p);
          swallowUntil = now+420;
          lastTap = null;
        } else lastTap = {time:now,point:p,type:e.pointerType};
      } else lastTap = null;
      if (!fingers.size) {dragging=false;multiple=false;}
    }
    // Window receives a release even when a mouse crosses the border before capture.
    listen(window,'pointerup',finish,{capture:true});
    listen(window,'pointercancel',finish,{capture:true});
    listen(surface,'lostpointercapture',e => {
      if (e.target === surface && fingers.has(e.pointerId)) finish(e);
    });
    listen(window,'blur',() => {fingers.clear();dragging=false;multiple=false;lastTap=null;});
    listen(surface,'click',e => {
      if (e.detail > 0 && performance.now()<swallowUntil) {e.stopImmediatePropagation();e.preventDefault();}
    },{capture:true});
    listen(surface,'dblclick',e => {if(e.cancelable)e.preventDefault();});
    listen(surface,'contextmenu',e => {if (panWithMouse && dragging || performance.now()<swallowUntil) e.preventDefault();});
    listen(surface,'wheel',e => {
      if (e.target.closest('.geo-controls')) return;
      const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1);
      if (!pixels) return;
      e.preventDefault();
      actions.zoom(Math.exp(Math.max(-1,Math.min(1,-pixels*(e.ctrlKey ? .012 : .0025)))),position(e));
    },{passive:false});
    listen(surface,'keydown',e => {
      if (e.target!==surface || e.altKey || e.ctrlKey || e.metaKey) return;
      const p=center();
      const move=e.shiftKey ? (actions.twoDrag || actions.drag) : actions.drag;
      switch(e.key){
        case '+': case '=': actions.zoom(1.5,p); break;
        case '-': case '_': actions.zoom(1/1.5,p); break;
        case 'Home': actions.reset(); break;
        case 'ArrowLeft': move(32,0,p); break;
        case 'ArrowRight': move(-32,0,p); break;
        case 'ArrowUp': move(0,32,p); break;
        case 'ArrowDown': move(0,-32,p); break;
        default:return;
      }
      e.preventDefault();
    });
    return () => {controller.abort();fingers.clear();};
  }

