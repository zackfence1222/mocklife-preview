import * as THREE from 'three/webgpu';
function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        drawFn(ctx, width, height);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.needsUpdate = true;
    return tex;
}
/** Weathered Japanese Hinoki/Cedar timber planks with wet rain-sheen grain */
export function createHinokiWoodTexture(dark = false) {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = dark ? '#4d382a' : '#7b5a3e';
        ctx.fillRect(0, 0, w, h);
        // Plank bands
        const planks = 6;
        const ph = h / planks;
        for (let i = 0; i < planks; i++) {
            const y = i * ph;
            const shade = (i % 2 === 0 ? 1 : -1) * 10;
            ctx.fillStyle = dark
                ? `rgb(${76 + shade}, ${55 + shade}, ${40 + shade})`
                : `rgb(${124 + shade}, ${91 + shade}, ${62 + shade})`;
            ctx.fillRect(0, y, w, ph - 2);
            // Hand-painted anime wood grain strokes
            ctx.strokeStyle = dark ? 'rgba(32, 21, 14, 0.34)' : 'rgba(68, 46, 28, 0.28)';
            ctx.lineWidth = 2;
            for (let g = 0; g < 9; g++) {
                const gy = y + 6 + (g / 9) * (ph - 12);
                ctx.beginPath();
                ctx.moveTo(0, gy);
                for (let x = 0; x <= w; x += 32) {
                    ctx.lineTo(x, gy + Math.sin(x * 0.025 + i * 2.1 + g) * 2.5);
                }
                ctx.stroke();
            }
            // Plank seam
            ctx.fillStyle = '#241811';
            ctx.fillRect(0, y + ph - 2.5, w, 2.5);
        }
        // Subtle rain-wet glossy highlight band
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, 'rgba(220, 245, 240, 0.08)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
        grad.addColorStop(1, 'rgba(190, 230, 225, 0.09)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    }, 2, 2);
}
/** Traditional copper-patina / dark slate pavilion roof tiles */
export function createRoofTileTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#2d443d';
        ctx.fillRect(0, 0, w, h);
        const rows = 12;
        const cols = 10;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const x = c * cw + (r % 2) * (cw * 0.5);
                const y = r * rh;
                ctx.fillStyle = (r + c) % 2 === 0 ? '#324d45' : '#2a413a';
                ctx.fillRect(x % w, y, cw - 2, rh - 2);
                // Wet specular top edge
                ctx.fillStyle = 'rgba(175, 220, 206, 0.18)';
                ctx.fillRect(x % w, y + 2, cw - 3, 4);
                // Shadow under tile lip
                ctx.fillStyle = 'rgba(14, 26, 22, 0.5)';
                ctx.fillRect(x % w, y + rh - 4, cw, 4);
            }
        }
    }, 3, 2);
}
/** Wet mossy Japanese garden stone */
export function createMossyStoneTexture() {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#5c6662';
        ctx.fillRect(0, 0, w, h);
        // Stone mottling
        for (let i = 0; i < 65; i++) {
            const x = (i * 53) % w;
            const y = (i * 97) % h;
            const r = 10 + (i % 18);
            ctx.fillStyle = i % 3 === 0 ? 'rgba(120, 134, 128, 0.25)' : 'rgba(54, 62, 60, 0.25)';
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        // Lush emerald moss patches
        for (let i = 0; i < 28; i++) {
            const x = (i * 71 + 19) % w;
            const y = (i * 43 + 11) % h;
            const r = 12 + (i % 16);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(64, 148, 72, 0.52)' : 'rgba(92, 178, 86, 0.42)';
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }, 1, 1);
}
/** Wet Japanese garden gravel path */
export function createGravelPathTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#737d77';
        ctx.fillRect(0, 0, w, h);
        // Subtle puddles & wet pebbles
        for (let i = 0; i < 600; i++) {
            const x = (i * 197 + 13) % w;
            const y = (i * 313 + 29) % h;
            const rx = 2 + (i % 4);
            ctx.fillStyle =
                i % 4 === 0
                    ? '#96a19b'
                    : i % 4 === 1
                        ? '#57615c'
                        : i % 4 === 2
                            ? '#828d86'
                            : '#49524e';
            ctx.beginPath();
            ctx.arc(x, y, rx, 0, Math.PI * 2);
            ctx.fill();
        }
    }, 4, 4);
}
/**
 * Safe Homage Easter Egg: Open Footwear Design Sketchbook (长椅上摊开的鞋履设计草图)
 * Crisp hand-drawn anime notebook spread with pencil shoe sketches & margin notes.
 */
