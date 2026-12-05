// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Declared in the
// manifest `scene_actions` and handled here by the same `key`; index.js
// registers each with `gladys.onSceneAction`.
//
// `fields` arrive RESOLVED (a `"source": "devices"` field is the device
// external_id). Throwing fails THIS action only. Never fire a scene event as a
// consequence of an action: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { HEATING_MAX, HEATING_MIN } from './eightsleep.js';
import { setSideHeating } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_heating(gladys, { fields, config }) {
    const level = Number(fields.level);
    if (!Number.isFinite(level) || level < HEATING_MIN || level > HEATING_MAX) {
      throw new Error(`Heating level must be between ${HEATING_MIN} and ${HEATING_MAX}`);
    }
    logger.info(`Scene action set_heating <- ${fields.device} at ${level}`);
    await setSideHeating(gladys, config, fields.device, { on: true, level: Math.round(level) });
    return { heating_on: true, level: Math.round(level) };
  },

  async turn_off_heating(gladys, { fields, config }) {
    logger.info(`Scene action turn_off_heating <- ${fields.device}`);
    await setSideHeating(gladys, config, fields.device, { on: false });
    return { heating_on: false };
  },
};
