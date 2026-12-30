import { useState } from 'react';
import { useEtatBase } from '../../store/baseStore';
import { PLAFOND_LECTURE_PAR_CLIC, receptionStore, useReception } from '../../store/receptionStore';
import { useUiStore } from '../../store/uiStore';
import { EtiquetteLot } from '../stock/EtiquetteLot';
import { AjoutPhotos } from './AjoutPhotos';
import { EcranValidation } from './EcranValidation';
import { ListeFiches } from './ListeFiches';
import './reception.css';

const MESSAGE_QUOTA = 'Claude ne peut plus lire pour l’instant. Saisir à la main ?';

export function EcranReception() {
  const ficheOuverte = useUiStore((s) => s.ficheOuverte);
  const ouvrirFiche = useUiStore((s) => s.ouvrirFiche);
  const fiches = useReception((s) => s.fiches);
  const arret = useReception((s) => s.arret);
  const lectureEnCours = useReception((s) => s.lectureEnCours);
  const dispo = useReception((s) => s.disponibilites);
  const statut = useReception((s) => s.statut);
  const etatBase = useEtatBase();
  const [erreurManuelle, setErreurManuelle] = useState<string | null>(null);

  if (ficheOuverte !== null) return <EcranValidation ficheId={ficheOuverte} />;

  // 04.5 D-08 : tant que la file n'est pas lue, des messages vrais (base en chargement ou en erreur).
  if (statut === 'inactif' || statut === 'chargement') {
    return (
      <section className="reception" aria-label="Réception">
        {etatBase.statut === 'erreur' && etatBase.code === 'format_ancien' ? (
          // La raison est déjà dans le bandeau d'alerte du Shell : une seule fois (D-13).
          <p className="doux">Vos fiches s'afficheront ici une fois la base ouverte.</p>
        ) : etatBase.statut === 'erreur' ? (
          <p role="alert" className="reception-erreur">
            {etatBase.message}
          </p>
        ) : (
          <p role="status" className="doux">
            {etatBase.statut === 'pret' ? 'Lecture de vos fiches…' : 'Chargement de votre base…'}
          </p>
        )}
      </section>
    );
  }

  // 04.5 D-01 : une file illisible ne se montre jamais vide.
  if (statut === 'erreur') {
    return (
      <section className="reception" aria-label="Réception">
        <div className="reception-arret" role="alert">
          <p>Vos fiches en cours n'ont pas pu être lues.</p>
          <button
            type="button"
            className="btn"
            onClick={() => void receptionStore.getState().reessayerFile()}
          >
            Réessayer
          </button>
        </div>
        <AjoutPhotos variante="compact" />
      </section>
    );
  }

  const saisirAMain = async (): Promise<void> => {
    setErreurManuelle(null);
    try {
      const id = await receptionStore.getState().creerFicheManuelle();
      ouvrirFiche(id);
    } catch (e) {
      setErreurManuelle(e instanceof Error ? e.message : 'La saisie à la main est indisponible.');
    }
  };

  const boutonManuel = (
    <button
      type="button"
      className="btn-secondaire"
      disabled={!dispo.saisieManuelle.permis}
      aria-describedby={dispo.saisieManuelle.permis ? undefined : 'raison-manuelle'}
      onClick={() => void saisirAMain()}
    >
      Saisir à la main
    </button>
  );
  const raisonManuelle = dispo.saisieManuelle.permis ? null : (
    <p id="raison-manuelle" className="doux">
      {dispo.saisieManuelle.raison}
    </p>
  );
  const erreur =
    erreurManuelle !== null ? (
      <p role="alert" className="reception-erreur">
        {erreurManuelle}
      </p>
    ) : null;

  if (fiches.length === 0) {
    return (
      <section className="reception reception-vide" aria-label="Réception">
        <div className="reception-vide-actions">
          <AjoutPhotos variante="principal" />
          <p className="doux reception-glisser">ou glissez des photos</p>
          <p className="doux">Cadrez la fiche entière.</p>
          {boutonManuel}
          {raisonManuelle}
          {erreur}
        </div>
        <figure className="reception-fantome">
          <EtiquetteLot
            code={null}
            numeroGroupe="LOT 26 _ _ _ _"
            espece="Espèce"
            site="Site"
            dateReception={null}
            masseTriee="…"
            variante="fantome"
          />
          <figcaption className="doux">ce que deviendra votre fiche</figcaption>
        </figure>
      </section>
    );
  }

  const aValider = fiches.filter((f) => f.statut === 'a_valider').length;
  const aLire = fiches.filter((f) => f.statut === 'a_lire').length;
  const nbLecture = Math.min(aLire, PLAFOND_LECTURE_PAR_CLIC);
  const titre = `${fiches.length} ${fiches.length > 1 ? 'fiches' : 'fiche'} · ${aValider} à valider`;
  const quota = arret?.raison === 'quota';

  return (
    <section className="reception" aria-label="Réception">
      <div className="reception-entete">
        <h3>{titre}</h3>
        <AjoutPhotos variante="compact" />
      </div>
      {arret !== null ? (
        <div className="reception-arret" role="alert">
          <p>{quota ? MESSAGE_QUOTA : arret.message}</p>
          {quota ? boutonManuel : null}
        </div>
      ) : null}
      <ListeFiches fiches={fiches} />
      <div className="reception-actions">
        {lectureEnCours ? (
          <button type="button" className="btn" onClick={() => receptionStore.getState().arreter()}>
            Arrêter
          </button>
        ) : nbLecture > 0 ? (
          <button
            type="button"
            className="btn"
            disabled={!dispo.lecture.permis}
            aria-describedby={dispo.lecture.permis ? undefined : 'raison-lecture'}
            onClick={() => void receptionStore.getState().lireFichesRestantes()}
          >
            {nbLecture > 1 ? `Lire les ${nbLecture} fiches restantes` : 'Lire la fiche restante'}
          </button>
        ) : null}
        {quota ? null : boutonManuel}
      </div>
      {!dispo.lecture.permis && nbLecture > 0 ? (
        <p id="raison-lecture" className="doux">
          {dispo.lecture.raison}
        </p>
      ) : null}
      {raisonManuelle}
      {erreur}
    </section>
  );
}
