# Eight Sleep

Eight Sleep Matratzen: Bettpräsenz, Heizung, Temperatur und Schlaf

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Eight Sleep** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Eight Sleep hat keine lokale API: Die Integration nutzt die **Cloud** von Eight Sleep (die der Mobil-App).

1. Öffnen Sie den Tab **Konfiguration** und geben Sie **E-Mail** und **Passwort** Ihres Eight-Sleep-Kontos ein.
2. Optional: Ändern Sie das **Aktualisierungsintervall** (60 bis 3600 Sekunden, Standard 300).
3. Speichern Sie und prüfen Sie das Konto mit **Verbindung testen**.
4. Fügen Sie im Tab **Erkennung** die gefundenen Geräte hinzu.

## Geräte

Für jede Bettseite (links, rechts) wird ein Gerät angelegt:

- **Bettpräsenz** (nur lesbar);
- **Heizung** (Ein/Aus) und **Heizstufe** (-100 kühl bis 100 heiß), steuerbar;
- **Betttemperatur** und **Raumtemperatur** (°C);
- **Schlafbewertung** (0 bis 100).

## Szenen und Dashboards

**Auslöser**

- _Bettpräsenz geändert_: Jemand ist ins Bett gegangen oder aufgestanden (Filter nach Seite und Änderung). Variablen: `state`, `side`.
- _Schlafsitzung beendet_: Variablen `score`, `duration_minutes`, `side`.

Die erste Messung nach dem Start löst nichts aus: nur echte Änderungen.

**Aktionen**

- _Bettheizung einstellen_: schaltet eine Seite auf eine Stufe von -100 bis 100 ein.
- _Bettheizung ausschalten_.

**Widget** _Bettstatus_: Anwesenheit und Heizstufe jeder Seite, mit einer Taste zum Ausschalten jeder Seite.

## Hinweise

Die API der Eight-Sleep-Cloud ist inoffiziell und kann sich ohne Vorankündigung ändern. Das Passwort wird von Gladys gespeichert und nie in die Logs geschrieben.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-eight-sleep/issues).
