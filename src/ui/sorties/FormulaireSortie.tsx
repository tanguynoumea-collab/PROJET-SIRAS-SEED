import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { TYPES_SAISIS } from '../../domaine/mouvements/controlerMouvement';
import type { ProblemeMouvement, TypeSaisi } from '../../domaine/mouvements/controlerMouvement';
import { cleIdentifiant } from '../../domaine/stock/identifiant';
import { useEtatBase } from '../../store/baseStore';
import { lotSortieEnAttente, sortiesStore, useSorties } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { focaliserMessage } from '../focusMessage';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { PastilleStatut } from '../stock/PastilleStatut';
import { ChampLot } from './ChampLot';

/** Id stable du message d'un problème : sortie-<champ>-erreur ou sortie-<champ>-avertissement. */
function idProbleme(p: ProblemeMouvement): string {
  return `sortie-${p.champ}-${p.gravite === 'erreur' ? 'erreur' : 'avertissement'}`;
}

/** Regroupe les problèmes de même id (un seul message par id, messages concaténés). */
function regrouper(liste: ProblemeMouvement[]): { id: string; gravite: string; message: string }[] {
  const groupes = new Map<string, { id: string; gravite: string; message: string }>();
  for (const p of liste) {
    const id = idProbleme(p);
    const existant = groupes.get(id);
    if (existant) existant.message += ` ${p.message}`;
    else groupes.set(id, { id, gravite: p.gravite, message: p.message });
  }
  return [...groupes.values()];
}

