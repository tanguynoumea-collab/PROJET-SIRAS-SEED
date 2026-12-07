# DESIGN_REVIEW cycle 1, itération 1

- Date : 2026-12-07
- Contrat : `docs/design/DESIGN_PLAN.md` (§5 wireframes, §6 navigation, §7 états non nominaux)
- Rendu : `npm run dev` (adaptateur factice), commit 0ba21c5, navigateur intégré
- Matrice : 1280 px, 768 px, 375 px, thèmes sombre et clair ; écrans Réception, Validation (saisie manuelle), Stock, fiche d'un lot, Sorties, Exporter l'Excel, Aide, Réglages
- Captures : NON versionnées dans `docs/ui-baseline/`. En local, l'app charge la base réelle (2 801 lots, noms d'espèces et de sites) : les captures restent hors du dépôt public.

## Mesures déterministes

| Contrôle | 1280 sombre | 768 clair | 375 sombre | 375 clair |
|---|---|---|---|---|
| Débordement horizontal (7 écrans) | 0 | 0 | 0 | 0 |
| Bouton visible de hauteur < 40 px | aucun | aucun | aucun | aucun |
| Contrôle sans nom accessible | 2 (champs fichier `hidden` de la Réception, sans objet) | idem | idem | idem |
| Hiérarchie de titres | H1 puis H2 puis H3 sur chaque écran, un seul H1 | idem | idem | idem |

- Focus clavier visible sur le formulaire des sorties (contour 1,6 px de la couleur d'accent), ordre conforme à la lecture.
- Console : aucune erreur nouvelle après rechargement et parcours des 7 écrans ; 4 entrées anciennes de rechargement à chaud (antérieures à la revue), serveur sans erreur.
- `read_page` affiche les 4 onglets mobiles sans nom ; le DOM leur donne un texte visible (Réception, Sorties, Stock, Plus) : artefact de l'outil, non retenu.

## Conformité au plan

| Point du plan | Constat | Verdict |
|---|---|---|
| §6 Sorties : nouvelle sortie (lot, date, poids, destination, remarque) et historique récent | présent, 20 lignes puis « Afficher plus » | conforme |
| §6 fiche du lot : « Enregistrer une sortie » préremplie | ouvre `#sorties/l<ligne>`, lot prérempli | conforme |
| §7 Stock insuffisant bloquant | « Stock insuffisant : il reste 129,03 g. » | conforme |
| §7 Stock inconnu en avertissement | « Stock inconnu : masse triée non renseignée, stock non suivi. » en ocre | conforme |
| §7 Lot introuvable | « Aucun lot 269999. Vérifier le numéro ? » | conforme |
| §7 Sorties vide | non atteignable avec la base locale (181 sorties) | non vérifié (couvert par les tests unitaires) |
| Annulation en deux temps | « Confirmer l'annulation » / « Garder », puis « Annulée » et « Rectification » | conforme |
| Aide accessible sur téléphone | onglet Plus, puis Réglages, puis « Aide et guide » | conforme |

## Écarts

### Bloquant

- **DR1-B1 Formulaire des sorties : erreurs et succès non annoncés.** Les champs en erreur n'ont ni `aria-invalid` ni `aria-describedby` vers leur message, les messages n'ont ni rôle ni région vivante, et « Sortie enregistrée » n'est pas en `role="status"`. L'écran de validation de la phase 3 le fait (`ChampFiche.tsx` `aria-invalid`, `role="status"`, `role="alert"`). Plancher d'accessibilité non négociable, incohérence entre deux formulaires du même produit. Fichiers : `src/ui/sorties/FormulaireSortie.tsx`, `src/ui/sorties/ChampLot.tsx`. Retour GSD : `/gsd:quick --full`.

### Mineurs (backlog)

- **DR1-M1 Erreurs affichées avant toute saisie.** Le formulaire des sorties vide affiche d'emblée trois messages rouges (« Indiquez le lot. », « Indiquez un poids… », « Indiquez la destination. »), comme la saisie manuelle de la réception. À afficher après la première modification du champ ou la première tentative d'enregistrement.
- **DR1-M2 Stock restant du lot choisi.** Il n'apparaît que dans le message d'erreur. Une ligne « Stock restant : X g » sous le champ Lot dès que le lot est reconnu éviterait l'essai-erreur.
- **DR1-M3 Repère « LOT 26 » codé en dur** dans l'étiquette fantôme de la Réception (déjà ouvert).

## Non vérifié

- Validation d'une fiche avec photo : `/_blob/` n'est pas servi en local (« Photo indisponible ») ; vérifiée en réel en recette 03.
- États de chargement : trop brefs en local pour être capturés.

## Verdict

1 écart bloquant (DR1-B1), 3 mineurs. Retour GSD par un quick, puis nouveau gate et revue ciblée du formulaire des sorties (itération 2/3).
