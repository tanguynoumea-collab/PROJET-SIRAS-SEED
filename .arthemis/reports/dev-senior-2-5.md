# Audit senior du cycle 2 : re-vérification ciblée après la phase 07.5

- **Rapport d'origine :** `.arthemis/reports/dev-senior-2-4.md` (DS2-13, Mineur, régression de 07.4).
- **Périmètre :** branche `cycle/amelioration-tableau`, commits `caa9ad4..bbf29d3` (8 commits ; code touché : `src/base/enregistrerFiche.ts` +27 / −8 et son test, +131 / −0).
- **Décisions lues :** `.planning/phases/07.5-departage-par-la-ligne/07.5-CONTEXT.md` (D-01 à D-04), `07.5-01-SUMMARY.md`, `07.5-VERIFICATION.md` (limites connues déclarées).
- **Mode :** lecture seule. Seul ce fichier a été créé dans le dépôt. Sondes dans le scratchpad de session, jamais dans le dépôt. Rien lu sous `donnees/`. Ni serveur de dev, ni `npm ci`, ni `npm run publication`. Rien n'a été commité.
- **Date :** 15/12/2026.

## 0. Verdict

| Finding | Verdict | En une ligne |
|---|---|---|
| DS2-13 (Mineur, régression) | **Fermé** pour le scénario du rapport | M1 rejouée sans modification : `repriseY:"enregistree"`, revalidation de Y `deja_traitee`, 31 lots, `lotsGTA400:1`, photo du lot rendue à Y. Résidu déclaré (D-02) réel, et un peu plus large que déclaré (DS2-15). |

**Régression trouvée :** aucune sur les sondes rejouées (2-3 : R1, R3, N1 à N4 identiques ; 2-4 : M1bis, M2, M3, M4 identiques). Un seul changement de comportement hors M1, attendu et déclaré : deux fiches aux valeurs strictement identiques sont de nouveau traitées comme un seul lot, comme avant 07.4 (P2, §3.2).

**Le départage peut-il conclure une fiche sur le lot d'une autre ?** Seulement si la ligne porte exactement les valeurs de la fiche, ce qui n'arrive qu'avec des valeurs strictement identiques (limite déclarée). Aucun geste ne peut rendre une ligne identique à une autre fiche : le tri écrit toujours la date de tri, qu'aucune fiche n'écrit (§3.1).

**Le départage peut-il faire réécrire en doublon une fiche réellement écrite au-delà de la limite déclarée ?** Oui, marginalement : la fenêtre du geste s'ouvre dès l'écriture du lot de Y, pas seulement après la pose à tort par X (P1). Même déclencheur, même issue ; c'est la description de D-02 qui est trop étroite (DS2-15, Info).

**Nouveaux défauts :** DS2-15 (Info). Aucun résidu du backlog 999.4 n'a changé de gravité.

**Conclusion : zéro bloquant**, zéro Majeur.

## 1. Commandes lancées

| Commande | Résultat |
|---|---|
| `git log --oneline caa9ad4~1..bbf29d3`, `git diff caa9ad4~1 bbf29d3 -- src` | 8 commits ; 2 fichiers de `src/` ; aucune ligne de test supprimée ni modifiée |
| `npx vitest run --config <scratchpad>/sonde/vitest.sonde.config.ts contre-verif-2-3 contre-verif-2-4` (sondes de 2-3 et 2-4, **inchangées**) | 11 verts ; résultats dans `resultats-2-3.jsonl` et `resultats-2-4.jsonl` (anciens contenus copiés dans `*.avant-07.5.jsonl`) |
| `npx vitest run --config <sonde> contre-verif-2-5` (contre-sondes nouvelles P0 à P3) | 5 verts ; résultats dans `resultats-2-5.jsonl` |
| `npm run typecheck` | code 0 |
| `npx vitest run src/base/enregistrerFiche.test.ts src/base/reception.test.ts src/store/receptionStore.test.ts` | 3 fichiers, 206 tests verts, 289 s (code 0) |

L'API n'a pas changé (`preuveParLaPhoto` est interne) : les sondes de 2-3 et 2-4 tournent telles quelles. Aucun processus vitest ne reste actif à la fin (vérifié par la liste des processus node).