export function createFootwearSketchbookTexture() {
    return makeCanvasTexture(512, 384, (ctx, w, h) => {
        // Cream drawing paper
        ctx.fillStyle = '#faf5e8';
        ctx.fillRect(0, 0, w, h);
        // Subtle paper grain & center spine shadow
        const spine = ctx.createLinearGradient(w * 0.45, 0, w * 0.55, 0);
        spine.addColorStop(0, 'rgba(90, 76, 56, 0.0)');
        spine.addColorStop(0.5, 'rgba(60, 48, 34, 0.28)');
        spine.addColorStop(1, 'rgba(90, 76, 56, 0.0)');
        ctx.fillStyle = spine;
        ctx.fillRect(w * 0.44, 0, w * 0.12, h);
        // Spiral ring binder dots down center
        ctx.fillStyle = '#3c4248';
        for (let y = 26; y < h - 20; y += 26) {
            ctx.fillRect(w * 0.5 - 7, y, 14, 5);
        }
        // Light grid guide lines
        ctx.strokeStyle = 'rgba(130, 155, 165, 0.22)';
        ctx.lineWidth = 1;
        for (let x = 24; x < w - 20; x += 24) {
            ctx.beginPath();
            ctx.moveTo(x, 18);
            ctx.lineTo(x, h - 18);
            ctx.stroke();
        }
        // LEFT PAGE: Elegant women's heel side-profile pencil design sketch
        ctx.strokeStyle = '#3b424c';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(48, 265); // toe tip
        ctx.quadraticCurveTo(92, 232, 134, 212); // vamp curve
        ctx.quadraticCurveTo(164, 198, 178, 146); // ankle collar
        ctx.lineTo(208, 152); // back counter
        ctx.quadraticCurveTo(212, 210, 198, 250); // heel cup
        ctx.lineTo(196, 302); // slim heel back
        ctx.lineTo(183, 302); // heel tip
        ctx.lineTo(176, 252); // arch inner
        ctx.quadraticCurveTo(126, 268, 52, 272); // sole
        ctx.closePath();
        ctx.stroke();
        // Pencil cross-hatching shading on shoe
        ctx.strokeStyle = 'rgba(72, 82, 96, 0.42)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 12; i++) {
            ctx.beginPath();
            ctx.moveTo(72 + i * 9, 248 - i * 2);
            ctx.lineTo(84 + i * 9, 264 - i * 1.5);
            ctx.stroke();
        }
        // Dimension lines & design annotations (abstract architectural callouts)
        ctx.strokeStyle = '#6c7c8e';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(45, 318);
        ctx.lineTo(208, 318);
        ctx.moveTo(216, 150);
        ctx.lineTo(216, 302);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#53606e';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('23.5 cm  #06', 44, 54);
        ctx.font = '13px sans-serif';
        ctx.fillText('June Rain Study', 44, 76);
        // RIGHT PAGE: Top-down sole pattern & heel curve study
        ctx.strokeStyle = '#3b424c';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(375, 162, 34, 88, 0.08, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#5a6a78';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(315, 295);
        ctx.quadraticCurveTo(375, 255, 442, 286);
        ctx.stroke();
        // Faint raindrop stain ring on page corner
        ctx.strokeStyle = 'rgba(130, 175, 185, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(432, 74, 20, 0, Math.PI * 2);
        ctx.stroke();
    }, 1, 1);
}
/** Artisan dark chocolate bar wrapper */
export function createChocolateWrapperTexture() {
    return makeCanvasTexture(256, 128, (ctx, w, h) => {
        ctx.fillStyle = '#3e2219';
        ctx.fillRect(0, 0, w, h);
        // Gold foil trim
        ctx.fillStyle = '#d9b56a';
        ctx.fillRect(0, 14, w, 6);
        ctx.fillRect(0, h - 20, w, 6);
        // Cream label band
        ctx.fillStyle = '#f6ecd9';
        ctx.fillRect(42, 28, w - 84, h - 56);
        ctx.fillStyle = '#4a281d';
        ctx.font = 'bold 20px serif';
        ctx.textAlign = 'center';
        ctx.fillText('CACAO 70%', w / 2, h / 2 + 7);
    }, 1, 1);
}
/** Warm coffee surface with crema swirl */
export function createCoffeeLatteTexture() {
    return makeCanvasTexture(128, 128, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
        g.addColorStop(0, '#a66d42');
        g.addColorStop(0.55, '#6b3e22');
        g.addColorStop(1, '#3b1f10');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(244, 224, 196, 0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 24, 0.3, Math.PI * 1.65);
        ctx.stroke();
    }, 1, 1);
}
/**
 * Refined Makoto Shinkai-style Anime Face Texture (512x512)
 * Mapped onto the front hemisphere of the character head so eyes, eyelashes,
 * eyebrows, blush, and delicate lips render crisply with zero geometry clipping!
 */
