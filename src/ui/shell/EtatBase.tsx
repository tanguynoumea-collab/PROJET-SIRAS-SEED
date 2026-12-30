import { useState } from 'react';
import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import type { BaseChargee } from '../../base/types';
import type { VueBase } from '../../domaine/stock/vueLots';
import { baseStore, useEtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { quand } from '../base/formaterVersion';
import { focaliserTitreEcran } from './titreEcran';

const nombre = (n: number): string => new Intl.NumberFormat('fr-FR').format(n);

export function CompteurLots() {
  const etat = useEtatBase();
  if (etat.statut !== 'pret') return null;
  return <span className="compteur-lots">{nombre(etat.vue.lots.length)} lots</span>;
}

type IssueRepli = { ok: true; seq: number } | { ok: false; message: string } | null;

/** Base en repli (D-02) : lecture seule, sortie explicite en deux temps. */
function BandeauRepli({
  base,
  issue,
  surIssue,
}: {
  base: BaseChargee;
  issue: IssueRepli;
  surIssue: (i: IssueRepli) => void;
}) {
  const ecritureEnCours = baseStore((s) => s.ecritureEnCours);
  const [confirmation, setConfirmation] = useState(false);
  const [occupe, setOccupe] = useState(false);

  async function repartir() {
    setOccupe(true);
    const r = await baseStore.getState().accepterRepli();
    setOccupe(false);
    setConfirmation(false);
    surIssue(r.ok ? { ok: true, seq: r.version.seq } : { ok: false, message: r.message });
  }

  return (
    <div className="bandeau-base bandeau-base-attention bandeau-base-repli" role="alert">
      <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
      <span id="texte-repli">
        Votre base n&apos;a pas pu être lue dans sa dernière version : le fichier est abîmé ou
        manquant. L&apos;app affiche la version précédente (n° {base.version.seq}, enregistrée le{' '}
        {quand(base.version.enregistreLe)}) en lecture seule : rien ne peut être enregistré pour
        l&apos;instant. Réessayez plus tard, ou repartez de cette version.
      </span>
      <div className="bandeau-base-actions">
        <button
          type="button"
          className="btn btn-secondaire"
          onClick={() => void baseStore.getState().reessayer()}
        >
          Réessayer
        </button>
        <button
          type="button"
          className="btn"
          disabled={ecritureEnCours !== null}
          onClick={() => setConfirmation(true)}
        >
          Repartir de cette version…
        </button>
      </div>
      {confirmation ? (
        <div className="bandeau-base-confirmation">
          <p id="texte-confirmation-repli">
            Les saisies faites après cette version seront perdues. La version abîmée reste dans la
            liste des versions gardées.
          </p>
          <button
            type="button"
            className="btn"
            aria-busy={occupe}
            disabled={occupe}
            aria-describedby="texte-confirmation-repli"
            onClick={() => void repartir()}
          >
            Oui, repartir de cette version
          </button>{' '}
          <button
            type="button"
            className="btn btn-secondaire"
            disabled={occupe}
            onClick={() => setConfirmation(false)}
          >
            Annuler
          </button>
        </div>
      ) : null}
      {issue?.ok === false ? <p role="alert">{issue.message}</p> : null}
    </div>
  );
}

function libelleLots(n: number, apres: string): string {
  return `${nombre(n)} ${n > 1 ? 'lots' : 'lot'} ${apres}`;
}

/** Première ouverture en format 2 (D-16) : statut et liens vers le Stock filtré. */
function BandeauFormat2({ vue }: { vue: VueBase }) {
  const aTrier = vue.compteurs['À trier'] ?? 0;
  const inconnue = vue.compteurs['Masse inconnue'] ?? 0;
  const filtrer = (statut: string) => useUiStore.getState().filtrerStock({ statut });
  return (
    <div className="bandeau-base bandeau-base-repli" role="status">
      <Info size={18} strokeWidth={1.75} aria-hidden="true" />
      <span className="bandeau-base-texte">
        Votre base est au format 2 : {nombre(vue.lots.length)} lots
      </span>
      {aTrier > 0 ? (
        <button type="button" className="btn btn-discret" onClick={() => filtrer('À trier')}>
          {libelleLots(aTrier, 'à trier')}
        </button>
      ) : null}
      {inconnue > 0 ? (
        <button type="button" className="btn btn-discret" onClick={() => filtrer('Masse inconnue')}>
          {libelleLots(inconnue, 'à masse inconnue')}
        </button>
      ) : null}
      <button
        type="button"
        className="btn"
        onClick={() => {
          void baseStore.getState().masquerBandeauFormat2();
          focaliserTitreEcran();
        }}
      >
        Compris
      </button>
    </div>
  );
}

export function EtatBase() {
  const ecritureEnCours = baseStore((s) => s.ecritureEnCours);
  const etat = useEtatBase();
  const aller = useUiStore((s) => s.aller);
  const baseARelire = baseStore((s) => s.baseARelire);
  const depot = baseStore((s) => s.depot);
  const [issueRepli, setIssueRepli] = useState<IssueRepli>(null);

  if (etat.statut === 'chargement') {
    return (
      <div className="bandeau-base" role="status">
        <Loader2 size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>Ouverture de votre base…</span>
      </div>
    );
  }

  if (etat.statut === 'erreur') {
    const reessayable = etat.code === 'injoignable' || etat.code === 'amorcage_en_cours';
    // 04.5 D-11 : en erreur, une base existe peut-être (restauration réussie, relecture ratée) :
    // la relecture débloque sans recharger.
    const relisible =
      !reessayable &&
      depot !== null &&
      etat.code !== 'capacite_absente' &&
      etat.code !== 'format_ancien';
    return (
      <div className="bandeau-base bandeau-base-erreur" role="alert">
        <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>{etat.message}</span>
        {reessayable ? (
          <button
            type="button"
            className="btn"
            onClick={() => void baseStore.getState().reessayer()}
          >
            Réessayer
          </button>
        ) : null}
        {etat.code === 'base_introuvable' ? (
          <button type="button" className="btn" onClick={() => aller('reglages')}>
            Réparer
          </button>
        ) : null}
        {relisible ? (
          <div className="bandeau-base-actions">
            <BoutonRelire />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <>
      {etat.base.repli ? (
        <BandeauRepli base={etat.base} issue={issueRepli} surIssue={setIssueRepli} />
      ) : issueRepli?.ok ? (
        <div className="bandeau-base" role="status">
          <Info size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Votre base repart de la version n° {issueRepli.seq}.</span>
        </div>
      ) : null}
      {!etat.base.repli && baseARelire ? (
        <div className="bandeau-base" role="status">
          <Info size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>
            La base affichée n&apos;a pas encore été relue après le dernier enregistrement.
          </span>
          <button
            type="button"
            className="btn btn-secondaire"
            disabled={ecritureEnCours !== null}
            onClick={() => void baseStore.getState().relire()}
          >
            Relire la base
          </button>
        </div>
      ) : null}
      {etat.bandeauFormat2 ? <BandeauFormat2 vue={etat.vue} /> : null}
    </>
  );
}
