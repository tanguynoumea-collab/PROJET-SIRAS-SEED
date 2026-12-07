import { EtatApp } from './EtatApp';
import { ReglageLecture } from './ReglageLecture';
import { Secours } from './Secours';
import { VersionsBase } from './VersionsBase';

export function PageReglages() {
  return (
    <>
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
