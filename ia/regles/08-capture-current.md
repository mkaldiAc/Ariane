# ARIANE — CAPTURE, CURRENT et promotion des données

Version : 1.5.0

## 1. Principe général

ARIANE distingue strictement :

- **CAPTURE** : résultat immuable d'une itération documentaire ;
- **CURRENT** : projection consolidée courante du programme ;
- **STR-xxx** : version validée de la structure patrimoniale.

Une CAPTURE conserve ce qui a été constaté à l'instant de l'analyse. CURRENT représente ce qui est actuellement consolidable et exploitable.

## 2. Immutabilité des CAPTURE

Après émission et stockage, une CAPTURE n'est jamais réécrite par une captation ultérieure ni par `VALIDER_STRUCTURE`.

Une correction, un rejet ou une validation ultérieure ne modifie pas le constat historique.

## 3. OBJECT / STRUCTURE

Dans une CAPTURE initiale, les objets constituent `STRUCTURE_PROPOSEE`.

Dans une captation incrémentale :
- les objets validés sont seulement référencés ;
- un objet absent peut être conservé comme `CANDIDAT_STRUCTURE` ;
- ce candidat n'appartient pas à la structure validée.

Dans CURRENT, seuls les objets appartenant à la dernière structure validée `STR-xxx` sont présents comme structure de référence.

## 4. OBSERVATIONS

Dans une CAPTURE, toutes les observations démontrables sont conservées.

Une observation sur un objet validé porte `RATTACHE_STRUCTURE_VALIDEE`.

Une observation sur un objet candidat porte `EN_ATTENTE_RATTACHEMENT_STRUCTUREL` et reste hors CURRENT tant que l'objet n'est pas validé.

Après acceptation du candidat via `VALIDER_STRUCTURE`, l'observation devient éligible à CURRENT sans être recaptée ni réinterprétée.

Plusieurs observations contradictoires peuvent coexister dans CURRENT. La valeur métier de référence est décidée hors IA.

## 5. SOURCES

Chaque CAPTURE contient uniquement les sources analysées pendant l'itération.

CURRENT peut maintenir un catalogue cumulé des sources analysées.

Une source n'est jamais bloquée parce qu'elle a permis de détecter un objet candidat : elle reste un fait documentaire traçable.

## 6. RELATIONS

Une relation entre objets déjà validés peut être consolidée dans CURRENT.

Une relation impliquant au moins un objet candidat porte `EN_ATTENTE_RATTACHEMENT_STRUCTUREL` et reste dans la CAPTURE.

Elle ne devient éligible à CURRENT que lorsque tous les objets patrimoniaux nécessaires à son interprétation appartiennent à la structure validée.

## 7. ANOMALIES

Dans une CAPTURE, une anomalie est immuable.

CURRENT représente le suivi opérationnel des anomalies :
- `OUVERTE` tant que le problème n'est pas arbitré ;
- `RESOLUE` lorsqu'une évolution validée le résout ;
- `REJETEE` lorsqu'une proposition d'évolution est explicitement refusée.

La modification du statut dans CURRENT ne modifie jamais l'anomalie historique de la CAPTURE.

## 8. Promotion après validation de structure

`VALIDER_STRUCTURE` est la seule opération IA autorisée à promouvoir des données en attente de rattachement structurel.

Pour chaque candidat explicitement approuvé par l'humain :

1. créer la nouvelle `STR-xxx` à partir de la structure source ;
2. ajouter l'objet candidat sans modifier les objets non concernés ;
3. rechercher ses observations et relations en attente dans les CAPTURE ;
4. les rendre éligibles à CURRENT en conservant leurs identifiants et leur provenance ;
5. mettre à jour dans CURRENT le statut des anomalies structurelles résolues.

Cette promotion est déterministe. Elle ne constitue pas une nouvelle captation.

## 9. Refus d'un candidat

Si l'humain refuse l'intégration d'un candidat :
- aucune nouvelle structure n'est créée pour ce candidat ;
- ses observations et relations restent dans leur CAPTURE ;
- elles n'entrent jamais dans CURRENT ;
- l'anomalie historique reste inchangée ;
- CURRENT peut enregistrer la décision de rejet.

## 10. Règle finale

CAPTURE est la mémoire factuelle et immuable.

CURRENT est l'état consolidé courant.

Une donnée captée n'est jamais perdue parce qu'elle n'est pas encore intégrable à CURRENT.

## 11. Réversibilité et changements de parent — 1.5.0

Une décision humaine explicite `VALIDER_STRUCTURE` peut approuver AJOUT, RETRAIT, MODIFIER_PARENT ou REINTEGRATION. Une proposition documentaire non approuvée ne modifie jamais la STR ni la structure CURRENT ; seul son constat est consolidable dans le suivi des propositions.

