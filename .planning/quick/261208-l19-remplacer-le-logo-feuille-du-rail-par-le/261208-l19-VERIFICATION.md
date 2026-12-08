---
phase: quick-261208-l19
verified: 2026-12-08T15:20:00Z
status: passed
score: 6/6 must-haves verified
---

# Quick 261208-l19 : vérification du logo SIRAS dans le rail

**Objectif :** remplacer la forme CSS `.marque-feuille` par le logo officiel SIRAS en SVG inline, couleurs par variables de tokens.css, ancienne règle supprimée, gate vert.
**Statut :** passed. Vérification initiale, commit 37c1280.

## Vérités observables

| # | Vérité | Statut | Preuve |
|---|--------|--------|--------|
| 1 | Le rail affiche la feuille SVG (dégradé vert, nervure blanche) | ✓ | `Rail.tsx` importe et rend `<LogoFeuille />` (l. 11 et 56) ; le composant contient le dégradé et la nervure. Forme conforme à la référence : contrôle visuel de l'orchestrateur (voir plus bas). |
| 2 | Logo décoratif (`aria-hidden`, `focusable=false`), « SIRAS » lisible | ✓ | Attributs présents dans `LogoFeuille.tsx` ; le test 5 vérifie le texte « SIRAS » dans le rail. |
| 3 | Ids de dégradé distincts par instance (`useId`) | ✓ | `useId` nettoyé en `logo-feuille-<id>` ; fill `url(#${id})`. Test 3 vert. |
| 4 | Couleurs par variables de tokens.css, aucune couleur en dur ailleurs | ✓ | Trois variables `--logo-*` en tokens.css l. 77-79 ; le composant n'utilise que `var(--logo-...)` ; `verifier-tokens` : aucune couleur en dur hors tokens.css. |
| 5 | Rail replié : texte masqué, logo centré | ✓ | Media query inchangée ; le SVG est un enfant flex de `.marque`. Confirmé par le contrôle visuel (rail replié à 900 px). |
| 6 | typecheck, lint, test, build verts | ✓ | Relancés ici : typecheck, lint (prettier et tokens) et tests `src/ui/shell` (26 tests) verts. Gate complet rapporté par le SUMMARY (85 fichiers, 959 tests, build) ; non rejoué ici. |

**Score :** 6/6

## Artefacts

| Artefact | Statut | Détails |
|----------|--------|---------|
| `src/ui/shell/LogoFeuille.tsx` | ✓ VERIFIED | 48 lignes, `useId`, branché dans Rail |
| `src/ui/theme/tokens.css` | ✓ VERIFIED | `--logo-feuille-clair`, `--logo-feuille`, `--logo-nervure` |
| `src/ui/theme/base.css` | ✓ VERIFIED | `.marque-logo` présent l. 78 ; `.marque-feuille` absent de `src` |
| `src/ui/shell/LogoFeuille.test.tsx` | ✓ VERIFIED | Tests 1 à 5, dont rail sans `.marque-feuille` |
| `docs/design/marque/logo-feuille-reference.png` | ✓ VERIFIED | Suivi par git, inclus dans le commit |

## Liens clés

| De | Vers | Via | Statut |
|----|------|-----|--------|
| Rail.tsx | LogoFeuille.tsx | import et `<LogoFeuille />` | ✓ WIRED |
| LogoFeuille.tsx | tokens.css | `var(--logo-...)` | ✓ WIRED |
| path feuille | linearGradient | `url(#${id})` | ✓ WIRED |

## Anti-patterns

Aucun. Les occurrences de `marque-feuille` hors `src` se trouvent uniquement dans les documents `.planning/` et dans le dossier `publication/` précompilé, que le plan interdit de toucher.

## Preuve visuelle fournie par l'orchestrateur (non redemandée)

Aperçu dev du 08/12/2026 : logo rendu dans le rail en thème clair et sombre, rail déplié (1280 px) et replié (900 px), forme conforme à `docs/design/marque/logo-feuille-reference.png`.

## Vérification humaine

Aucune supplémentaire.

---
_Vérifié : 2026-12-08_
_Vérificateur : Claude (gsd-verifier)_
