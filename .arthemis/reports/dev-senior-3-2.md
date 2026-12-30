# Re-vérification senior, cycle 3 : DS3-01 et DS3-06

Commit vérifié : `f35d322` (phase 10.1.1). Suite de `dev-senior-3-1.md`. Aucun code modifié.

## Verdict

**DS3-01 et DS3-06 sont fermés. Aucun bloquant, aucun majeur, un nouveau mineur (DS3-07).** Rien ici ne s'oppose à la publication.

## 1. Les deux scénarios d'origine (exécuté)

Application entière, vrais stores, vraie écriture sur la base fictive, puis relecture de la base.

| Scénario | Avant (`cadd9f3`) | Maintenant |
|---|---|---|
| Refus arrivé pendant que le lot B est ouvert, puis réessai | 40 g écrits sur B | 40 g écrits sur A, rien sur B |
| Refus arrivé sur le tableau de bord, puis fiche de B | 40 g écrits sur B | bouton de B grisé ; après « Revenir au mouvement », 40 g écrits sur A |

## 2. Autres parcours vers un mauvais lot ou un refus perdu (exécuté)

**Masse sur un autre lot : aucun parcours trouvé après un refus.** Retour arrière, adresse de B, passage par erreur puis « chargement », et relecture gardent tous le lot A, ses 40 g et son refus.
Une marche aléatoire dans l'application (4 graines, 856 pas) ne donne aucun écart. Sur l'ancien code, la même marche signale le défaut dès le pas 15. Elle ne couvre ni les annulations ni les issues incertaines, testées à part ci-dessous.

**DS3-07 (mineur) : une annulation efface le refus d'une sortie.** « Annuler » reste actif dans l'historique pendant qu'une sortie refusée attend.

- Annulation réussie ou refusée : son message remplace celui de A. Le bandeau disparaît, la fiche de B se débloque, et y ouvrir une sortie vide la saisie de A.
- Après une issue incertaine, l'annulation est refusée, mais elle retire aussi le bandeau et débloque la fiche de B. L'écriture, elle, reste bloquée jusqu'à la relecture.
- Conséquence : la sortie de A peut être oubliée. Rien de faux n'est écrit, et le refus a d'abord été affiché. Le remplacement du message existait avant `f35d322`.
- Correction proposée : griser « Annuler » avec sa raison tant que `lotSortieEnAttente` n'est pas nul (`BoutonAnnulerSortie.tsx`), avec la même garde dans `annuler()` de `sortiesStore.ts`.

**Issue incertaine puis relecture (hors périmètre déclaré, confirmé).** Le message disparaît sans dire si la sortie est écrite, qu'elle le soit ou non dans la base. Si elle ne l'est pas, ouvrir B vide la saisie de A. Même famille que DS3-02, à traiter avec lui.

**Lot effacé à la main, sans refus.** Si elle vide le champ Lot puis ouvre une sortie depuis la fiche de B, la masse tapée reste. C'est le choix écrit dans le test de D-02, et la masse est visible.

## 3. Blocages (exécuté)

Aucun trouvé. « Abandonner la saisie » marche aussi avec une base en version de secours, et reste affiché avec une base en erreur. Une issue incertaine ne s'abandonne pas, comme prévu ; si la relecture échoue, le bouton « Relire la base » reste disponible et la relecture suivante débloque tout.
Gêne sans gravité : après un abandon à l'adresse de B, le formulaire est vide au lieu de proposer B.

## 4. DS3-06 et régressions

- **Champs figés (exécuté, état d'écriture simulé)** : tous désactivés pour sortie chantier, élimination et ajustement ; tous actifs pendant une annulation. Le focus va au message après un refus.
- **Fiche et menu (exécuté)** : « Enregistrer une sortie », « Corriger la masse » et « Sortie de brut » sont grisés et reliés à leur raison ; « Enregistrer le tri », test et clôture restent actifs.
- **Bandeau (exécuté)** : un seul à la fois, jamais en double avec l'écran Sorties.
- **Lu seulement** : cases « hors liste », « doublon » et « sortie de brut » ; cas où un geste et une sortie sont refusés ensemble ; styles.

## 5. Limites

Non testé : claude.ai réel, téléphone, lecteur d'écran, vraie base. Ni la suite complète ni le gate n'ont été relancés ici. Sondes hors dépôt, aucun processus laissé.
