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
export function createConcreteStepTexture() {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#ddd7ce';
        ctx.fillRect(0, 0, w, h);
        // Subtle sunlit concrete grain & anime paint streaks
        for (let i = 0; i < 240; i++) {
            const x = (i * 73) % w;
            const y = (i * 131) % h;
            const r = 4 + (i % 14);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,246,0.16)' : 'rgba(155,146,138,0.14)';
            ctx.fillRect(x, y, r * 1.8, r * 0.6);
        }
        // Step nosing bright wear highlight
        const grad = ctx.createLinearGradient(0, 0, 0, 26);
        grad.addColorStop(0, 'rgba(255,253,248,0.45)');
        grad.addColorStop(1, 'rgba(255,253,248,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, 26);
        // Subtle stone expansion seam
        ctx.strokeStyle = 'rgba(122,115,112,0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 0);
        ctx.lineTo(w * 0.5, h);
        ctx.stroke();
        // Tiny anime moss flecks along bottom edge
        ctx.fillStyle = 'rgba(110,148,96,0.22)';
        for (let i = 0; i < 18; i++) {
            ctx.beginPath();
            ctx.arc((i * 41) % w, h - 8 - (i % 12), 2 + (i % 4), 0, Math.PI * 2);
            ctx.fill();
        }
    }, 2, 1);
}
export function createBlockWallTexture() {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#d4d0c9';
        ctx.fillRect(0, 0, w, h);
        const rows = 8;
        const cols = 4;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
            const offset = (r % 2) * (cw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const x = c * cw + offset;
                const y = r * rh;
                const shade = ((r * 7 + c * 13) % 5) * 4;
                ctx.fillStyle = `rgb(${210 + shade}, ${206 + shade}, ${199 + shade})`;
                ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
            }
        }
        ctx.strokeStyle = '#9e9992';
        ctx.lineWidth = 2.5;
        for (let r = 0; r <= rows; r++) {
            ctx.beginPath();
            ctx.moveTo(0, r * rh);
            ctx.lineTo(w, r * rh);
            ctx.stroke();
        }
    }, 3, 2);
}
export function createStoneRetainingWallTexture() {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#aba69e';
        ctx.fillRect(0, 0, w, h);
        const rows = 6;
        const cols = 4;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
            const shift = (r % 2) * (cw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const x = c * cw + shift;
                const y = r * rh;
                const v = ((r * 11 + c * 17) % 6) * 5;
                ctx.fillStyle = `rgb(${178 + v}, ${172 + v}, ${163 + v})`;
                ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
                ctx.fillStyle = 'rgba(255,250,242,0.18)';
                ctx.fillRect(x + 4, y + 4, cw - 10, 5);
            }
        }
    }, 4, 2);
}
export function createRoofTileTexture(baseColor = '#46546c', lineColor = '#2c3547') {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = baseColor;
        ctx.fillRect(0, 0, w, h);
        const rows = 8;
        const cols = 8;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const x = c * cw;
                const y = r * rh;
                ctx.strokeStyle = lineColor;
                ctx.lineWidth = 2.5;
                ctx.strokeRect(x, y, cw, rh);
                ctx.fillStyle = 'rgba(255,255,255,0.12)';
                ctx.fillRect(x + 4, y + 3, cw * 0.35, rh - 6);
            }
        }
    }, 3, 2);
}
export function createHouseFacadeTexture({ wallColor = '#f4efe6', trimColor = '#c8bfb2', windowGlow = false, emissiveOnly = false, floors = 2, cols = 3, } = {}) {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        if (emissiveOnly) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, w, h);
        }
        else {
            ctx.fillStyle = wallColor;
            ctx.fillRect(0, 0, w, h);
            // Subtle horizontal Japanese siding lines
            ctx.strokeStyle = 'rgba(130,120,115,0.14)';
            ctx.lineWidth = 1.5;
            for (let y = 12; y < h; y += 16) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }
            // Floor divider band
            ctx.fillStyle = trimColor;
            for (let f = 1; f < floors; f++) {
                const fy = (h / floors) * f;
                ctx.fillRect(0, fy - 4, w, 8);
            }
        }
        // Windows (exact same coordinates for both diffuse & emissive maps!)
        const padX = w / (cols * 3.2);
        const winW = (w - padX * (cols + 1)) / cols;
        const floorH = h / floors;
        const winH = floorH * 0.54;
        for (let f = 0; f < floors; f++) {
            for (let c = 0; c < cols; c++) {
                const wx = padX + c * (winW + padX);
                const wy = f * floorH + floorH * 0.22;
                const isLitPane = ((f * 3 + c * 5) % 3) !== 1;
                if (emissiveOnly) {
                    if (isLitPane) {
                        const g = ctx.createLinearGradient(wx, wy, wx, wy + winH);
                        g.addColorStop(0, '#ffeaad');
                        g.addColorStop(1, '#ffa858');
                        ctx.fillStyle = g;
                        ctx.fillRect(wx + 2, wy + 2, winW - 4, winH - 4);
                        // Crisp mullion stays dark
                        ctx.fillStyle = '#000000';
                        ctx.fillRect(wx + winW * 0.5 - 1.5, wy, 3, winH);
                    }
                    continue;
                }
                // Window frame
                ctx.fillStyle = '#4e5666';
                ctx.fillRect(wx - 3, wy - 3, winW + 6, winH + 6);
                // Glass pane
                if (windowGlow && isLitPane) {
                    const g = ctx.createLinearGradient(wx, wy, wx, wy + winH);
                    g.addColorStop(0, '#ffe9a8');
                    g.addColorStop(1, '#ffb566');
                    ctx.fillStyle = g;
                }
                else {
                    const g = ctx.createLinearGradient(wx, wy, wx, wy + winH);
                    g.addColorStop(0, '#78a8d8');
                    g.addColorStop(0.55, '#4c6e98');
                    g.addColorStop(1, '#314563');
                    ctx.fillStyle = g;
                }
                ctx.fillRect(wx, wy, winW, winH);
                // Diagonal anime sky reflection slash
                ctx.fillStyle = 'rgba(255,255,255,0.28)';
                ctx.beginPath();
                ctx.moveTo(wx + 4, wy);
                ctx.lineTo(wx + winW * 0.45, wy);
                ctx.lineTo(wx + 4, wy + winH * 0.55);
                ctx.closePath();
                ctx.fill();
                // Center sliding mullion
                ctx.fillStyle = '#3b4250';
                ctx.fillRect(wx + winW * 0.5 - 1.5, wy, 3, winH);
            }
        }
    }, 1, 1);
}
export function createSoftGlowParticleTexture() {
    return makeCanvasTexture(64, 64, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(255,255,255,1.0)');
        g.addColorStop(0.45, 'rgba(255,244,220,0.65)');
        g.addColorStop(1, 'rgba(255,220,240,0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    }, 1, 1);
}
export function createAsphaltRoadTexture() {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#5c616e';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) {
            const x = (i * 53) % w;
            const y = (i * 97) % h;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(28,30,38,0.10)';
            ctx.fillRect(x, y, 4, 4);
        }
        // Crisp Japanese white street edge lines
        ctx.fillStyle = '#eef2f7';
        ctx.fillRect(10, 0, 10, h);
        ctx.fillRect(w - 20, 0, 10, h);
    }, 1, 5);
}
export function createVendingMachineTexture() {
    return makeCanvasTexture(256, 384, (ctx, w, h) => {
        // Classic Japanese blue/white beverage machine
        ctx.fillStyle = '#f2f6fb';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#2072c6';
        ctx.fillRect(0, 0, w, 46);
        ctx.fillRect(0, h - 108, w, 108);
        // Top illuminated display window
        ctx.fillStyle = '#dff2ff';
        ctx.fillRect(16, 56, w - 32, 168);
        ctx.strokeStyle = '#334a66';
        ctx.lineWidth = 4;
        ctx.strokeRect(16, 56, w - 32, 168);
        // 3 shelves of colorful anime drink cans/bottles
        const colors = ['#e64545', '#34a853', '#f5a623', '#3b9eff', '#ff7aa8', '#60c4c4'];
        for (let row = 0; row < 3; row++) {
            const sy = 68 + row * 52;
            ctx.fillStyle = '#b9d4ea';
            ctx.fillRect(20, sy + 36, w - 40, 8);
            for (let col = 0; col < 6; col++) {
                const cx = 28 + col * 34;
                ctx.fillStyle = colors[(row * 3 + col) % colors.length] ?? '#e64545';
                ctx.fillRect(cx, sy + 6, 22, 30);
                ctx.fillStyle = 'rgba(255,255,255,0.55)';
                ctx.fillRect(cx + 3, sy + 10, 5, 22);
            }
        }
        // Coin slot & selection panel
        ctx.fillStyle = '#1b2636';
        ctx.fillRect(174, 240, 54, 48);
        ctx.fillStyle = '#5ee8ff';
        ctx.fillRect(184, 250, 34, 14);
        // Pickup tray
        ctx.fillStyle = '#182433';
        ctx.fillRect(28, 306, w - 56, 52);
    }, 1, 1);
}
export function createShrineSignTexture() {
    return makeCanvasTexture(256, 160, (ctx, w, h) => {
        ctx.fillStyle = '#efe3cc';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#6f4b32';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, w - 10, h - 10);
        ctx.fillStyle = '#2b201b';
        ctx.font = 'bold 34px "Hiragino Mincho ProN", "Noto Serif JP", serif';
        ctx.textAlign = 'center';
        ctx.fillText('須 賀 神 社', w / 2, 68);
        ctx.fillStyle = '#b6352e';
        ctx.font = 'bold 20px "Hiragino Sans", sans-serif';
        ctx.fillText('男坂 · 四谷須賀町', w / 2, 114);
    }, 1, 1);
}
export function createAnimeFaceTexture({ eyeColor = '#2e5894', eyeHighlight = '#8ad8ff', blushAlpha = 0.28, skinColor = '#ffe5d4', isFemale = false, } = {}) {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = skinColor;
        ctx.fillRect(0, 0, w, h);
        const drawEye = (cx, cy, dir) => {
            // Upper lash arc
            ctx.strokeStyle = '#1e162b';
            ctx.lineWidth = isFemale ? 6.5 : 5.0;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 20, isFemale ? 18 : 14, 0, Math.PI * 1.08, Math.PI * 1.92);
            ctx.stroke();
            // Sclera
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 2, 18, isFemale ? 15 : 11, 0, 0, Math.PI * 2);
            ctx.fill();
            // Iris gradient
            const grad = ctx.createLinearGradient(cx, cy - 12, cx, cy + 14);
            grad.addColorStop(0, '#182442');
            grad.addColorStop(0.55, eyeColor);
            grad.addColorStop(1, eyeHighlight);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.ellipse(cx + dir * 1.5, cy + 2, 12.5, isFemale ? 14 : 10.5, 0, 0, Math.PI * 2);
            ctx.fill();
            // Pupil
            ctx.fillStyle = '#141122';
            ctx.beginPath();
            ctx.ellipse(cx + dir * 1.5, cy + 2, 5.2, isFemale ? 6.2 : 4.8, 0, 0, Math.PI * 2);
            ctx.fill();
            // Anime catchlights
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(cx - 4.5, cy - 3.5, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx + 5.5, cy + 6.5, 2.1, 0, Math.PI * 2);
            ctx.fill();
        };
        drawEye(88, 124, 1);
        drawEye(168, 124, -1);
        // Eyebrows
        ctx.strokeStyle = '#33242b';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(68, 98);
        ctx.quadraticCurveTo(88, 92, 108, 98);
        ctx.moveTo(148, 98);
        ctx.quadraticCurveTo(168, 92, 188, 98);
        ctx.stroke();
        // Soft anime cheek blush
        const drawBlush = (bx, by) => {
            const g = ctx.createRadialGradient(bx, by, 2, bx, by, 22);
            g.addColorStop(0, `rgba(255, 130, 145, ${blushAlpha})`);
            g.addColorStop(1, 'rgba(255, 130, 145, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(bx, by, 22, 0, Math.PI * 2);
            ctx.fill();
        };
        drawBlush(70, 152);
        drawBlush(186, 152);
        // Delicate nose dot
        ctx.fillStyle = '#d49d88';
        ctx.beginPath();
        ctx.arc(128, 150, 2.2, 0, Math.PI * 2);
        ctx.fill();
        // Gentle anime mouth
        ctx.strokeStyle = '#a85a5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(128, 168, 9, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
    }, 1, 1);
}
