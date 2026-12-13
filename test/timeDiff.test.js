const test = require('node:test');
const assert = require('node:assert');
const { secondsBetween } = require('../timeDiff');

test('обычная разница', () => {
  assert.strictEqual(secondsBetween('12.00.00', '12.00.30'), 30);
  assert.strictEqual(secondsBetween('12.30.45', '14.00.00'), 5355);
});

test('порядок значений не важен', () => {
  assert.strictEqual(secondsBetween('14.00.00', '12.30.45'), 5355);
});

test('одинаковое время и границы суток', () => {
  assert.strictEqual(secondsBetween('10.10.10', '10.10.10'), 0);
  assert.strictEqual(secondsBetween('00.00.00', '23.59.59'), 86399);
});

test('некорректный ввод', () => {
  assert.throws(() => secondsBetween(undefined, '12.00.00'), /не передан/);
  assert.throws(() => secondsBetween('12.00.00', ''), /не передан/);
  assert.throws(() => secondsBetween('12:00:00', '12.00.00'), /формат/);
  assert.throws(() => secondsBetween('1.2.3', '12.00.00'), /формат/);
  assert.throws(() => secondsBetween('ab.cd.ef', '12.00.00'), /формат/);
  assert.throws(() => secondsBetween('12.00.00.00', '12.00.00'), /формат/);
  assert.throws(() => secondsBetween('24.00.00', '12.00.00'), /часы/);
  assert.throws(() => secondsBetween('12.60.00', '12.00.00'), /минуты/);
  assert.throws(() => secondsBetween('12.00.00', '12.00.60'), /секунды/);
  assert.throws(() => secondsBetween(['12.00.00', '13.00.00'], '12.00.00'), /одной строкой/);
});

test('сравнение с плановым временем и поле ошибки', () => {
  const { compareServe } = require('../timeDiff');
  assert.strictEqual(compareServe('18.45.00', '18.50.00'), 'LATE');
  assert.strictEqual(compareServe('18.45.00', '18.40.00'), 'EARLY');
  assert.strictEqual(compareServe('18.45.00', '18.45.00'), 'ON_TIME');
  assert.throws(() => secondsBetween('18.45.00', '25.00.00'), (err) => err.field === 'actualTime');
});
