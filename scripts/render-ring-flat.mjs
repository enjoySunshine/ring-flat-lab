// 生成“缺角台面 + 矩形洞 + 十块三角形”的无依赖 SVG 台账图。
// 用法：node scripts/render-ring-flat.mjs
import {writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pieces, rings, holeCenter} from '../verify/ring-flat.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const W = 1280;
const H = 920;
const S = 52;
const OX = 92;
const OY = 112;
const X = x => OX + x * S;
const Y = y => OY + (12 - y) * S;

const FONT = "'Noto Sans CJK SC','Noto Sans SC','Source Han Sans SC','Microsoft YaHei','PingFang SC','WenQuanYi Micro Hei',system-ui,sans-serif";
const INK = '#111827';
const MUTED = '#64748b';
const GRID = '#e8edf3';
const PANEL = '#f8fafc';
const BORDER = '#e2e8f0';

const palette = [
    '#2563eb', '#d97706', '#059669', '#dc2626',
    '#7c3aed', '#0891b2', '#c2410c', '#16a34a',
    '#db2777', '#4f46e5'
];

const esc = value => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function text(x, y, content, options = {}) {
    const {
        size = 13, fill = INK, anchor = 'start', weight = 400,
        halo = false, opacity = 1, family = FONT
    } = options;
    const haloAttrs = halo
        ? ` stroke="#ffffff" stroke-width="4" paint-order="stroke" stroke-linejoin="round"`
        : '';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" opacity="${opacity}"${haloAttrs}>${esc(content)}</text>`;
}

function screenPoint(point) {
    return [X(point[0]), Y(point[1])];
}

function polygonPoints(points) {
    return points.map(point => screenPoint(point).map(value => value.toFixed(1)).join(',')).join(' ');
}

function line(x1, y1, x2, y2, color, width = 1, extra = '') {
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"${extra}/>`;
}

const svg = [];
svg.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ring-flat table cut into ten triangles around a rectangular hole">`);
svg.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
svg.push(`<rect x="660" y="92" width="600" height="800" rx="18" fill="${PANEL}" stroke="${BORDER}" stroke-width="1.5"/>`);

svg.push(text(W / 2, 38, '摊平环表 · 缺角台面十块剖分', {size: 27, weight: 800, anchor: 'middle'}));
svg.push(text(W / 2, 66, '24 个数 / 12 个点；holeIndices=[7]；面积 120 − 24 − 12 = 84，十块面积和也是 84', {
    size: 14, fill: MUTED, anchor: 'middle'
}));

// Coordinate grid; coordinate values are labeled at the named vertices below.
for (let x = 0; x <= 10; x += 1) {
    svg.push(line(X(x), Y(0), X(x), Y(12), GRID, 1));
}
for (let y = 0; y <= 12; y += 1) {
    svg.push(line(X(0), Y(y), X(10), Y(y), GRID, 1));
}

// The missing top-right corner of the 10 × 12 bounding rectangle.
svg.push(`<rect x="${X(4)}" y="${Y(12)}" width="${6 * S}" height="${4 * S}" fill="#e5e7eb" fill-opacity="0.62" stroke="#9ca3af" stroke-width="1.6" stroke-dasharray="7 5"/>`);
svg.push(text(X(7), Y(10), '缺角 6×4 = 24', {size: 16, fill: '#6b7280', weight: 800, anchor: 'middle'}));

// Outer notched board. The fixture's last outer point repeats (0,0).
svg.push(`<polygon points="${polygonPoints(rings[0])}" fill="#fff3c4" fill-opacity="0.92" stroke="none"/>`);

// Ten statement-order triangles.
pieces.forEach((piece, index) => {
    svg.push(`<polygon points="${polygonPoints(piece.coordinates)}" fill="${palette[index]}" fill-opacity="0.25" stroke="#334155" stroke-width="1.15" stroke-linejoin="round"/>`);
});

// The hole is empty and opaque white over the board tint.
const hole = rings[1];
const minHoleX = Math.min(...hole.map(p => p[0]));
const maxHoleX = Math.max(...hole.map(p => p[0]));
const minHoleY = Math.min(...hole.map(p => p[1]));
const maxHoleY = Math.max(...hole.map(p => p[1]));
svg.push(`<rect x="${X(minHoleX)}" y="${Y(maxHoleY)}" width="${(maxHoleX - minHoleX) * S}" height="${(maxHoleY - minHoleY) * S}" fill="#ffffff" stroke="none"/>`);

// Hole-center diagonal distance ledger.
const [cx, cy] = holeCenter;
const centerScreen = screenPoint(holeCenter);
const cornerStart = screenPoint([2, 2]);
const cornerOpposite = screenPoint([6, 5]);
svg.push(line(centerScreen[0], centerScreen[1], cornerStart[0], cornerStart[1], '#dc2626', 1.8, ' stroke-dasharray="7 5"'));
svg.push(line(centerScreen[0], centerScreen[1], cornerOpposite[0], cornerOpposite[1], '#dc2626', 1.8, ' stroke-dasharray="7 5"'));
svg.push(text((centerScreen[0] + cornerStart[0]) / 2 - 8, (centerScreen[1] + cornerStart[1]) / 2 + 4, 'd²=6.25', {
    size: 12, fill: '#b91c1c', weight: 800, anchor: 'end', halo: true
}));
svg.push(text((centerScreen[0] + cornerOpposite[0]) / 2 + 8, (centerScreen[1] + cornerOpposite[1]) / 2 - 4, 'd²=6.25', {
    size: 12, fill: '#b91c1c', weight: 800, anchor: 'start', halo: true
}));

// Outer and hole outlines.
svg.push(`<polygon points="${polygonPoints(rings[0])}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`);
svg.push(`<polygon points="${polygonPoints(rings[1])}" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>`);

