import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { discoverDevices, getClient, resetService } from '../src/devices/index.js';
import { BED_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeCloud } from './helpers.js';

const config = normalizeConfig({ email: 'me@example.com', password: 'secret' });
const widget = WIDGETS[BED_STATUS_WIDGET];
let gladys;
let cloud;

const getContent = (cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

beforeEach(() => {
  resetService();
  gladys = createFakeGladys();
  cloud = createFakeCloud();
  getClient(config, { fetchImpl: cloud.fetchImpl });
});

test('the content is valid and its live tiles reference published features', async () => {
  const devices = await discoverDevices(gladys, config);
  const content = await getContent();
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(devices.flatMap((d) => d.features.map((f) => f.external_id)));
  const tiles = content.components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 4);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
});

test('without credentials the widget says it is not connected', async () => {
  const content = await getContent(normalizeConfig());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the heat-off button turns the side off and answers a short toast', async () => {
  await discoverDevices(gladys, config);
  const button = (await getContent()).components.find((c) => c.type === 'button');
  cloud.state.heating.L1.currentState = { type: 'smart' };
  const message = await widget.action(gladys, {
    actionKey: button.action.key,
    params: button.action.params,
    settings: {},
    config,
  });
  assert.ok(message.en.length <= 200);
  assert.equal(cloud.state.heating.L1.currentState.type, 'off');
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
