import * as THREE from 'three/webgpu';
export const MEMORY_CHAPTERS = [
    {
        id: 'frag_1',
        roman: 'I',
        title: '阶梯下段 · 晴午微风',
        subtitle: '晴朗正午的夏风拂过石阶，两道身影在下段平台擦肩交错',
        targetT: 0.28,
        meetingZ: -6.2,
        hint: '左右滑动时间轴至晴朗午后，在下段平台让两位旅行者重逢',
        cameraPreset: 'mid_stair_reunion',
        quote: '「风穿过四谷的屋檐，似乎有谁在阶梯转角轻声呼唤。」',
    },
    {
        id: 'frag_2',
        roman: 'II',
        title: '红绳栏杆 · 结之羁绊',
        subtitle: '暮色初染红扶手，系在栏杆上的编织红绳在晚风中微微颤动',
        targetT: 0.56,
        meetingZ: -9.4,
        hint: '滑动至昼夜交界，在编织红绳旁令晴午与黄昏光影重叠',
        cameraPreset: 'mid_stair_reunion',
        quote: '「时间如绳线般交织、聚拢、扭曲，最终在红栏杆旁再次相连。」',
    },
    {
        id: 'frag_3',
        roman: 'III',
        title: '阶梯天际 · 逢魔重逢',
        subtitle: '紫红晚霞与分裂彗星照亮东京天际，跨越时空的回眸在此定格',
        targetT: 0.84,
        meetingZ: -15.6,
        hint: '滑动步入逢魔时刻，在阶梯顶端与分裂彗星下触发最终重逢',
        cameraPreset: 'iconic_top_down',
        quote: '「在既非白昼也非黑夜的逢魔时刻，我终于再次遇见了你。」',
    },
];
export const EASTER_EGGS = {
    braided_red_cord: {
        id: 'braided_red_cord',
        title: '编织红绳（结之彩蛋）',
        desc: '系在须贺神社中段红色扶手上的手工编织红绳，随东京夏风轻轻飘动。',
    },
    splitting_comet: {
        id: 'splitting_comet',
        title: '分裂彗星尾迹（天际彩蛋）',
        desc: '在黄昏逢魔时刻划过新宿天际的双尾彗星，散发着青蓝与樱粉的星尘微光。',
    },
};
export class SugaGameManager {
    audio;
    callbacks;
    mode = 'puzzle';
    activeChapterIndex = 0;
    unlockedFragments = new Set();
    discoveredEggs = new Set();
    timelineT = 0.14;
    resonance = 0.0;
    holdTime = 0.0;
    constructor(audioEngine, callbacks = {}) {
        this.audio = audioEngine;
        this.callbacks = callbacks;
    }
    getActiveChapter() {
        return MEMORY_CHAPTERS[this.activeChapterIndex] ?? MEMORY_CHAPTERS[0];
    }
    setMode(newMode) {
        this.mode = newMode;
        this.callbacks.onModeChange?.(newMode);
    }
    setChapter(index) {
        this.activeChapterIndex = THREE.MathUtils.clamp(index, 0, MEMORY_CHAPTERS.length - 1);
        this.holdTime = 0;
        this.callbacks.onChapterChange?.(this.getActiveChapter(), this.activeChapterIndex);
    }
    setTimeline(t, fromUser = false) {
        this.timelineT = THREE.MathUtils.clamp(t, 0, 1);
        if (fromUser) {
            this.audio.playTimelineTick(this.timelineT);
        }
    }
    update(dt) {
        const chapter = this.getActiveChapter();
        const diff = Math.abs(this.timelineT - chapter.targetT);
        // Smooth resonance curve peaking cleanly at chapter.targetT
        const rawRes = THREE.MathUtils.clamp(1.0 - diff / 0.095, 0.0, 1.0);
        this.resonance = rawRes * rawRes * (3 - 2 * rawRes);
        if (this.mode === 'puzzle' && !this.unlockedFragments.has(chapter.id)) {
            if (this.resonance > 0.84) {
                this.holdTime += dt;
                if (this.holdTime >= 0.72) {
                    this.triggerReunionUnlock();
                }
            }
            else {
                this.holdTime = Math.max(0, this.holdTime - dt * 2.0);
            }
        }
        return {
            chapter,
            resonance: this.resonance,
            holdProgress: THREE.MathUtils.clamp(this.holdTime / 0.72, 0, 1),
        };
    }
    triggerReunionUnlock() {
        const chapter = this.getActiveChapter();
        if (this.unlockedFragments.has(chapter.id))
            return false;
        this.unlockedFragments.add(chapter.id);
        this.holdTime = 0;
        this.audio.playResonanceChord();
        this.callbacks.onFragmentUnlocked?.(chapter, this.unlockedFragments.size, MEMORY_CHAPTERS.length);
        return true;
    }
    discoverEasterEgg(eggId) {
        const egg = EASTER_EGGS[eggId];
        if (!egg)
            return false;
        const isNew = !this.discoveredEggs.has(eggId);
        this.discoveredEggs.add(eggId);
        this.audio.playEasterEggChime();
        this.callbacks.onEasterEggFound?.(egg, isNew, this.discoveredEggs.size, Object.keys(EASTER_EGGS).length);
        return isNew;
    }
    /**
     * Mode A: Iconic Composition Evaluator
     * Evaluates high-angle staircase perspective ("阶梯延伸向天际"), sky/cloud/comet framing, and lighting.
     */
    evaluatePhotoComposition(camera, timelineT, cloudDrift) {
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        // 1. High-angle perspective looking down the stairs toward +Z horizon
        let perspectiveScore = 0;
        if (camDir.z > 0.45 && camera.position.y > 4.2) {
            perspectiveScore = THREE.MathUtils.clamp((camDir.z - 0.35) * 1.15, 0, 1) * 40;
            // Bonus for being centered near the iconic red handrail symmetry axis
            const centerBonus = Math.max(0, 1 - Math.abs(camera.position.x) / 4.0) * 10;
            perspectiveScore = Math.min(45, perspectiveScore + centerBonus);
        }
        else if (camDir.z < -0.45 && camera.position.y < 4.5) {
            // Dramatic low-angle upward shot also scores nicely
            perspectiveScore = 34;
        }
        else {
            perspectiveScore = 20;
        }
        // 2. Sky, cumulonimbus cloud drift & horizon balance
        const pitchGood = 1.0 - THREE.MathUtils.clamp(Math.abs(camDir.y - (-0.12)) / 0.45, 0, 1);
        const cloudFlowPhase = 0.65 + 0.35 * Math.sin(cloudDrift * 0.65 + 0.8);
        const skyScore = pitchGood * 24 + cloudFlowPhase * 11;
        // 3. Atmospheric drama (vivid Noon or Kataware-doki twilight + comet)
        const dramaScore = timelineT > 0.65
            ? 20 // Kataware-doki + splitting comet bonus!
            : timelineT < 0.32
                ? 18 // High-saturation summer noon cumulonimbus bonus!
                : 15;
        const total = Math.round(THREE.MathUtils.clamp(perspectiveScore + skyScore + dramaScore, 35, 100));
        let rank = 'B';
        let comment = '调整俯拍角度，让红色扶手向天际延伸';
        if (total >= 92) {
            rank = 'S+';
            comment = '绝美名场面！阶梯、云穹与时空光影完美定格';
        }
        else if (total >= 82) {
            rank = 'S';
            comment = '极佳透视构图，充满新海诚电影感';
        }
        else if (total >= 70) {
            rank = 'A';
            comment = '不错的圣地打卡角度，可微调仰角收入更多云层';
        }
        return { total, rank, comment };
    }
}
