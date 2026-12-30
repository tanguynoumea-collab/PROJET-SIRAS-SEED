// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type {
  LigneSeuil,
  LotAge,
  StockParEspece,
  Synthese,
} from '../../domaine/stock/syntheseTypes';
import { BandeauAlertes } from './BandeauAlertes';
import { ID_CARTE_SEUIL, ID_CARTE_VIEILLIT } from './identifiants';

afterEach(cleanup);

const SEUIL_MANQUE = "Pas d'alerte de seuil : aucune espèce n'a encore de seuil minimal";
const DUREE_MANQUE = "Pas d'alerte de durée : aucune espèce n'a encore de durée de conservation";

interface Cas {
  seuils?: number;
  sous?: number;
  durees?: number;
  depasses?: number;
  plusDeLots?: StockParEspece['plusDeLots'];
  raisonRenseigner?: string | null;
  seuilEnEchec?: boolean;
  dureeEnEchec?: boolean;
  seuilsIllisibles?: string[];
  dureesIllisibles?: string[];
}

// Le bandeau ne lit que ces champs : le reste des cartes est laissé vide.
function synthese(cas: Cas = {}): Synthese {
  const { seuils = 0, sous = 0, durees = 0, depasses = 0, plusDeLots = null } = cas;
  const { seuilsIllisibles = [], dureesIllisibles = [] } = cas;
  return {
    stock: { ok: true, valeur: { plusDeLots } as StockParEspece },
    sousSeuil: cas.seuilEnEchec
      ? { ok: false }
      : {
          ok: true,
          valeur: {
            suivies: seuils,
            sous: Array<LigneSeuil>(sous),
            illisibles: seuilsIllisibles,
          },
        },
    vieillissement: cas.dureeEnEchec
      ? { ok: false }
      : {
          ok: true,
          valeur: {
            histogramme: [],
            especesSuivies: durees,
            especesSansDuree: [],
            depasses: Array<LotAge>(depasses),
            visuelDepasses: {
              filtre: { enStock: true, critere: { type: 'duree_depassee' } },
              nombre: depasses,
            },
            rapports: new Map(),
            illisibles: dureesIllisibles,
          },
        },
    aCompleter: { ok: false },
  };
}

function afficher(cas: Cas = {}) {
  const versCarte = vi.fn();
  const onRenseigner = vi.fn();
  const rendu = render(
    <BandeauAlertes
      synthese={synthese(cas)}
      versCarte={versCarte}
      onRenseigner={onRenseigner}
      raisonRenseigner={cas.raisonRenseigner}
    />,
  );
  const bandeau = screen.getByRole('region', { name: 'Alertes' });
  return { ...rendu, bandeau, versCarte, onRenseigner };
}

const nomsDesBoutons = () => screen.queryAllByRole('button').map((b) => b.textContent);

