// Modification des attributs d'une espèce (D-06, D-07, D-15, DESIGN_PLAN 16.6). Un seul
// enregistrement pour toute la fiche ; aucun affichage optimiste, le store n'écrit qu'après relecture.
import { useEffect, useMemo, useRef } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { ORDRE_ATTRIBUTS } from '../../domaine/especes/affichage';
import { propositions } from '../../domaine/especes/saisieEspece';
import { useEtatBase } from '../../store/baseStore';
import { especeStore, useEspece } from '../../store/especeStore';
import { RAISON_BASE } from '../../store/messages';
import { pluriel } from '../formats';
import { ChampAttribut } from './ChampAttribut';

export function PanneauEspece({ onFerme }: { onFerme: () => void }) {
  const etat = useEtatBase();
  const edition = useEspece((s) => s.edition);
  const saisie = useEspece((s) => s.saisie);
  const enCours = useEspece((s) => s.enregistrementEnCours);
  const bloque = useEspece((s) => s.bloqueJusquaRelecture);
  const messageIncertain = useEspece((s) => s.messageIncertain);
  const resultat = useEspece((s) => s.dernierResultat);
  const formulaire = useRef<HTMLFormElement>(null);
  const refRefus = useRef<HTMLParagraphElement>(null);

  const attributs = etat.statut === 'pret' ? etat.base.classeurV2.attributsEspeces : null;
  const listes = useMemo(
    () =>
      new Map(ORDRE_ATTRIBUTS.map((cle) => [cle, attributs ? propositions(attributs, cle) : []])),
    [attributs],
  );

  // Focus sur le premier champ à l'ouverture : « Seuil minimal (g) ».
  const ligne = edition?.ligne;
  useEffect(() => {
    formulaire.current?.querySelector<HTMLElement>('input:not([disabled])')?.focus();
  }, [ligne]);

  // Après un refus, le bouton désactivé a perdu le focus : il va au message.
  useEffect(() => {
    if (resultat?.type === 'refus') refRefus.current?.focus();
  }, [resultat]);

  if (edition === null || saisie === null) return null;

  const controle = especeStore.getState().controler();
  const changements = controle?.changements ?? [];
  const permission = especeStore.getState().permission();
  const desactive = !permission.permis || etat.statut !== 'pret' || enCours;
  const raison = !permission.permis
    ? (permission.raison ?? RAISON_BASE)
    : etat.statut !== 'pret'
      ? RAISON_BASE
      : bloque
        ? 'Relisez la base avant de continuer.'
        : null;
  const ici = resultat?.ligne === edition.ligne ? resultat : null;

  const annuler = (): void => {
    if (enCours) return;
    especeStore.getState().fermer();
    especeStore.setState({ dernierResultat: null });
    onFerme();
  };

  const surTouche = (e: KeyboardEvent<HTMLFormElement>): void => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    annuler();
  };

  const enregistrer = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (desactive || bloque) return;
    // Les erreurs sont déjà sous leurs champs : le focus sur le premier les annonce.
    formulaire.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    void especeStore.getState().valider();
  };

  return (
    <form
      ref={formulaire}
      className="panneau-geste espece-bloc espece-panneau"
      aria-labelledby="panneau-espece-titre"
      aria-busy={enCours}
      noValidate
      onSubmit={enregistrer}
      onKeyDown={surTouche}
    >
      <h4 id="panneau-espece-titre">Modifier les attributs</h4>
      {bloque ? (
        <div role="alert" className="geste-bandeau">
          <p className="geste-erreur">
            <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{messageIncertain}</span>
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => void especeStore.getState().relireBase()}
          >
            Relire la base
          </button>
        </div>
      ) : null}
      {ici?.type === 'refus' && !bloque ? (
        <p role="alert" className="geste-erreur" ref={refRefus} tabIndex={-1}>
          <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{ici.message}</span>
        </p>
      ) : null}
      <div className="geste-champs">
        {ORDRE_ATTRIBUTS.map((cle) => (
          <ChampAttribut
            key={cle}
            cle={cle}
            origine={edition.origine[cle]}
            champ={saisie[cle]}
            changement={changements.find((c) => c.cle === cle)}
            erreur={controle?.erreurs[cle]}
            propositions={listes.get(cle) ?? []}
            desactive={desactive}
            onChanger={(texte) => especeStore.getState().changer(cle, texte)}
            onVider={() => especeStore.getState().vider(cle)}
            onRetablir={() => especeStore.getState().retablir(cle)}
          />
        ))}
      </div>
      {changements.length > 0 ? (
        <div className="geste-recap espece-recap">
          <p>
            <strong>{pluriel(changements.length, 'changement')}</strong>
          </p>
          <ul>
            {changements.map((c) => (
              <li key={c.cle}>
                {c.libelle} : {c.avant} → {c.apres}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p role="status" className="espece-info">
        {ici?.type === 'info' ? ici.message : ''}
      </p>
      <div className="panneau-geste-pied">
        <button type="button" className="btn-secondaire" disabled={enCours} onClick={annuler}>
          Annuler
        </button>
        <button
          type="submit"
          className="btn"
          disabled={desactive || bloque}
          aria-busy={enCours}
          aria-describedby={raison !== null ? 'espece-raison' : undefined}
        >
          {enCours ? 'Enregistrement…' : 'Enregistrer les attributs'}
        </button>
      </div>
      {raison !== null ? (
        <p id="espece-raison" className="doux">
          {raison}
        </p>
      ) : null}
    </form>
  );
}
