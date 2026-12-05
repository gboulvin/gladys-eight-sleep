// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the
// received object, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of the cloud. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

export const MIN_POLL_SECONDS = 60;
export const MAX_POLL_SECONDS = 3600;

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const poll = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: typeof raw.email === 'string' ? raw.email.trim() : '',
    password: typeof raw.password === 'string' ? raw.password : '',
    // Config may arrive as strings from a form: clamp to the manifest range.
    poll_frequency: Number.isFinite(poll)
      ? Math.min(MAX_POLL_SECONDS, Math.max(MIN_POLL_SECONDS, poll))
      : DEFAULT_CONFIG.poll_frequency,
  };
}

export function hasCredentials(config) {
  return Boolean(config.email && config.password);
}
