export type CodeErreurLecture =
  | 'partie_absente'
  | 'table_absente'
  | 'entete_manquante'
  | 'donnee_invalide'
  | 'format_ancien'
  | 'format_inconnu';

export const MESSAGE_FORMAT_ANCIEN =
  "Cette base est à l'ancien format : demandez à Tanguy la base format 2";
export const MESSAGE_FORMAT_INCONNU = "Ce classeur n'est pas une base SIRAS Seed au format 2.";

/** Erreur de lecture du classeur : le code permet à l'interface de choisir le message. */
export class ErreurLecture extends Error {
  readonly code: CodeErreurLecture;

  constructor(code: CodeErreurLecture, message: string) {
    super(message);
    this.name = 'ErreurLecture';
    this.code = code;
  }
}
