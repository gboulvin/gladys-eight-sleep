// Fake Eight Sleep cloud: routes a `fetch` to canned answers, no network.
export function createFakeCloud(overrides = {}) {
  const state = {
    present: { left: false, right: false },
    heating: {
      L1: { currentLevel: 10, currentState: { type: 'off' } },
      R1: { currentLevel: 0, currentState: { type: 'off' } },
    },
    presenceEnd: { L1: null, R1: null },
    calls: [],
    logins: 0,
    failAuth: false,
    ...overrides,
  };
  const json = (body, status = 200) =>
    Promise.resolve({ ok: status < 400, status, json: async () => body });

  async function fetchImpl(url, { method = 'GET', body } = {}) {
    const parsed = body ? JSON.parse(body) : undefined;
    state.calls.push({ url, method, body: parsed });
    if (url.includes('auth-api')) {
      state.logins += 1;
      if (state.failAuth) return json({}, 401);
      return json({ access_token: `token-${state.logins}`, expires_in: 3600 });
    }
    if (url.endsWith('/users/me')) return json({ user: { devices: ['BED1'] } });
    if (url.endsWith('/devices/BED1')) {
      return json({
        result: {
          leftUserId: 'L1',
          rightUserId: 'R1',
          leftPresence: state.present.left,
          rightPresence: state.present.right,
        },
      });
    }
    const user = /users\/(\w+)\/(temperature|trends)/.exec(url);
    if (user && user[2] === 'temperature') {
      if (method === 'PUT') {
        const h = state.heating[user[1]];
        if (parsed.currentLevel !== undefined) h.currentLevel = parsed.currentLevel;
        if (parsed.currentState) h.currentState = parsed.currentState;
        return json({});
      }
      return json(state.heating[user[1]]);
    }
    if (user && user[2] === 'trends') {
      const end = state.presenceEnd[user[1]];
      return json({
        days: [
          {
            score: 82,
            sessions: [
              {
                score: 82,
                sleepDuration: 27_000,
                presenceEnd: end,
                timeseries: {
                  tempBedC: [
                    ['t1', 30],
                    ['t2', 31.5],
                  ],
                  tempRoomC: [['t1', 20.5]],
                },
              },
            ],
          },
        ],
      });
    }
    return json({}, 404);
  }
  return { state, fetchImpl };
}
