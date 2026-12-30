import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { ligneEspeceDuLot } from '../../domaine/especes/ficheEspece';
import { construireFicheLot } from '../../domaine/fiche/ficheLot';
import type { ActionFiche } from '../../domaine/fiche/ficheLot';
import { analyserPoids } from '../../domaine/mouvements/masse';
import { useRaisonSortie, useRaisonVerrou } from '../../store/attente';
import { baseStore, useEtatBase } from '../../store/baseStore';
import { gesteStore, useGeste } from '../../store/gesteStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { focaliserMessage } from '../focusMessage';
import { formaterGrammes } from '../formats';
import { BoutonRelire } from '../reglages/BoutonRelire';
import '../tableau/cartesDroite.css';
import { BlocMouvements, BlocRenseignements, BlocTests } from './BlocsFicheLot';
import { EtiquetteLot } from './EtiquetteLot';
import { GESTES_DU_MENU, ID_RAISON_ACTIONS, MenuAutresActions } from './MenuAutresActions';
import { PanneauGeste } from './PanneauGeste';
import { PastilleStatut } from './PastilleStatut';
import { PhotoLot } from './PhotoLot';

const DUREE_CHUTE_MS = 400;

const LIBELLES_PRINCIPALE: Record<ActionFiche, string> = {
  enregistrer_sortie: 'Enregistrer une sortie',
  enregistrer_tri: 'Enregistrer le tri',
  enregistrer_masse_triee: 'Enregistrer la masse triée',
};

type Origine = 'principal' | 'menu' | 'tests';

/** La masse en cours de saisie, telle que l'étiquette la montre ; rien tant qu'elle ne se lit pas. */
function masseSaisie(texte: string): string | null {
  const masse = analyserPoids(texte);
  return masse !== null && masse > 0 ? formaterGrammes(masse) : null;
}

