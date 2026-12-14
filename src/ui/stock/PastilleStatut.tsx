// Pastille de statut (D-10, DESIGN_PLAN §15.2) : un mot, une icône et une couleur de token, jamais la couleur seule.
import { Archive, CircleCheck, CircleHelp, CircleMinus, Filter } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { familleStatut } from '../../domaine/stock/vueLots';
import type { FamilleStatut } from '../../domaine/stock/vueLots';
import './statut.css';

const ICONES: Record<FamilleStatut, LucideIcon> = {
  disponible: CircleCheck,
  a_trier: Filter,
  masse_inconnue: CircleHelp,
  epuise: CircleMinus,
  cloture: Archive,
};

export function PastilleStatut({ statut, libelle }: { statut: string; libelle?: string }) {
  const famille = familleStatut(statut);
  const Icone = ICONES[famille];
  return (
    <span className={`pastille pastille-${famille}`}>
      <Icone size={14} strokeWidth={1.75} aria-hidden="true" />
      {libelle ?? statut}
    </span>
  );
}
