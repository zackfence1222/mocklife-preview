import * as THREE from 'three/webgpu';
function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) {
        throw new Error('Failed to acquire 2D canvas context');
    }
    return { c, ctx };
}
function finalizeTexture(canvas, repeatX = 1, repeatY = 1, srgb = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (srgb)
        tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}
/**
 * Stylized Japanese Nakamise-dori stone paving texture
 */
export function createStonePavingTexture(repeatX = 3, repeatY = 12) {
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#c8bfb2';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const cols = 4;
    const rh = 512 / rows;
    const cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let col = -1; col <= cols; col++) {
            const x = col * cw + offset;
            const y = r * rh;
            const shade = 186 + ((r * 17 + col * 31) % 28);
            ctx.fillStyle = `rgb(${shade + 10}, ${shade + 2}, ${shade - 8})`;
            ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
            // Anime crisp highlight edge
            ctx.fillStyle = 'rgba(255,248,236,0.28)';
            ctx.fillRect(x + 4, y + 4, cw - 8, 5);
        }
    }
    return finalizeTexture(c, repeatX, repeatY);
}
/**
 * Shichirigahama golden sunset beach sand texture with gentle wind ripples
 */
export function createSandBeachTexture(repeatX = 8, repeatY = 4) {
    const { c, ctx } = makeCanvas(512, 512);
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#e2be8a');
    grad.addColorStop(0.5, '#d8b07a');
    grad.addColorStop(1, '#c99c66');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    // Subtle cel-painted sand ripples
    ctx.strokeStyle = 'rgba(255, 236, 198, 0.28)';
    ctx.lineWidth = 4;
    for (let y = 16; y < 512; y += 28) {
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 32) {
            const yy = y + Math.sin(x * 0.03 + y * 0.1) * 5;
            if (x === 0)
                ctx.moveTo(x, yy);
            else
                ctx.lineTo(x, yy);
        }
        ctx.stroke();
    }
    // Tiny warm shell speckles
    for (let i = 0; i < 160; i++) {
        const sx = (i * 97) % 512;
        const sy = (i * 53) % 512;
        ctx.fillStyle =
            i % 2 === 0 ? 'rgba(255,246,225,0.35)' : 'rgba(145,102,64,0.22)';
        ctx.fillRect(sx, sy, 3, 2);
    }
    return finalizeTexture(c, repeatX, repeatY);
}
/**
 * Japanese Kawara tiled roof texture
 */
export function createRoofTileTexture(base = '#38465e', highlight = '#586c8c') {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = highlight;
        ctx.fillRect(0, y, 256, 5);
        ctx.fillStyle = 'rgba(15, 20, 35, 0.45)';
        ctx.fillRect(0, y + 27, 256, 5);
    }
    for (let x = 0; x < 256; x += 32) {
        ctx.fillStyle = 'rgba(18, 24, 38, 0.42)';
        ctx.fillRect(x, 0, 4, 256);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fillRect(x + 5, 0, 3, 256);
    }
    return finalizeTexture(c, 3, 2);
}
/**
 * Traditional Japanese wooden shopfront with glowing shoji panes
 */
export function createShopFacadeTexture({ woodColor = '#6f4830', plasterColor = '#f4ebd9', windowGlow = '#ffdfa0', } = {}) {
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = plasterColor;
    ctx.fillRect(0, 0, 512, 512);
    // Lower timber wainscot
    ctx.fillStyle = woodColor;
    ctx.fillRect(0, 260, 512, 252);
    // Vertical wood slats
    ctx.fillStyle = 'rgba(30, 16, 10, 0.35)';
    for (let x = 0; x < 512; x += 24) {
        ctx.fillRect(x, 260, 3, 252);
    }
    // Timber frame beams
    ctx.fillStyle = '#472c1d';
    ctx.fillRect(0, 0, 512, 22);
    ctx.fillRect(0, 246, 512, 22);
    ctx.fillRect(0, 0, 24, 512);
    ctx.fillRect(488, 0, 24, 512);
    // Upper warm shoji windows
    const drawWindow = (wx, wy, ww, wh) => {
        ctx.fillStyle = '#472c1d';
        ctx.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
        ctx.fillStyle = windowGlow;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = '#5c3b27';
        for (let gx = wx + 36; gx < wx + ww; gx += 36) {
            ctx.fillRect(gx, wy, 5, wh);
        }
        for (let gy = wy + 34; gy < wy + wh; gy += 34) {
            ctx.fillRect(wx, gy, ww, 5);
        }
    };
    drawWindow(56, 56, 160, 148);
    drawWindow(296, 56, 160, 148);
    // Lower sliding shop entrance glow
    drawWindow(108, 300, 296, 188);
    return finalizeTexture(c, 1, 1);
}
/**
 * Japanese shop Noren curtain texture (e.g. たこせん / しらす丼 / 江の島)
 */
