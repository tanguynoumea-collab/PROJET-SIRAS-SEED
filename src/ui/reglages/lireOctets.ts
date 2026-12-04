// Lecture d'un fichier choisi : FileReader (Blob.arrayBuffer est absent de jsdom, les tests injectent leur lecteur).
export function lireOctets(file: File): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => {
      if (lecteur.result instanceof ArrayBuffer) resolve(new Uint8Array(lecteur.result));
      else reject(new Error('lecture impossible'));
    };
    lecteur.onerror = () => reject(lecteur.error ?? new Error('lecture impossible'));
    lecteur.readAsArrayBuffer(file);
  });
}