- RETRAIT : l'objet sort de la nouvelle structure active ; ses observations et relations restent **intactes dans toutes les CAPTURE** et les anciennes STR. CURRENT ne contient plus ses observations ou relations non rattachables.
- REINTEGRATION : l'objet historique revient avec exactement le même `object_id` ; ses données sont rendues éligibles en reparcourant **toutes les CAPTURE**, même celles réalisées pendant son absence.
- MODIFIER_PARENT : seul le parent de la structure cible change. Toutes les dépendances `allowed_parents`, la priorité physique des CIR, l'absence de cycles et les enfants sont vérifiées avant commit.
- AJOUT : les observations en attente sont promues à partir des CAPTURE comme précédemment.

Les propositions `A_QUALIFIER` ne sont pas des retraits d'objets identifiés. Une anomalie peut coexister avec une proposition, sans conférer à l'IA un pouvoir d'arbitrage.

Toute validation est logiquement atomique : impossible d'enregistrer une STR cible sans CURRENT compatible ; aucune écriture partielle ni modification de CAPTURE passée.

## 12. Suivi humain des propositions structurelles

Les constats de `captures/<capture_id>/propositions_structure.json` sont immuables. `current/propositions_structure.json` consolide leurs copies documentaires et le suivi humain selon `ia/schemas/current-structure-proposals.schema.json`. Les identifiants de proposition sont uniques au sein du programme ; chaque entrée conserve son identifiant, sa CAPTURE et sa provenance.

- A_TRAITER : statut initial.
- ECARTEE : exclusion humaine, notamment pour redondance, sans retrait d'objet.
- TRAITEE : proposition explicitement référencée par une opération de structure approuvée et effectivement appliquée.

Le statut de suivi est indépendant du statut de qualification documentaire. Chaque transition ajoute une entrée à decision_history (ancien/nouveau statut, motif fourni, date UTC réelle, action et, pour TRAITEE, STR cible). Une éventuelle proposition liée ou identité humaine n'est renseignée que si connue et fournie.

La consolidation part du suivi CURRENT existant et des CAPTURE immuables. Les nouvelles propositions sont ajoutées avec A_TRAITER ; les statuts et historiques existants restent inchangés. Chaque nouvelle preuve documentaire conserve sa propre identité ; aucune fusion ou clôture automatique sur la base de similitudes. Seule l'absence confirmée du fichier CURRENT autorise son initialisation ; une erreur de lecture ou un contenu invalide constitue un blocage.

Pour les CAPTURE antérieures sans proposition native, une anomalie INCOHERENCE_STRUCTURE peut donner lieu à un écart de quantité à qualifier, de clé déterministe LEGACY_<capture_id>_<anomaly_id>. Le constat reprend la description, la source et l'anomalie d'origine. Une comparaison documentaire démontrée entre quantité constatée et quantité validée distingue un retrait (quantité inférieure) d'un ajout (quantité supérieure). Aucun object_id cible n'est déduit d'un simple écart. La matérialisation d'une proposition historique dans CURRENT nécessite la vérification de sa provenance et de cette comparaison ; un constat incertain ne doit pas être inventé. Les entrées historiques déjà matérialisées conservent leur identité.

ARBITRER_PROPOSITIONS accepte exclusivement les transitions A_TRAITER vers ECARTEE et ECARTEE vers A_TRAITER. Une décision humaine explicite identifie chaque proposition et sa CAPTURE et fournit le statut attendu, le statut demandé et le motif. Les statuts sont vérifiés sur la dernière version de CURRENT avant toute écriture ; conflit, doublon, proposition inconnue ou transition interdite bloquent le lot entier. Le seul fichier modifiable est current/propositions_structure.json. Une exclusion est un arbitrage de visibilité et de suivi, jamais une suppression patrimoniale, documentaire ou d'anomalie.

VALIDER_STRUCTURE reste le seul mécanisme d'évolution de structure. Une proposition A_TRAITER explicitement liée à une opération validée et effectivement appliquée devient TRAITEE dans le même commit ; une proposition ECARTEE doit être réouverte avant d'être utilisée. Aucune autre proposition n'est automatiquement clôturée. Les décisions humaines existantes sont conservées.

L'application est en lecture seule : copier un prompt ne constitue pas un enregistrement. La persistance est confirmée par la réussite du scénario explicitement demandé, puis la relecture du suivi CURRENT.

L'atomicité et la reprise de VALIDER_STRUCTURE relèvent du protocole de publication Git de la règle 07 ; aucune mise à jour isolée de CURRENT n'est autorisée.
