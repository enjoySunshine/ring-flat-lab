// 逐项复核“缺角台面 + 矩形洞 + 收回起点重复点”的十块三角形台账。
// 运行：node verify/ring-flat.mjs
//
// 题面的 24 个数按两个数一个点展开，编号为：
//   0=(0,0)   1=(10,0)  2=(10,8)  3=(4,8)  4=(4,12) 5=(0,12)
//   6=(0,0)   外圈末尾收回的重复起点
//   7=(2,2)   洞圈开头起点，holeIndices 仍为 [7]
//   8=(6,2)   9=(6,5)  10=(2,5)
//  11=(2,2)   洞圈末尾收回的重复起点；Earcut 去重后实际使用这个同坐标编号
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import earcut, {deviation, flatten} from '../src/earcut.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

export const rings = JSON.parse(
    readFileSync(new URL('../test/fixtures/ring-flat.json', import.meta.url), 'utf8')
);
export const dimensions = 2;
export const holeIndices = [7];

// 题面给出的十块；indices 是 12 点平坦表中的编号，顺序与题面三元组一致。
export const pieces = [
    {number: 1, indices: [0, 11, 10], coordinates: [[0, 0], [2, 2], [2, 5]], area: 3},
    {number: 2, indices: [8, 11, 0], coordinates: [[6, 2], [2, 2], [0, 0]], area: 4},
    {number: 3, indices: [8, 0, 1], coordinates: [[6, 2], [0, 0], [10, 0]], area: 10},
    {number: 4, indices: [8, 1, 2], coordinates: [[6, 2], [10, 0], [10, 8]], area: 16},
    {number: 5, indices: [3, 4, 5], coordinates: [[4, 8], [4, 12], [0, 12]], area: 8},
    {number: 6, indices: [5, 0, 10], coordinates: [[0, 12], [0, 0], [2, 5]], area: 12},
    {number: 7, indices: [5, 10, 9], coordinates: [[0, 12], [2, 5], [6, 5]], area: 14},
    {number: 8, indices: [9, 8, 2], coordinates: [[6, 5], [6, 2], [10, 8]], area: 6},
    {number: 9, indices: [9, 2, 3], coordinates: [[6, 5], [10, 8], [4, 8]], area: 9},
    {number: 10, indices: [9, 3, 5], coordinates: [[6, 5], [4, 8], [0, 12]], area: 2}
];

export const canonicalIndices = pieces.flatMap(piece => piece.indices);

// 题面专门展开鞋带公式的三块。
export const handLedger = {
    7: {terms: [-24, -20, 72], sum: 28, area: 14},
    9: {terms: [-2, 48, -28], sum: 18, area: 9},
    10: {terms: [28, 48, -72], sum: 4, area: 2}
};

export const geometryLedger = {
    boundingRectangle: {width: 10, height: 12, area: 120},
    missingCorner: {x0: 4, y0: 8, x1: 10, y1: 12, width: 6, height: 4, area: 24},
    outerBoard: {area: 96},
    hole: {x0: 2, y0: 2, x1: 6, y1: 5, width: 4, height: 3, area: 12, center: [4, 3.5]},
    materialArea: 84
};

export const holeCenter = geometryLedger.hole.center;
export const diagonalHoleCorners = [
    {index: 11, point: [2, 2], label: '洞圈末尾收回的起点'},
    {index: 9, point: [6, 5], label: '洞圈右上角'}
];

export function shoelaceEdgeTerm(a, b) {
    return a[0] * b[1] - a[1] * b[0];
}

