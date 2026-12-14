import {highlightCode} from './highlight.js';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    field.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.append(field);
    try {
      field.select();
      if (!document.execCommand('copy')) throw Error('Clipboard unavailable');
    } finally {
      field.remove();
    }
  }
}

export function formatSnippets(article, t) {
  for (const pre of article.querySelectorAll('pre')) {
    highlightCode(pre);
    let box = pre.closest('.snippet');
    if (!box) {
      box = document.createElement('figure');
      box.className = 'snippet';
      box.innerHTML = `<figcaption><span></span>
        <button type="button">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <rect x="8" y="8" width="13" height="13" rx="2"/>
            <path d="M15 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1"/>
          </svg>
          <span aria-live="polite"></span>
        </button></figcaption>`;
      pre.replaceWith(box);
      box.append(pre);
      pre.tabIndex = 0;
    }
    box.querySelector('figcaption > span').textContent = pre.dataset.language || t('Code','Código');
    const button = box.querySelector('button');
    const label = button.querySelector('span');
    const reset = () => { label.textContent = t('Copy','Copiar'); };
    clearTimeout(button.resetTimer);
    reset();
    button.onclick = async () => {
      clearTimeout(button.resetTimer);
      try {
        await copyText(pre.textContent);
        label.textContent = t('Copied','Copiado');
      } catch {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        label.textContent = t('Select and copy','Copia la selección');
      }
      button.resetTimer = setTimeout(reset,2000);
    };
  }
}
