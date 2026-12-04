import { EtatApp } from './EtatApp';
import { Secours } from './Secours';
import { VersionsBase } from './VersionsBase';

export function PageReglages() {
  return (
    <>
      <EtatApp />
      <VersionsBase />
      <details className="secours-repli">
        <summary>Secours : restaurer la base depuis un Excel exporté</summary>
        <Secours />
      </details>
    </>
  );
}