export function orientation(a, b, c) {
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

export function shoelaceTerms(triangle) {
    const [a, b, c] = triangle;
    return [
        shoelaceEdgeTerm(a, b),
        shoelaceEdgeTerm(b, c),
        shoelaceEdgeTerm(c, a)
    ];
}

export function triangleArea(triangle) {
    return Math.abs(orientation(triangle[0], triangle[1], triangle[2])) / 2;
}

export function ringArea(ring) {
    let twice = 0;
    for (let i = 0; i < ring.length; i++) {
        twice += shoelaceEdgeTerm(ring[i], ring[(i + 1) % ring.length]);
    }
    return Math.abs(twice) / 2;
}

export function squaredDistance(a, b) {
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
}

export function pointInTriangle(point, triangle) {
    const signs = triangle.map((a, i) => {
        const b = triangle[(i + 1) % 3];
        return orientation(a, b, point);
    });
    return signs.every(sign => sign >= 0) || signs.every(sign => sign <= 0);
}

export function edgeKey(a, b) {
    return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function countEdges(indices) {
    const counts = new Map();
    for (let i = 0; i < indices.length; i += 3) {
        for (let k = 0; k < 3; k++) {
            const a = indices[i + k];
            const b = indices[i + (k + 1) % 3];
            const key = edgeKey(a, b);
            counts.set(key, (counts.get(key) || 0) + 1);
        }
    }
    return counts;
}

export function cycleEdges(indices) {
    return indices.map((a, i) => [a, indices[(i + 1) % indices.length]]);
}

export function rotateRings(inputRings, rotation) {
    const theta = rotation * Math.PI / 180;
    const xx = Math.round(Math.cos(theta));
    const xy = Math.round(-Math.sin(theta));
    const yx = Math.round(Math.sin(theta));
    const yy = Math.round(Math.cos(theta));
    return inputRings.map(ring => ring.map(([x, y]) => [
        xx * x + xy * y,
        yx * x + yy * y
    ]));
}

function check(checks, name, ok, detail) {
    checks.push({name, ok: Boolean(ok), detail: String(detail)});
}

export function buildRingFlatReport() {
    const data = flatten(rings);
    const actualIndices = earcut(data.vertices, data.holes, data.dimensions);
    const err = deviation(data.vertices, data.holes, data.dimensions, actualIndices);

    const outerWrittenArea = ringArea(rings[0]);
    const holeWrittenArea = ringArea(rings[1]);
    const materialArea = outerWrittenArea - holeWrittenArea;
    const computedPieceAreas = pieces.map(piece => triangleArea(piece.coordinates));
    const pieceAreaSum = computedPieceAreas.reduce((sum, area) => sum + area, 0);

    const edgeCounts = countEdges(actualIndices);
    const survivingOuterCycle = [0, 1, 2, 3, 4, 5];
    const survivingHoleCycle = [11, 10, 9, 8]; // Earcut reverses the hole and keeps its closing duplicate.
    const boundaryEdges = [
        ...cycleEdges(survivingOuterCycle),
        ...cycleEdges(survivingHoleCycle)
    ];
    const boundaryKeySet = new Set(boundaryEdges.map(([a, b]) => edgeKey(a, b)));
    const boundaryLedger = boundaryEdges.map(([a, b]) => {
        const key = edgeKey(a, b);
        const count = edgeCounts.get(key) || 0;
        return {edge: key.replace(':', '-'), count, ok: count === 1};
    });
    const interiorLedger = [...edgeCounts.entries()]
        .filter(([key]) => !boundaryKeySet.has(key))
        .map(([edge, count]) => ({edge: edge.replace(':', '-'), count, ok: count === 2}));

    const centerInsideHole =
        holeCenter[0] > geometryLedger.hole.x0 && holeCenter[0] < geometryLedger.hole.x1 &&
        holeCenter[1] > geometryLedger.hole.y0 && holeCenter[1] < geometryLedger.hole.y1;
    const centerCoveredBy = pieces.findIndex(piece => pointInTriangle(holeCenter, piece.coordinates)) + 1;
    const distanceToStart = squaredDistance(holeCenter, diagonalHoleCorners[0].point);
    const distanceToOpposite = squaredDistance(holeCenter, diagonalHoleCorners[1].point);

    const rotationLedger = [0, 90, 180, 270].map(rotation => {
        const rotatedData = flatten(rotateRings(rings, rotation));
        const rotatedIndices = earcut(rotatedData.vertices, rotatedData.holes, rotatedData.dimensions);
        return {
            rotation,
            triangleCount: rotatedIndices.length / 3,
            deviation: deviation(rotatedData.vertices, rotatedData.holes, rotatedData.dimensions, rotatedIndices)
        };
    });

    const checks = [];
    check(checks, '平坦表有 24 个数、12 个点，维度为 2',
        data.vertices.length === 24 && data.dimensions === 2,
        `numbers=${data.vertices.length}, dim=${data.dimensions}`);
    check(checks, '洞起点编号仍是 7',
        JSON.stringify(data.holes) === JSON.stringify(holeIndices),
        `holes=${JSON.stringify(data.holes)}`);
    check(checks, '10×12 整块面积为 120',
        geometryLedger.boundingRectangle.width * geometryLedger.boundingRectangle.height === 120,
        String(geometryLedger.boundingRectangle.area));
    check(checks, '缺角 6×4 面积为 24，外圈台面面积为 96',
        geometryLedger.missingCorner.area === 24 && outerWrittenArea === 96,
        `missing=${geometryLedger.missingCorner.area}, outer=${outerWrittenArea}`);
    check(checks, '洞 4×3 面积为 12，台面剩余面积为 84',
        holeWrittenArea === 12 && materialArea === 84,
        `hole=${holeWrittenArea}, material=${materialArea}`);
    check(checks, 'Earcut 精确返回题面十块的指数和次序',
        JSON.stringify(actualIndices) === JSON.stringify(canonicalIndices),
        actualIndices.join(','));
    check(checks, '十块面积依次为 3,4,10,16,8,12,14,6,9,2',
        JSON.stringify(computedPieceAreas) === JSON.stringify(pieces.map(piece => piece.area)),
        computedPieceAreas.join(','));
    check(checks, '十块面积之和为 84',
        pieceAreaSum === 84,
        String(pieceAreaSum));
    check(checks, 'deviation 对带洞多边形为 0',
        err === 0,
        String(err));
    check(checks, '第 7 块鞋带账为 -24,-20,72，和 28，面积 14',
        JSON.stringify(shoelaceTerms(pieces[6].coordinates)) === JSON.stringify(handLedger[7].terms) &&
        shoelaceTerms(pieces[6].coordinates).reduce((a, b) => a + b, 0) === 28 &&
        triangleArea(pieces[6].coordinates) === 14,
        JSON.stringify(shoelaceTerms(pieces[6].coordinates)));
    check(checks, '第 9 块鞋带账为 -2,48,-28，和 18，面积 9',
        JSON.stringify(shoelaceTerms(pieces[8].coordinates)) === JSON.stringify(handLedger[9].terms) &&
        shoelaceTerms(pieces[8].coordinates).reduce((a, b) => a + b, 0) === 18 &&
        triangleArea(pieces[8].coordinates) === 9,
        JSON.stringify(shoelaceTerms(pieces[8].coordinates)));
    check(checks, '第 10 块鞋带账为 28,48,-72，和 4，面积 2',
        JSON.stringify(shoelaceTerms(pieces[9].coordinates)) === JSON.stringify(handLedger[10].terms) &&
        shoelaceTerms(pieces[9].coordinates).reduce((a, b) => a + b, 0) === 4 &&
        triangleArea(pieces[9].coordinates) === 2,
        JSON.stringify(shoelaceTerms(pieces[9].coordinates)));
    check(checks, '外圈末尾重复编号 6 和洞圈开头编号 7 不进入任何切块',
        !actualIndices.includes(6) && !actualIndices.includes(7),
        `uses6=${actualIndices.includes(6)}, uses7=${actualIndices.includes(7)}`);
    check(checks, '切块使用外圈开头编号 0 和洞圈末尾重复编号 11',
        actualIndices.includes(0) && actualIndices.includes(11),
        `uses0=${actualIndices.includes(0)}, uses11=${actualIndices.includes(11)}`);
    check(checks, '十条真实边界边各出现一次',
        boundaryLedger.every(edge => edge.ok),
        boundaryLedger.map(edge => `${edge.edge}×${edge.count}`).join(' '));
    check(checks, '十条内部边各被两个三角形共享',
        interiorLedger.length === 10 && interiorLedger.every(edge => edge.ok),
        interiorLedger.map(edge => `${edge.edge}×${edge.count}`).join(' '));
    check(checks, '洞心 (4,3.5) 严格位于洞内且不属于任何切块',
        centerInsideHole && centerCoveredBy === 0,
        `insideHole=${centerInsideHole}, coveredByPiece=${centerCoveredBy}`);
    check(checks, '洞心到 (2,2) 与 (6,5) 的平方距离均为 6.25，合计 12.5',
        distanceToStart === 6.25 && distanceToOpposite === 6.25 &&
        distanceToStart + distanceToOpposite === 12.5,
        `${distanceToStart}+${distanceToOpposite}=${distanceToStart + distanceToOpposite}`);
    check(checks, '四个基数旋转都保持十块且 deviation 为 0',
        rotationLedger.every(item => item.triangleCount === 10 && item.deviation === 0),
        rotationLedger.map(item => `${item.rotation}°:${item.triangleCount}/${item.deviation}`).join(' '));

    return {
        generatedAt: new Date().toISOString(),
        task: 'ring-flat-lab',
        geometry: {
            rings,
            flatVertices: data.vertices,
            holes: data.holes,
            dimensions: data.dimensions,
            duplicateNumbering: {
                outerOpeningIndex: 0,
                outerClosingDuplicateIndex: 6,
                holeOpeningIndex: 7,
                holeClosingDuplicateIndex: 11
            }
        },
        ledger: geometryLedger,
        areas: {
            boundingRectangle: geometryLedger.boundingRectangle.area,
            missingCorner: geometryLedger.missingCorner.area,
            outerBoardWritten: outerWrittenArea,
            holeWritten: holeWrittenArea,
            material: materialArea,
            pieceSum: pieceAreaSum
        },
        pieces: pieces.map((piece, i) => ({
            ...piece,
            shoelaceTerms: shoelaceTerms(piece.coordinates),
            computedArea: computedPieceAreas[i],
            matchesStatedArea: computedPieceAreas[i] === piece.area
        })),
        handLedger,
        earcut: {
            triangleCount: actualIndices.length / 3,
            indices: actualIndices,
            canonicalIndices,
            exactCanonicalMatch: JSON.stringify(actualIndices) === JSON.stringify(canonicalIndices),
            deviation: err
        },
        edgeLedger: {boundary: boundaryLedger, interior: interiorLedger},
        holeCenter: {
            point: holeCenter,
            insideHole: centerInsideHole,
            coveredByPieceNumber: centerCoveredBy,
            diagonalDistances: [
                {...diagonalHoleCorners[0], squaredDistance: distanceToStart},
                {...diagonalHoleCorners[1], squaredDistance: distanceToOpposite},
                {sum: distanceToStart + distanceToOpposite}
            ]
        },
        rotations: rotationLedger,
        checks
    };
}

function main() {
    const report = buildRingFlatReport();
    writeFileSync(join(root, 'ring-flat-report.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

    console.log('Ring-flat table verification');
    console.log(`outerBoard=${report.areas.outerBoardWritten}, hole=${report.areas.holeWritten}, material=${report.areas.material}`);
    console.log(`pieces=${report.pieces.length}, areaSum=${report.areas.pieceSum}, earcutTriangles=${report.earcut.triangleCount}`);
    console.log(`exact canonical index order: ${report.earcut.exactCanonicalMatch}; deviation=${report.earcut.deviation}`);
    console.log(`hole center=${JSON.stringify(report.holeCenter.point)}; diagonal d² sum=${report.holeCenter.diagonalDistances[2].sum}`);

    let failures = 0;
    for (const item of report.checks) {
        console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}  [${item.detail}]`);
        if (!item.ok) failures += 1;
    }
    console.log(failures === 0 ? `All ${report.checks.length} ring-flat checks passed; wrote ring-flat-report.json.` : `${failures} check(s) failed.`);
    if (failures) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    main();
}
