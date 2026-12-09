export function createModalController({
  backdropEl,
  cardEl,
  titleEl,
  messageEl,
  closeBtnEl,
  cancelBtnEl
}) {

  let pendingResolve = null;

  function finish(result) {
    backdropEl.hidden = true;
    cardEl.removeAttribute('data-variant');
    if (cancelBtnEl) cancelBtnEl.hidden = true;
    closeBtnEl.textContent = 'Aceptar';

    if (pendingResolve) {
      const resolve = pendingResolve;
      pendingResolve = null;
      resolve(result);
    }
  }

 function open({ title, message, variant = 'info' }) {
    titleEl.textContent = title;
    messageEl.textContent = message;
    cardEl.dataset.variant = variant;
    if (cancelBtnEl) cancelBtnEl.hidden = true;
    closeBtnEl.textContent = 'Aceptar';
    backdropEl.hidden = false;
    closeBtnEl.focus();
  }
function confirm({ title, message, confirmLabel = 'Confirmar', variant = 'error' }) {
    return new Promise((resolve) => {
      pendingResolve = resolve;
      titleEl.textContent = title;
      messageEl.textContent = message;
      cardEl.dataset.variant = variant;
      if (cancelBtnEl) cancelBtnEl.hidden = false;
      closeBtnEl.textContent = confirmLabel;
      backdropEl.hidden = false;
      closeBtnEl.focus();
    });
  }

  closeBtnEl.addEventListener('click', () => finish(true));

  if (cancelBtnEl) {
    cancelBtnEl.addEventListener('click', () => finish(false));
  }

  backdropEl.addEventListener('click', (event) => {
    if (event.target === backdropEl) {
      finish(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !backdropEl.hidden) {
      finish(false);
    }
  });

  return { open, confirm, close: () => finish(false) };
}