// Hole center cross.
svg.push(line(centerScreen[0] - 13, centerScreen[1], centerScreen[0] + 13, centerScreen[1], '#dc2626', 2.5));
svg.push(line(centerScreen[0], centerScreen[1] - 13, centerScreen[0], centerScreen[1] + 13, '#dc2626', 2.5));
svg.push(`<circle cx="${centerScreen[0].toFixed(1)}" cy="${centerScreen[1].toFixed(1)}" r="4.5" fill="#dc2626" stroke="#ffffff" stroke-width="1.5"/>`);
svg.push(text(centerScreen[0], centerScreen[1] + 31, '洞心 (4, 3.5) 留空', {
    size: 14, fill: '#b91c1c', weight: 800, anchor: 'middle', halo: true
}));

// Unique vertex dots and coordinate/index labels.
const vertexLabels = [
    {point: [0, 0], label: '0 (0,0)', dx: -9, dy: 24, anchor: 'end'},
    {point: [10, 0], label: '1 (10,0)', dx: 9, dy: 24, anchor: 'start'},
    {point: [10, 8], label: '2 (10,8)', dx: 10, dy: 4, anchor: 'start'},
    {point: [4, 8], label: '3 (4,8)', dx: 12, dy: 22, anchor: 'start'},
    {point: [4, 12], label: '4 (4,12)', dx: 0, dy: -14, anchor: 'middle'},
    {point: [0, 12], label: '5 (0,12)', dx: -9, dy: -10, anchor: 'end'},
    {point: [2, 2], label: '7/11 (2,2)', dx: -10, dy: 24, anchor: 'end'},
    {point: [6, 2], label: '8 (6,2)', dx: 0, dy: 25, anchor: 'middle'},
    {point: [6, 5], label: '9 (6,5)', dx: -10, dy: -12, anchor: 'end'},
    {point: [2, 5], label: '10 (2,5)', dx: -10, dy: -9, anchor: 'end'}
];
for (const item of vertexLabels) {
    const [x, y] = screenPoint(item.point);
    svg.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.6" fill="${INK}" stroke="#ffffff" stroke-width="1.7"/>`);
    svg.push(text(x + item.dx, y + item.dy, item.label, {
        size: 12.5, weight: 700, anchor: item.anchor, halo: true
    }));
}

// Number badges at triangle centroids.
pieces.forEach((piece, index) => {
    const bx = piece.coordinates.reduce((sum, p) => sum + p[0], 0) / 3;
    const by = piece.coordinates.reduce((sum, p) => sum + p[1], 0) / 3;
    const [x, y] = screenPoint([bx, by]);
    svg.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17" fill="${palette[index]}" stroke="#ffffff" stroke-width="2.6"/>`);
    svg.push(text(x, y + 5.5, String(piece.number), {
        size: 16, weight: 800, fill: '#ffffff', anchor: 'middle'
    }));
});

// Right ledger panel.
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
svg.push(text(690, 132, '十块台账（题面次序 = Earcut 输出次序）', {size: 20, weight: 800}));
svg.push(text(690, 158, '编号为 12 点平坦表的零基下标；面积单位为平方。', {size: 12.5, fill: MUTED}));
svg.push(text(724, 190, '#', {size: 12, weight: 800, fill: '#94a3b8'}));
svg.push(text(766, 190, '面积', {size: 12, weight: 800, fill: '#94a3b8'}));
svg.push(text(812, 190, '指数三元组', {size: 12, weight: 800, fill: '#94a3b8'}));
svg.push(text(910, 190, '坐标三元组', {size: 12, weight: 800, fill: '#94a3b8'}));
svg.push(line(690, 202, 1230, 202, BORDER, 1.5));

pieces.forEach((piece, index) => {
    const y = 226 + index * 48;
    const color = palette[index];
    svg.push(`<rect x="690" y="${y - 16}" width="22" height="22" rx="6" fill="${color}"/>`);
    svg.push(text(724, y + 1, String(piece.number).padStart(2, '0'), {size: 14, weight: 800, family: MONO}));
    svg.push(text(766, y + 1, String(piece.area), {size: 14, weight: 800, fill: color, family: MONO}));
    svg.push(text(812, y + 1, `[${piece.indices.join(', ')}]`, {size: 12.2, fill: '#334155', family: MONO}));
    const coords = piece.coordinates.map(p => `(${p[0]},${p[1]})`).join('→');
    svg.push(text(910, y + 1, coords, {size: 11.4, fill: '#334155'}));
});

svg.push(line(690, 684, 1230, 684, BORDER, 1.5));
const notes = [
    '面积账：120 − 缺角 24 − 洞 12 = 84；',
    '十块面积：3+4+10+16+8+12+14+6+9+2 = 84，deviation = 0。',
    '编号账：holes=[7] 是洞圈起点；输出实际使用外圈 0 与洞圈收回点 11，',
    '重复编号 6、7 不进入任何切块。',
    '拓扑账：10 条边界边各出现一次，10 条内部边各被两个三角形共享。',
    '洞心 (4,3.5) 严格在洞内且不属于任何切块；到 (2,2)、(6,5) 的 d² 均为 6.25，合计 12.5。'
];
notes.forEach((note, index) => {
    svg.push(text(690, 716 + index * 27, note, {
        size: 12.4,
        fill: index === 0 ? INK : '#475569',
        weight: index === 0 ? 800 : 400
    }));
});

svg.push('</svg>');

const svgText = svg.join('\n');
writeFileSync(join(root, 'ring-flat.svg'), svgText, 'utf8');
console.log(`wrote ring-flat.svg (${svgText.length} bytes, ${pieces.length} pieces)`);
