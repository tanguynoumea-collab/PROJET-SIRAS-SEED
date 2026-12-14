// Export d'un clic (EXPORT-01) : le fichier est préparé à l'avance, le clic n'attend que downloads.save.
import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { preparerExport } from '../../domaine/base/signature';
import { baseStore, useEtatBase } from '../../store/baseStore';
import { capacitesStore, useStatut } from '../../store/capacitesStore';
import { BoutonRelire } from '../reglages/BoutonRelire';
import './export.css';

interface Prepare {
  assetId: string;
  blob: Blob;
  nom: string;
}

interface Resultat {
  ok: boolean;
  texte: string;
}

function messageRefus(code: string | undefined): string {
  switch (code) {
    case 'declined':
      return 'Téléchargement annulé.';
    case 'host_unavailable':
      return "Ouvrez l'app dans un navigateur ou sur un ordinateur pour télécharger.";
    case 'rate_limited':
      return "Trop de téléchargements d'affilée : réessayez dans un instant.";
    default:
      return 'Le téléchargement a été refusé : réessayez.';
  }
}

export function EcranExport({ horloge = () => new Date() }: { horloge?: () => Date } = {}) {
  // Lue par une ref : une horloge recréée à chaque rendu ne relance pas la préparation.
  const horlogeRef = useRef(horloge);
  useEffect(() => {
    horlogeRef.current = horloge;
  });
  const etat = useEtatBase();
  const baseARelire = baseStore((s) => s.baseARelire);
  const statutDownloads = useStatut('downloads');
  const plateforme = capacitesStore((s) => s.plateforme);
  const [prepareBrut, setPrepare] = useState<Prepare | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [resultat, setResultat] = useState<Resultat | null>(null);

  const assetId = etat.statut === 'pret' ? etat.base.version.assetId : null;
  const octets = etat.statut === 'pret' ? etat.base.octets : null;

  useEffect(() => {
    if (assetId === null || octets === null) return;
    let annule = false;
    void preparerExport(octets, horlogeRef.current())
      .then((p) => {
        if (!annule)
          setPrepare({ assetId, blob: new Blob([new Uint8Array(p.octets)]), nom: p.nom });
      })
      .catch(() => {
        if (!annule)
          setResultat({ ok: false, texte: "Le fichier n'a pas pu être préparé : réessayez." });
      });
    return () => {
      annule = true;
    };
  }, [assetId, octets]);

  // Un export préparé pour une version précédente n'est jamais proposé.
  const prepare = prepareBrut !== null && prepareBrut.assetId === assetId ? prepareBrut : null;
  const downloads = plateforme?.downloads ?? null;
  const disponible = statutDownloads === 'disponible' && downloads !== null;
  const basePrete = etat.statut === 'pret';
  const actif = disponible && basePrete && prepare !== null && !occupe;
  // 04.5 D-07 : l'export reste possible, mais la base affichée peut être en retard.
  const aVerifier = basePrete && (etat.base.repli || baseARelire);

  function telecharger() {
    if (!downloads || !prepare) return;
    const { nom, blob } = prepare;
    setOccupe(true);
    setResultat(null);
    // Appel direct dans le geste : aucune attente avant downloads.save.
    downloads
      .save({ filename: nom, data: blob })
      .then(() => setResultat({ ok: true, texte: `Fichier téléchargé : ${nom}` }))
      .catch((e: unknown) =>
        setResultat({ ok: false, texte: messageRefus((e as { code?: string } | null)?.code) }),
      )
      .finally(() => setOccupe(false));
  }

  let etatTexte: string | null = null;
  if (!disponible) etatTexte = "Le téléchargement n'est pas disponible ici.";
  else if (!basePrete) etatTexte = "Votre base n'est pas encore ouverte.";
  else if (prepare === null && resultat === null) etatTexte = 'Préparation du fichier…';

  return (
    <section className="carte" aria-labelledby="titre-export">
      <h3 id="titre-export">Exporter l&apos;Excel</h3>
      <div className="export-corps">
        {aVerifier && (
          <div className="bandeau-base bandeau-base-attention" role="alert">
            <span>
              Cet export peut ne pas contenir vos derniers enregistrements. Relisez la base avant
              d&apos;exporter.
            </span>
            <BoutonRelire />
          </div>
        )}
        {prepare && basePrete && <p className="export-nom donnees">{prepare.nom}</p>}
        <button type="button" className="btn export-bouton" disabled={!actif} onClick={telecharger}>
          <Download size={20} strokeWidth={1.75} aria-hidden="true" />
          Télécharger le classeur Excel
        </button>
        {etatTexte && (
          <p className="doux" role="status">
            {etatTexte}
          </p>
        )}
        {!disponible && <a href="#reglages">Voir l&apos;état de l&apos;app</a>}
        {resultat && (
          <p className={`export-resultat${resultat.ok ? ' export-resultat-ok' : ''}`} role="status">
            {resultat.texte}
          </p>
        )}
        <ul className="export-aide doux">
          <li>
            Excel proposera d&apos;enregistrer à la fermeture : c&apos;est normal, il recalcule les
            formules.
          </li>
          <li>Téléchargez régulièrement : c&apos;est votre copie de secours.</li>
        </ul>
      </div>
    </section>
  );
}
