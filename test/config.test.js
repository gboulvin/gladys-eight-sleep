import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, hasCredentials, normalizeConfig } from '../src/config.js';

test('defaults apply and credentials are required', () => {
  const config = normalizeConfig();
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.equal(hasCredentials(config), false);
  assert.equal(hasCredentials(normalizeConfig({ email: ' a@b.c ', password: 'x' })), true);
  assert.equal(normalizeConfig({ email: ' a@b.c ' }).email, 'a@b.c');
});

test('the refresh interval is clamped to the manifest range', () => {
  assert.equal(normalizeConfig({ poll_frequency: '10' }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 99999 }).poll_frequency, 3600);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});
