import { esc, safeLink, v61dialog } from './dom.js';

function open(title: string, content: string) {
  const dialog = v61dialog(`<h3 class="pp-dialog__heading">${esc(title)}</h3>${content}`);
  dialog.classList.add('pp-dialog');
  dialog.setAttribute('aria-label', title);
  return dialog;
}

export function designNotice(title: string, message: string) {
  const dialog = open(title, `<p class="pp-dialog__message">${esc(message)}</p><div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--primary" autofocus>OK</button></div>`);
  dialog.querySelector('button')!.onclick = () => dialog.close();
}

export function designConfirm(title: string, message: string, action: string, destructive = false) {
  const dialog = open(title, `<p class="pp-dialog__message">${esc(message)}</p><div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--secondary" data-pp-cancel autofocus>Cancel</button><button type="button" class="pp-button pp-button--${destructive ? 'destructive' : 'primary'}" data-pp-confirm>${esc(action)}</button></div>`);
  dialog.querySelector<HTMLButtonElement>('[data-pp-cancel]')!.onclick = () => dialog.close();
  dialog.querySelector<HTMLButtonElement>('[data-pp-confirm]')!.onclick = () => dialog.close('confirm');
  return new Promise<boolean>(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true }));
}

export function designLinkPrompt() {
  const dialog = open('Insert link', `<form><label>Link URL<input name="url" type="url" placeholder="https://…" required autofocus></label><div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--secondary" data-pp-cancel>Cancel</button><button type="submit" class="pp-button pp-button--primary">Insert link</button></div></form>`);
  const form = dialog.querySelector('form')!;
  const input = form.querySelector('input')!;
  input.oninput = () => input.setCustomValidity('');
  let value: string | undefined;
  form.onsubmit = event => {
    event.preventDefault();
    value = safeLink(input.value.trim()) || undefined;
    if (value) dialog.close();
    else {
      input.setCustomValidity('Enter a valid HTTP or HTTPS URL.');
      input.reportValidity();
    }
  };
  dialog.querySelector<HTMLButtonElement>('[data-pp-cancel]')!.onclick = () => dialog.close();
  return new Promise<string | undefined>(resolve => dialog.addEventListener('close', () => resolve(value), { once: true }));
}
