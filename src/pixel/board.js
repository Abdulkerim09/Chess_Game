// Draws the chess board. Sizes are in art pixels.
import { createCanvas, createRandom, rect } from './draw';

export const CELL = 24;
export const BORDER = 10;
export const LIP = 5; // visible front edge
export const BOARD_W = CELL * 8 + BORDER * 2;
export const BOARD_H = BOARD_W + LIP;

const GLYPHS = {
    a: '010101111101101', b: '110101110101110', c: '011100100100011', d: '110101101101110',
    e: '111100110100111', f: '111100110100100', g: '011100101101011', h: '101101111101101',
    1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001',
    5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111'
};

function glyph(ctx, char, color, x, y) {
    [...GLYPHS[char]].forEach((bit, i) => {
        if (bit === '1') rect(ctx, color, x + (i % 3), y + Math.floor(i / 3));
    });
}

const TEXTURES = {
    plain() {},
    stone(ctx, x, y, [, hi, shade], rnd) {
        rect(ctx, hi, x, y, CELL, 1);
        rect(ctx, hi, x, y, 1, CELL);
        rect(ctx, shade, x, y + CELL - 1, CELL, 1);
        rect(ctx, shade, x + CELL - 1, y, 1, CELL);
        for (let i = 0; i < 5; i++) rect(ctx, rnd() < 0.5 ? hi : shade, x + 2 + rnd() * 19, y + 2 + rnd() * 19, 1 + rnd() * 2, 1);
        if (rnd() < 0.4) {
            let cx = x + 3 + rnd() * 14;
            const top = y + 1 + rnd() * 10;
            for (let i = 0; i < 8; i++) {
                rect(ctx, shade, cx, top + i);
                cx += Math.floor(rnd() * 3) - 1;
            }
        }
    },
    grass(ctx, x, y, [, hi, shade], rnd) {
        for (let i = 0; i < 6; i++) {
            const gx = x + 2 + Math.floor(rnd() * 18);
            const gy = y + 3 + Math.floor(rnd() * 17);
            const color = rnd() < 0.5 ? hi : shade;
            rect(ctx, color, gx, gy, 1, 2);
            rect(ctx, color, gx + 1, gy + 1, 1, 1);
            rect(ctx, color, gx + 2, gy, 1, 2);
        }
        if (rnd() < 0.18) {
            const fx = x + 3 + Math.floor(rnd() * 17);
            const fy = y + 3 + Math.floor(rnd() * 5);
            rect(ctx, '#f3f0cf', fx - 1, fy, 3, 1);
            rect(ctx, '#f3f0cf', fx, fy - 1, 1, 3);
            rect(ctx, '#e8a13c', fx, fy);
        }
    },
    wood(ctx, x, y, [, hi, shade], rnd) {
        for (let row = 2; row < CELL; row += 4) {
            let gx = Math.floor(rnd() * 5);
            while (gx < CELL) {
                const len = Math.min(4 + Math.floor(rnd() * 11), CELL - gx);
                rect(ctx, rnd() < 0.65 ? shade : hi, x + gx, y + row + (rnd() < 0.3 ? 1 : 0), len, 1);
                gx += len + 2 + Math.floor(rnd() * 5);
            }
        }
        if (rnd() < 0.16) {
            const kx = x + 5 + Math.floor(rnd() * 12);
            const ky = y + 5 + Math.floor(rnd() * 12);
            rect(ctx, shade, kx, ky, 5, 3);
            rect(ctx, shade, kx + 1, ky - 1, 3, 5);
            rect(ctx, hi, kx + 1, ky + 1, 3, 1);
        }
    },
    sand(ctx, x, y, [, hi, shade], rnd) {
        rect(ctx, hi, x, y, CELL, 1);
        rect(ctx, shade, x, y + CELL - 1, CELL, 1);
        const phase = Math.floor(rnd() * 8);
        for (let row = 5; row < CELL - 2; row += 6) {
            for (let i = 1; i < CELL - 1; i++) {
                if ((i + phase + row) % 11 < 7) {
                    rect(ctx, shade, x + i, y + row + ((i + phase) % 8 < 4 ? 0 : 1));
                }
            }
        }
        for (let i = 0; i < 4; i++) rect(ctx, hi, x + 1 + rnd() * 21, y + 2 + rnd() * 19);
    },
    ice(ctx, x, y, [, hi, shade], rnd) {
        rect(ctx, hi, x, y, CELL, 1);
        rect(ctx, hi, x, y, 1, CELL);
        rect(ctx, shade, x, y + CELL - 1, CELL, 1);
        rect(ctx, shade, x + CELL - 1, y, 1, CELL);
        const start = 6 + Math.floor(rnd() * 8);
        for (let i = 0; i < start; i++) {
            rect(ctx, hi, x + 2 + i, y + start - i + 1, 2, 1);
            if (i > 3) rect(ctx, hi, x + 5 + i, y + start - i + 4, 1, 1);
        }
        if (rnd() < 0.35) {
            for (let i = 0; i < 7; i++) rect(ctx, shade, x + 12 + i, y + 14 + Math.floor(i / 2) + (i % 3 === 0 ? 1 : 0));
        }
    },
    marble(ctx, x, y, [, hi, shade], rnd) {
        for (let v = 0; v < 2; v++) {
            let vy = 2 + Math.floor(rnd() * 18);
            for (let i = 0; i < CELL; i++) {
                rect(ctx, v ? hi : shade, x + i, y + vy);
                if (rnd() < 0.45) vy = Math.max(0, Math.min(CELL - 1, vy + (rnd() < 0.7 ? 1 : -1)));
            }
        }
    },
    lcd(ctx, x, y, [, , shade], rnd, isDark) {
        if (!isDark) return;
        for (let dy = 1; dy < CELL; dy += 3) {
            for (let dx = 1; dx < CELL; dx += 3) rect(ctx, shade, x + dx, y + dy);
        }
    }
};

