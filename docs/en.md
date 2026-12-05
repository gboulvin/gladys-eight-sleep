# Eight Sleep

Eight Sleep smart mattresses: bed presence, temperature, sleep

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Eight Sleep** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Eight Sleep has no local API: the integration talks to the Eight Sleep **cloud** (the one of the mobile app).

1. Open the **Configuration** tab and enter the **email** and **password** of your Eight Sleep account.
2. Optional: change the **refresh interval** (60 to 3600 seconds, 300 by default).
3. Save, then use **Test the connection** to check the account.
4. In the **Discovery** tab, add the devices found.

## Devices

One device is created for each side of the bed (left, right):

- **Bed presence** (read-only);
- **Heating** (on/off) and **Heating level** (-100 cool to 100 hot), both controllable;
- **Bed temperature** and **Room temperature** (°C);
- **Sleep score** (0 to 100).

## Scenes and dashboards

**Triggers**

- _Bed presence changed_: someone got into or out of bed (filter by side and by change). Variables: `state`, `side`.
- _Sleep session completed_: variables `score`, `duration_minutes`, `side`.

The first read after a start fires nothing: only real changes do.

**Actions**

- _Set the bed heating_: turns a side on at a level from -100 to 100.
- _Turn off the bed heating_.

**Widget** _Bed status_: presence and heating level of each side, with a button to turn each side off.

## Notes

The Eight Sleep cloud API is unofficial and may change without notice. The password is stored by Gladys and never written to the logs.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-eight-sleep/issues).