export function createAnimeFaceTexture({ skinHex = '#ffe8d6', irisTop = '#1e3536', irisBottom = '#4c8e7c', browColor = '#3a261f', lipColor = '#e8969a', isFemale = true, } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        const fallback = new THREE.CanvasTexture(canvas);
        fallback.colorSpace = THREE.SRGBColorSpace;
        return fallback;
    }
    // Soft anime skin base
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 512, 512);
    // Subtle forehead/cheek warmth gradient
    const cheekGrad = ctx.createRadialGradient(256, 290, 40, 256, 290, 220);
    cheekGrad.addColorStop(0, 'rgba(255, 222, 206, 0.35)');
    cheekGrad.addColorStop(1, 'rgba(240, 198, 176, 0.0)');
    ctx.fillStyle = cheekGrad;
    ctx.fillRect(0, 0, 512, 512);
    const eyeY = 284;
    const eyeOffsetX = 48;
    const eyeW = isFemale ? 31 : 27;
    const eyeH = isFemale ? 30 : 23;
    for (const dir of [-1, 1]) {
        const cx = 256 + dir * eyeOffsetX;
        // Soft anime cheek blush
        const bGrad = ctx.createRadialGradient(cx + dir * 10, eyeY + 34, 4, cx + dir * 10, eyeY + 34, 28);
        bGrad.addColorStop(0, isFemale ? 'rgba(255, 146, 158, 0.38)' : 'rgba(255, 154, 154, 0.22)');
        bGrad.addColorStop(1, 'rgba(255, 146, 158, 0.0)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.ellipse(cx + dir * 10, eyeY + 34, 28, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sclera (soft warm white)
        ctx.fillStyle = '#fffaf7';
        ctx.beginPath();
        ctx.ellipse(cx, eyeY, eyeW * 0.92, eyeH * 0.80, 0, 0, Math.PI * 2);
        ctx.fill();
        // Rich gradient anime iris
        const iGrad = ctx.createLinearGradient(cx, eyeY - eyeH * 0.7, cx, eyeY + eyeH * 0.7);
        iGrad.addColorStop(0, irisTop);
        iGrad.addColorStop(0.55, irisBottom);
        iGrad.addColorStop(1, '#9de3cc');
        ctx.fillStyle = iGrad;
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + 1, eyeW * 0.56, eyeH * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
        // Deep pupil
        ctx.fillStyle = '#152024';
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + 2, eyeW * 0.26, eyeH * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        // Dual anime catchlight highlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx - eyeW * 0.22, eyeY - eyeH * 0.24, 6.5, 5.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + eyeW * 0.22, eyeY + eyeH * 0.26, 3.0, 0, Math.PI * 2);
        ctx.fill();
        // Crisp upper eyelash arch
        ctx.strokeStyle = '#1f1615';
        ctx.lineWidth = isFemale ? 6.0 : 5.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - eyeW * 0.95, eyeY + 2);
        ctx.quadraticCurveTo(cx, eyeY - eyeH * 1.08, cx + eyeW * 0.98, eyeY + 1);
        ctx.stroke();
        // Subtle double eyelid crease
        ctx.strokeStyle = 'rgba(130, 86, 68, 0.55)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx - eyeW * 0.65, eyeY - eyeH * 0.92);
        ctx.quadraticCurveTo(cx, eyeY - eyeH * 1.24, cx + eyeW * 0.68, eyeY - eyeH * 0.88);
        ctx.stroke();
        // Expressive slender eyebrow
        ctx.strokeStyle = browColor;
        ctx.lineWidth = isFemale ? 3.2 : 4.2;
        ctx.beginPath();
        ctx.moveTo(cx - eyeW * 0.82, eyeY - eyeH * 1.48);
        ctx.quadraticCurveTo(cx, eyeY - eyeH * 1.72, cx + eyeW * 0.82, eyeY - eyeH * 1.44);
        ctx.stroke();
    }
    // Delicate anime nose dot / shadow
    ctx.fillStyle = 'rgba(176, 120, 96, 0.55)';
    ctx.beginPath();
    ctx.moveTo(256, 314);
    ctx.lineTo(252, 324);
    ctx.lineTo(258, 325);
    ctx.closePath();
    ctx.fill();
    // Gentle serene mouth
    ctx.strokeStyle = isFemale ? '#c46c72' : '#9c685e';
    ctx.lineWidth = isFemale ? 3.2 : 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(240, 348);
    ctx.quadraticCurveTo(256, 356, 272, 348);
    ctx.stroke();
    if (isFemale) {
        ctx.fillStyle = lipColor;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(256, 352, 11, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}
/**
 * Painterly Alpha-Cutout Japanese Maple (青枫) Leaf Cluster Texture
 * Gives lush Shinjuku Gyoen canopies crisp star-shaped maple silhouettes & wet sunlight rim!
 */
export function createMapleLeafClusterTexture(tintHex = '#38ba4e', hiHex = '#8cf26b') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.clearRect(0, 0, 256, 256);
        const drawMapleLeaf = (cx, cy, r, rot, col) => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rot);
            ctx.fillStyle = col;
            ctx.beginPath();
            const lobes = 5;
            for (let i = 0; i < lobes; i++) {
                const a = -Math.PI * 0.78 + (i / (lobes - 1)) * Math.PI * 1.56;
                const tipR = r * (i === 2 ? 1.15 : i === 1 || i === 3 ? 0.95 : 0.72);
                ctx.lineTo(Math.cos(a - 0.16) * r * 0.34, Math.sin(a - 0.16) * r * 0.34);
                ctx.lineTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
                ctx.lineTo(Math.cos(a + 0.16) * r * 0.34, Math.sin(a + 0.16) * r * 0.34);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        };
        // Layered maple leaves with shadow, mid, and sunlit chartreuse highlights
        for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2 + 0.3;
            const dist = 16 + (i % 4) * 24;
            const x = 128 + Math.cos(a) * dist;
            const y = 128 + Math.sin(a) * dist;
            const col = i < 6 ? '#1c6e38' : i < 13 ? tintHex : hiHex;
            drawMapleLeaf(x, y, 28 + (i % 3) * 8, a + i * 0.7, col);
        }
        drawMapleLeaf(128, 128, 38, 0.2, hiHex);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}
