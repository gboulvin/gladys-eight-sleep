// -----------------------------------------------------------------------------
// Entry point of the Eight Sleep integration: SDK wiring only. The handlers are
// registered BEFORE connect(); the logic lives in src/.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { hasCredentials, normalizeConfig } from './src/config.js';
import { createClient } from './src/eightsleep.js';
import {
  createPoller,
  discoverDevices,
  onSetValue,
  refreshAll,
  resetService,
} from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const NOT_CONFIGURED = {
  en: 'Enter your Eight Sleep email and password in the configuration.',
  fr: "Saisissez l'e-mail et le mot de passe Eight Sleep dans la configuration.",
  de: 'Geben Sie E-Mail und Passwort von Eight Sleep in der Konfiguration ein.',
  es: 'Introduzca el correo y la contraseña de Eight Sleep en la configuración.',
};

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(await discoverDevices(gladys, config));
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await onSetValue(gladys, { device, feature, value, config });
});

// Gladys polls once a minute; the poller applies the user's interval.
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (!(await pollDevice(gladys, device, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// Configuration button: log in with the typed credentials, without saving.
gladys.onAction('test_connection', async () => {
  if (!hasCredentials(config)) return NOT_CONFIGURED;
  const sides = await createClient(config).listSides();
  const n = sides.length;
  return {
    en: `Connected: ${n} bed side(s) found.`,
    fr: `Connecté : ${n} côté(s) de lit trouvé(s).`,
    de: `Verbunden: ${n} Bettseite(n) gefunden.`,
    es: `Conectado: ${n} lado(s) de cama encontrado(s).`,
  };
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

// Publish the devices, read them once (the baseline the scene events compare
// against) and report the application-level status.
async function start() {
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, NOT_CONFIGURED);
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await discoverDevices(gladys, config));
    await refreshAll(gladys, config);
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Eight Sleep initialization failed', err.message);
    await gladys
      .setConnectionStatus(false, {
        en: 'Cannot reach Eight Sleep: check the credentials and the logs.',
        fr: 'Eight Sleep est injoignable : vérifiez les identifiants et les logs.',
        de: 'Eight Sleep nicht erreichbar: Zugangsdaten und Logs prüfen.',
        es: 'No se puede acceder a Eight Sleep: revise credenciales y registros.',
      })
      .catch(() => {});
  }
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  resetService();
  await start();
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await start();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Eight Sleep integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
