// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { focaliserMessage } from './focusMessage';

function poser(html: string): { actif: HTMLElement; message: HTMLElement } {
  document.body.innerHTML = `${html}<p id="message" tabindex="-1">Refusé.</p>`;
  return {
    actif: document.body.firstElementChild as HTMLElement,
    message: document.getElementById('message')!,
  };
}
afterEach(() => {
  document.body.innerHTML = '';
});

describe('focaliserMessage', () => {
  it('prend le focus à un bouton, et quand rien ne l’a', () => {
    const { actif, message } = poser('<button type="button">Enregistrer</button>');
    actif.focus();
    focaliserMessage(message);
    expect(document.activeElement).toBe(message);
    message.blur();
    expect(document.activeElement).toBe(document.body);
    focaliserMessage(message);
    expect(document.activeElement).toBe(message);
  });

  it.each(['<input>', '<select><option>A</option></select>', '<textarea></textarea>'])(
    'ne le prend jamais à un champ en cours de saisie : %s',
    (html) => {
      const { actif, message } = poser(html);
      actif.focus();
      focaliserMessage(message);
      expect(document.activeElement).toBe(actif);
    },
  );

  it('un champ désactivé ne compte pas', () => {
    const { actif, message } = poser('<input>');
    actif.focus();
    (actif as HTMLInputElement).disabled = true;
    expect(document.activeElement).toBe(actif);
    focaliserMessage(message);
    expect(document.activeElement).toBe(message);
  });

  it('sans message : ne fait rien', () => {
    const { actif } = poser('<button type="button">Enregistrer</button>');
    actif.focus();
    focaliserMessage(null);
    expect(document.activeElement).toBe(actif);
  });
});