/** Ids des messages d'une liste, erreurs d'abord, puis avertissements. */
function idsDe(liste: ProblemeMouvement[]): string | undefined {
  const ids = regrouper([
    ...liste.filter((p) => p.gravite === 'erreur'),
    ...liste.filter((p) => p.gravite !== 'erreur'),
  ]).map((g) => g.id);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

/** Attributs d'accessibilité d'un champ : invalide s'il y a une erreur, relié à ses messages. */
function aria(liste: ProblemeMouvement[]): {
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
} {
  return {
    'aria-invalid': liste.some((p) => p.gravite === 'erreur') ? true : undefined,
    'aria-describedby': idsDe(liste),
  };
}

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const majuscule = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const AJUSTEMENT: TypeSaisi = "ajustement d'inventaire";
const TYPES_AVEC_DESTINATION: readonly TypeSaisi[] = [
  'sortie chantier',
  'semis pépinière',
  'vente',
];

/** Problèmes d'un champ ; `alerte` les annonce aussitôt (refus par statut près du champ Lot). */
function Problemes({ liste, alerte }: { liste: ProblemeMouvement[]; alerte?: boolean }) {
  return (
    <>
      {regrouper(liste).map((g) =>
        g.gravite === 'erreur' ? (
          <p key={g.id} id={g.id} className="sortie-erreur" role={alerte ? 'alert' : undefined}>
            <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{g.message}</span>
          </p>
        ) : (
          <p key={g.id} id={g.id} className="sortie-avertissement">
            <Info size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{g.message}</span>
          </p>
        ),
      )}
    </>
  );
}

export function FormulaireSortie() {
  const etat = useEtatBase();
  const formulaire = useSorties((s) => s.formulaire);
  const enCours = useSorties((s) => s.enregistrementEnCours);
  const bloque = useSorties((s) => s.bloqueJusquaRelecture);
  const messageIncertain = useSorties((s) => s.messageIncertain);
  const resultat = useSorties((s) => s.dernierResultat);
  const enAttente = useSorties((s) => lotSortieEnAttente(s) !== null);
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const controle = useMemo(
    () => sortiesStore.getState().controler(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formulaire, etat],
  );
  const permission = sortiesStore.getState().permission();
  const modifier = sortiesStore.getState().modifier;
  const indisponible = !permission.permis || etat.statut !== 'pret';
  // Le succès vide le formulaire : ce qui serait tapé pendant l'écriture serait perdu (10.1.1 D-06).
  const desactive = indisponible || enCours === 'sortie';

  const problemes = controle?.problemes ?? [];
  const de = (...champs: ProblemeMouvement['champ'][]): ProblemeMouvement[] =>
    problemes.filter((p) => champs.includes(p.champ));
  // Refus par statut (champ 'type') et sortie de brut : affichés près du champ Lot, qui dit pourquoi.
  const problemesLot = de('lot', 'type', 'brut');
  const problemesDate = de('date');
  const problemesMasse = de('masse');
  const problemesDestination = de('destination');
  const problemesMotif = de('motif');

  const listes = etat.statut === 'pret' ? etat.base.classeurV2?.listes : undefined;
  const destinations = listes?.destinations ?? [];
  const motifs = listes?.motifs ?? [];
  const type = formulaire.type;
  const estAjustement = type === AJUSTEMENT;
  const avecDestination = TYPES_AVEC_DESTINATION.includes(type);
  const texteDestination = formulaire.destination.trim();
  const horsListe = problemes.some(
    (p) => p.code === 'destination_hors_liste' || p.code === 'destination_hors_liste_confirmee',
  );
  const candidats = controle?.candidatsDestination ?? [];
  const lot = controle?.lot ?? null;

  const ligneDuLotSucces = (identifiant: string): number | null => {
    if (etat.statut !== 'pret' || !etat.vue) return null;
    const lots = etat.vue.parCle.get(cleIdentifiant(identifiant));
    return lots?.length === 1 ? (lots[0]?.ligne ?? null) : null;
  };

  const peutEnregistrer =
    controle?.pret === true && enCours === null && !bloque && permission.permis;
  // Le bouton n'est jamais désactivé sans que sa raison soit écrite à côté.
  let raisonBouton: string | null = null;
  if (!peutEnregistrer && enCours === null) {
    if (!permission.permis)
      raisonBouton = permission.raison ?? "Votre base n'est pas encore ouverte.";
    else if (bloque) raisonBouton = 'Relisez la base avant de continuer.';
    else if (controle?.doublon === true && !formulaire.doublonConfirme)
      raisonBouton = 'Confirmez le mouvement en double ci-dessus.';
    else raisonBouton = 'Complétez les champs signalés ci-dessus.';
  }

  // Une annulation se demande tout en bas de l'écran : son issue s'affiche ici, le focus y mène, sauf
  // si un champ est en cours de saisie : la fin de la frappe serait perdue (FIAB-204).
  const zoneResultat = useRef<HTMLDivElement>(null);
  const resultatVu = useRef(resultat);
  useEffect(() => {
    if (resultat === resultatVu.current) return;
    resultatVu.current = resultat;
    if (resultat !== null) focaliserMessage(zoneResultat.current);
  }, [resultat]);

  let succes: ReactNode = null;
  let bandeau: ReactNode = null;
  if (resultat?.type === 'succes') {
    const ligne = ligneDuLotSucces(resultat.identifiant);
    succes = (
      <div className="sortie-bandeau">
        <p className="sortie-succes">
          <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{resultat.message}</span>
        </p>
        <div className="sortie-actions">
          {ligne !== null ? (
            <button type="button" className="btn btn-secondaire" onClick={() => ouvrirLot(ligne)}>
              Voir la fiche du lot
            </button>
          ) : null}
          <button
            type="button"
            className="btn"
            onClick={() => {
              sortiesStore.getState().reinitialiser();
              // Le bouton pressé disparaît avec le message.
              document.getElementById('sortie-lot')?.focus();
            }}
          >
            Nouveau mouvement
          </button>
        </div>
      </div>
    );
  } else if (resultat?.type === 'refus' && !bloque) {
    bandeau = (
      <div className="sortie-bandeau">
        <p className="sortie-erreur" role="alert">
          <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{resultat.message}</span>
        </p>
        {enAttente ? (
          <div className="sortie-actions">
            <button
              type="button"
              className="btn btn-secondaire"
              onClick={() => {
                sortiesStore.getState().abandonner();
                document.getElementById('sortie-lot')?.focus();
              }}
            >
              Abandonner la saisie
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section className="carte" aria-labelledby="titre-nouveau-mouvement">
      <h3 id="titre-nouveau-mouvement">Nouveau mouvement</h3>
      {indisponible ? (
        <p className="sortie-etat">{permission.raison ?? "Votre base n'est pas encore ouverte."}</p>
      ) : null}
      <div ref={zoneResultat} tabIndex={-1}>
        <div role="status" className="sortie-annonce">
          {succes}
        </div>
        {bandeau}
        {bloque ? (
          <div className="sortie-bandeau">
            <p className="sortie-erreur" role="alert">
              <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{messageIncertain}</span>
            </p>
            <div className="sortie-actions">
              <BoutonRelire relire={() => sortiesStore.getState().relireBase()} />
            </div>
          </div>
        ) : null}
      </div>
      <div className="sortie-champs">
        <div className="sortie-champ-large">
          <ChampLot
            valeur={formulaire.lot}
            desactive={desactive}
            invalide={problemesLot.some((p) => p.gravite === 'erreur')}
            decritPar={idsDe(problemesLot)}
            onChange={(identifiant) => modifier({ lot: identifiant })}
          />
          {lot !== null ? (
            <p className="sortie-etat-lot">
              <PastilleStatut statut={lot.statut} />
              {lot.famille === 'a_trier' ? (
                <span className="donnees">
                  {lot.lot.masseBruteG === null
                    ? 'masse brute inconnue'
                    : `masse brute ${nombre.format(lot.lot.masseBruteG)} g`}
                </span>
              ) : lot.famille === 'disponible' || lot.famille === 'epuise' ? (
                <span className="donnees">{`restant ${nombre.format(lot.restantG ?? 0)} g`}</span>
              ) : null}
            </p>
          ) : null}
          <Problemes liste={problemesLot} alerte />
          {controle?.doublon === true ? (
            <label>
              <input
                type="checkbox"
                checked={formulaire.doublonConfirme}
                disabled={desactive}
                onChange={(e) => modifier({ doublonConfirme: e.target.checked })}
              />{' '}
              Enregistrer quand même ce second mouvement
            </label>
          ) : null}
          {controle?.brutPossible === true && !estAjustement ? (
            <div className="sortie-brut">
              <label>
                <input
                  type="checkbox"
                  checked={formulaire.brut}
                  disabled={desactive}
                  aria-describedby="sortie-brut-aide"
                  onChange={(e) => modifier({ brut: e.target.checked })}
                />{' '}
                Sortie de brut (exception)
              </label>
              <p id="sortie-brut-aide" className="doux">
                Ce lot n'est pas encore trié : la masse sortira de la masse brute.
              </p>
            </div>
          ) : null}
        </div>
        <div className="sortie-champ">
          <label htmlFor="sortie-type">Type</label>
          <select
            id="sortie-type"
            value={type}
            disabled={desactive}
            onChange={(e) => modifier({ type: e.target.value as TypeSaisi })}
          >
            {TYPES_SAISIS.map((t) => (
              <option key={t} value={t}>
                {majuscule(t)}
              </option>
            ))}
          </select>
        </div>
        <div className="sortie-champ">
          <label htmlFor="sortie-date">Date du mouvement</label>
          <input
            id="sortie-date"
            type="date"
            value={formulaire.dateIso}
            disabled={desactive}
            {...aria(problemesDate)}
            onChange={(e) => modifier({ dateIso: e.target.value })}
          />
          <Problemes liste={problemesDate} />
        </div>
        <div className="sortie-champ">
          <label htmlFor="sortie-masse">Masse (g)</label>
          <input
            id="sortie-masse"
            type="text"
            inputMode="decimal"
            value={formulaire.masseTexte}
            disabled={desactive}
            {...aria(problemesMasse)}
            onChange={(e) => modifier({ masseTexte: e.target.value })}
          />
          <Problemes liste={problemesMasse} />
        </div>
        {estAjustement ? (
          <>
            <fieldset className="sortie-champ sortie-sens">
              <legend>Sens</legend>
              {(['en moins', 'en plus'] as const).map((sens) => (
                <label key={sens}>
                  <input
                    type="radio"
                    name="sortie-sens"
                    value={sens}
                    checked={formulaire.sens === sens}
                    disabled={desactive}
                    onChange={() => modifier({ sens })}
                  />{' '}
                  {sens}
                </label>
              ))}
            </fieldset>
            <div className="sortie-champ">
              <label htmlFor="sortie-motif">Motif</label>
              <input
                id="sortie-motif"
                type="text"
                value={formulaire.motif}
                disabled={desactive}
                aria-describedby={
                  ['sortie-ajustement-aide', idsDe(problemesMotif)].filter(Boolean).join(' ') ||
                  undefined
                }
                aria-invalid={problemesMotif.some((p) => p.gravite === 'erreur') ? true : undefined}
                onChange={(e) => modifier({ motif: e.target.value })}
              />
              <Problemes liste={problemesMotif} />
              <p id="sortie-ajustement-aide" className="doux">
                La masse triée enregistrée ne se modifie pas ; un ajustement garde la trace de la
                correction.
              </p>
            </div>
          </>
        ) : null}
        {type === 'élimination' ? (
          <div className="sortie-champ">
            <label htmlFor="sortie-motif">Motif</label>
            <select
              id="sortie-motif"
              value={formulaire.motif}
              disabled={desactive}
              {...aria(problemesMotif)}
              onChange={(e) => modifier({ motif: e.target.value })}
            >
              <option value="">Choisir un motif</option>
              {motifs.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <Problemes liste={problemesMotif} />
          </div>
        ) : null}
        {avecDestination ? (
          <div className="sortie-champ">
            <label htmlFor="sortie-destination">Destination</label>
            <input
              id="sortie-destination"
              type="text"
              list="sortie-destinations"
              value={formulaire.destination}
              disabled={desactive}
              {...aria(problemesDestination)}
              onChange={(e) => modifier({ destination: e.target.value })}
            />
            <datalist id="sortie-destinations">
              {destinations.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
            <Problemes liste={problemesDestination} />
            {candidats.length > 0 ? (
              <div className="sortie-actions">
                {candidats.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="btn btn-secondaire"
                    disabled={desactive}
                    onClick={() => modifier({ destination: c })}
                  >
                    {c}
                  </button>
                ))}
              </div>
            ) : null}
            {horsListe && texteDestination !== '' ? (
              <label>
                <input
                  type="checkbox"
                  checked={formulaire.destinationHorsListeConfirmee}
                  disabled={desactive}
                  onChange={(e) => modifier({ destinationHorsListeConfirmee: e.target.checked })}
                />{' '}
                Écrire « {texteDestination} » telle quelle, hors liste
              </label>
            ) : null}
          </div>
        ) : null}
        <div className="sortie-champ">
          <label htmlFor="sortie-remarque">Remarque (facultative)</label>
          <input
            id="sortie-remarque"
            type="text"
            value={formulaire.remarque}
            disabled={desactive}
            onChange={(e) => modifier({ remarque: e.target.value })}
          />
        </div>
      </div>
      <button
        type="button"
        className="btn"
        disabled={!peutEnregistrer}
        aria-describedby={raisonBouton !== null ? 'sortie-raison-bouton' : undefined}
        onClick={() => void sortiesStore.getState().valider()}
      >
        {enCours === 'sortie' ? 'Enregistrement…' : 'Enregistrer le mouvement'}
      </button>
      {raisonBouton !== null ? (
        <p id="sortie-raison-bouton" className="doux">
          {raisonBouton}
        </p>
      ) : null}
      <p className="doux">L'Excel se télécharge depuis Exporter l'Excel.</p>
    </section>
  );
}
