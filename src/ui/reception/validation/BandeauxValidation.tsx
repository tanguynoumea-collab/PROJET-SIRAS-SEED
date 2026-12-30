// Bandeaux d'alerte, raisons, confirmation de relecture et bulle d'aide de la validation.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { MESSAGE_LOT_ABSENT_APRES_RETOUR } from '../../../base/enregistrerFiche';
import { focaliserTitreEcran } from '../../shell/titreEcran';

const CLE_BULLE = 'siras.bulle-ocre-vue';
let bulleVueEnMemoire = false;

function bulleDejaVue(): boolean {
  if (bulleVueEnMemoire) return true;
  try {
    return localStorage.getItem(CLE_BULLE) === '1';
  } catch {
    return false;
  }
}

function marquerBulleVue(): void {
  bulleVueEnMemoire = true;
  try {
    localStorage.setItem(CLE_BULLE, '1');
  } catch {
    // la mémoire de la session suffit
  }
}

export type Confirmation = 'rejeter' | 'relire' | null;

export interface MessageVerification {
  role: 'status' | 'alert';
  texte: string;
}

interface Props {
  bandeauAjout: ReactNode;
  lotRetire: boolean;
  aVerifier: boolean;
  verification: boolean;
  onVerifier: () => void;
  messageVerification: MessageVerification | null;
  nonSauvegardee: boolean;
  erreurLecture: boolean;
  confirmation: Confirmation;
  onConfirmation: (c: Confirmation) => void;
  onRelire: () => void;
  relireBloque: boolean;
  sansLecture: boolean;
  nbDouteux: number;
}

export function BandeauxValidation(p: Props) {
  const [bulle, setBulle] = useState(() => !bulleDejaVue());
  const message = p.messageVerification;
  return (
    <>
      {p.bandeauAjout}
      {p.lotRetire ? (
        <div className="validation-bandeau" role="alert">
          <p>{MESSAGE_LOT_ABSENT_APRES_RETOUR}</p>
        </div>
      ) : null}
      {p.aVerifier ? (
        <div className="validation-bandeau" role="alert">
          <p>
            L&apos;enregistrement de cette fiche n&apos;a pas pu être confirmé : elle est peut-être
            déjà dans le stock. Vérifiez dans la base avant toute autre action.
          </p>
          <button
            type="button"
            className="btn"
            aria-busy={p.verification}
            disabled={p.verification}
            onClick={p.onVerifier}
          >
            Vérifier dans la base
          </button>
        </div>
      ) : null}
      {message !== null && message.role === 'status' ? (
        <p className="validation-raison" role="status">
          {message.texte}
        </p>
      ) : null}
      {message !== null && message.role === 'alert' ? (
        <p className="validation-raison" role="alert">
          {message.texte}
        </p>
      ) : null}
      {p.nonSauvegardee ? (
        <p className="validation-raison">
          Modifications non sauvegardées : elles seront retentées dans un instant.
        </p>
      ) : null}

      {p.erreurLecture ? (
        <div className="validation-bandeau" role="status">
          <p>
            Claude n'a pas pu lire cette fiche : saisissez-la à la main. La photo est conservée.
          </p>
          {p.confirmation === 'relire' ? (
            <div className="validation-confirmation">
              <p>Relire consomme votre quota Claude.</p>
              <div>
                <button type="button" className="btn-secondaire" onClick={p.onRelire}>
                  Relire quand même
                </button>
                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => p.onConfirmation(null)}
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn-secondaire"
              disabled={p.relireBloque}
              onClick={() => p.onConfirmation('relire')}
            >
              Relire
            </button>
          )}
        </div>
      ) : null}

      {bulle && !p.sansLecture && p.nbDouteux > 0 ? (
        <div className="validation-bulle" role="note">
          <p>Les champs en ocre sont à vérifier</p>
          <button
            type="button"
            className="btn-secondaire"
            onClick={() => {
              marquerBulleVue();
              setBulle(false);
              focaliserTitreEcran();
            }}
          >
            Compris
          </button>
        </div>
      ) : null}
    </>
  );
}
