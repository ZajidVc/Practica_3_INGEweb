export function createModalController({ backdropEl, cardEl, titleEl, messageEl, closeBtnEl }) {
  function open({ title, message, variant = 'info' }) {
    titleEl.textContent = title;
    messageEl.textContent = message;
    cardEl.dataset.variant = variant;
    backdropEl.hidden = false;
    closeBtnEl.focus();
  }

  function close() {
    backdropEl.hidden = true;
    cardEl.removeAttribute('data-variant');
  }

  closeBtnEl.addEventListener('click', close);

  backdropEl.addEventListener('click', (event) => {
    if (event.target === backdropEl) {
      close();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !backdropEl.hidden) {
      close();
    }
  });

  return { open, close };
}
