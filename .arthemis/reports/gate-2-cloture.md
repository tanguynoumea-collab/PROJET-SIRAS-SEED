# ARTHEMIS GATE
cycle: 2
phase: 07.5 (clôture du milestone v1.1)
profil: web_saas
commit: 8dbaabf
date: 2026-12-15T13:05:24Z
verdict: vert, porte 6 non couverte
journal: .arthemis/reports/gate-2-cloture.log (ignoré par git)

## Porte 1 : installation figée
commande: npm ci
resolution: script
code_sortie: 0
extrait:
  found 0 vulnerabilities

## Porte 2 : types
commande: npm run typecheck
resolution: script
code_sortie: 0

## Porte 3 : lint
commande: npm run lint (eslint, prettier --check, verifier-tokens)
resolution: script
code_sortie: 0
extrait:
  ✖ 34 problems (0 errors, 34 warnings)

## Porte 4 : tests
commande: npm test
resolution: script
code_sortie: 0
extrait:
  Test Files  148 passed (148)
       Tests  1598 passed (1598)

## Porte 5 : build de production
commande: npm run build
resolution: script
code_sortie: 0
extrait:
  dist/ propre : aucun factice, aucune sourcemap, aucune ressource externe

## Porte 6 : tests E2E
commande: (aucune)
resolution: aucune (ni script e2e, ni playwright, ni cypress)
statut: NON COUVERTE
motif: parcours couverts par les tests de composant (jsdom) et les recettes jouées à l'écran (06-HUMAN-UAT, 07-D2, DESIGN_REVIEW 2)
item: GATE-2-P6

## Porte 7 : migrations
commande: npx tsx scripts/migration/rejouer-inventaire.ts --environnement (15/12, code 0) ; rejeu complet --inventaire le 15/12 au commit f4dc4d8, scripts et src inchangés depuis
resolution: script
code_sortie: 0
extrait:
  contrôle verdict ok, parité TS/Excel 0, écarts au plan 0, cellules en erreur 0, porte COM 65 contrôles 0 écart
  rejeu identique : empreinte de contenu daaaa8ef… (= migration de la phase 5)
  chemin de retour : migration non destructive, classeur v1 conservé intact (sha256 inchangé)

## Porte 8 : budgets
commande: relevé de la taille émise par npm run build
resolution: informatif (aucun budget déclaré)
extrait:
  index-D7IHwHQJ.js 678 083 o ; xlsx-BN1j4uYL.js 488 379 o (chargé à la demande) ; index-Bu6fQuzt.css 23 380 o
verdict: vert (informatif)

## Bilan
vertes: 1,2,3,4,5,7,8
rouges: aucune
non_couvertes: 6
