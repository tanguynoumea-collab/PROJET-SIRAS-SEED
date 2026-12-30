// Version de la base en cours, versions précédentes gardées et retour à l'une d'elles (D-08).
import { useState } from 'react';
import { ErreurDepot, MESSAGES_DEPOT } from '../../base/erreurs';
import type { CodeErreurDepot } from '../../base/erreurs';
import type { VersionBase } from '../../base/types';
import { compterEspecesRenseignees, compterFichesDefaites } from '../../domaine/especes/attributs';
import type { AttributsEspece } from '../../domaine/modele/typesV2';
import { baseStore, useEtatBase } from '../../store/baseStore';
import { useStatut } from '../../store/capacitesStore';
import { receptionStore } from '../../store/receptionStore';
import {
  compterEspeces,
  ligneVersion,
  phraseEcart,
  phrasePerteEspeces,
} from '../base/formaterVersion';
import { formaterNombre, pluriel } from '../formats';
import { BoutonRelire } from './BoutonRelire';

type Etape =
  | { nom: 'repos' }
  | { nom: 'lecture'; seq: number }
  | {
      nom: 'confirmation';
      version: VersionBase;
      lots: number;
      mouvements: number;
      attributs: AttributsEspece[];
      aRevalider: number;
    }
  | { nom: 'retour' }
  | { nom: 'fini'; seqChoisie: number; seqNouvelle: number }
  | { nom: 'echec'; message: string; code?: CodeErreurDepot };

export function VersionsBase() {
  const etat = useEtatBase();
  const ecritureEnCours = baseStore((s) => s.ecritureEnCours);
  const depot = baseStore((s) => s.depot);
  const statutAssets = useStatut('assets');
  const [etape, setEtape] = useState<Etape>({ nom: 'repos' });
  const occupe = etape.nom === 'lecture' || etape.nom === 'retour';
  const bloque = statutAssets !== 'disponible' || ecritureEnCours !== null || occupe;

  async function lire(version: VersionBase) {
    if (!depot) {
      setEtape({ nom: 'echec', message: MESSAGES_DEPOT.base_introuvable });
      return;
    }
    setEtape({ nom: 'lecture', seq: version.seq });
    try {
      const lue = await depot.lireVersion(version);
      // 04.5 D-03 : fiches enregistrées après cette version, qui repasseront à valider.
      const aRevalider = receptionStore.getState().compterARevalider(lue.classeurV2.lots);
      setEtape({
        nom: 'confirmation',
        version,
        lots: lue.classeurV2.lots.length,
        mouvements: lue.classeurV2.mouvements.length,
        attributs: lue.classeurV2.attributsEspeces,
        aRevalider,
      });
    } catch (e) {
      const message = e instanceof ErreurDepot ? e.message : MESSAGES_DEPOT.injoignable;
      setEtape({ nom: 'echec', message });
    }
  }

  async function revenir(version: VersionBase) {
    setEtape({ nom: 'retour' });
    const r = await baseStore.getState().revenirAVersion(version);
    setEtape(
      r.ok
        ? { nom: 'fini', seqChoisie: version.seq, seqNouvelle: r.version.seq }
        : { nom: 'echec', message: r.message, ...(r.code !== undefined ? { code: r.code } : {}) },
    );
  }

  const lotsActuels = etat.statut === 'pret' ? etat.base.classeurV2.lots.length : 0;
  const mouvementsActuels = etat.statut === 'pret' ? etat.base.classeurV2.mouvements.length : 0;

  const attributsActuels = etat.statut === 'pret' ? etat.base.classeurV2.attributsEspeces : [];
  const especesActuelles = compterEspecesRenseignees(attributsActuels);
  const perte =
    etape.nom === 'confirmation'
      ? phrasePerteEspeces(compterFichesDefaites(etape.attributs, attributsActuels))
      : null;

  return (
    <section aria-labelledby="titre-base">
      <h3 id="titre-base">Votre base</h3>
      {etat.statut !== 'pret' ? (
        <p className="doux">Votre base n&apos;est pas encore ouverte.</p>
      ) : (
        <>
          <p>Version en cours : {ligneVersion(etat.base.version)}</p>
          <p>Versions gardées : {etat.base.precedentes.length + 1}</p>
          {etat.base.precedentes.length > 0 && (
            <ul className="doux">
              {etat.base.precedentes.map((v) => (
                <li key={v.assetId}>
                  Version {ligneVersion(v)}{' '}
                  <button
                    type="button"
                    className="btn btn-secondaire"
                    disabled={bloque}
                    onClick={() => void lire(v)}
                  >
                    Revenir à cette version…
                  </button>
                </li>
              ))}
            </ul>
          )}
          {etape.nom === 'lecture' && <p role="status">Lecture de cette version…</p>}
          {etape.nom === 'confirmation' && (
            <div role="alertdialog" aria-labelledby="texte-retour" aria-modal="false">
              <p id="texte-retour">
                Cette version : {pluriel(etape.lots, 'lot')},{' '}
                {pluriel(etape.mouvements, 'mouvement')},{' '}
                {compterEspeces(compterEspecesRenseignees(etape.attributs))}. Votre base actuelle :{' '}
                {pluriel(lotsActuels, 'lot')}, {pluriel(mouvementsActuels, 'mouvement')},{' '}
                {compterEspeces(especesActuelles)}.{' '}
                {phraseEcart(
                  { lots: etape.lots, mouvements: etape.mouvements },
                  { lots: lotsActuels, mouvements: mouvementsActuels },
                )}{' '}
                {perte !== null && `${perte} `}
                {etape.aRevalider > 0
                  ? etape.aRevalider > 1
                    ? `${formaterNombre(etape.aRevalider)} fiches enregistrées après cette version repasseront à valider. `
                    : '1 fiche enregistrée après cette version repassera à valider. '
                  : null}
                Votre version actuelle restera dans la liste tant qu&apos;elle fait partie des 3
                versions gardées (environ deux enregistrements).
              </p>
              <button
                type="button"
                className="btn"
                disabled={bloque}
                onClick={() => void revenir(etape.version)}
              >
                Oui, revenir à cette version
              </button>{' '}
              <button
                type="button"
                className="btn btn-secondaire"
                onClick={() => setEtape({ nom: 'repos' })}
              >
                Annuler
              </button>
            </div>
          )}
          {etape.nom === 'retour' && <p role="status">Retour à la version choisie…</p>}
        </>
      )}
      {etape.nom === 'fini' && (
        <p role="status">
          Votre base est revenue à la version n° {etape.seqChoisie} (nouvelle version n°{' '}
          {etape.seqNouvelle}).
        </p>
      )}
      {etape.nom === 'echec' && (
        <>
          <p role="alert">{etape.message}</p>
          {etape.code === 'issue_inconnue' && <BoutonRelire />}
        </>
      )}
    </section>
  );
}
