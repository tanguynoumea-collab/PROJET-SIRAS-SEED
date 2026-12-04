export type CodeErreurLecture =
  'partie_absente' | 'table_absente' | 'entete_manquante' | 'donnee_invalide';

/** Erreur de lecture du classeur : le code permet à l'interface de choisir le message. */
export class ErreurLecture extends Error {
  readonly code: CodeErreurLecture;

  constructor(code: CodeErreurLecture, message: string) {
    super(message);
    this.name = 'ErreurLecture';
    this.code = code;
  }
}
