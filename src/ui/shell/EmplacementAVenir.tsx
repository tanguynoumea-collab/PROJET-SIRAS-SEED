import type { Ecran } from '../../store/uiStore';

export const TITRES: Record<Ecran, string> = {
  reception: 'Réception',
  sorties: 'Sorties',
  stock: 'Stock',
  export: "Exporter l'Excel",
  reglages: 'Réglages',
  diagnostic: 'Diagnostic',
};

const ANNONCES: Partial<Record<Ecran, string>> = {
  reception: 'La lecture des fiches photographiées arrive dans une prochaine version.',
  sorties: 'La saisie des sorties arrive dans une prochaine version.',
  stock: 'La consultation du stock arrive dans une prochaine version.',
  export: "Le téléchargement de l'Excel arrive dans une prochaine version.",
};

export function EmplacementAVenir({ ecran }: { ecran: Ecran }) {
  return (
    <section className="carte" aria-labelledby="titre-a-venir">
      <h3 id="titre-a-venir">{TITRES[ecran]}</h3>
      <p className="doux">{ANNONCES[ecran] ?? 'Cet écran arrive dans une prochaine version.'}</p>
    </section>
  );
}