export function createNorenTexture(text, bgColor = '#1c3e75', textColor = '#fff7e6') {
    const { c, ctx } = makeCanvas(512, 256);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 256);
    // 4 curtain slits
    ctx.fillStyle = '#121826';
    for (let i = 1; i < 4; i++) {
        ctx.fillRect(i * 128 - 4, 42, 8, 214);
    }
    // Top rod hem
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, 0, 512, 30);
    // Decorative wave or circle crest
    ctx.strokeStyle = textColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 138, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = textColor;
    ctx.font = 'bold 64px "Hiragino Sans", "Yu Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 142);
    return finalizeTexture(c, 1, 1);
}
/**
 * Japanese signboard / coastal kite warning sign
 */
export function createSignboardTexture({ title = '江の島名物', subtitle = '丸焼き たこせんべい', bgColor = '#fff5e0', borderColor = '#b5382a', textColor = '#281d18', accentColor = '#d94832', } = {}) {
    const { c, ctx } = makeCanvas(512, 256);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 18;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 52px "Hiragino Sans", "Yu Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 98);
    ctx.fillStyle = textColor;
    ctx.font = 'bold 34px "Hiragino Sans", "Yu Gothic", sans-serif';
    ctx.fillText(subtitle, 256, 178);
    return finalizeTexture(c, 1, 1);
}
/**
 * Giant crispy Tako Senbei (Octopus Rice Cracker) texture
 */
export function createTakoSenbeiTexture() {
    const { c, ctx } = makeCanvas(512, 512);
    ctx.clearRect(0, 0, 512, 512);
    // Irregular crispy golden-tan cracker sheet
    const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 240);
    grad.addColorStop(0, '#f4c577');
    grad.addColorStop(0.7, '#e2a354');
    grad.addColorStop(1, '#c47b33');
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2; a += 0.15) {
        const r = 212 + Math.sin(a * 5) * 14 + Math.cos(a * 3) * 10;
        const x = 256 + Math.cos(a) * r;
        const y = 256 + Math.sin(a) * r * 0.92;
        if (a === 0)
            ctx.moveTo(x, y);
        else
            ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6e3a16';
    ctx.lineWidth = 10;
    ctx.stroke();
    // Crispy bubble spots
    ctx.fillStyle = 'rgba(130, 62, 18, 0.25)';
    for (let i = 0; i < 45; i++) {
        const bx = 90 + ((i * 83) % 330);
        const by = 90 + ((i * 67) % 330);
        ctx.beginPath();
        ctx.arc(bx, by, 5 + (i % 7), 0, Math.PI * 2);
        ctx.fill();
    }
    // Pressed red-brown octopus silhouette in center
    ctx.fillStyle = '#a83424';
    ctx.beginPath();
    ctx.ellipse(256, 210, 48, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a83424';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    for (let t = -3; t <= 3; t++) {
        ctx.beginPath();
        ctx.moveTo(256 + t * 12, 250);
        ctx.quadraticCurveTo(256 + t * 34, 305, 256 + t * 44, 360 + Math.abs(t) * 6);
        ctx.stroke();
    }
    return finalizeTexture(c, 1, 1);
}
/**
 * Hidden indie-rock band sticker texture (Bocchi the Rock! safe homage — 4-color star/cube rock theme)
 */
export function createBandStickerTexture(variant = 0) {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = variant === 0 ? '#1c1829' : '#ff6fa5';
    ctx.fillRect(0, 0, 256, 256);
    // Crisp sticker white border
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 16;
    ctx.strokeRect(10, 10, 236, 236);
    // 4-color indie band squares (pink, yellow, blue, red — safe abstract homage)
    const cols = ['#ff6da8', '#ffd84d', '#49a6ff', '#ff5449'];
    for (let i = 0; i < 4; i++) {
        ctx.fillStyle = cols[i] ?? '#ffffff';
        ctx.fillRect(34 + i * 48, 38, 42, 42);
    }
    // Stylized star / lightning graphic
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(variant === 0 ? 'STARRY' : 'SHONAN', 128, 148);
    ctx.fillStyle = variant === 0 ? '#ffd84d' : '#1c1829';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(variant === 0 ? 'LIVE BAND ★' : 'ROCK GIG ♪', 128, 198);
    return finalizeTexture(c, 1, 1);
}
/**
 * Vertical Shrine Torii plaque ("江島神社")
 */
export function createToriiPlaqueTexture(text = '江島神社', bgColor = '#1c2b24', textColor = '#f5d26b') {
    const { c, ctx } = makeCanvas(192, 320);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 192, 320);
    ctx.strokeStyle = textColor;
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, 172, 300);
    ctx.fillStyle = textColor;
    ctx.font = 'bold 54px "Hiragino Mincho ProN", "Yu Mincho", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const chars = [...text];
    chars.forEach((ch, idx) => {
        ctx.fillText(ch, 96, 62 + idx * 64);
    });
    return finalizeTexture(c, 1, 1);
}
