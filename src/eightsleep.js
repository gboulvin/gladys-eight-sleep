// -----------------------------------------------------------------------------
// Eight Sleep cloud client.
//
// Eight Sleep has no local API: everything goes through the vendor cloud, the
// same one its mobile app uses (this is the API the Home Assistant integration
// relies on, through pyEight). It is NOT an official, documented API: the
// field names below follow pyEight and must be checked against a real account.
//
// Never log the password or the tokens.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'eightsleep' });

const AUTH_URL = 'https://auth-api.8slp.net/v1/tokens';
const CLIENT_URL = 'https://client-api.8slp.net/v1';
// Public identifiers of the Eight Sleep mobile app (also shipped in pyEight):
// they identify the app, not the user.
const APP_CLIENT_ID = '0894c7f33bb94800a03f1f4df13a4f38';
const APP_CLIENT_SECRET = 'f0954a3ed5763ba3d06834c73731a32f15f168f47d4f164751275def86db0c76';

const REQUEST_TIMEOUT_MS = 10_000;
// Renew the token a little before it expires.
const TOKEN_MARGIN_MS = 60_000;

export const SIDES = ['left', 'right'];
export const HEATING_MIN = -100;
export const HEATING_MAX = 100;

export class EightSleepError extends Error {}

const clampLevel = (level) => Math.min(HEATING_MAX, Math.max(HEATING_MIN, Math.round(level)));

// Last value of an Eight Sleep timeseries: a list of [timestamp, value].
function lastPoint(series) {
  if (!Array.isArray(series) || series.length === 0) return null;
  const value = series.at(-1)?.[1];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Create a client. `fetchImpl` is injectable so the tests never touch the
 * network.
 */
export function createClient({ email, password, fetchImpl = globalThis.fetch }) {
  let token = null;
  let tokenExpiresAt = 0;

  async function request(
    url,
    { method = 'GET', headers = {}, body, auth = true } = {},
    retry = true,
  ) {
    const finalHeaders = { 'content-type': 'application/json', ...headers };
    if (auth) {
      await ensureToken();
      finalHeaders.authorization = `Bearer ${token}`;
    }
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: finalHeaders,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new EightSleepError(`Eight Sleep unreachable: ${err.message}`);
    }
    if (response.status === 401 && auth && retry) {
      // Expired or revoked token: log in again, once.
      token = null;
      return request(url, { method, headers, body, auth }, false);
    }
    if (!response.ok) {
      throw new EightSleepError(`Eight Sleep answered HTTP ${response.status}`);
    }
    return response.json();
  }

  async function ensureToken() {
    if (token && Date.now() < tokenExpiresAt - TOKEN_MARGIN_MS) return;
    logger.debug('Logging in to Eight Sleep');
    const data = await request(
      AUTH_URL,
      {
        method: 'POST',
        auth: false,
        body: {
          client_id: APP_CLIENT_ID,
          client_secret: APP_CLIENT_SECRET,
          grant_type: 'password',
          username: email,
          password,
        },
      },
      false,
    );
    if (!data?.access_token) {
      throw new EightSleepError('Eight Sleep login failed: no token returned');
    }
    token = data.access_token;
    tokenExpiresAt = Date.now() + Number(data.expires_in ?? 3600) * 1000;
  }

  /** Check the credentials: resolves the list of the account's sides. */
  async function listSides() {
    const me = await request(`${CLIENT_URL}/users/me`);
    const deviceId = me?.user?.devices?.[0];
    if (!deviceId) throw new EightSleepError('No Eight Sleep bed found on this account');
    const { result } = await request(`${CLIENT_URL}/devices/${deviceId}`);
    const sides = [];
    for (const side of SIDES) {
      const id = result?.[`${side}UserId`];
      if (id) sides.push({ side, userId: id, deviceId });
    }
    return sides;
  }

  /** Full snapshot of one side of the bed. */
  async function readSide({ side, userId: sideUserId, deviceId }) {
    const [device, temperature, trends] = await Promise.all([
      request(`${CLIENT_URL}/devices/${deviceId}`),
      request(`${CLIENT_URL}/users/${sideUserId}/temperature`),
      request(
        `${CLIENT_URL}/users/${sideUserId}/trends?tz=UTC&from=${dayOffset(-1)}&to=${dayOffset(0)}&include-main=false&include-all-sessions=true`,
      ).catch((err) => {
        // Sleep data is secondary: keep the rest alive if the trends fail.
        logger.warn(`Trends unavailable for ${side}: ${err.message}`);
        return null;
      }),
    ]);
    const days = trends?.days ?? [];
    const day = days.at(-1);
    const session = days.flatMap((d) => d.sessions ?? []).at(-1);
    const type = temperature?.currentState?.type;
    return {
      side,
      userId: sideUserId,
      present: Boolean(device?.result?.[`${side}Presence`]),
      heatingOn: typeof type === 'string' ? type !== 'off' : false,
      heatingLevel:
        typeof temperature?.currentLevel === 'number' ? clampLevel(temperature.currentLevel) : 0,
      bedTemperature: lastPoint(session?.timeseries?.tempBedC),
      roomTemperature: lastPoint(session?.timeseries?.tempRoomC),
      sleepScore: typeof day?.score === 'number' ? day.score : null,
      // A session is over once its presence end is known.
      lastSession: session?.presenceEnd
        ? {
            id: String(session.presenceEnd),
            score: typeof session.score === 'number' ? session.score : null,
            durationMinutes:
              typeof session.sleepDuration === 'number'
                ? Math.round(session.sleepDuration / 60)
                : null,
          }
        : null,
    };
  }

  /** Turn the heating of a side on (optionally at `level`) or off. */
  async function setHeating(sideUserId, { on, level }) {
    const url = `${CLIENT_URL}/users/${sideUserId}/temperature`;
    if (on && level !== undefined) {
      await request(url, { method: 'PUT', body: { currentLevel: clampLevel(level) } });
    }
    await request(url, { method: 'PUT', body: { currentState: { type: on ? 'smart' : 'off' } } });
  }

  return { listSides, readSide, setHeating };
}

function dayOffset(days) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}
