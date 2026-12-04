# Rapport du spike 1 (plan 01-09)

Date de la séance : 2026-12-04. Client : Claude desktop (Electron 45, Windows). Contrat runtime 0.2.101. Artifacts privés.

- Spike : https://claude.ai/artifact/7hwfpTkdEtxbFA8bFJKY1y (v1 puis v2, même URL)
- App : https://claude.ai/artifact/3u3cun8dJATjB7VAWqpYes
- Manifeste : `{ sample: { images: true }, assets: {}, db: {}, downloads: {} }`

## Verdict D-05

```
VERDICT: CONTINUER
```

Aucun repli requis (pas de `REPLI: singlefile`, ni `enveloppe-json`, ni `db-200k` émis par `evaluer.mjs`).
Le cycle continue.

## Tests S1 à S5

| Test | Objet | Statut | Mesures clés |
|---|---|---|---|
| S1 | Capacités et limites | PASS | sample, assets, db, downloads disponibles ; `images.maxCount` 4, `maxInputBytes` 20 000 000, types jpeg/png/webp/gif ; `maxPromptBytes` 262 144 ; `usage.maxBytes` 1 073 741 824, `maxFiles` 5000 |
| S2 | Chunk `?raw` de 1 Mio | PASS | 1 048 576 octets, 602 ms |
| S3 | Classeur en texte base64 dans assets | PASS | `text/plain`, relu identique, 1 048 576 octets, envoi 734 ms, relecture 375 ms ; un xlsx est refusé (`unsupported_type`) |
| S3b | Variante (texte + 10 octets) | PASS | relu identique, 1 048 586 octets |
| S3c | Écriture en morceaux | PASS | 6 morceaux, écriture 2682 ms, lecture 1427 ms, identique |
| S4a | Rechargement via `/_blob/` | PASS | rejoué en v2, 2 chargements, identique |
| S4b | Bail db exclusif | PASS | détenteur A acquis, B refusé |
| S5 | Survie à la republication | PASS | v2 au même URL : asset présent, texte identique, pointeur db existant, version 1 |

## Suite de contrat jouée contre le réel (C1 à C7)

| Cas | Titre | Statut |
|---|---|---|
| C1 | Un classeur xlsx est refusé (`unsupported_type`) | PASS |
| C2 | Un texte rangé se relit à l'identique | PASS |
| C3 | La suppression est idempotente | PASS |
| C4 | Un chemin db à nombre impair de segments lève TypeError | PASS |
| C5 | Un document db fait l'aller-retour | PASS |
| C6 | Un bail déjà pris est refusé à un second détenteur | PASS |
| C7 | `sample.limits()` annonce une taille de requête | PASS |

Aucun écart factice/réel détecté par la suite. Écarts de valeurs corrigés dans `limites.ts` : `assetsMaxFiles` 1000 -> 5000 ; `imagesMaxInputBytes` 20 Mio -> 20 000 000 ; `sampleMaxPromptBytes` inchangé (262 144).

## État de l'app (PLAT-01)

Relevé par Tanguy dans Réglages, État de l'app : les 4 capacités sont « Disponible » (sample, assets, db, downloads).

## Limites non mesurées au spike

- Taille maximale d'un asset (20 Mio du contrat conservé).
- Taille maximale d'un document db (256 Kio provisoire conservé).

## Tests à mains humaines (plan 01-10)

Relevé brut : `spike/resultats/s6-s8.json` ; valeurs vraies S7 : `spike/resultats/s7-verite.json` ; comparaison : `node scripts/spike/comparer-s7.mjs spike/resultats/s6-s8.json spike/resultats/s7-verite.json`.

### S6 : téléchargement ouvert dans Excel

`downloads.save` : statut `saved`. Fichier `SIRAS_spike_S6.xlsx` enregistré sous Windows et ouvert sans réparation, A1 = « SIRAS spike S6 » (confirmé par Tanguy). Verdict : PASS.

### S7 : lecture d'une CANVA1 manuscrite

Fiche CANVA1 factice (`spike/fiche-factice-s7.html`), photographiée sur écran par Tanguy avec son iPhone dans l'app Claude mobile. 13 champs vrais comparés.

| Mode | Exacts | Faux | Vides honnêtes | Total | % exacts | Latence | Images |
|---|---|---|---|---|---|---|---|
| page entière | 13 | 0 | 0 | 13 | 100 % | 5,0 s | 1 |
| bandeaux | 13 | 0 | 0 | 13 | 100 % | 10,5 s | 4 |

Le numéro de lot est lu « 26 49 03 » avec la confiance `a_verifier` (vrai : 264903), comme prévu : la comparaison ignore les espaces internes des nombres. Les 5 champs non remplis (comptage, germination, stockage) sont rendus `illisible` avec `brut: null` : vides honnêtes, aucun champ inventé.

`MEILLEUR: page`

Réserve : police manuscrite à l'écran, plus facile qu'une vraie écriture. Calibrage final sur les vraies fiches de Danielle.

### S8 : app Claude mobile

PASS. iPhone, iOS 18.7, app Claude mobile 1.261123.51, écran 440 x 840, prise de photo fonctionnelle. UA : `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ... Claude/1.261123.51`. S7 rejoué depuis le mobile : voir ci-dessus (les deux modes ont été mesurés depuis l'iPhone).

### Lecture pour la phase 3 : page

Lecture pour la phase 3 : page entière par défaut (1 image, 2 fois plus rapide, 13/13), bandeaux en repli. Pas de repli H7 requis (S8 PASS, MEILLEUR n'est pas `aucun`).

## Recette Excel

Voir `.arthemis/reports/recette-excel-1.md` : XLSX-05 validée.

## Reste pour 01-11

S9 reste à jouer.

## Fichiers

- Résultats bruts : `spike/resultats/s1-s5.json`, `spike/resultats/contrat-reel.json`
- Factice calé : `src/plateforme/factice/limites.ts` (`MESURE_LE = '2026-12-04'`)