Fichiers du scratchpad :
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\contre-verif-2-4.sonde.test.ts` (de 2-4, inchangée)
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\contre-verif-2-3.sonde.test.ts` (de 2-3, inchangée)
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\contre-verif-2-5.sonde.test.ts` (nouvelle)
- résultats : `resultats-2-3.jsonl`, `resultats-2-4.jsonl`, `resultats-2-5.jsonl` et les copies `*.avant-07.5.jsonl` dans le dossier `sonde`.

Sorties des sondes de 2-4 rejouées après 07.5 :

| Sonde | Après 07.4 (2-4) | Après 07.5 |
|---|---|---|
| M1 | `repriseY:"a_valider"`, revalidation de Y `enregistree` sous 264902, lots 31 → 32, `lotsGTA400:2` | `repriseY:"enregistree"`, revalidation de Y `deja_traitee`, lots 31, `lotsGTA400:1` ; X toujours conclue à tort sous 264901 (résidu 999.4) |
| M1bis | X écrite sous 264902 | identique |
| M2 (limite (b)) | `statutXApresReexamen:"enregistree"`, photo à Y | identique |
| M3 (limite (a)) | X conclue sous 264901, 31 → 31 | identique |
| M4 (photos/ en cache) | reprise `enregistrement` ×2, revalidation `injoignable`, puis `enregistree` | identique |

Sondes de 2-3 (R1, R3, N1, N2, N3, N4) : six lignes identiques, octet pour octet, à celles d'après 07.4 (`diff` vide). N2 reste fermé : X écrite sous 264902, 31 → 32, photo de Y intacte.

Sorties des contre-sondes nouvelles :

| Sonde | Scénario | Sortie |
|---|---|---|
| P0 | M1 avec relevé de la photo finale | Y `enregistree`, `deja_traitee` à la revalidation, 31 lots, `lotsGTA400:1`, **photo finale à Y** |
| P1 | M1 + clôture « Éliminé » du lot de Y **avant** la revalidation de X (hors de la fenêtre décrite par D-02) | X conclue sous 264901, photo à X ; `repriseY:"a_valider"` ; Y réécrite sous 264902 ; lots 32, `lotsGTA400:2` |
| P1b | M1 + clôture **après** la pose à tort par X (limite D-02 telle que déclarée) | même sortie que P1 |
| P2 | X (avec masse triée) en échec, puis Y aux valeurs **identiques**, photo rattachée, prend N ; X revalidée | X conclue sous 264901, 31 → 31 lots, photo du lot passée à X |
| P3 | Y « enregistrement » (photo en panne), lot éliminé, aucune autre fiche | reprise `enregistree`, photo à Y (aucune régression sans photo d'une autre fiche) |

## 2. DS2-13 : fermé pour le scénario du rapport

**Ce qui est fait :**
- `preuveParLaPhoto` reçoit le lot (`src/base/enregistrerFiche.ts:247-266`). Après la lecture de `photos/<clé>`, un document d'une autre fiche ne vaut `'autre_fiche'` que si `ligneRelueConforme('TabStock', lot, journal.valeursStock, 'ajout')` est faux. Une seule implémentation, appelée en revalidation (`:360`) et en reprise (`:595`), comme D-01 le demande.
- **Ordre conservé :** la panne est rendue par le `catch` avant tout départage (`:256-257`) ; `documentDejaTraite` précède toujours la photo en revalidation (`:357-358`) ; en reprise, la garde de fraîcheur s'applique toujours à `'autre_fiche'` (`:600-608`).
- **Aucun accès `db` nouveau :** le départage est un appel synchrone sur le lot en mémoire. Le test « M1, reprise » le vérifie (1 seul `db.get photos/`, aucun `db.set base/`).
- **Le mode `'ajout'` est le bon :** la fiche écrit `controle.valeurs.stock` (`:480`), qui est aussi `journal.valeursStock` (`:450`). Une ligne fraîche est donc toujours conforme en `'ajout'` pour sa fiche (prémisse vérifiée par le test de la phase). Toute colonne de saisie non écrite par la fiche, complétable comprise, doit être vide.
- **Conclusion de la bonne fiche :** `conclureEnregistree` re-rattache la photo de Y (`:282`). P0 : photo finale à Y.
- **Tests :** trois tests ajoutés, aucun attendu existant modifié (0 ligne de test supprimée). Le test de revalidation fixe l'état directement ; c'est justifié : après le correctif, la reprise conclut Y avant qu'elle ne puisse être remise à valider par ce chemin.

**Ce qui reste (déclaré) :**
- X reste conclue à tort sur le lot de Y (résidus DS2-11 et DS2-06, backlog 999.4). Le lot réel de X manque toujours dans la base dans M1.
- D-02 : un geste sur le lot de Y fait encore réécrire Y en doublon (P1b). Voir DS2-15 pour la fenêtre exacte.

## 3. Régressions : recherche

### 3.1 Le départage peut-il conclure une fiche sur le lot d'une autre ?

Il faut que la ligne porte exactement les valeurs de la fiche F (mode `'ajout'`), alors que le document `photos/` désigne G, qui a écrit cette ligne. La ligne vaut alors « valeurs de G + gestes ». Deux cas seulement :
- **valeurs de G = valeurs de F :** fiches strictement identiques, limite déclarée (P2, §3.2) ;
- **valeurs de G + gestes = valeurs de F :** impossible avec les gestes actuels. Le tri écrit toujours la date de tri s'il n'y en a pas (`src/domaine/gestes/controlerTri.ts:66-89`), et aucune fiche n'écrit la date de tri (`controlerReception.ts` n'écrit que la masse triée). La clôture, la fusion et l'annulation remplissent des colonnes qu'aucune fiche n'écrit. Aucun geste ne vide une colonne.

Les mouvements (sorties) vont dans `TabMouvements` et ne touchent pas la ligne : ils ne gênent pas le départage.

Pas de va-et-vient possible : seules les fiches « enregistrement » et « a_valider » passent par `preuveParLaPhoto`. Une fois Y conclue, X (« enregistree ») n'y repasse pas ; `lotEnregistreAbsent` reste sur la ligne seule (D-04, limite (b) inchangée, M2).

### 3.2 Fiches aux valeurs strictement identiques (P2)

- **Changement de comportement par rapport à 07.4 :** X, en échec, puis Y identique avec photo rattachée prend N. En 07.4, la photo de Y envoyait X au contrôle et X était écrite sous N+1 (deux lots). En 07.5, X est conclue sur le lot de Y : un seul lot, et le document `photos/` du lot passe à X.
- **Déclaré** dans la docstring et le SUMMARY, et identique au comportement d'avant 07.4 (`'fiche'` suffisait).
- **Pas une régression à mes yeux.** Le cas réaliste d'une copie exacte est la même fiche papier photographiée une seconde fois après un échec. Un seul lot est alors la bonne réponse, et 07.4 l'aurait écrite en doublon. Deux sacs distincts aux valeurs de saisie strictement identiques (masse brute comprise) restent improbables. La perte de la photo de Y dans `photos/` est sans effet ici : les deux photos montrent la même fiche.

### 3.3 Doublon d'une fiche réellement écrite au-delà de la limite déclarée

Oui, marginalement : P1. Voir DS2-15.

## 4. Nouveaux défauts

### DS2-15 : la fenêtre de la limite D-02 est plus large que celle déclarée

- **Gravité : Info.** Le doublon reste celui de DS2-13, avec le même déclencheur étroit (deux onglets, X presque vide en échec, Y qui ne diffère que par des colonnes complétables, rattachement de la photo de Y en échec) plus un geste. Seule la description de la limite est trop étroite.
- **Constat :** D-02 et la docstring (`enregistrerFiche.ts:241-245`) parlent d'un geste fait « après qu'une autre fiche y a posé sa photo à tort, et avant la reprise ». En réalité, un geste fait **à n'importe quel moment entre l'écriture du lot de Y et sa reprise** suffit, y compris **avant** la revalidation de X :
  - la clôture ne touche que des colonnes complétables, que le mode `'fiche'` ignore : X trouve toujours le lot et y pose sa photo ;
  - à la reprise de Y, la ligne porte la clôture, Y n'est plus conforme en `'ajout'` et est réécrite (P1 : `lotsGTA400:2`, identique à P1b).
- **Pourquoi c'est plausible :** les gestes ne regardent pas le statut des fiches. Côté interface, Y est annoncée enregistrée (`type:'enregistree'`, `photoAttachee:false`), et son lot est visible tout de suite. La reprise de Y n'a lieu qu'au chargement de la file ou sur « Vérifier dans la base » (`src/store/receptionStore.ts:467`, `:747`). La fenêtre peut donc couvrir toute la session de l'onglet B.
- **Proposition (non appliquée) :**
  1. **Documentation, XS :** corriger la docstring de `preuveParLaPhoto` et la ligne D-02 du backlog 999.4 : « un geste sur le lot entre son écriture et la reprise de la fiche, quand une autre fiche y a posé sa photo à tort ».
  2. **Fond, à grouper avec 999.4 :** la voie « preuve par le journal des autres fiches » (2-4 §3 (a)) ferme le résidu à la source. X ne serait plus conclue, donc la photo ne serait jamais posée à tort, et D-02 disparaîtrait avec DS2-11 et DS2-06. Si l'on veut un correctif local à la reprise, voici une variante, au prix d'une lecture : relire le journal de la fiche désignée par la photo (`lireHorsCache(ficheId)`), et conclure F quand les valeurs de cette fiche sont strictement incluses dans celles de F, toutes deux conformes en `'fiche'`. Dans P1 et P1b, X ⊂ Y : Y conclut. Dans N2, X ⊂ Y avec la photo de Y : X ne conclut pas. Effort S.

## 5. Conclusion

- **DS2-13 : fermé** pour le scénario du rapport (M1 inversée, photo rendue à Y, un seul lot). Le correctif est fidèle à D-01 : une seule implémentation, après la lecture de la photo, sans accès `db` nouveau, la panne d'abord.
- **Aucune régression** sur les sondes de 2-3 et 2-4 rejouées telles quelles. Le seul changement hors M1 est déclaré et défendable : des fiches strictement identiques redeviennent un seul lot, comme avant 07.4 (P2).
- **Le départage ne peut pas conclure une fiche sur le lot d'une autre**, sauf valeurs strictement identiques. Aucun geste ne peut produire cette égalité.
- **Résidu D-02 réel**, avec une fenêtre un peu plus large que déclarée : DS2-15 (Info), à corriger dans la docstring et le backlog 999.4. Il se ferme avec la preuve par le journal des autres fiches.
- Les résidus du backlog 999.4 (DS2-06, DS2-11 partiels, DS2-14, DS2-08, DS2-12, DS2-09) n'ont pas changé de gravité.

**Zéro bloquant.** AUD-03 reste cochable sur la base de ce rapport ; rien ne s'oppose à la v0.2.0 de ce point de vue.
