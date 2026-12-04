// Empreinte SHA-256 en hexadécimal minuscule.
export async function sha256Hex(octets: Uint8Array): Promise<string> {
  const copie = new Uint8Array(octets);
  const condense = await crypto.subtle.digest('SHA-256', copie);
  return [...new Uint8Array(condense)].map((o) => o.toString(16).padStart(2, '0')).join('');
}
