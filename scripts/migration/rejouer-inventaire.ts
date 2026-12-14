// Rejeu complet de la migration sur l'inventaire à jour (APP-09).
// Usage : npx tsx scripts/migration/rejouer-inventaire.ts --environnement
//         npx tsx scripts/migration/rejouer-inventaire.ts --inventaire "<chemin absolu du classeur>"
// Codes : 0 succès, 1 échec, 2 refus. Toutes les sorties vont sous des dossiers `inventaire/` ignorés par git ;
// la base du 15 octobre (références des tests réels) n'est jamais écrasée.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256Fichier, verifierSortieAutorisee } from './commun';
import {
  CHEMINS_REJEU,
  REFERENCES_PROTEGEES,
  comparerRejeu,
  etapesRejeu,
  executerRejeu,
  preflightInventaire,
  type EtapeRejeu,
} from './rejeu';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function argument(nom: string): string | undefined {
  const i = process.argv.indexOf(nom);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function environnement(): number {
  const points: { nom: string; ok: boolean }[] = [];
  const present = (rel: string): boolean => existsSync(join(racine, rel));
  points.push({ nom: 'décisions de migration présentes', ok: present(CHEMINS_REJEU.decisions) });
  for (const s of [
    'scripts/base/preparer-base.ps1',
    'scripts/migration/verifier-v2-com.ps1',
    'scripts/migration/migrer.ts',
    'scripts/base/preparer-transmission.ts',
  ]) {
    points.push({ nom: `script ${s}`, ok: present(s) });
  }
  for (const d of [CHEMINS_REJEU.preparation, CHEMINS_REJEU.migration, CHEMINS_REJEU.rejeu]) {
    let ok = true;
    try {
      verifierSortieAutorisee(racine, join(racine, d));
    } catch {
      ok = false;
    }
    points.push({ nom: `dossier ${d} ignoré par git`, ok });
  }
  const com = spawnSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      '$x = New-Object -ComObject Excel.Application; $x.Quit(); [Runtime.InteropServices.Marshal]::ReleaseComObject($x) | Out-Null',
    ],
    { encoding: 'utf8', shell: false },
  );
  points.push({ nom: 'Excel COM disponible', ok: com.status === 0 });
  for (const p of points) console.log(`${p.ok ? 'OK' : 'ÉCHEC'} ${p.nom}`);
  return points.every((p) => p.ok) ? 0 : 1;
}

function ligneDe(sortie: string, prefixe: string): string | undefined {
  const l = sortie.split(/\r?\n/).find((x) => x.startsWith(prefixe));
  return l === undefined ? undefined : l.slice(prefixe.length).trim();
}

async function rejouer(chemin: string): Promise<number> {
  const inventaire = resolve(chemin);
  if (!existsSync(inventaire)) {
    console.error('Refus : inventaire introuvable.');
    return 2;
  }
  const protegees = REFERENCES_PROTEGEES.map((r) => resolve(racine, r).toLowerCase());
  if (protegees.includes(inventaire.toLowerCase())) {
    console.error("Refus : ce fichier est une référence protégée, pas l'inventaire à jour.");
    return 2;
  }
  const shaAvant = sha256Fichier(inventaire);
  const preflight = await preflightInventaire(new Uint8Array(readFileSync(inventaire)));
  if (!preflight.ok) {
    for (const m of preflight.motifs) console.error(`Refus : ${m}`);
    return 2;
  }
  for (const a of preflight.alertes) console.log(`Alerte : ${a}`);
  console.log(
    `Préflight : ${String(preflight.comptes?.lots)} lots, ${String(preflight.comptes?.sorties)} sorties.`,
  );

  const dossierMigration = join(racine, CHEMINS_REJEU.migration);
  mkdirSync(dossierMigration, { recursive: true });
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  const journalChemin = join(
    dossierMigration,
    `rejeu-${String(d.getFullYear())}${p(d.getMonth() + 1)}${p(d.getDate())}.log`,
  );
  writeFileSync(journalChemin, '', 'utf8');
  const journal = (ligne: string): void => {
    console.log(ligne);
    appendFileSync(journalChemin, `${ligne}\n`, 'utf8');
  };

  const sorties = new Map<string, string>();
  const executeur = (e: EtapeRejeu): { code: number; sortie: string } => {
    // Pas de .cmd sans shell sous Windows : tsx est lancé par node lui-même.
    const [commande, args] =
      e.commande === 'npx'
        ? [process.execPath, ['--import', 'tsx', ...e.arguments.slice(1)]]
        : [e.commande, e.arguments];
    const r = spawnSync(commande as string, args as string[], {
      cwd: racine,
      encoding: 'utf8',
      shell: false,
    });
    const sortie = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    sorties.set(e.nom, sortie);
    return { code: r.status ?? 1, sortie };
  };

  const resultat = executerRejeu(etapesRejeu(CHEMINS_REJEU, inventaire), executeur, journal);
  if (resultat.code !== 0) {
    console.error(`Rejeu arrêté à l'étape ${String(resultat.arreteA)} (code ${resultat.code}).`);
    return resultat.code;
  }

  const lire = (rel: string): { condensatPlan: string; empreinteContenu: string } =>
    JSON.parse(readFileSync(join(racine, rel, 'controle.json'), 'utf8')) as {
      condensatPlan: string;
      empreinteContenu: string;
    };
  const controle = lire(CHEMINS_REJEU.migration);
  const ecarts = comparerRejeu(controle, lire(CHEMINS_REJEU.rejeu));
  for (const e of ecarts) console.error(`Écart au rejeu : ${e}`);
  const inchange = sha256Fichier(inventaire) === shaAvant;
  if (!inchange) console.error("L'inventaire a été modifié : échec.");

  const transmission = sorties.get('transmission') ?? '';
  writeFileSync(
    join(dossierMigration, 'rejeu.json'),
    `${JSON.stringify(
      {
        inventaireSha256: shaAvant,
        preflight: { comptes: preflight.comptes, alertes: preflight.alertes },
        etapes: resultat.etapes,
        condensatPlan: controle.condensatPlan,
        empreinteContenu: controle.empreinteContenu,
        transmission: {
          fichier: ligneDe(transmission, 'FICHIER:'),
          sha256: ligneDe(transmission, 'SHA256:'),
        },
      },
      null,
      2,
    )}\n`,
    'utf8',
  );
  return ecarts.length === 0 && inchange ? 0 : 1;
}

async function principal(): Promise<number> {
  if (process.argv.includes('--environnement')) return environnement();
  const chemin = argument('--inventaire');
  if (chemin !== undefined) return rejouer(chemin);
  console.error('Usage : --environnement ou --inventaire "<chemin>"');
  return 2;
}

if (
  process.argv[1] !== undefined &&
  /rejouer-inventaire\.ts$/.test(process.argv[1].replace(/\\/g, '/'))
) {
  principal()
    .then((code) => process.exit(code))
    .catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : e);
      process.exit(1);
    });
}
