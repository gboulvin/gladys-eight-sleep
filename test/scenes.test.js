import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { discoverDevices, getClient } from '../src/devices/index.js';
import { resetService } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeCloud } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ email: 'me@example.com', password: 'secret' });
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
let gladys;
let cloud;
let device;

beforeEach(async () => {
  resetService();
  gladys = createFakeGladys();
  cloud = createFakeCloud();
  getClient(config, { fetchImpl: cloud.fetchImpl });
  [{ external_id: device }] = await discoverDevices(gladys, config);
});

test('set_heating turns the side on at the level and returns declared outputs', async () => {
  const outputs = await SCENE_ACTIONS.set_heating(gladys, {
    fields: { device, level: -30 },
    config,
  });
  assert.deepEqual(outputs, { heating_on: true, level: -30 });
  assert.equal(cloud.state.heating.L1.currentLevel, -30);
  assert.equal(cloud.state.heating.L1.currentState.type, 'smart');
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'set_heating').outputs);
  for (const key of Object.keys(outputs)) assert.ok(declared.includes(key));
});

test('set_heating refuses a level out of range', async () => {
  await assert.rejects(
    SCENE_ACTIONS.set_heating(gladys, { fields: { device, level: 150 }, config }),
    /between/,
  );
});

test('turn_off_heating turns the side off', async () => {
  await SCENE_ACTIONS.set_heating(gladys, { fields: { device, level: 20 }, config });
  const outputs = await SCENE_ACTIONS.turn_off_heating(gladys, { fields: { device }, config });
  assert.deepEqual(outputs, { heating_on: false });
  assert.equal(cloud.state.heating.L1.currentState.type, 'off');
});

test('an unknown device fails the action', async () => {
  await assert.rejects(
    SCENE_ACTIONS.turn_off_heating(gladys, { fields: { device: 'ext:none' }, config }),
    /Unknown Eight Sleep device/,
  );
});

test('trigger data only carries keys the triggers declare', async () => {
  await (await import('../src/devices/index.js')).refreshAll(gladys, config);
  cloud.state.present.left = true;
  cloud.state.presenceEnd.L1 = 'end';
  await (await import('../src/devices/index.js')).refreshAll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [k, v] of Object.entries(data)) {
      assert.ok(declared.includes(k), `${key}.${k} is not declared`);
      assert.notEqual(typeof v, 'object');
    }
  }
});
