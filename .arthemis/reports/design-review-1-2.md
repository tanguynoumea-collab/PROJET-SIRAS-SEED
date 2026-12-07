# DESIGN_REVIEW cycle 1, itération 2 (revue ciblée)

- Date : 2026-12-08
- Objet : correction de DR1-B1 par le quick 261207-l25 (commits d9e82a7, 5463901), gate relancé vert (690 tests, commit 1a678c9)
- Rendu : `npm run dev` (adaptateur factice), écran Sorties, 1280 px puis 375 px thème sombre
- Captures : non versionnées (base réelle en local, dépôt public)

## Mesures sur le rendu réel

| État du formulaire | Champs `aria-invalid` | `aria-describedby` |
|---|---|---|
| Vide | lot, poids, destination | `sortie-lot-erreur`, `sortie-poids-erreur`, `sortie-destination-erreur` |
| Lot reconnu, poids au-delà du stock | poids, destination | `sortie-stock-erreur` (« Stock insuffisant : il reste 129,03 g. »), `sortie-destination-erreur` |

- Région `role="status"` du formulaire présente en permanence (2 régions status sur la page : bandeau de la base et formulaire).
- Ids des messages uniques, cibles de `aria-describedby` existantes.
- 375 px sombre : aucun débordement horizontal, rendu des erreurs inchangé.
- Console : aucune erreur nouvelle (4 entrées anciennes de rechargement à chaud, déjà notées en itération 1).

## Verdict

DR1-B1 corrigé. Zéro écart bloquant. Restent les mineurs DR1-M1 à DR1-M3 (backlog) et l'item différable 261207-l25-D1 (parcours au lecteur d'écran, `blocks: none`). Sortie de DESIGN_REVIEW vers AUDIT_COUNCIL.
