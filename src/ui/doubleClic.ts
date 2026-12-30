// Confirmations en deux temps : le bouton qui confirme apparaît souvent sous le pointeur, à la place
// de celui qu'on vient de presser. Le second clic d'un double clic ne doit jamais confirmer.
import type { MouseEvent } from 'react';

/** `detail` compte les clics rapprochés au même endroit ; le clavier donne 0, un clic seul 1. */
export function suiteDeDoubleClic(e: MouseEvent): boolean {
  return e.detail > 1;
}