const cache = new Map();

export function getBoardImage(theme, flipped = false) {
    const key = `${theme.id}/${flipped}`;
    if (cache.has(key)) return cache.get(key);

    const [canvas, ctx] = createCanvas(BOARD_W, BOARD_H);
    const [frame, hi, lo] = theme.frame;
    const inner = CELL * 8;

    // Frame with a front edge and notched corners
    rect(ctx, theme.line, 0, 0, BOARD_W, BOARD_H);
    rect(ctx, lo, 1, BOARD_W - 1, BOARD_W - 2, LIP);
    rect(ctx, frame, 1, 1, BOARD_W - 2, BOARD_W - 3);
    rect(ctx, hi, 1, 1, BOARD_W - 2, 1);
    rect(ctx, hi, 1, 1, 1, BOARD_W - 3);
    rect(ctx, hi, 1, BOARD_W - 2, BOARD_W - 2, 1);
    rect(ctx, theme.line, BORDER - 1, BORDER - 1, inner + 2, inner + 2);
    for (const x of [0, BOARD_W - 1]) for (const y of [0, BOARD_H - 1]) ctx.clearRect(x, y, 1, 1);

    const rnd = createRandom(97);
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const isDark = (row + col) % 2 === 1;
            const colors = isDark ? theme.dark : theme.light;
            const x = BORDER + col * CELL;
            const y = BORDER + row * CELL;
            ctx.save();
            ctx.beginPath();
            ctx.rect(x, y, CELL, CELL);
            ctx.clip();
            rect(ctx, colors[0], x, y, CELL, CELL);
            TEXTURES[theme.texture](ctx, x, y, colors, rnd, isDark);
            ctx.restore();
        }
    }

    for (let i = 0; i < 8; i++) {
        const n = flipped ? 7 - i : i;
        const middle = BORDER + i * CELL + CELL / 2;
        glyph(ctx, 'abcdefgh'[n], theme.label, middle - 1, BOARD_W - 8);
        glyph(ctx, String(8 - n), theme.label, 3, middle - 2);
    }

    cache.set(key, canvas.toDataURL());
    return cache.get(key);
}
