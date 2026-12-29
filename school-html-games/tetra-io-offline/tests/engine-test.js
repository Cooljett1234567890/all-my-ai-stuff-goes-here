'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'js/engine.js'), 'utf8');
const sandbox = { window: { Tetra: {} }, Math, Uint8Array, Array, Object, console };
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'js/engine.js' });
const Tetra = sandbox.window.Tetra;
const Engine = Tetra.Engine;
assert(typeof Engine === 'function', 'Tetra.Engine missing');
assert.strictEqual(Tetra.TYPES.length, 7, 'expected 7 piece types');

function newEngine(mode) {
  const events = [];
  const e = new Engine((name) => events.push(name));
  e.reset(mode || '40l');
  e.start();
  e.events = events;
  return e;
}

// 1. 7-bag: first 7 pieces are a permutation of all 7 types
{
  const e = newEngine('40l');
  const first7 = [e.cur.type, ...e.queue, ...e.bag].slice(0, 7);
  assert.strictEqual(first7.length, 7, 'expected 7 pieces in first cycle');
  assert.deepStrictEqual([...first7].sort(), [...Tetra.TYPES].sort(), '7-bag first cycle is not a permutation');
  assert.strictEqual(e.queue.length, 5, 'queue should hold 5 pieces');
  console.log('7-bag ok');
}

// 2. SRS wall kick: rotation blocked at (0,0) succeeds via kick
{
  const e = newEngine('40l');
  e.cur = { type: 'T', rot: 0, x: 0, y: 5 };
  e.board[7][1] = 1;
  assert.strictEqual(e.collides('T', 1, 0, 5), true, 'setup should block un-kicked rotation');
  const ok = e.tryRotate(1);
  assert.strictEqual(ok, true, 'SRS kick should allow rotation');
  assert.strictEqual(e.cur.rot, 1, 'rotation should advance');
  assert.ok(e.lastKickIndex >= 1, 'expected a non-zero kick index, got ' + e.lastKickIndex);
  assert.strictEqual(e.collides('T', e.cur.rot, e.cur.x, e.cur.y), false, 'kicked position collides');
  console.log('SRS kick ok (kick index ' + e.lastKickIndex + ')');
}

// 3. T-Spin detection: full and mini
{
  const e = newEngine('40l');
  e.cur = { type: 'T', rot: 0, x: 3, y: 5 };
  e.lastActionRotation = true;
  e.board[5][3] = 1; e.board[5][5] = 1; e.board[7][3] = 1;
  assert.strictEqual(e.detectTSpin(), 'full', 'expected full T-spin');
  e.board[7][5] = 1; e.board[5][3] = 0;
  assert.strictEqual(e.detectTSpin(), 'mini', 'expected mini T-spin');
  e.lastActionRotation = false;
  assert.strictEqual(e.detectTSpin(), null, 'T-spin requires last action rotation');
  console.log('T-spin detection ok');
}

// 4. 40L mode ends at 40 lines
{
  const e = newEngine('40l');
  e.lines = 39;
  for (let x = 0; x <= 6; x++) e.board[39][x] = 1;
  e.cur = { type: 'I', rot: 0, x: 6, y: 38 };
  e.lock();
  assert.strictEqual(e.lines, 40, 'expected 40 lines, got ' + e.lines);
  assert.strictEqual(e.won, true, '40L should set won');
  assert.strictEqual(e.state, 'over', '40L should end run');
  assert.ok(e.events.includes('win'), 'win event missing');
  console.log('40L win condition ok');
}

// 5. Blitz mode tracks elapsed time and line clears
{
  const e = newEngine('blitz');
  assert.strictEqual(e.mode, 'blitz');
  e.step(16);
  e.step(16);
  assert.ok(e.elapsed >= 32, 'blitz elapsed did not advance: ' + e.elapsed);
  for (let x = 0; x < 10; x++) e.board[39][x] = 1;
  e.cur = { type: 'T', rot: 0, x: 3, y: 38 };
  e.lock();
  assert.strictEqual(e.lines, 1, 'blitz line clear failed');
  assert.ok(e.score > 0, 'blitz score did not increase');
  console.log('Blitz mode ok');
}

// 6. Zen undo/redo
{
  const e = newEngine('zen');
  assert.strictEqual(e.mode, 'zen');
  const pieceType = e.cur.type;
  e.hardDrop();
  assert.strictEqual(e.undoStack.length, 1, 'zen hard drop should push undo snapshot');
  const afterDrop = e.snapshot();
  assert.strictEqual(e.undo(), true, 'undo failed');
  assert.strictEqual(e.undoStack.length, 0, 'undo stack should be empty');
  assert.strictEqual(e.redoStack.length, 1, 'redo stack should have snapshot');
  assert.strictEqual(e.redo(), true, 'redo failed');
  assert.strictEqual(e.undoStack.length, 1, 'redo should restore undo stack');
  assert.ok(e.snapshot().pieces >= afterDrop.pieces - 1, 'redo state inconsistent');
  assert.ok(pieceType, 'piece type missing');
  console.log('Zen undo/redo ok');
}

console.log('tetra engine tests ok');