/**
 * Alpha-Cutout Weeping Willow (垂柳) Hanging Leaf Streamer Texture
 */
export function createWillowFrondTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.clearRect(0, 0, 128, 256);
        // Delicate center stem
        ctx.strokeStyle = '#3c8546';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(64, 4);
        ctx.quadraticCurveTo(58, 128, 66, 248);
        ctx.stroke();
        // Alternating slender willow leaves
        for (let y = 14; y < 244; y += 15) {
            for (const side of [-1, 1]) {
                ctx.save();
                ctx.translate(64 + side * 3, y);
                ctx.rotate(side * (0.48 + (y % 3) * 0.08));
                ctx.fillStyle = y % 30 === 14 ? '#72df62' : '#44b852';
                ctx.beginPath();
                ctx.ellipse(side * 16, 4, 20, 5.2, side * 0.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}
/** Subtle misty Tokyo skyscraper glass-mullion facade texture */
export function createSkylineWindowTexture() {
    return makeCanvasTexture(256, 512, (ctx, w, h) => {
        ctx.fillStyle = '#6b8c90';
        ctx.fillRect(0, 0, w, h);
        // Subtle horizontal floor bands & vertical glass mullions
        for (let y = 8; y < h; y += 16) {
            ctx.fillStyle = 'rgba(205, 232, 230, 0.22)';
            ctx.fillRect(6, y, w - 12, 7);
        }
        ctx.fillStyle = 'rgba(54, 78, 82, 0.35)';
        for (let x = 0; x < w; x += 24) {
            ctx.fillRect(x, 0, 3, h);
        }
    }, 1, 2);
}
