// -----------------------------------------------------------------------------
// Device type: BED SIDE. An Eight Sleep bed has up to two sides (left, right),
// each with its own sleeper, heating and sensors: one Gladys device per side.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { HEATING_MAX, HEATING_MIN } from '../eightsleep.js';

export const DEVICE_TYPE = 'bed-side';

export const FEATURE = {
  PRESENCE: 'presence',
  HEATING: 'heating',
  LEVEL: 'heating-level',
  BED_TEMPERATURE: 'bed-temperature',
  ROOM_TEMPERATURE: 'room-temperature',
  SLEEP_SCORE: 'sleep-score',
};

const SIDE_NAMES = { left: 'Left side', right: 'Right side' };

/** The external ids of a side: `platformId` is the user id Eight Sleep gives it. */
export function sideIds(gladys, side) {
  return gladys.externalIds(DEVICE_TYPE, side.userId);
}

// Every feature carries name, min, max, read_only and has_feedback: Gladys
// stores them NOT NULL.
export function buildSideDevice(gladys, side) {
  const ids = sideIds(gladys, side);
  return {
    name: `Eight Sleep - ${SIDE_NAMES[side.side] ?? side.side}`,
    external_id: ids.device,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Bed presence',
        external_id: ids.feature(FEATURE.PRESENCE),
        category: DEVICE_FEATURE_CATEGORIES.PRESENCE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Heating',
        external_id: ids.feature(FEATURE.HEATING),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Heating level',
        external_id: ids.feature(FEATURE.LEVEL),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.DIMMER,
        min: HEATING_MIN,
        max: HEATING_MAX,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Bed temperature',
        external_id: ids.feature(FEATURE.BED_TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: -20,
        max: 60,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Room temperature',
        external_id: ids.feature(FEATURE.ROOM_TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: -20,
        max: 60,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Sleep score',
        external_id: ids.feature(FEATURE.SLEEP_SCORE),
        category: DEVICE_FEATURE_CATEGORIES.SIGNAL,
        type: DEVICE_FEATURE_TYPES.SIGNAL.QUALITY,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/** Publish the states of a snapshot; unknown (null) values are skipped. */
export async function publishSnapshot(gladys, side, snapshot) {
  const ids = sideIds(gladys, side);
  const states = [
    [FEATURE.PRESENCE, snapshot.present ? 1 : 0],
    [FEATURE.HEATING, snapshot.heatingOn ? 1 : 0],
    [FEATURE.LEVEL, snapshot.heatingLevel],
    [FEATURE.BED_TEMPERATURE, snapshot.bedTemperature],
    [FEATURE.ROOM_TEMPERATURE, snapshot.roomTemperature],
    [FEATURE.SLEEP_SCORE, snapshot.sleepScore],
  ];
  for (const [key, value] of states) {
    if (value !== null && value !== undefined) {
      await gladys.publishState(ids.feature(key), value);
    }
  }
}
