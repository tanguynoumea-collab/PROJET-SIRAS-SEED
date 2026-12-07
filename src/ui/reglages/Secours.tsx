// Secours (PLAT-05) : restauration depuis un Excel exporté par l'app, confirmation en deux temps.
import { useState } from 'react';
import { ErreurDepot, MESSAGES_DEPOT } from '../../base/erreurs';
import { MESSAGES_REFUS, validerExportSiras } from '../../domaine/base/signature';
import type { ResumeExport } from '../../domaine/base/signature';
import { baseStore } from '../../store/baseStore';
import { useStatut } from '../../store/capacitesStore';
import { lireOctets } from './lireOctets';

type Etape =
  | { nom: 'repos' }
  | { nom: 'verification' }
  | { nom: 'refuse'; message: string }
  | { nom: 'pret'; resume: ResumeExport; octets: Uint8Array }
  | { nom: 'confirmation'; resume: ResumeExport; octets: Uint8Array }
  | { nom: 'restauration' }
  | { nom: 'fini'; lots: number }
  | { nom: 'echec'; message: string };

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function dateExport(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'date inconnue' : FORMAT_DATE.format(d);
}

function nombre(n: number, singulier: string): string {
  const texte = new Intl.NumberFormat('fr-FR').format(n);
  return `${texte} ${singulier}${n > 1 ? 's' : ''}`;
}

export function Secours({ lire = lireOctets }: { lire?: (f: File) => Promise<Uint8Array> }) {
  const [etape, setEtape] = useState<Etape>({ nom: 'repos' });
  const etat = baseStore((s) => s.etat);
  const statutAssets = useStatut('assets');
  const lectureSeule = statutAssets !== 'disponible';
  const occupe = etape.nom === 'verification' || etape.nom === 'restauration';

  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setEtape({ nom: 'verification' });
    try {
      const octets = await lire(fichier);
      const res = await validerExportSiras(octets);
      if (!res.ok) setEtape({ nom: 'refuse', message: res.message || MESSAGES_REFUS[res.code] });
      else setEtape({ nom: 'pret', resume: res.resume, octets: res.octets });
    } catch {
      setEtape({
        nom: 'refuse',
        message: "Ce fichier n'a pas pu être lu : choisissez-en un autre.",
      });
    }
  }

  async function restaurer(octets: Uint8Array) {
    const { depot } = baseStore.getState();
    if (!depot) {
      setEtape({ nom: 'echec', message: MESSAGES_DEPOT.base_introuvable });
      return;
    }
    setEtape({ nom: 'restauration' });
    try {
      const seqAttendu =
        etat.statut === 'pret' ? etat.base.seqPointeur : await depot.lireSeqCourant();
      const issue = await depot.restaurer(octets, { seqAttendu });
      if (issue.base !== null) baseStore.getState().remplacer(issue.base);
      setEtape({ nom: 'fini', lots: issue.base?.classeur.lots.length ?? 0 });
    } catch (e) {
      const message = e instanceof ErreurDepot ? e.message : MESSAGES_DEPOT.injoignable;
      setEtape({ nom: 'echec', message });
    }
  }

  const actuelle =
    etat.statut === 'pret'
      ? `Votre base actuelle : ${nombre(etat.index.lignes.length, 'lot')}, ${nombre(etat.base.classeur.sorties.length, 'sortie')}.`
      : '';

  return (
    <div className="secours">
      <p className="doux">
        À utiliser seulement en cas de problème : le fichier doit avoir été exporté par cette app.
      </p>
      <label className="btn" aria-disabled={lectureSeule || occupe}>
        Choisir un Excel exporté par l&apos;app
        <input
          type="file"
          accept=".xlsx"
          disabled={lectureSeule || occupe}
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            void choisir(f);
          }}
        />
      </label>
      {lectureSeule && <p className="doux">{MESSAGES_DEPOT.lecture_seule}</p>}
      {etape.nom === 'verification' && <p role="status">Vérification du fichier…</p>}
      {etape.nom === 'refuse' && <p role="alert">{etape.message}</p>}
      {etape.nom === 'pret' && (
        <>
          <p>
            Exporté le {dateExport(etape.resume.exporteLe)}, {nombre(etape.resume.lots, 'lot')},{' '}
            {nombre(etape.resume.sorties, 'sortie')}. {actuelle}
          </p>
          <button
            type="button"
            className="btn"
            onClick={() =>
              setEtape({ nom: 'confirmation', resume: etape.resume, octets: etape.octets })
            }
          >
            Restaurer ce fichier…
          </button>
        </>
      )}
      {etape.nom === 'confirmation' && (
        <>
          <p>
            Votre base sera remplacée par ce fichier. Votre version actuelle reste récupérable parmi
            les 3 versions gardées.
          </p>
          <button type="button" className="btn" onClick={() => void restaurer(etape.octets)}>
            Oui, remplacer ma base par ce fichier
          </button>{' '}
          <button type="button" className="btn" onClick={() => setEtape({ nom: 'repos' })}>
            Annuler
          </button>
        </>
      )}
      {etape.nom === 'restauration' && <p role="status">Restauration en cours…</p>}
      {etape.nom === 'fini' && <p role="status">Base restaurée : {nombre(etape.lots, 'lot')}.</p>}
      {etape.nom === 'echec' && <p role="alert">{etape.message}</p>}
    </div>
  );
}
