import {
  ArrowUpRight,
  ChartColumn,
  CircleHelp,
  Download,
  Inbox,
  MoreHorizontal,
  Package,
  Settings,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { LogoFeuille } from './LogoFeuille';
import { useEcran, useUiStore } from '../../store/uiStore';
import type { Ecran } from '../../store/uiStore';
import { useEtatBase } from '../../store/baseStore';
import { pluriel } from '../formats';

function PiedBase() {
  const etat = useEtatBase();
  const texte =
    etat.statut === 'pret'
      ? `Base : ${pluriel(etat.vue.lots.length, 'lot')} · format 2`
      : etat.statut === 'chargement'
        ? 'Base : ouverture…'
        : 'Base : indisponible';
  return <div className="rail-pied">{texte}</div>;
}

interface Entree {
  ecran: Ecran;
  libelle: string;
  Icone: LucideIcon;
}

const ENTREES: readonly Entree[] = [
  { ecran: 'reception', libelle: 'Réception', Icone: Inbox },
  { ecran: 'sorties', libelle: 'Sorties', Icone: ArrowUpRight },
  { ecran: 'stock', libelle: 'Stock', Icone: Package },
  { ecran: 'tableau', libelle: 'Tableau de bord', Icone: ChartColumn },
  { ecran: 'export', libelle: "Exporter l'Excel", Icone: Download },
  { ecran: 'aide', libelle: 'Aide', Icone: CircleHelp },
  { ecran: 'reglages', libelle: 'Réglages', Icone: Settings },
];

const ONGLETS: readonly Entree[] = [
  ENTREES[0] as Entree,
  ENTREES[1] as Entree,
  ENTREES[2] as Entree,
  { ecran: 'tableau', libelle: 'Tableau', Icone: ChartColumn },
  { ecran: 'reglages', libelle: 'Plus', Icone: MoreHorizontal },
];

/** La fiche espèce n'a pas d'entrée : elle appartient au tableau de bord. */
const estActif = (ecran: Ecran, cible: Ecran): boolean =>
  ecran === cible || (ecran === 'espece' && cible === 'tableau');

export function Rail() {
  const ecran = useEcran();
  const aller = useUiStore((s) => s.aller);
  return (
    <>
      <nav className="rail" aria-label="Navigation principale">
        <div className="marque">
          <LogoFeuille />
          <div className="marque-texte">
            <span className="marque-nom">SIRAS</span>
            <span className="marque-sous">Seed</span>
          </div>
        </div>
        {ENTREES.map(({ ecran: cible, libelle, Icone }) => (
          <button
            key={cible}
            type="button"
            className="nav"
            title={libelle}
            aria-label={libelle}
            aria-current={estActif(ecran, cible) ? 'page' : undefined}
            onClick={() => aller(cible)}
          >
            <Icone size={20} strokeWidth={1.75} aria-hidden="true" />
            <span className="libelle">{libelle}</span>
          </button>
        ))}
        <PiedBase />
      </nav>
      <nav className="onglets" aria-label="Navigation mobile">
        {ONGLETS.map(({ ecran: cible, libelle, Icone }) => (
          <button
            key={libelle}
            type="button"
            className="nav"
            aria-current={estActif(ecran, cible) ? 'page' : undefined}
            onClick={() => aller(cible)}
          >
            <Icone size={20} strokeWidth={1.75} aria-hidden="true" />
            <span>{libelle}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
