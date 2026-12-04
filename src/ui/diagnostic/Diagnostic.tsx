import { useState } from 'react';
import { capacitesStore } from '../../store/capacitesStore';
import { executerSuite } from '../../plateforme/contrat/suiteContrat';

type Resultats = Awaited<ReturnType<typeof executerSuite>>;

// Atteint seulement par #diagnostic. Rien ne s'exécute au montage : la suite part sur clic.
export function Diagnostic() {
  const [resultats, setResultats] = useState<Resultats | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function lancer() {
    const claude = (globalThis as { claude?: Claude }).claude;
    if (!claude) {
      setNote("Aucune plateforme claude n'est disponible dans cette vue.");
      return;
    }
    setEnCours(true);
    setNote(null);
    try {
      const res = await executerSuite(claude);
      setResultats(res);
      const { plateforme } = capacitesStore.getState();
      if (plateforme?.db) {
        try {
          await plateforme.db.doc('diagnostic/contrat').set({
            maj: new Date().toISOString(),
            mode: plateforme.mode,
            resultats: res,
          });
          setNote('Résultat enregistré dans la base (diagnostic/contrat).');
        } catch {
          setNote("Le résultat n'a pas pu être enregistré dans la base.");
        }
      } else {
        setNote('Base indisponible : résultat non enregistré.');
      }
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section aria-labelledby="titre-diag">
      <h3 id="titre-diag">Diagnostic de la plateforme</h3>
      <p className="doux" style={{ margin: 'var(--esp-2) 0 var(--esp-4)' }}>
        Joue la suite de contrat contre la plateforme réelle.
      </p>
      <button type="button" className="btn" disabled={enCours} onClick={() => void lancer()}>
        Lancer la suite de contrat
      </button>
      {note && <p className="doux">{note}</p>}
      {resultats && (
        <table className="table-diag">
          <thead>
            <tr>
              <th>Id</th>
              <th>Cas</th>
              <th>Statut</th>
              <th>Message</th>
            </tr>
          </thead>
          <tbody>
            {resultats.map((r) => (
              <tr key={r.id}>
                <td className="donnees">{r.id}</td>
                <td>{r.titre}</td>
                <td className={r.statut === 'PASS' ? 'statut-disponible' : 'statut-manque'}>
                  {r.statut}
                </td>
                <td>{r.message ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
