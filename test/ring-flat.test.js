import test from 'node:test';
import assert from 'node:assert/strict';
import earcut, {deviation, flatten} from '../src/earcut.js';
import rings from './fixtures/ring-flat.json' with {type: 'json'};
import {
    canonicalIndices,
    pieces,
    holeCenter,
    triangleArea,
    pointInTriangle,
    countEdges,
    cycleEdges,
    edgeKey,
    rotateRings,
    buildRingFlatReport
} from '../verify/ring-flat.mjs';

const expectedFlatVertices = [
    0, 0, 10, 0, 10, 8, 4, 8, 4, 12, 0, 12,
    0, 0,
    2, 2, 6, 2, 6, 5, 2, 5, 2, 2
];

test('ring-flat flattens the two closed rings as a 24-number, 12-point table', () => {
    const data = flatten(rings);

    assert.equal(rings[0].length, 7, 'outer ring has six corners plus the recovered start');
    assert.equal(rings[1].length, 5, 'hole ring has four corners plus the recovered start');
    assert.deepEqual(data.vertices, expectedFlatVertices);
    assert.equal(data.vertices.length, 24);
    assert.equal(data.dimensions, 2);
    assert.deepEqual(data.holes, [7], 'the hole starts at zero-based vertex 7');

    // The repeated closure coordinates are distinct table slots before Earcut heals them.
    assert.deepEqual(data.vertices.slice(12, 14), [0, 0], 'outer closing duplicate is index 6');
    assert.deepEqual(data.vertices.slice(14, 16), [2, 2], 'hole opening is index 7');
    assert.deepEqual(data.vertices.slice(22, 24), [2, 2], 'hole closing duplicate is index 11');
});

test('ring-flat Earcut output is the exact ten-piece order from the statement', () => {
    const data = flatten(rings);
    const indices = earcut(data.vertices, data.holes, data.dimensions);

    assert.equal(indices.length, 30);
    assert.equal(indices.length / 3, 10);
    assert.deepEqual(indices, canonicalIndices);
    assert.deepEqual(indices, [
        0, 11, 10,
        8, 11, 0,
        8, 0, 1,
        8, 1, 2,
        3, 4, 5,
        5, 0, 10,
        5, 10, 9,
        9, 8, 2,
        9, 2, 3,
        9, 3, 5
    ]);
    assert.equal(deviation(data.vertices, data.holes, data.dimensions, indices), 0);
});

test('ring-flat piece areas match the ledger and sum to the remaining board area 84', () => {
    const areas = pieces.map(piece => triangleArea(piece.coordinates));

    assert.deepEqual(areas, [3, 4, 10, 16, 8, 12, 14, 6, 9, 2]);
    assert.equal(areas.reduce((sum, area) => sum + area, 0), 84);

    const boundingArea = 10 * 12;
    const missingCornerArea = (10 - 4) * (12 - 8);
    const holeArea = (6 - 2) * (5 - 2);
    assert.equal(boundingArea - missingCornerArea - holeArea, 84);
});

test('ring-flat uses the opening outer point and the closing hole duplicate', () => {
    const indices = canonicalIndices;

    assert.ok(indices.includes(0), 'outer opening index 0 is used');
    assert.ok(indices.includes(11), 'hole closing duplicate index 11 is used');
    assert.equal(indices.includes(6), false, 'outer closing duplicate index 6 is unused');
    assert.equal(indices.includes(7), false, 'hole opening index 7 is unused');

    const usedIndices = [...new Set(indices)].sort((a, b) => a - b);
    assert.deepEqual(usedIndices, [0, 1, 2, 3, 4, 5, 8, 9, 10, 11]);
});

test('ring-flat boundary edges occur once and internal edges are shared twice', () => {
    const counts = countEdges(canonicalIndices);
    const boundaryCycles = [
        cycleEdges([0, 1, 2, 3, 4, 5]),
        cycleEdges([11, 10, 9, 8])
    ];
    const boundaryKeys = new Set();

    for (const cycle of boundaryCycles) {
        for (const [a, b] of cycle) {
            const key = edgeKey(a, b);
            boundaryKeys.add(key);
            assert.equal(counts.get(key), 1, `boundary edge ${key} must occur once`);
        }
    }

    for (const [key, count] of counts) {
        if (boundaryKeys.has(key)) {
            assert.equal(count, 1);
        } else {
            assert.equal(count, 2, `internal edge ${key} must be shared by two triangles`);
        }
    }

    assert.equal(boundaryKeys.size, 10);
    assert.equal(counts.size, 20);
});

test('ring-flat hole center remains empty and matches the stated squared distances', () => {
    assert.deepEqual(holeCenter, [4, 3.5]);
    assert.ok(holeCenter[0] > 2 && holeCenter[0] < 6);
    assert.ok(holeCenter[1] > 2 && holeCenter[1] < 5);

    assert.equal(pieces.some(piece => pointInTriangle(holeCenter, piece.coordinates)), false);
    assert.equal((holeCenter[0] - 2) ** 2 + (holeCenter[1] - 2) ** 2, 6.25);
    assert.equal((holeCenter[0] - 6) ** 2 + (holeCenter[1] - 5) ** 2, 6.25);
    assert.equal(6.25 + 6.25, 12.5);
});

test('ring-flat keeps ten zero-deviation triangles under every cardinal rotation', () => {
    for (const rotation of [0, 90, 180, 270]) {
        const data = flatten(rotateRings(rings, rotation));
        const indices = earcut(data.vertices, data.holes, data.dimensions);

        assert.equal(indices.length / 3, 10, `rotation ${rotation} has ten pieces`);
        assert.equal(deviation(data.vertices, data.holes, data.dimensions, indices), 0,
            `rotation ${rotation} has zero deviation`);
    }
});

test('ring-flat verification report has every hand-check passing', () => {
    const report = buildRingFlatReport();
    const failed = report.checks.filter(check => !check.ok);

    assert.deepEqual(failed, []);
    assert.equal(report.areas.material, 84);
    assert.equal(report.areas.pieceSum, 84);
    assert.equal(report.earcut.exactCanonicalMatch, true);
    assert.deepEqual(report.pieces.map(piece => piece.computedArea),
        [3, 4, 10, 16, 8, 12, 14, 6, 9, 2]);
});
