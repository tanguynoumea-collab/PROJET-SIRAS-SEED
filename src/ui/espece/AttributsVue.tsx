// Les sept attributs d'une espèce, en lecture (D-15, D-22).
import {
  ORDRE_ATTRIBUTS,
  libelleAttribut,
  texteAttribut,
  texteIllisible,
} from '../../domaine/especes/affichage';
import type { CleAttribut } from '../../domaine/especes/attributs';
import { estFormule, type AttributEspece } from '../../domaine/especes/modification';
import type { AttributsEspece } from '../../domaine/modele/typesV2';
import { MESSAGE_CASE_FORMULE } from '../../domaine/xlsx/modifierEspece';

function texteValeur(cle: CleAttribut, a: AttributEspece): string {
  if (estFormule(a)) return MESSAGE_CASE_FORMULE;
  if (a.etat === 'illisible')
    return `Valeur illisible dans le classeur : ${texteIllisible(a.texte)}`;
  return texteAttribut(cle, a);
}

export function AttributsVue({ attributs }: { attributs: AttributsEspece }) {
  return (
    <section className="carte espece-bloc">
      <h4>Attributs</h4>
      <dl className="espece-attributs">
        {ORDRE_ATTRIBUTS.map((cle) => (
          <div key={cle}>
            <dt>{libelleAttribut(cle, 'court')}</dt>
            <dd className={attributs[cle].etat === 'non_renseigne' ? 'doux' : undefined}>
              {texteValeur(cle, attributs[cle])}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
