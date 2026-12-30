import { useUiStore } from '../../store/uiStore';
import { EtatApp } from './EtatApp';
import { ReglageLecture } from './ReglageLecture';
import { Secours } from './Secours';
import { VersionsBase } from './VersionsBase';

export function PageReglages() {
  const aller = useUiStore((s) => s.aller);
  return (
    <>
      <section className="carte carte-actions" aria-label="Aide et export">
        <button type="button" className="btn btn-secondaire" onClick={() => aller('aide')}>
          Aide et guide
        </button>
        <button type="button" className="btn btn-secondaire" onClick={() => aller('export')}>
          Exporter l'Excel
        </button>
      </section>
      <EtatApp />
      <ReglageLecture />
      <VersionsBase />
      <details className="secours-repli">
        <summary>Secours : restaurer la base depuis un Excel exporté</summary>
        <Secours />
      </details>
    </>
  );
}