const mouvementReduit = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function FicheLotVue({ ligne }: { ligne: number }) {
  const etat = useEtatBase();
  const baseARelire = baseStore((s) => s.baseARelire);
  const fermerLot = useUiStore((s) => s.fermerLot);
  const ouvrirSortie = useUiStore((s) => s.ouvrirSortie);
  const ouvrirEspece = useUiStore((s) => s.ouvrirEspece);
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const vue = etat.statut === 'pret' ? etat.vue : null;
  const classeurV2 = etat.statut === 'pret' ? etat.base.classeurV2 : null;
  const fiche = useMemo(
    () => (vue && classeurV2 ? construireFicheLot(vue, classeurV2.listes, ligne) : null),
    [vue, classeurV2, ligne],
  );

  const geste = useGeste((g) => g.geste);
  const lotGeste = useGeste((g) => g.lotGeste);
  // Abonné au formulaire : l'aperçu du tampon suit la saisie.
  const formulaire = useGeste((g) => g.formulaire);
  const dernierResultat = useGeste((g) => g.dernierResultat);
  const raisonVerrou = useRaisonVerrou();
  const verrouSortie = useRaisonSortie();
  const refPrincipal = useRef<HTMLButtonElement>(null);
  const refMenu = useRef<HTMLButtonElement>(null);
  const refTests = useRef<HTMLButtonElement>(null);
  const refSucces = useRef<HTMLParagraphElement>(null);
  const refFiche = useRef<HTMLElement>(null);
  const resultatVu = useRef(dernierResultat);
  const minuteurFocus = useRef<ReturnType<typeof setTimeout> | null>(null);
  const origine = useRef<Origine>('principal');
  const [tamponQuiTombe, setTamponQuiTombe] = useState<string | null>(null);
  const dernierTampon = useRef<{ ligne: number; tampon: string } | null>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tamponFiche = fiche?.etiquette.tampon ?? null;
  const succes =
    dernierResultat !== null &&
    dernierResultat.type === 'succes' &&
    dernierResultat.ligne === ligne;

  // La ligne ne suffit pas à identifier le lot : la base relue peut avoir été réordonnée.
  const gesteIci =
    geste !== null &&
    fiche !== null &&
    geste.ligne === fiche.ligne &&
    lotGeste === fiche.lot.lot.identifiant;

  // Le geste ouvert vise un autre lot, ou le lot a disparu : il est fermé, sauf pendant une écriture
  // ou tant qu'un refus attend (10.1 D-03).
  useEffect(() => {
    if (geste !== null && !gesteIci) gesteStore.getState().quitter();
  }, [geste, gesteIci, dernierResultat]);

  // Le tampon qui tombe : seulement après un enregistrement réussi qui l'a retiré.
  useEffect(() => {
    if (tamponFiche !== null) {
      dernierTampon.current = { ligne, tampon: tamponFiche };
      return;
    }
    const avant = dernierTampon.current;
    if (avant === null || avant.ligne !== ligne || !succes) return;
    dernierTampon.current = null;
    if (mouvementReduit()) return;
    setTamponQuiTombe(avant.tampon);
    if (minuteur.current !== null) clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => setTamponQuiTombe(null), DUREE_CHUTE_MS);
  }, [tamponFiche, succes, ligne]);

  // DR2-B2 : le bouton d'origine disparaît avec le changement de statut ; le focus va à la nouvelle
  // action principale, sinon au message de succès, jamais au détriment d'un champ en cours de saisie
  // (10.1 D-06). Un succès déjà présent au montage ne déclenche rien.
  useEffect(() => {
    if (dernierResultat === resultatVu.current) return;
    resultatVu.current = dernierResultat;
    if (dernierResultat?.type !== 'succes' || dernierResultat.ligne !== ligne) return;
    if (minuteurFocus.current !== null) clearTimeout(minuteurFocus.current);
    minuteurFocus.current = setTimeout(() => {
      const p = refPrincipal.current;
      focaliserMessage(p && !p.disabled ? p : refSucces.current);
    }, 0);
  }, [dernierResultat, ligne]);

  useEffect(
    () => () => {
      if (minuteur.current !== null) clearTimeout(minuteur.current);
      if (minuteurFocus.current !== null) clearTimeout(minuteurFocus.current);
    },
    [],
  );

  // Le lien pressé disparaît avec le lot quitté : le focus va à la fiche ouverte, sans défiler.
  const ouvrirLotLie = (suivant: number): void => {
    ouvrirLot(suivant);
    refFiche.current?.focus({ preventScroll: true });
  };

  const retour = (
    <button type="button" className="btn btn-discret" onClick={fermerLot}>
      <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
      Retour à la liste
    </button>
  );

  if (fiche === null) {
    // 04.5 D-05 : « n'existe plus » seulement sur une base à jour ; sinon le lot vient peut-être d'être écrit.
    if (etat.statut !== 'pret' || baseARelire || etat.base.repli) {
      return (
        <article className="carte fiche">
          <p>Ce lot n'apparaît pas dans la base affichée. Relisez la base.</p>
          <BoutonRelire />
          {retour}
        </article>
      );
    }
    return (
      <article className="carte fiche">
        <p>Ce lot n'existe plus dans votre base.</p>
        {retour}
      </article>
    );
  }

  const ligneEspece = classeurV2
    ? ligneEspeceDuLot(classeurV2.attributsEspeces, fiche.lot.cleEspece)
    : null;
  const panneauOuvert = gesteIci;
  const rendreFocus = () => {
    const ref = { principal: refPrincipal, menu: refMenu, tests: refTests }[origine.current];
    setTimeout(() => (ref.current ?? refPrincipal.current ?? refMenu.current)?.focus(), 0);
  };
  const ouvrirGeste = (type: 'tri' | 'masse_triee' | 'test', depuis: Origine) => {
    origine.current = depuis;
    gesteStore.getState().ouvrir(type, fiche.ligne);
  };
  const actionPrincipale = (): void => {
    origine.current = 'principal';
    if (fiche.actionPrincipale === 'enregistrer_sortie') ouvrirSortie(fiche.ligne);
    else if (fiche.actionPrincipale === 'enregistrer_tri') ouvrirGeste('tri', 'principal');
    else if (fiche.actionPrincipale === 'enregistrer_masse_triee')
      ouvrirGeste('masse_triee', 'principal');
  };
  // Aperçu : une masse triée valide fait pâlir le tampon À TRIER (il part au prochain statut).
  let tamponSortant = false;
  let masseEtiquette: string | null = null;
  if (panneauOuvert && (geste.type === 'tri' || geste.type === 'masse_triee')) {
    masseEtiquette = masseSaisie(formulaire.masseTexte);
    const c = formulaire === null ? null : gesteStore.getState().controler();
    tamponSortant =
      c !== null &&
      c.pret &&
      fiche.etiquette.tampon !== null &&
      !['À trier', 'Masse inconnue'].includes(c.statutApres ?? '');
  }
  const permission = sortiesStore.getState().permission();
  // Un geste attend sur un autre lot, ou une écriture est en cours : aucun autre geste ne s'ouvre
  // (10.1 D-04). « Enregistrer une sortie » n'en est pas un : elle a sa propre raison (10.1.1 D-04).
  const principaleEstGeste =
    fiche.actionPrincipale !== null && fiche.actionPrincipale !== 'enregistrer_sortie';
  const raisonGestes =
    principaleEstGeste || fiche.autresActions.some((a) => GESTES_DU_MENU.has(a))
      ? raisonVerrou
      : null;
  const principaleEstSortie = fiche.actionPrincipale === 'enregistrer_sortie';
  const raisonSortie =
    principaleEstSortie || fiche.autresActions.some((a) => !GESTES_DU_MENU.has(a))
      ? verrouSortie
      : null;
  const principaleBloquee =
    !permission.permis ||
    (principaleEstGeste && raisonGestes !== null) ||
    (principaleEstSortie && raisonSortie !== null);
  // Une seule raison à la fois : celle de la base d'abord.
  const raisonActions =
    (fiche.actionPrincipale !== null && !permission.permis ? permission.raison : null) ??
    raisonGestes ??
    raisonSortie;
  const negatif = fiche.controles.find((c) => c.code === 'restant_negatif');
  const aTrier = fiche.statut === 'À trier';
  const secondaire = [
    fiche.masseBruteTexte !== null ? `Masse brute ${fiche.masseBruteTexte}` : null,
    !aTrier && fiche.masseTrieeTexte !== null ? `Masse triée ${fiche.masseTrieeTexte}` : null,
    fiche.grainesTexte,
  ].filter((x): x is string => x !== null);

  return (
    <article
      ref={refFiche}
      tabIndex={-1}
      className="carte fiche"
      aria-label={`Fiche du lot ${fiche.etiquette.numeroGroupe}`}
    >
      {retour}
      <EtiquetteLot
        code={fiche.etiquette.code}
        numeroGroupe={fiche.etiquette.numeroGroupe}
        espece={fiche.etiquette.espece}
        site={fiche.etiquette.lieu}
        dateReception={fiche.etiquette.dateReception}
        masseTriee={masseEtiquette}
        tampon={tamponQuiTombe ?? fiche.etiquette.tampon}
        famille={fiche.etiquette.famille}
        tamponSortant={tamponSortant}
        tamponTombe={tamponQuiTombe !== null}
      />
      {ligneEspece !== null ? (
        <button type="button" className="lien-carte" onClick={() => ouvrirEspece(ligneEspece)}>
          Voir l'espèce
        </button>
      ) : null}
      {succes && dernierResultat !== null ? (
        <p role="status" className="doux" ref={refSucces} tabIndex={-1}>
          {dernierResultat.message}
        </p>
      ) : null}
      {panneauOuvert ? <PanneauGeste ligne={fiche.ligne} onFerme={rendreFocus} /> : null}

      <section className="fiche-bloc" aria-label="Stock">
        <p>
          <PastilleStatut statut={fiche.statut} />
        </p>
        <p className="doux">Stock restant (trié)</p>
        <p className="donnees fiche-grand">{fiche.restantTexte ?? '—'}</p>
        <p className="donnees">
          {secondaire.join(' · ')}
          {aTrier ? (
            <>
              {secondaire.length > 0 ? ' · ' : ''}Masse triée{' '}
              <PastilleStatut statut="À trier" libelle="pas encore trié" />
            </>
          ) : null}
        </p>
        {fiche.sortiBrutTexte !== null ? <p className="doux">{fiche.sortiBrutTexte}</p> : null}
        {negatif ? (
          <p className="fiche-a-verifier">
            <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
            {negatif.libelle}
          </p>
        ) : null}
      </section>

      {panneauOuvert ? null : (
        <div className="fiche-bloc fiche-actions">
          {fiche.actionPrincipale !== null ? (
            <button
              type="button"
              ref={refPrincipal}
              className="btn"
              disabled={principaleBloquee}
              title={permission.raison ?? undefined}
              aria-describedby={
                principaleBloquee && raisonActions !== null ? ID_RAISON_ACTIONS : undefined
              }
              onClick={actionPrincipale}
            >
              {LIBELLES_PRINCIPALE[fiche.actionPrincipale]}
            </button>
          ) : null}
          {/* Avant le menu : ouvert, il recouvre ce qui le suit. */}
          {raisonActions !== null ? (
            <p id={ID_RAISON_ACTIONS} className="doux">
              {raisonActions}
            </p>
          ) : null}
          <MenuAutresActions
            ligne={fiche.ligne}
            actions={fiche.autresActions}
            boutonRef={refMenu}
            raisonGestes={raisonGestes}
            raisonSortie={raisonSortie}
            onChoix={() => {
              origine.current = 'menu';
            }}
          />
          {fiche.texteSansAction !== null ? <p className="doux">{fiche.texteSansAction}</p> : null}
          {fiche.noteCloture !== null ? <p className="doux">{fiche.noteCloture}</p> : null}
        </div>
      )}

      <BlocMouvements lignes={fiche.mouvements} />
      <BlocTests
        lignes={fiche.tests}
        boutonRef={refTests}
        raisonTest={raisonVerrou}
        onSaisirTest={
          !panneauOuvert && fiche.autresActions.includes('saisir_test')
            ? () => ouvrirGeste('test', 'tests')
            : undefined
        }
      />

      <BlocRenseignements lignes={fiche.renseignements} onOuvrirLot={ouvrirLotLie} />

      <details className="fiche-bloc" open={fiche.controles.length > 0}>
        <summary>Contrôles ({fiche.controles.length})</summary>
        {fiche.controles.length === 0 ? (
          <p className="doux">Aucun contrôle signalé.</p>
        ) : (
          <ul className="fiche-controles">
            {fiche.controles.map((c, i) => (
              <li key={`${c.code}-${i}`}>
                <strong>{c.libelle}</strong>
                <span className="doux"> {c.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </details>

      <details className="fiche-bloc">
        <summary>Fiche d'origine</summary>
        <PhotoLot key={fiche.ligne} cle={fiche.identifiant} />
      </details>
    </article>
  );
}
