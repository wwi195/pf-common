'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const card = require('../card.js');

test('rankPctText formats by size', () => {
  assert.equal(card.rankPctText(0.234), '23');
  assert.equal(card.rankPctText(0.021), '2.1');
  assert.equal(card.rankPctText(0.05), '5');
  assert.equal(card.rankPctText(0.00048), '0.048');
});

test('luckLabel picks wording by rarity and direction', () => {
  assert.equal(card.luckLabel(0.0005, 'good'), '神引き');
  assert.equal(card.luckLabel(0.005, 'good'), '豪運');
  assert.equal(card.luckLabel(0.05, 'good'), '強運');
  assert.equal(card.luckLabel(0.3, 'good'), '');
  assert.equal(card.luckLabel(0.005, 'bad'), '地獄ハマり');
  assert.equal(card.luckLabel(0.0005, 'bad'), '伝説級の不運');
});

test('rankLine hides common results', () => {
  assert.equal(card.rankLine(0.021, 'good'), '上位2.1%の強運');
  assert.equal(card.rankLine(0.3, 'bad'), '上位30%');
  assert.equal(card.rankLine(0.76, 'good'), null);
});

test('自動で出すのは出現率5%以下だけ', () => {
  assert.equal(card.CARD_AUTO_LIMIT, 0.05);
});

test('onceInText', () => {
  assert.equal(card.onceInText(1 / 1100, 'RUSH'), 'RUSH約1,100回に1回');
});

// 最高出玉（オーナー 2026-12-30）
test('最高出玉：同じ日は大きい方、日が変わると本日だけ0から', () => {
  const { saikouNext } = require('../card.js');
  let r = saikouNext(null, '2026-12-30', 28000);
  assert.deepEqual(r, { day: '2026-12-30', honjitsu: 28000, kako: 28000 });
  r = saikouNext(r, '2026-12-30', 1500);
  assert.deepEqual(r, { day: '2026-12-30', honjitsu: 28000, kako: 28000 });
  r = saikouNext(r, '2026-12-31', 3000);
  assert.deepEqual(r, { day: '2026-12-31', honjitsu: 3000, kako: 28000 });
  r = saikouNext(r, '2026-12-31', 50001);
  assert.deepEqual(r, { day: '2026-12-31', honjitsu: 50001, kako: 50001 });
  assert.deepEqual(saikouNext({ day: 'x', honjitsu: 'こわれた', kako: null }, 'x', NaN), { day: 'x', honjitsu: 0, kako: 0 });
});

// 記念カードの日時（オーナー 2027-01-03）
test('記念カードの日時：分だけ2けたにそろえる', () => {
  assert.equal(card.nichijiText(new Date(2027, 0, 3, 1, 5)), '2027/1/3 1:05');
  assert.equal(card.nichijiText(new Date(2027, 11, 31, 23, 59)), '2027/12/31 23:59');
  assert.equal(card.nichijiText(new Date(2027, 0, 3, 0, 0)), '2027/1/3 0:00');
});
