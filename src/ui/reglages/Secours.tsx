// Secours (PLAT-05) : restauration depuis un Excel exporté par l'app, confirmation en deux temps.
// Tout passe par baseStore.restaurerExport : verrou d'écriture de l'onglet et seq lu au choix du fichier.
import { useState } from 'react';
import { MESSAGES_DEPOT } from '../../base/erreurs';
import type { CodeErreurDepot } from '../../base/erreurs';
import { MESSAGES_REFUS, validerExportSiras } from '../../domaine/base/signature';
import type { ResumeExport } from '../../domaine/base/signature';
import { compterEspecesRenseignees, compterFichesDefaites } from '../../domaine/especes/attributs';
import type { AttributsEspece } from '../../domaine/modele/typesV2';
import { baseStore } from '../../store/baseStore';
import type { EtatBase } from '../../store/baseStore';
import { useStatut } from '../../store/capacitesStore';
import { compterEspeces, phrasePerteEspeces } from '../base/formaterVersion';
import { pluriel } from '../formats';
import { BoutonRelire } from './BoutonRelire';
import { lireOctets } from './lireOctets';

type Etape =
  | { nom: 'repos' }
  | { nom: 'verification' }
  | { nom: 'refuse'; message: string }
  | {
      nom: 'pret';
      resume: ResumeExport;
      attributs: AttributsEspece[];
      octets: Uint8Array;
      seqLu: number | null;
    }
  | {
      nom: 'confirmation';
      resume: ResumeExport;
      attributs: AttributsEspece[];
      octets: Uint8Array;
      seqLu: number | null;
    }
  | { nom: 'restauration' }
  | { nom: 'fini'; lots: number | null }
  | { nom: 'echec'; message: string; code?: CodeErreurDepot };

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function dateExport(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'date inconnue' : FORMAT_DATE.format(d);
}

/** Effectifs de la base ouverte et perte d'attributs ; base non prête : rien à comparer. */
function comparerALaBase(etat: EtatBase, etape: Etape): { actuelle: string; perte: string | null } {
  if (etat.statut !== 'pret') return { actuelle: '', perte: null };
  const especes = compterEspecesRenseignees(etat.base.classeurV2.attributsEspeces);
  const lots = pluriel(etat.vue.lots.length, 'lot');
  const mouvements = pluriel(etat.base.classeurV2.mouvements.length, 'mouvement');
  return {
    actuelle: `Votre base actuelle : ${lots}, ${mouvements}, ${compterEspeces(especes)}.`,
    perte:
      etape.nom === 'pret' || etape.nom === 'confirmation'
        ? phrasePerteEspeces(
            compterFichesDefaites(etape.attributs, etat.base.classeurV2.attributsEspeces),
          )
        : null,
  };
}

export function Secours({ lire = lireOctets }: { lire?: (f: File) => Promise<Uint8Array> }) {
  const [etape, setEtape] = useState<Etape>({ nom: 'repos' });
  const etat = baseStore((s) => s.etat);
  const statutAssets = useStatut('assets');
  const lectureSeule = statutAssets !== 'disponible';
  const ecritureEnCours = baseStore((s) => s.ecritureEnCours);
  const occupe =
    etape.nom === 'verification' || etape.nom === 'restauration' || ecritureEnCours !== null;

  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setEtape({ nom: 'verification' });
    try {
      const octets = await lire(fichier);
      const res = await validerExportSiras(octets);
      if (!res.ok) {
        setEtape({ nom: 'refuse', message: res.message || MESSAGES_REFUS[res.code] });
        return;
      }
      const { depot } = baseStore.getState();
      let seqLu: number | null;
      try {
        seqLu =
          etat.statut === 'pret'
            ? etat.base.seqPointeur
            : ((await depot?.lireSeqCourant()) ?? null);
      } catch {
        setEtape({ nom: 'refuse', message: MESSAGES_DEPOT.injoignable });
        return;
      }
      const attributs = res.classeurV2.attributsEspeces;
      setEtape({ nom: 'pret', resume: res.resume, attributs, octets: res.octets, seqLu });
    } catch {
      setEtape({
        nom: 'refuse',
        message: "Ce fichier n'a pas pu être lu : choisissez-en un autre.",
      });
    }
  }

  async function restaurer(octets: Uint8Array, seqLu: number | null) {
    setEtape({ nom: 'restauration' });
    const r = await baseStore.getState().restaurerExport(octets, seqLu);
    setEtape(
      r.ok
        ? {
            nom: 'fini',
            lots: r.base?.classeurV2?.lots.length ?? null,
          }
        : { nom: 'echec', message: r.message, ...(r.code !== undefined ? { code: r.code } : {}) },
    );
  }

  const { actuelle, perte } = comparerALaBase(etat, etape);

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
            Exporté le {dateExport(etape.resume.exporteLe)}, {pluriel(etape.resume.lots, 'lot')},{' '}
            {pluriel(etape.resume.mouvements, 'mouvement')},{' '}
            {compterEspeces(etape.resume.especesRenseignees)}. {actuelle}
          </p>
          {perte !== null && <p>{perte}</p>}
          <button
            type="button"
            className="btn"
            onClick={() =>
              setEtape({
                nom: 'confirmation',
                resume: etape.resume,
                attributs: etape.attributs,
                octets: etape.octets,
                seqLu: etape.seqLu,
              })
            }
          >
            Restaurer ce fichier…
          </button>
        </>
      )}
      {etape.nom === 'confirmation' && (
        <>
          <p>
            Votre base sera remplacée par ce fichier. Votre version actuelle reste récupérable dans
            Réglages › Votre base › « Revenir à cette version », tant qu&apos;elle fait partie des 3
            versions gardées (environ deux enregistrements).
          </p>
          {perte !== null && <p>{perte}</p>}
          <button
            type="button"
            className="btn"
            onClick={() => void restaurer(etape.octets, etape.seqLu)}
          >
            Oui, remplacer ma base par ce fichier
          </button>{' '}
          <button type="button" className="btn" onClick={() => setEtape({ nom: 'repos' })}>
            Annuler
          </button>
        </>
      )}
      {etape.nom === 'restauration' && <p role="status">Restauration en cours…</p>}
      {etape.nom === 'fini' && (
        <>
          <p role="status">
            {etape.lots === null
              ? 'Base restaurée. Elle sera relue avant le prochain enregistrement.'
              : `Base restaurée : ${pluriel(etape.lots, 'lot')}.`}
          </p>
          {/* 04.5 D-11 : restauration réussie mais base non relue : la relecture évite une impasse. */}
          {etape.lots === null && <BoutonRelire />}
        </>
      )}
      {etape.nom === 'echec' && (
        <>
          <p role="alert">{etape.message}</p>
          {etape.code === 'issue_inconnue' && <BoutonRelire />}
        </>
      )}
    </div>
  );
}
