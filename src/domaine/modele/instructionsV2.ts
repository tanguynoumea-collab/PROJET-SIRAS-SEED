// Texte de l'onglet Instructions (CLAS-01), généré depuis la spécification : aucune ligne ne commence par = + - @.
import { LIGNES_MIN, tableV2, type SpecV2 } from './colonnesV2';

const nombre = (n: number): string => new Intl.NumberFormat('fr-FR').format(n);

const DESCRIPTION_FEUILLES: Readonly<Record<string, string>> = {
  Stock: 'Stock : une ligne par lot de graines.',
  Mouvements: 'Mouvements : une ligne par sortie, vente, élimination, ajustement ou fusion.',
  Tests: 'Tests : une ligne par comptage de graines ou test de germination.',
  Espèces: 'Espèces : la liste des espèces et leurs attributs.',
  Sites: 'Sites : le référentiel des sites de collecte.',
  Listes: 'Listes : les valeurs proposées dans les menus déroulants.',
  'Reprise v1': "Reprise v1 : ce qui vient de l'ancien classeur et n'a pas de colonne propre.",
};

export function instructionsV2(spec: SpecV2): string[] {
  const l: string[] = ['SIRAS Seed : base du stock de graines (format 2)', ''];
  for (const f of spec.feuilles) {
    const d = DESCRIPTION_FEUILLES[f];
    if (d !== undefined) l.push(d);
  }
  l.push('');
  for (const nom of ['TabStock', 'TabMouvements', 'TabTests']) {
    const t = tableV2(nom, spec);
    l.push(`Colonnes de l'onglet ${t.feuille} :`);
    for (const c of t.colonnes) {
      const suffixe = c.role === 'calculee' ? ' (calculée par Excel : ne rien saisir)' : '';
      l.push(`• ${c.entete} : ${c.description}${suffixe}`);
    }
    l.push('');
  }
  l.push('Règles :');
  l.push('• Les masses sont toujours en grammes.');
  l.push(
    '• Le statut se déduit ainsi : clôture non annulée, sinon Masse inconnue, À trier, Épuisé, Disponible.',
  );
  l.push('• Une masse négative dans un mouvement ajoute au stock.');
  l.push('• « Porte sur » vaut trié par défaut ; brut reste une exception.');
  l.push('• Pour annuler une clôture, datez la colonne « Clôture annulée ».');
  l.push(
    `• ${nombre(LIGNES_MIN.TabStock)} lignes de lots et ${nombre(LIGNES_MIN.TabMouvements)} lignes de mouvements sont prêtes.`,
  );
  l.push(
    "• Pour ajouter une valeur à une liste, ajoutez une ligne au tableau de l'onglet Listes, Espèces ou Sites : le menu la propose aussitôt.",
  );
  return l;
}
