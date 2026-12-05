import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_UNITS } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  BED_PRESENCE_TRIGGER,
  SLEEP_SESSION_TRIGGER,
  createPoller,
  discoverDevices,
  findSideByDevice,
  getClient,
  getSides,
  onSetValue,
  refreshAll,
  resetService,
} from '../src/devices/index.js';
import { FEATURE, sideIds } from '../src/devices/bedSide.js';
import { normalizeConfig } from '../src/config.js';
import { createClient } from '../src/eightsleep.js';
import { createFakeCloud } from './helpers.js';

const config = normalizeConfig({ email: 'me@example.com', password: 'secret' });
let gladys;
let cloud;

beforeEach(() => {
  resetService();
  gladys = createFakeGladys();
  cloud = createFakeCloud();
  getClient(config, { fetchImpl: cloud.fetchImpl });
});

test('no credentials: nothing is discovered', async () => {
  assert.deepEqual(await discoverDevices(gladys, normalizeConfig()), []);
});

test('one device per bed side, accepted by Gladys, with the columns it needs', async () => {
  const devices = await discoverDevices(gladys, config);
  assert.equal(devices.length, 2);
  await gladys.publishDiscoveredDevices(devices);
  for (const device of devices) {
    assert.ok(device.features.length >= 6);
    for (const f of device.features) {
      for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(f[column], undefined, `${f.external_id} lacks ${column}`);
      }
      assert.ok(f.min <= f.max);
    }
  }
});

test('external ids are built from the side user id, never from a label', async () => {
  const [left] = await discoverDevices(gladys, config);
  assert.equal(left.external_id, gladys.externalIds('bed-side', 'L1').device);
});

test('a read publishes presence, heating and temperatures', async () => {
  cloud.state.present.left = true;
  await discoverDevices(gladys, config);
  await refreshAll(gladys, config);
  const [side] = await getSides(config);
  const ids = sideIds(gladys, side);
  const stateOf = (key) =>
    gladys.fake.states.findLast((s) => s.device_feature_external_id === ids.feature(key))?.state;
  assert.equal(stateOf(FEATURE.PRESENCE), 1);
  assert.equal(stateOf(FEATURE.HEATING), 0);
  assert.equal(stateOf(FEATURE.LEVEL), 10);
  assert.equal(stateOf(FEATURE.BED_TEMPERATURE), 31.5);
  assert.equal(stateOf(FEATURE.ROOM_TEMPERATURE), 20.5);
  assert.equal(stateOf(FEATURE.SLEEP_SCORE), 82);
});
test('scene events fire on a change only, never on the first read', async () => {
  await discoverDevices(gladys, config);
  const poll = createPoller();
  const device = { external_id: gladys.externalIds('bed-side', 'L1').device };
  await refreshAll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'baseline read fires nothing');
  await refreshAll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'unchanged read fires nothing');

  cloud.state.present.left = true;
  await refreshAll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, BED_PRESENCE_TRIGGER);
  assert.equal(gladys.fake.sceneEvents[0].data.state, 'entered');
  assert.equal(gladys.fake.sceneEvents[0].data.device, device.external_id);

  cloud.state.presenceEnd.L1 = '2026-12-05T07:00:00Z';
  await refreshAll(gladys, config);
  const keys = gladys.fake.sceneEvents.map((e) => e.key);
  assert.deepEqual(keys, [BED_PRESENCE_TRIGGER, SLEEP_SESSION_TRIGGER]);
  assert.deepEqual(
    {
      score: gladys.fake.sceneEvents[1].data.score,
      minutes: gladys.fake.sceneEvents[1].data.duration_minutes,
    },
    { score: 82, minutes: 450 },
  );
  assert.equal(typeof poll, 'function');
});

test('the heating switch and level commands reach the cloud and are confirmed', async () => {
  await discoverDevices(gladys, config);
  const [side] = await getSides(config);
  const ids = sideIds(gladys, side);
  const device = { external_id: ids.device };

  await onSetValue(gladys, {
    device,
    feature: { external_id: ids.feature(FEATURE.LEVEL) },
    value: 40,
    config,
  });
  assert.equal(cloud.state.heating.L1.currentLevel, 40);
  assert.equal(cloud.state.heating.L1.currentState.type, 'smart');

  await onSetValue(gladys, {
    device,
    feature: { external_id: ids.feature(FEATURE.HEATING) },
    value: 0,
    config,
  });
  assert.equal(cloud.state.heating.L1.currentState.type, 'off');
  assert.equal(gladys.fake.states.at(-1).state, 0);

  await assert.rejects(
    onSetValue(gladys, {
      device,
      feature: { external_id: ids.feature(FEATURE.PRESENCE) },
      value: 1,
      config,
    }),
    /read-only/,
  );
});

test('the poller applies the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  await discoverDevices(gladys, config);
  const poll = createPoller();
  const device = { external_id: gladys.externalIds('bed-side', 'L1').device };
  assert.equal(await poll(gladys, device, config), true);
  t.mock.timers.tick(60_000);
  assert.equal(await poll(gladys, device, config), false, 'not due after one minute');
  t.mock.timers.tick(240_000);
  assert.equal(await poll(gladys, device, config), true, 'due after 300 s');
  assert.equal(await poll(gladys, { external_id: 'ext:x:y' }, config), false);
});

test('an unknown device is refused', async () => {
  await discoverDevices(gladys, config);
  assert.equal(findSideByDevice(gladys, { external_id: 'nope' }), undefined);
});

test('the client renews its token once on a 401, then gives up', async () => {
  let first = true;
  const base = createFakeCloud();
  const fetchImpl = async (url, init) => {
    if (url.endsWith('/users/me') && first) {
      first = false;
      return { ok: false, status: 401, json: async () => ({}) };
    }
    return base.fetchImpl(url, init);
  };
  const sides = await createClient({ email: 'a', password: 'b', fetchImpl }).listSides();
  assert.equal(sides.length, 2);
  assert.equal(base.state.logins, 2, 'logged in again after the 401');

  const failing = createFakeCloud({ failAuth: true });
  await assert.rejects(
    createClient({ email: 'a', password: 'b', fetchImpl: failing.fetchImpl }).listSides(),
    /HTTP 401/,
  );
});

test('temperature features are in Celsius', async () => {
  const [device] = await discoverDevices(gladys, config);
  const temps = device.features.filter((f) => f.name.includes('temperature'));
  assert.equal(temps.length, 2);
  for (const f of temps) assert.equal(f.unit, DEVICE_FEATURE_UNITS.CELSIUS);
});
