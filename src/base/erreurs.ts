export type CodeErreurDepot =
  | 'capacite_absente'
  | 'injoignable'
  | 'verrou_occupe'
  | 'base_modifiee'
  | 'verification'
  | 'annexe_absente'
  | 'annexe_illisible'
  | 'base_introuvable'
  | 'lecture_seule'
  | 'amorcage_en_cours'
  | 'restauration_refusee';

export const MESSAGES_DEPOT: Record<CodeErreurDepot, string> = {
  capacite_absente: "Le stockage de l'app n'est pas disponible : votre base ne peut pas s'ouvrir.",
  injoignable: 'Impossible de joindre votre base. Vérifiez la connexion puis réessayez.',
  verrou_occupe: 'Un autre onglet enregistre : réessayez dans un instant.',
  base_modifiee: 'Votre base a changé dans un autre onglet : rechargez la page.',
  verification: "L'enregistrement n'a pas pu être vérifié : votre base précédente est intacte.",
  annexe_absente: 'Base préparée introuvable : demandez à Tanguy de vous la renvoyer.',
  annexe_illisible: 'Le fichier de base reçu est abîmé : redemandez-le à Tanguy.',
  base_introuvable: 'Votre base est introuvable.',
  lecture_seule:
    'Cette app est en lecture seule pour vous : seule sa propriétaire peut modifier la base.',
  amorcage_en_cours:
    "Votre base s'installe dans un autre onglet : patientez puis rechargez la page.",
  restauration_refusee: 'Ce fichier ne peut pas servir de secours.',
};

export class ErreurDepot extends Error {
  readonly code: CodeErreurDepot;
  constructor(code: CodeErreurDepot, message?: string, options?: { cause?: unknown }) {
    super(message ?? MESSAGES_DEPOT[code], options);
    this.name = 'ErreurDepot';
    this.code = code;
  }
}
