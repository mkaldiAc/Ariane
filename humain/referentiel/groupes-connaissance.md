# ARIANE — Groupes et couverture de la connaissance

## Objet et séparation des responsabilités

Le catalogue de captation reste `ia/referentiel/attributs/index.yaml` et ses cinq fichiers (278 attributs). Le référentiel d'interprétation distinct est [groupes-connaissance.yaml](../../ia/referentiel/groupes-connaissance.yaml). Il contient 159 groupes, 11 domaines et une affectation unique par attribut. Le format est du JSON valide en YAML 1.2, pour une copie embarquée exacte et un contrôle sans dépendance de parsing supplémentaire. Le manifeste le déclare comme ressource analytique, non obligatoire pour la captation. Le protocole 1.5.0, les identifiants, types, unités, CAPTURE et CURRENT restent inchangés.

## Indicateurs et unités statistiques

1. Mobilisation du référentiel : identifiants canoniques distincts observés / 278 (indicateur historique, non assimilé à la complétude).
2. Couverture de la connaissance : (DOCUMENTE + ABSENCE_ETABLIE) / (DOCUMENTE + ABSENCE_ETABLIE + PARTIEL + INCONNU + CONTRADICTOIRE). L'unité est le couple (groupe, objet actif), compté une seule fois. Un dénominateur nul donne un taux indisponible. Le taux est un indicateur conservateur de description documentaire au sein du périmètre actuel, pas une mesure de la connaissance exhaustive de la réalité ni une validation métier.

Diagnostics : groupes abordés / groupes représentés dans le périmètre ; questions abordées (états documenté, absence établie, partiel ou divergent) / périmètre ; score hors repérage documentaire pour visualiser le poids de la traçabilité. Les groupes abordés ne sont pas un score de complétude. Un groupe peut comporter plusieurs objets ; le poids des types nombreux est plus important. Le tableau par domaine et les filtres par type/objet rendent cette pondération visible.

## États

| État | Définition |
|---|---|
| DOCUMENTE | Toutes les dimensions du groupe rattachables au type de l'objet disposent d'une valeur exploitable. Cela ne garantit pas l'exhaustivité d'un inventaire multivalué. |
| PARTIEL | Une partie des dimensions est documentée ; le reste reste inconnu, sans présomption d'applicabilité. |
| INCONNU | Aucun constat recevable répondant au groupe. |
| ABSENCE_ETABLIE | Une valeur négative ou un compte nul explicite établit l'absence pour la question considérée ; les détails directement dépendants ne sont pas requis. |
| HORS_PERIMETRE_DEMONTRE | Une règle de périmètre explicite et une preuve documentaire reconnue écartent la question de l'indicateur. |
| CONTRADICTOIRE | Valeurs booléennes ou numériques divergentes dans des unités comparables, ou preuve d'absence avec détail positif. Ce sont des divergences à examiner ; leur origine peut être une évolution réelle. Aucun arbitrage automatique. |

## Règles opérationnelles de cette première version

- Départ : objets de la structure validée CURRENT, et observations recevables dont le type est autorisé, rattachées au même programme et sourcées. Données en attente, valeurs nulles, vides ou marqueurs d'inconnu exclus. Zéro et faux sont conservés.
- Simple : une valeur documente la question. Complémentaire : toutes les dimensions renseignées pour l'état DOCUMENTE. Conditionnel : seules les preuves d'absence explicitement configurées permettent de ne pas exiger les détails dépendants. Les variantes coexistantes ne s'excluent pas.
- Périmètre bain/douche : une désignation explicite reconnue comme pièce non sanitaire, sans observation sanitaire directe contraire, écarte la question du périmètre ciblé. Une désignation inconnue ou non reconnue reste dans le périmètre ; une observation directe prime. Cette exclusion ne prétend pas prouver l'absence physique de tout équipement. Les WC, gaz et autres équipements n'utilisent pas d'exclusion supplémentaire à ce stade.
- Pas de propagation d'un constat entre objets, bâtiments ou niveaux. Un chauffage individuel ne prouve pas l'absence de chauffage collectif ; l'absence d'un local technique de la STR ne prouve pas l'absence réelle de l'installation.
- Pas de résolution de divergences textuelles génériques (les variantes et désignations peuvent coexister). Les divergences scalaires sont signalées sans sélection d'une valeur métier. Les observations et sources restent consultables.
- Aucun score ni statut ne fait l'objet d'une écriture : c'est une projection de restitution. Une nouvelle captation ou STR est prise en compte lors de la relecture.

## Maintenance et contrôle

Le catalogue source et sa copie embarquée doivent rester identiques ; le script `check:referentiel` vérifie la partition exhaustive, le périmètre, les conditions, les empreintes Git et les ressources existantes. `check:knowledge` vérifie les cas synthétiques. `npm run verify` inclut les contrôles et la compilation. Tout changement de groupe, de règle ou de pondération est un arbitrage analytique à documenter, non une évolution implicite des règles de captation.
