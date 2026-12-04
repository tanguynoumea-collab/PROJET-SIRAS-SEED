function versBlob(
  source: ImageBitmap,
  largeur: number,
  hauteur: number,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(largeur));
  canvas.height = Math.max(1, Math.round(hauteur));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d indisponible');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('toBlob a renvoyé null'))),
      'image/jpeg',
      0.85,
    );
  });
}

/** Trois bandeaux horizontaux (0-40 %, 30-70 %, 60-100 %) d'environ 1 Mpx, plus une vue d'ensemble. */
export async function decouperBandeaux(fichier: File): Promise<Blob[]> {
  const bitmap = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  try {
    const w = bitmap.width;
    const h = bitmap.height;
    const blobs: Blob[] = [];
    for (const [debut, fin] of [
      [0, 0.4],
      [0.3, 0.7],
      [0.6, 1],
    ] as const) {
      const sy = h * debut;
      const sh = h * (fin - debut);
      const scale = Math.min(1, Math.sqrt(1_000_000 / (w * sh)));
      blobs.push(await versBlob(bitmap, w * scale, sh * scale, 0, sy, w, sh));
    }
    const cote = Math.min(1, 1000 / Math.max(w, h));
    blobs.push(await versBlob(bitmap, w * cote, h * cote, 0, 0, w, h));
    return blobs;
  } finally {
    bitmap.close();
  }
}
