# Eight Sleep

Matelas Eight Sleep : présence au lit, chauffe, température et sommeil

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Eight Sleep** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Eight Sleep n'a pas d'API locale : l'intégration passe par le **cloud** Eight Sleep (celui de l'application mobile).

1. Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte Eight Sleep.
2. Facultatif : changez l'**intervalle de rafraîchissement** (60 à 3600 secondes, 300 par défaut).
3. Enregistrez, puis utilisez **Tester la connexion** pour vérifier le compte.
4. Dans l'onglet **Découverte**, ajoutez les appareils trouvés.

## Appareils

Un appareil est créé pour chaque côté du lit (gauche, droit) :

- **Présence au lit** (lecture seule) ;
- **Chauffe** (marche/arrêt) et **Niveau de chauffe** (-100 froid à 100 chaud), pilotables ;
- **Température du lit** et **Température de la pièce** (°C) ;
- **Score de sommeil** (0 à 100).

## Scènes et tableaux de bord

**Déclencheurs**

- _Présence au lit modifiée_ : quelqu'un s'est couché ou levé (filtre par côté et par changement). Variables : `state`, `side`.
- _Nuit de sommeil terminée_ : variables `score`, `duration_minutes`, `side`.

La première lecture après un démarrage ne déclenche rien : seuls les vrais changements le font.

**Actions**

- _Régler la chauffe du lit_ : allume un côté à un niveau de -100 à 100.
- _Couper la chauffe du lit_.

**Widget** _État du lit_ : présence et niveau de chauffe de chaque côté, avec un bouton pour couper chaque côté.

## Remarques

L'API du cloud Eight Sleep n'est pas officielle et peut changer sans préavis. Le mot de passe est conservé par Gladys et jamais écrit dans les logs.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-eight-sleep/issues).
