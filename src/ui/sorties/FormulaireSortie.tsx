import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ProblemeSortie } from '../../domaine/sorties/controlerSortie';
import { useEtatBase } from '../../store/baseStore';
import { sortiesStore, useSorties } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { ChampLot } from './ChampLot';

function Problemes({ liste }: { liste: ProblemeSortie[] }) {
  return (
    <>
      {liste.map((p) =>
        p.gravite === 'erreur' ? (
          <p key={p.code} className="sortie-erreur">
            <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{p.message}</span>
          </p>
        ) : (
          <p key={p.code} className="sortie-avertissement">
            <Info size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{p.message}</span>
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

  let bandeau: ReactNode = null;
  if (resultat?.type === 'succes') {
    const ligne = ligneDuLotSucces(resultat.numeroLot);
    bandeau = (
      <div className="sortie-bandeau" role="status">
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
            onChange={(numeroLot) => modifier({ numeroLot })}
          />
          <Problemes liste={de('lot')} />
        </div>
        <div className="sortie-champ">
          <label htmlFor="sortie-date">Date de sortie</label>
          <input
            id="sortie-date"
            type="date"
            value={formulaire.dateIso}
            disabled={desactive}
            onChange={(e) => modifier({ dateIso: e.target.value })}
          />
          <Problemes liste={de('date')} />
        </div>
        <div className="sortie-champ">
          <label htmlFor="sortie-poids">Poids (g)</label>
          <input
            id="sortie-poids"
            type="text"
            inputMode="decimal"
            value={formulaire.poidsTexte}
            disabled={desactive}
            onChange={(e) => modifier({ poidsTexte: e.target.value })}
          />
          <Problemes liste={de('poids', 'stock')} />
        </div>
        <div className="sortie-champ">
          <label htmlFor="sortie-destination">Destination</label>
          <input
            id="sortie-destination"
            type="text"
            list="sortie-destinations"
            value={formulaire.destination}
            disabled={desactive}
            onChange={(e) => modifier({ destination: e.target.value })}
          />
          <datalist id="sortie-destinations">
            {destinations.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          <Problemes liste={de('destination')} />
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
