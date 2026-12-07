const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export function formatCompassHeading(yawRad) {
    let deg = ((-yawRad * 180) / Math.PI) % 360;
    if (deg < 0)
        deg += 360;
    const dir = DIRS[Math.round(deg / 45) % 8] ?? 'N';
    return `${String(Math.round(deg)).padStart(3, '0')}° ${dir}`;
}
export class DroneSpatialHud {
    opts;
    radarCanvas;
    radarCtx;
    hudHidden = false;
    hudEl;
    restoreBtn;
    altEl;
    spdEl;
    headingEl;
    pitchEl;
    extraInfoEl;
    ringScoreEl;
    ringPillEl;
    ringArrowEl;
    ringChevronEl;
    ringDistEl;
    toastEl;
    shutterEl;
    modeBtn;
    ringsBtn;
    audioBtn;
    todBtns = [];
    quickBtns = [];
    toastTimer = null;
    cleanups = [];
    constructor(opts) {
        this.opts = opts;
        this.opts.root.innerHTML = '';
        // Shutter flash layer
        this.shutterEl = document.createElement('div');
        this.shutterEl.className = 'ml-drone-shutter';
        this.opts.root.appendChild(this.shutterEl);
        // Off-screen ring directional pointer
        this.ringArrowEl = document.createElement('div');
        this.ringArrowEl.className = 'ml-drone-ring-arrow is-hidden';
        this.ringChevronEl = document.createElement('span');
        this.ringChevronEl.className = 'ml-drone-arrow-chevron';
        this.ringChevronEl.textContent = '▲';
        this.ringDistEl = document.createElement('span');
        this.ringDistEl.className = 'ml-drone-arrow-dist';
        this.ringArrowEl.append(this.ringChevronEl, this.ringDistEl);
        this.opts.root.appendChild(this.ringArrowEl);
        // Subtle status toast
        this.toastEl = document.createElement('div');
        this.toastEl.className = 'ml-drone-toast is-hidden';
        this.opts.root.appendChild(this.toastEl);
        // Clean-view restore pill
        this.restoreBtn = document.createElement('button');
        this.restoreBtn.type = 'button';
        this.restoreBtn.className = 'ml-drone-restore is-hidden';
        this.restoreBtn.textContent = '显示仪表';
        this.listen(this.restoreBtn, 'click', () => this.toggleHud(false));
        this.opts.root.appendChild(this.restoreBtn);
        // Main HUD overlay container
        this.hudEl = document.createElement('div');
        this.hudEl.className = 'ml-drone-hud';
        this.opts.root.appendChild(this.hudEl);
        // --- TOP ROW ---
        const topRow = document.createElement('div');
        topRow.className = 'ml-drone-top';
        const titleCard = document.createElement('header');
        titleCard.className = 'ml-drone-badge';
        const locEl = document.createElement('div');
        locEl.className = 'ml-drone-loc';
        locEl.textContent = opts.locationLabel;
        const h1 = document.createElement('h1');
        h1.className = 'ml-drone-title';
        h1.textContent = opts.title;
        const metricsLine = document.createElement('div');
        metricsLine.className = 'ml-drone-metrics';
        this.altEl = document.createElement('span');
        this.altEl.textContent = '高度 0m';
        this.spdEl = document.createElement('span');
        this.spdEl.textContent = '速度 0 m/s';
        this.headingEl = document.createElement('span');
        this.headingEl.textContent = '000° N';
        this.pitchEl = document.createElement('span');
        this.pitchEl.className = 'ml-hide-xs';
        this.pitchEl.textContent = '俯仰 0°';
        metricsLine.append(this.altEl, this.spdEl, this.headingEl, this.pitchEl);
        this.extraInfoEl = document.createElement('div');
        this.extraInfoEl.className = 'ml-drone-extra ml-hide-xs';
        this.extraInfoEl.textContent = opts.subtitle;
        titleCard.append(locEl, h1, metricsLine, this.extraInfoEl);
        topRow.appendChild(titleCard);
        // Top-right compact cluster: ring progress + optional radar + clean mode
        const topRight = document.createElement('div');
        topRight.className = 'ml-drone-top-right';
        this.ringPillEl = document.createElement('div');
        this.ringPillEl.className = 'ml-drone-ring-pill';
        const ringLabel = document.createElement('span');
        ringLabel.className = 'ml-ring-k';
        ringLabel.textContent = '航点';
        this.ringScoreEl = document.createElement('span');
        this.ringScoreEl.className = 'ml-ring-v';
        this.ringScoreEl.textContent = '0 / 0';
        this.ringPillEl.append(ringLabel, this.ringScoreEl);
        topRight.appendChild(this.ringPillEl);
        if (opts.showRadar) {
            const radarWrap = document.createElement('div');
            radarWrap.className = 'ml-drone-radar-wrap';
            const canvas = document.createElement('canvas');
            canvas.width = 132;
            canvas.height = 132;
            canvas.className = 'ml-drone-radar';
            const cap = document.createElement('span');
            cap.className = 'ml-drone-radar-cap';
            cap.textContent = 'N · 16km';
            radarWrap.append(canvas, cap);
            topRight.appendChild(radarWrap);
            this.radarCanvas = canvas;
            this.radarCtx = canvas.getContext('2d');
        }
        else {
            this.radarCanvas = null;
            this.radarCtx = null;
        }
        const cleanBtn = document.createElement('button');
        cleanBtn.type = 'button';
        cleanBtn.className = 'ml-drone-pill ml-drone-clean-btn';
        cleanBtn.title = '隐藏界面 (H)';
        cleanBtn.textContent = '纯净';
        this.listen(cleanBtn, 'click', () => this.toggleHud(true));
        topRight.appendChild(cleanBtn);
        topRow.appendChild(topRight);
        this.hudEl.appendChild(topRow);
        // --- TOUCH FLIGHT CONTROLS (Mobile / Narrow viewports) ---
        const touchLayer = document.createElement('div');
        touchLayer.className = 'ml-drone-touch-layer';
        const joyZone = document.createElement('div');
        joyZone.className = 'ml-drone-joy-zone';
        joyZone.setAttribute('aria-label', '水平飞行摇杆');
        const joyBase = document.createElement('div');
        joyBase.className = 'ml-drone-joy-base';
        const joyKnob = document.createElement('div');
        joyKnob.className = 'ml-drone-joy-knob';
        joyBase.appendChild(joyKnob);
        joyZone.appendChild(joyBase);
        this.bindVirtualJoystick(joyBase, joyKnob);
        const elevCol = document.createElement('div');
        elevCol.className = 'ml-drone-elev-col';
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'ml-drone-elev-btn';
        upBtn.setAttribute('aria-label', '爬升');
        upBtn.textContent = '▲ 升';
        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'ml-drone-elev-btn';
        downBtn.setAttribute('aria-label', '下降');
        downBtn.textContent = '▼ 降';
        this.bindHoldButton(upBtn, () => opts.onTouchClimb(1), () => opts.onTouchClimb(0));
        this.bindHoldButton(downBtn, () => opts.onTouchClimb(-1), () => opts.onTouchClimb(0));
        elevCol.append(upBtn, downBtn);
        touchLayer.append(joyZone, elevCol);
        this.hudEl.appendChild(touchLayer);
        // --- BOTTOM DOCK ---
        const bottomDock = document.createElement('nav');
        bottomDock.className = 'ml-drone-dock';
        bottomDock.setAttribute('aria-label', '无人机航拍控制');
        if (opts.quickViews.length > 0) {
            const viewsRow = document.createElement('div');
            viewsRow.className = 'ml-drone-row ml-drone-views-row';
            for (const qv of opts.quickViews) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'ml-drone-chip';
                btn.dataset['viewId'] = qv.id;
                if (qv.accentColor) {
                    const dot = document.createElement('span');
                    dot.className = 'ml-chip-dot';
                    dot.style.background = qv.accentColor;
                    btn.appendChild(dot);
                }
                const labelSpan = document.createElement('span');
                labelSpan.textContent = qv.label;
                btn.appendChild(labelSpan);
                this.listen(btn, 'click', () => {
                    this.setActiveQuickView(qv.id);
                    opts.onSelectQuickView(qv.id);
                });
                viewsRow.appendChild(btn);
                this.quickBtns.push(btn);
            }
            if (this.quickBtns[0])
                this.quickBtns[0].classList.add('is-active');
            bottomDock.appendChild(viewsRow);
        }
        const actionRow = document.createElement('div');
        actionRow.className = 'ml-drone-row ml-drone-action-row';
        this.modeBtn = document.createElement('button');
        this.modeBtn.type = 'button';
        this.modeBtn.className = 'ml-drone-btn is-primary';
        this.modeBtn.textContent = '航拍巡航';
        this.listen(this.modeBtn, 'click', () => {
            const m = opts.onCycleMode();
            this.setModeLabel(m);
        });
        actionRow.appendChild(this.modeBtn);
        if (opts.showTodSwitcher && opts.onSelectTod) {
            const todGroup = document.createElement('div');
            todGroup.className = 'ml-drone-seg';
            const items = [
                { key: 'sunset', label: '黄昏' },
                { key: 'day', label: '正午' },
                { key: 'night', label: '夜景' },
            ];
            for (const item of items) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = `ml-drone-seg-btn${item.key === (opts.defaultTod ?? 'sunset') ? ' is-active' : ''}`;
                b.dataset['tod'] = item.key;
                b.textContent = item.label;
                this.listen(b, 'click', () => {
                    this.setActiveTod(item.key);
                    opts.onSelectTod?.(item.key);
                });
                todGroup.appendChild(b);
                this.todBtns.push(b);
            }
            actionRow.appendChild(todGroup);
        }
        this.ringsBtn = document.createElement('button');
        this.ringsBtn.type = 'button';
        this.ringsBtn.className = 'ml-drone-btn is-active';
        this.ringsBtn.textContent = '航点环';
        this.listen(this.ringsBtn, 'click', () => {
            const on = opts.onToggleRings();
            this.setRingsActive(on);
        });
        actionRow.appendChild(this.ringsBtn);
        const homeBtn = document.createElement('button');
        homeBtn.type = 'button';
        homeBtn.className = 'ml-drone-btn';
        homeBtn.textContent = '返航';
        this.listen(homeBtn, 'click', () => opts.onReturnHome());
        actionRow.appendChild(homeBtn);
        this.audioBtn = document.createElement('button');
        this.audioBtn.type = 'button';
        this.audioBtn.className = 'ml-drone-btn';
        this.audioBtn.textContent = '静音';
        this.listen(this.audioBtn, 'click', () => {
            const on = opts.onToggleAudio();
            this.setAudioActive(on);
        });
        actionRow.appendChild(this.audioBtn);
        const snapBtn = document.createElement('button');
        snapBtn.type = 'button';
        snapBtn.className = 'ml-drone-btn';
        snapBtn.textContent = '抓拍';
        this.listen(snapBtn, 'click', () => opts.onSnapshot());
        actionRow.appendChild(snapBtn);
        bottomDock.appendChild(actionRow);
        const hintFoot = document.createElement('div');
        hintFoot.className = 'ml-drone-foot';
        hintFoot.textContent = `WASD 飞行 · 空格/Shift 升降 · 拖拽环视 360° · ${opts.credit}`;
        bottomDock.appendChild(hintFoot);
        this.hudEl.appendChild(bottomDock);
    }
    listen(el, type, fn, options) {
        el.addEventListener(type, fn, options);
        this.cleanups.push(() => el.removeEventListener(type, fn, options));
    }
    bindHoldButton(btn, onStart, onEnd) {
        const start = (e) => {
            e.preventDefault();
            e.stopPropagation();
            btn.classList.add('is-pressed');
            onStart();
        };
        const end = (e) => {
            e.stopPropagation();
            btn.classList.remove('is-pressed');
            onEnd();
        };
        this.listen(btn, 'pointerdown', start);
        this.listen(btn, 'pointerup', end);
        this.listen(btn, 'pointercancel', end);
        this.listen(btn, 'pointerleave', end);
    }
    bindVirtualJoystick(base, knob) {
        let activeId = null;
        const maxR = 32;
        const updateStick = (clientX, clientY) => {
            const rect = base.getBoundingClientRect();
            const cx = rect.left + rect.width * 0.5;
            const cy = rect.top + rect.height * 0.5;
            let dx = clientX - cx;
            let dy = clientY - cy;
            const dist = Math.hypot(dx, dy);
            if (dist > maxR) {
                dx = (dx / dist) * maxR;
                dy = (dy / dist) * maxR;
            }
            knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
            this.opts.onTouchStick(dx / maxR, -dy / maxR);
        };
        const resetStick = () => {
            activeId = null;
            knob.style.transform = 'translate3d(0, 0, 0)';
            this.opts.onTouchStick(0, 0);
        };
        this.listen(base, 'pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            activeId = e.pointerId;
            try {
                base.setPointerCapture(e.pointerId);
            }
            catch {
                // Ignore
            }
            updateStick(e.clientX, e.clientY);
        });
        this.listen(base, 'pointermove', (e) => {
            if (activeId !== e.pointerId)
                return;
            e.stopPropagation();
            updateStick(e.clientX, e.clientY);
        });
        const onUp = (e) => {
            if (activeId !== e.pointerId)
                return;
            e.stopPropagation();
            resetStick();
        };
        this.listen(base, 'pointerup', onUp);
        this.listen(base, 'pointercancel', onUp);
    }
    setModeLabel(mode) {
        if (mode === 'FPV')
            this.modeBtn.textContent = '穿越模式';
        else if (mode === 'JET')
            this.modeBtn.textContent = '极速模式';
        else if (mode === 'AUTO')
            this.modeBtn.textContent = '自动巡航';
        else
            this.modeBtn.textContent = '平稳航拍';
    }
    setRingsActive(active) {
        this.ringsBtn.classList.toggle('is-active', active);
        this.ringPillEl.classList.toggle('is-hidden', !active);
    }
    setAudioActive(active) {
        this.audioBtn.classList.toggle('is-active', active);
        this.audioBtn.textContent = active ? '音效开' : '静音';
    }
    setActiveTod(tod) {
        for (const b of this.todBtns) {
            b.classList.toggle('is-active', b.dataset['tod'] === tod);
        }
    }
    setActiveQuickView(id) {
        for (const b of this.quickBtns) {
            b.classList.toggle('is-active', b.dataset['viewId'] === id);
        }
    }
    toggleHud(forceHidden) {
        this.hudHidden = forceHidden !== undefined ? forceHidden : !this.hudHidden;
        this.hudEl.classList.toggle('is-hidden', this.hudHidden);
        this.restoreBtn.classList.toggle('is-hidden', !this.hudHidden);
        if (this.hudHidden) {
            this.ringArrowEl.classList.add('is-hidden');
        }
        return this.hudHidden;
    }
    showToast(message, durationMs = 2600) {
        if (this.toastTimer)
            clearTimeout(this.toastTimer);
        this.toastEl.textContent = message;
        this.toastEl.classList.remove('is-hidden');
        if (durationMs > 0) {
            this.toastTimer = setTimeout(() => {
                this.toastEl.classList.add('is-hidden');
            }, durationMs);
        }
    }
    flashShutter() {
        this.shutterEl.classList.add('is-flash');
        requestAnimationFrame(() => {
            this.shutterEl.classList.remove('is-flash');
        });
    }
    updateTelemetry(data) {
        this.altEl.textContent = data.altitudeLabel;
        this.spdEl.textContent = data.speedLabel;
        this.headingEl.textContent = formatCompassHeading(data.yawRad);
        this.pitchEl.textContent = `俯仰 ${Math.round((data.pitchRad * 180) / Math.PI)}°`;
        if (data.extraText !== undefined) {
            this.extraInfoEl.textContent = data.extraText;
        }
        if (data.ringsEnabled && data.ringsTotal > 0) {
            this.ringPillEl.classList.remove('is-hidden');
            this.ringScoreEl.textContent = `${data.ringsCleared} / ${data.ringsTotal}`;
        }
        else {
            this.ringPillEl.classList.add('is-hidden');
        }
        if (data.ringGuide.visible && !this.hudHidden && data.ringGuide.x !== undefined && data.ringGuide.y !== undefined) {
            this.ringArrowEl.classList.remove('is-hidden');
            this.ringArrowEl.style.left = `${data.ringGuide.x.toFixed(1)}px`;
            this.ringArrowEl.style.top = `${data.ringGuide.y.toFixed(1)}px`;
            this.ringChevronEl.style.transform = `rotate(${(data.ringGuide.angleDeg ?? 0).toFixed(1)}deg)`;
            const dist = data.ringGuide.distM ?? 0;
            this.ringDistEl.textContent = dist >= 1000 ? `${(dist / 1000).toFixed(1)}km` : `${Math.round(dist)}m`;
        }
        else {
            this.ringArrowEl.classList.add('is-hidden');
        }
    }
    dispose() {
        if (this.toastTimer) {
            clearTimeout(this.toastTimer);
            this.toastTimer = null;
        }
        for (const fn of this.cleanups)
            fn();
        this.cleanups.length = 0;
        this.opts.root.innerHTML = '';
    }
}
