import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ProblemeSortie } from '../../domaine/sorties/controlerSortie';
import { useEtatBase } from '../../store/baseStore';
import { sortiesStore, useSorties } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { ChampLot } from './ChampLot';

/** Id stable du message d'un problème : sortie-<champ>-erreur ou sortie-<champ>-avertissement. */
function idProbleme(p: ProblemeSortie): string {
  return `sortie-${p.champ}-${p.gravite === 'erreur' ? 'erreur' : 'avertissement'}`;
}

/** Regroupe les problèmes de même id (un seul message par id, messages concaténés). */
function regrouper(liste: ProblemeSortie[]): { id: string; gravite: string; message: string }[] {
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
function idsDe(liste: ProblemeSortie[]): string | undefined {
  const ids = regrouper([
    ...liste.filter((p) => p.gravite === 'erreur'),
    ...liste.filter((p) => p.gravite !== 'erreur'),
  ]).map((g) => g.id);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

/** Attributs d'accessibilité d'un champ : invalide s'il y a une erreur, relié à ses messages. */
function aria(liste: ProblemeSortie[]): {
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
} {
  return {
    'aria-invalid': liste.some((p) => p.gravite === 'erreur') ? true : undefined,
    'aria-describedby': idsDe(liste),
  };
}

function Problemes({ liste }: { liste: ProblemeSortie[] }) {
  return (
    <>
      {regrouper(liste).map((g) =>
        g.gravite === 'erreur' ? (
          <p key={g.id} id={g.id} className="sortie-erreur">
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
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const controle = useMemo(
    () => sortiesStore.getState().controler(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formulaire, etat],
  );
  const permission = sortiesStore.getState().permission();
  const modifier = sortiesStore.getState().modifier;
  const desactive = !permission.permis || etat.statut !== 'pret';

  const problemes = controle?.problemes ?? [];
  const de = (...champs: ProblemeSortie['champ'][]): ProblemeSortie[] =>
    problemes.filter((p) => champs.includes(p.champ));
  const problemesLot = de('lot');
  const problemesDate = de('date');
  const problemesPoids = de('poids', 'stock');
  const problemesDestination = de('destination');

  const destinations = etat.statut === 'pret' ? etat.base.classeur.listes.destinations : [];
  const texteDestination = formulaire.destination.trim();
  const horsListe = problemes.some(
    (p) => p.code === 'destination_hors_liste' || p.code === 'destination_hors_liste_confirmee',
  );
  const candidats = controle?.candidatsDestination ?? [];

  const ligneDuLotSucces = (numero: string): number | null => {
    if (etat.statut !== 'pret' || etat.index.occurrencesNumero.get(numero) !== 1) return null;
    return etat.index.lignes.find((l) => l.numeroLot === numero)?.ligne ?? null;
  };

  const peutEnregistrer =
    controle?.pret === true && enCours === null && !bloque && permission.permis;

  let succes: ReactNode = null;
  let bandeau: ReactNode = null;
  if (resultat?.type === 'succes') {
    const ligne = ligneDuLotSucces(resultat.numeroLot);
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
            onClick={() => sortiesStore.getState().reinitialiser()}
          >
            Nouvelle sortie
          </button>
        </div>
      </div>
    );
  } else if (resultat?.type === 'refus' && !bloque) {
    bandeau = (
      <p className="sortie-erreur" role="alert">
        <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>{resultat.message}</span>
      </p>
    );
  }

  return (
    <section className="carte" aria-labelledby="titre-nouvelle-sortie">
      <h3 id="titre-nouvelle-sortie">Nouvelle sortie</h3>
      {desactive ? (
        <p className="sortie-etat">{permission.raison ?? "Votre base n'est pas encore ouverte."}</p>
      ) : null}
      <div role="status" className="sortie-annonce">
        {succes}
      </div>
      {bandeau}
      {bloque ? (
        <div className="sortie-bandeau" role="alert">
          <p className="sortie-erreur">
            <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{messageIncertain}</span>
          </p>
          <div className="sortie-actions">
            <button
              type="button"
              className="btn"
              onClick={() => void sortiesStore.getState().relireBase()}
            >
              Relire la base
            </button>
          </div>
        </div>
      ) : null}
      <div className="sortie-champs">
        <div>
          <ChampLot
            valeur={formulaire.numeroLot}
            desactive={desactive}
            invalide={problemesLot.some((p) => p.gravite === 'erreur')}
            decritPar={idsDe(problemesLot)}
            onChange={(numeroLot) => modifier({ numeroLot })}
          />
          <Problemes liste={problemesLot} />
        </div>
        <div className="sortie-champ">
          <label htmlFor="sortie-date">Date de sortie</label>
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
          <label htmlFor="sortie-poids">Poids (g)</label>
          <input
            id="sortie-poids"
            type="text"
            inputMode="decimal"
            value={formulaire.poidsTexte}
            disabled={desactive}
            {...aria(problemesPoids)}
            onChange={(e) => modifier({ poidsTexte: e.target.value })}
          />
          <Problemes liste={problemesPoids} />
        </div>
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
                onChange={(e) => modifier({ destinationHorsListeConfirmee: e.target.checked })}
              />{' '}
              Écrire « {texteDestination} » telle quelle, hors liste
            </label>
          ) : null}
        </div>
        <div className="sortie-champ">
          <label htmlFor="sortie-remarque">Remarque</label>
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
        onClick={() => void sortiesStore.getState().valider()}
      >
        {enCours === 'sortie' ? 'Enregistrement…' : 'Enregistrer la sortie'}
      </button>
      <p className="doux">L'Excel se télécharge depuis Exporter l'Excel.</p>
    </section>
  );
}