describe('BandeauAlertes : premier jour, ni seuil ni durée (D-23)', () => {
  it('dit pourquoi et propose de renseigner l’espèce qui a le plus de lots', () => {
    const { bandeau, onRenseigner } = afficher({
      plusDeLots: { ligne: 2, espece: 'Exemplum montanum', lots: 117 },
    });
    expect(screen.getByText("Pas encore d'alerte possible")).toBeTruthy();
    expect(bandeau.textContent).toContain(
      'Les alertes ont besoin du seuil minimal et de la durée de conservation de chaque espèce.',
    );
    expect(bandeau.textContent).toContain("117 lots : l'espèce qui en a le plus.");
    expect(screen.getByText('Exemplum montanum').tagName).toBe('EM');
    expect(screen.queryByText('Alertes')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Renseigner Exemplum montanum' }));
    expect(onRenseigner).toHaveBeenCalledExactlyOnceWith(2);
    expect(bandeau.className).not.toContain('bandeau-alertes-actif');
  });

  it('raison donnée : bouton désactivé, raison juste après et reliée', () => {
    const { onRenseigner } = afficher({
      plusDeLots: { ligne: 2, espece: 'Exemplum montanum', lots: 117 },
      raisonRenseigner: 'Raison test.',
    });
    const bouton = screen.getByRole<HTMLButtonElement>('button', { name: /Renseigner/ });
    expect(bouton.disabled).toBe(true);
    expect(bouton.nextElementSibling?.textContent).toBe('Raison test.');
    expect(bouton.getAttribute('aria-describedby')).toBe(bouton.nextElementSibling?.id);
    fireEvent.click(bouton);
    expect(onRenseigner).not.toHaveBeenCalled();
  });

  it('aucun lot : la raison seule, sans nom d’espèce ni bouton', () => {
    const { bandeau } = afficher();
    expect(screen.getByText("Pas encore d'alerte possible")).toBeTruthy();
    expect(bandeau.textContent).not.toContain('qui en a le plus');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('BandeauAlertes : des alertes', () => {
  it('compte au pluriel et chaque nombre mène à sa carte', () => {
    const { bandeau, versCarte } = afficher({ seuils: 5, sous: 3, durees: 4, depasses: 2 });
    expect(screen.getByText('Alertes')).toBeTruthy();
    expect(bandeau.className).toContain('bandeau-alertes-actif');
    fireEvent.click(screen.getByRole('button', { name: '3 espèces sous leur seuil' }));
    expect(versCarte).toHaveBeenLastCalledWith(ID_CARTE_SEUIL);
    fireEvent.click(
      screen.getByRole('button', { name: '2 lots à la durée de conservation dépassée' }),
    );
    expect(versCarte).toHaveBeenLastCalledWith(ID_CARTE_VIEILLIT);
  });

  it('au singulier', () => {
    afficher({ seuils: 1, sous: 1, durees: 1, depasses: 1 });
    expect(nomsDesBoutons()).toEqual([
      '1 espèce sous son seuil',
      '1 lot à la durée de conservation dépassée',
    ]);
  });

  it('une alerte à 0 n’a pas de bouton et n’est pas mentionnée', () => {
    const { bandeau } = afficher({ seuils: 5, sous: 3, durees: 4 });
    expect(nomsDesBoutons()).toEqual(['3 espèces sous leur seuil']);
    expect(bandeau.textContent).not.toContain('durée');
    expect(bandeau.textContent).not.toContain('Aucune alerte');
  });

  it('seuils et durées renseignés, rien à signaler : « Aucune alerte »', () => {
    const { bandeau } = afficher({ seuils: 5, durees: 4 });
    expect(screen.getByText('Aucune alerte')).toBeTruthy();
    expect(bandeau.textContent).not.toContain("Pas d'alerte");
    expect(bandeau.className).not.toContain('bandeau-alertes-actif');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('BandeauAlertes : une des deux données manque', () => {
  it('seuils seuls : leur nombre et la raison de l’alerte de durée', () => {
    afficher({ seuils: 5, sous: 3 });
    expect(nomsDesBoutons()).toEqual(['3 espèces sous leur seuil']);
    expect(screen.getByText(DUREE_MANQUE)).toBeTruthy();
    expect(screen.queryByText(SEUIL_MANQUE)).toBeNull();
  });

  it('durées seules : leur nombre et la raison de l’alerte de seuil', () => {
    afficher({ durees: 4, depasses: 2 });
    expect(nomsDesBoutons()).toEqual(['2 lots à la durée de conservation dépassée']);
    expect(screen.getByText(SEUIL_MANQUE)).toBeTruthy();
    expect(screen.queryByText(DUREE_MANQUE)).toBeNull();
  });

  it('seuils seuls, rien à signaler : « Aucune alerte » et la raison', () => {
    afficher({ seuils: 5 });
    expect(screen.getByText('Aucune alerte')).toBeTruthy();
    expect(screen.getByText(DUREE_MANQUE)).toBeTruthy();
  });

  it('durées seules, rien à signaler : « Aucune alerte » et la raison', () => {
    afficher({ durees: 4 });
    expect(screen.getByText('Aucune alerte')).toBeTruthy();
    expect(screen.getByText(SEUIL_MANQUE)).toBeTruthy();
  });
});

describe('BandeauAlertes : carte en échec (D-15)', () => {
  it('seuil non calculé : l’alerte de durée reste affichée', () => {
    afficher({ seuilEnEchec: true, durees: 4, depasses: 2 });
    expect(screen.getByText('Alerte de seuil non calculée')).toBeTruthy();
    expect(nomsDesBoutons()).toEqual(['2 lots à la durée de conservation dépassée']);
  });

  it('durée non calculée : l’alerte de seuil reste affichée', () => {
    afficher({ dureeEnEchec: true, seuils: 5, sous: 3 });
    expect(screen.getByText('Alerte de durée non calculée')).toBeTruthy();
    expect(nomsDesBoutons()).toEqual(['3 espèces sous leur seuil']);
  });

  it('un échec n’est jamais présenté comme « Aucune alerte »', () => {
    afficher({ seuilEnEchec: true, durees: 4 });
    expect(screen.getByText('Alerte de seuil non calculée')).toBeTruthy();
    expect(screen.queryByText('Aucune alerte')).toBeNull();
  });
});

describe('BandeauAlertes : illisible n’est pas absent (D-21)', () => {
  const SEUIL_ILLISIBLE = "Pas d'alerte de seuil : les seuils du classeur sont illisibles";
  const DUREE_ILLISIBLE = "Pas d'alerte de durée : les durées du classeur sont illisibles";

  it('aucun seuil valide, un seuil illisible, des durées valides', () => {
    afficher({ durees: 4, seuilsIllisibles: ['Silva specimen'] });
    expect(screen.getByText(SEUIL_ILLISIBLE)).toBeTruthy();
    expect(screen.queryByText(SEUIL_MANQUE)).toBeNull();
  });

  it('aucune durée valide, une durée illisible, des seuils valides', () => {
    afficher({ seuils: 5, dureesIllisibles: ['Silva specimen'] });
    expect(screen.getByText(DUREE_ILLISIBLE)).toBeTruthy();
    expect(screen.queryByText(DUREE_MANQUE)).toBeNull();
  });

  it('ni seuil ni durée valides : l’invitation dit ce qui est illisible', () => {
    const { bandeau } = afficher({
      seuilsIllisibles: ['Silva specimen'],
      dureesIllisibles: ['Silva specimen'],
    });
    expect(screen.getByText("Pas encore d'alerte possible")).toBeTruthy();
    expect(screen.getByText('Seuils illisibles dans le classeur')).toBeTruthy();
    expect(screen.getByText('Durées illisibles dans le classeur')).toBeTruthy();
    expect(bandeau.textContent).not.toContain('aucune espèce');
  });

  it('invitation : seul ce qui est illisible est signalé', () => {
    afficher({ dureesIllisibles: ['Silva specimen'] });
    expect(screen.getByText('Durées illisibles dans le classeur')).toBeTruthy();
    expect(screen.queryByText('Seuils illisibles dans le classeur')).toBeNull();
  });
});
