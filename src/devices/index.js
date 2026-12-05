// -----------------------------------------------------------------------------
// Device registry and shared state of the Eight Sleep account.
//
// One cloud client is shared by every device: a poll tick reads each side once,
// and the scene actions and the widget go through the same functions as the
// device commands (`setSideHeating`).
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES, createLogger } from '@gladysassistant/integration-sdk';
import { createClient } from '../eightsleep.js';
import { hasCredentials } from '../config.js';
import { FEATURE, buildSideDevice, publishSnapshot, sideIds } from './bedSide.js';

const logger = createLogger({ name: 'devices' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field. Keys
// are forever: scenes store them.
export const BED_PRESENCE_TRIGGER = 'bed_presence_changed';
export const SLEEP_SESSION_TRIGGER = 'sleep_session_completed';
export const SCENE_TRIGGER_KEYS = [BED_PRESENCE_TRIGGER, SLEEP_SESSION_TRIGGER];

// Account state, shared by the devices.
let service = { credentials: null, client: null, sides: [] };
// Last snapshot per side user id: what the scene events are compared against.
const previous = new Map();

export function resetService() {
  service = { credentials: null, client: null, sides: [] };
  previous.clear();
}

/** The client of the configured account (re-created when the credentials change). */
export function getClient(config, { fetchImpl } = {}) {
  if (!hasCredentials(config)) {
    throw new Error('Eight Sleep email and password are not configured');
  }
  const credentials = `${config.email}\n${config.password}`;
  if (service.credentials !== credentials || fetchImpl) {
    service = {
      credentials,
      client: createClient({ email: config.email, password: config.password, fetchImpl }),
      sides: [],
    };
    previous.clear();
  }
  return service.client;
}

/** The sides of the bed, listed from the cloud once then remembered. */
export async function getSides(config) {
  const client = getClient(config);
  if (service.sides.length === 0) {
    service.sides = await client.listSides();
  }
  return service.sides;
}

export function knownSides() {
  return service.sides;
}

/** Discovery payload: one device per side of the bed. */
export async function discoverDevices(gladys, config) {
  if (!hasCredentials(config)) return [];
  service.sides = [];
  const sides = await getSides(config);
  return sides.map((side) => buildSideDevice(gladys, side));
}

export function findSideByDevice(gladys, device) {
  return service.sides.find((side) => sideIds(gladys, side).device === device.external_id);
}

async function resolveSide(gladys, config, externalId) {
  await getSides(config);
  const side = findSideByDevice(gladys, { external_id: externalId });
  if (!side) throw new Error(`Unknown Eight Sleep device: ${externalId}`);
  return side;
}

// Scene events are fired on a CHANGE only: the first read of a side, and a
// repeated read, fire nothing (the core admits 300 events a minute).
async function fireEvents(gladys, side, snapshot) {
  const before = previous.get(side.userId);
  previous.set(side.userId, snapshot);
  if (!before) return;
  const device = sideIds(gladys, side).device;
  if (before.present !== snapshot.present) {
    await gladys.publishSceneEvent(BED_PRESENCE_TRIGGER, {
      device,
      state: snapshot.present ? 'entered' : 'left',
      side: side.side,
    });
  }
  const session = snapshot.lastSession;
  if (session && session.id !== before.lastSession?.id) {
    const data = { device, side: side.side };
    if (session.score !== null) data.score = session.score;
    if (session.durationMinutes !== null) data.duration_minutes = session.durationMinutes;
    await gladys.publishSceneEvent(SLEEP_SESSION_TRIGGER, data);
  }
}

/** Read one side from the cloud, publish its states and fire the scene events. */
export async function refreshSide(gladys, config, side) {
  const snapshot = await getClient(config).readSide(side);
  await publishSnapshot(gladys, side, snapshot);
  await fireEvents(gladys, side, snapshot);
  return snapshot;
}

/**
 * Turn the heating of a device on (optionally at `level`) or off, then publish
 * the confirmed state. Shared by the device command, the scene actions and the
 * widget buttons.
 */
export async function setSideHeating(gladys, config, externalId, { on, level }) {
  const side = await resolveSide(gladys, config, externalId);
  await getClient(config).setHeating(side.userId, { on, level });
  const ids = sideIds(gladys, side);
  await gladys.publishState(ids.feature(FEATURE.HEATING), on ? 1 : 0);
  if (on && level !== undefined) {
    await gladys.publishState(ids.feature(FEATURE.LEVEL), level);
  }
  return side;
}

/** `onSetValue`: the heating switch and the heating level. */
export async function onSetValue(gladys, { device, feature, value, config }) {
  const ids = sideIds(gladys, await resolveSide(gladys, config, device.external_id));
  if (feature.external_id === ids.feature(FEATURE.HEATING)) {
    await setSideHeating(gladys, config, device.external_id, { on: value === 1 });
  } else if (feature.external_id === ids.feature(FEATURE.LEVEL)) {
    await setSideHeating(gladys, config, device.external_id, { on: true, level: value });
  } else {
    throw new Error(`${feature.external_id} is read-only`);
  }
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher at the refresh interval the user chose
 * (`poll_frequency`, in seconds). Gladys polls once a minute at most: slower
 * intervals are applied by skipping polls. Resolves `true` when the side was
 * read, `false` when skipped. A failed read is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    if (!hasCredentials(config)) return false;
    await getSides(config);
    const side = findSideByDevice(gladys, device);
    if (!side) return false;
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await refreshSide(gladys, config, side);
    lastReads.set(device.external_id, now);
    return true;
  };
}

/** Read every side now (after a connection or a config change). */
export async function refreshAll(gladys, config) {
  if (!hasCredentials(config)) return;
  for (const side of await getSides(config)) {
    try {
      await refreshSide(gladys, config, side);
    } catch (err) {
      logger.warn(`Read of the ${side.side} side failed: ${err.message}`);
    }
  }
}
