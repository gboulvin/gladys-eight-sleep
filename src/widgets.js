// -----------------------------------------------------------------------------
// Dashboard widget: the state of the bed. Each entry of WIDGETS is keyed by the
// manifest widget `key`; index.js registers it with onWidgetGet/onWidgetAction.
// Contents are declarative (no HTML): see `validateWidgetContent` in the tests.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { hasCredentials } from './config.js';
import { FEATURE, sideIds } from './devices/bedSide.js';
import { getSides, setSideHeating } from './devices/index.js';

const logger = createLogger({ name: 'widgets' });

export const BED_STATUS_WIDGET = 'bed_status';
// An action key is unique within a content: one per side.
const TURN_OFF_PREFIX = 'heat_off_';

const SIDE_LABELS = {
  left: { en: 'Left', fr: 'Gauche', de: 'Links', es: 'Izquierda' },
  right: { en: 'Right', fr: 'Droite', de: 'Rechts', es: 'Derecha' },
};

const text = (value) => ({ en: value.en, fr: value.fr, de: value.de, es: value.es });
const prefixed = (side, word) => {
  const label = SIDE_LABELS[side];
  return {
    en: `${label.en}: ${word.en}`,
    fr: `${label.fr} : ${word.fr}`,
    de: `${label.de}: ${word.de}`,
    es: `${label.es}: ${word.es}`,
  };
};

export const WIDGETS = {
  [BED_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${BED_STATUS_WIDGET}`);
      let sides = [];
      if (hasCredentials(config)) {
        try {
          sides = await getSides(config);
        } catch (err) {
          logger.warn(`Widget: sides unavailable: ${err.message}`);
        }
      }
      if (sides.length === 0) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: text({
                en: 'Eight Sleep is not connected: check the configuration.',
                fr: "Eight Sleep n'est pas connecté : vérifiez la configuration.",
                de: 'Eight Sleep ist nicht verbunden: Konfiguration prüfen.',
                es: 'Eight Sleep no está conectado: revise la configuración.',
              }),
            },
          ],
        };
      }
      // Live tiles follow the published states; at most 3 components per side
      // keeps a two-side bed within the 8-component budget of a widget.
      return {
        ttl_seconds: 300,
        components: sides.flatMap((side) => {
          const ids = sideIds(gladys, side);
          return [
            {
              type: 'value',
              label: prefixed(side.side, {
                en: 'Presence',
                fr: 'Présence',
                de: 'Anwesenheit',
                es: 'Presencia',
              }),
              icon: 'user',
              device_feature: ids.feature(FEATURE.PRESENCE),
            },
            {
              type: 'value',
              label: prefixed(side.side, {
                en: 'Heating',
                fr: 'Chauffe',
                de: 'Heizung',
                es: 'Calefacción',
              }),
              icon: 'thermometer',
              device_feature: ids.feature(FEATURE.LEVEL),
            },
            {
              type: 'button',
              label: prefixed(side.side, {
                en: 'Heat off',
                fr: 'Chauffe off',
                de: 'Heizung aus',
                es: 'Apagar',
              }),
              icon: 'power',
              style: 'secondary',
              // Params are declared here and sent back as-is.
              action: { key: `${TURN_OFF_PREFIX}${side.side}`, params: { device: ids.device } },
            },
          ];
        }),
      };
    },

    async action(gladys, { actionKey, params, config }) {
      logger.info(`onWidgetAction <- ${BED_STATUS_WIDGET}.${actionKey}`);
      if (actionKey.startsWith(TURN_OFF_PREFIX) && params?.device) {
        await setSideHeating(gladys, config, params.device, { on: false });
        return {
          en: 'Heating turned off.',
          fr: 'Chauffe coupée.',
          de: 'Heizung ausgeschaltet.',
          es: 'Calefacción apagada.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
