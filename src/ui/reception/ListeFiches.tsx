import { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileImage, Hourglass, Loader2, XCircle } from 'lucide-react';
import type { FicheReception } from '../../base/reception';
import { CODE_LOT_ABSENT_APRES_RETOUR } from '../../base/enregistrerFiche';
import { useReception } from '../../store/receptionStore';
import { useUiStore } from '../../store/uiStore';

function Vignette({ fiche }: { fiche: FicheReception }) {
  const [echec, setEchec] = useState(false);
  if (fiche.photo === null || echec) {
    return (
      <span className="fiche-vignette fiche-vignette-vide" aria-hidden="true">
        <FileImage size={20} strokeWidth={1.75} />
      </span>
    );
  }
  return (
    <img
      className="fiche-vignette"
      src={'/_blob/' + fiche.photo.assetId}
      loading="lazy"
      alt=""
      onError={() => setEchec(true)}
    />
  );
}

function Ligne({ fiche }: { fiche: FicheReception }) {
  const ouvrirFiche = useUiStore((s) => s.ouvrirFiche);
  const enLecture = useReception((s) => s.enLecture);
  const nonSauvegardee = useReception((s) => s.nonSauvegardees.has(fiche.id));
  const controler = useReception((s) => s.controler);

  const espece = fiche.saisie.textes.espece?.trim() ?? '';
  const date = fiche.saisie.textes.dateReception?.trim() ?? '';
  const detail = [espece, date].filter((v) => v !== '').join(' · ');
  const aValider = fiche.statut === 'a_valider';
  const douteux = aValider
    ? (controler(fiche.id)?.problemes.filter((p) => p.gravite !== 'info').length ?? 0)
    : 0;
  const enCoursDeLecture = fiche.statut === 'a_lire' && enLecture === fiche.id;

  let statut: React.ReactNode;
  switch (fiche.statut) {
    case 'a_valider':
      statut = <>À valider</>;
      break;
    case 'a_lire':
      statut = enCoursDeLecture ? (
        <>
          <Loader2 size={16} strokeWidth={1.75} aria-hidden="true" /> Lecture…
        </>
      ) : (
        <>
          <Hourglass size={16} strokeWidth={1.75} aria-hidden="true" /> En attente
        </>
      );
      break;
    case 'enregistrement':
      statut = (
        <>
          <Loader2 size={16} strokeWidth={1.75} aria-hidden="true" /> Enregistrement…
        </>
      );
      break;
    case 'enregistree':
      statut = (
        <>
          <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" /> ✓ Lot{' '}
          {fiche.resultat?.numeroLot ?? ''}
        </>
      );
      break;
    default:
      statut = (
        <>
          <XCircle size={16} strokeWidth={1.75} aria-hidden="true" /> Rejetée
        </>
      );
  }

  const contenu = (
    <>
      <Vignette fiche={fiche} />
      <span className="fiche-corps">
        <span className="fiche-statut">{statut}</span>
        {detail !== '' ? <span className="donnees doux">{detail}</span> : null}
        {fiche.erreurLecture === CODE_LOT_ABSENT_APRES_RETOUR && aValider ? (
          <span className="fiche-alerte">
            Lot retiré par un retour de version : à valider à nouveau
          </span>
        ) : fiche.erreurLecture !== null && aValider ? (
          <span className="fiche-alerte">
            Lecture impossible : saisie à la main, photo conservée
          </span>
        ) : null}
        {nonSauvegardee ? <span className="fiche-alerte">non sauvegardée</span> : null}
      </span>
      {douteux > 0 ? (
        <span className="fiche-douteux" aria-label={`${douteux} à vérifier`}>
          <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
          {douteux}
        </span>
      ) : null}
    </>
  );

  return (
    <li>
      {aValider ? (
        <button
          type="button"
          className="fiche-ligne fiche-a-valider"
          onClick={() => ouvrirFiche(fiche.id)}
        >
          {contenu}
        </button>
      ) : (
        <div
          className="fiche-ligne"
          aria-busy={enCoursDeLecture || fiche.statut === 'enregistrement' ? true : undefined}
        >
          {contenu}
        </div>
      )}
    </li>
  );
}

function Liste({ fiches }: { fiches: readonly FicheReception[] }) {
  return (
    <ul className="fiches-liste">
      {fiches.map((f) => (
        <Ligne key={f.id} fiche={f} />
      ))}
    </ul>
  );
}

export function ListeFiches({ fiches }: { fiches: readonly FicheReception[] }) {
  const actives = fiches.filter((f) => f.statut !== 'enregistree' && f.statut !== 'rejetee');
  const enregistrees = fiches.filter((f) => f.statut === 'enregistree');
  const rejetees = fiches.filter((f) => f.statut === 'rejetee');
  return (
    <>
      {actives.length > 0 ? <Liste fiches={actives} /> : null}
      {enregistrees.length > 0 ? (
        <details className="fiches-repliees">
          <summary>Enregistrées ({enregistrees.length})</summary>
          <Liste fiches={enregistrees} />
        </details>
      ) : null}
      {rejetees.length > 0 ? (
        <details className="fiches-repliees">
          <summary>Rejetées ({rejetees.length})</summary>
          <Liste fiches={rejetees} />
        </details>
      ) : null}
    </>
  );
}
