const paths = {
  research: 'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  home: 'M3 10 12 3l9 7v10H15v-7H9v7H3z',
  writeups: 'M5 3h14v18H5z M9 8h6M9 12h6M9 16h3',
  blog: 'M4 20l4-1L21 6l-3-3L5 16z M15 6l3 3',
  about: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  contact: 'M2 5h20v14H2z M2 6l10 8L22 6',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  close: 'M6 6l12 12M18 6 6 18'
};

function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
}

const root = document.documentElement;
export function themeSwitch(t) {
  return `<button type="button" class="theme-toggle" role="switch"
    aria-label="${t('Light mode','Modo claro')}" aria-checked="${root.dataset.theme==='light'}">
    ${icon('moon')}${icon('sun')}</button>`;
}
let themeTransition;
let fadeTimer;
let languageTransition;

export function changeLanguage(apply) {
  themeTransition?.skipTransition();
  languageTransition?.skipTransition();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    return;
  }
  if (!document.startViewTransition) {
    apply();
    document.querySelector('main')?.animate?.(
      [{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:280,easing:'ease-out'}
    );
    return;
  }
  root.classList.add('changing-language');
  const transition = document.startViewTransition(apply);
  languageTransition = transition;
  transition.finished.finally(()=>{
    if (languageTransition !== transition) return;
    languageTransition = null;
    root.classList.remove('changing-language');
  });
}

function changeTheme(button, apply) {
  languageTransition?.skipTransition();
  root.classList.remove('changing-language');
  themeTransition?.skipTransition();
  clearTimeout(fadeTimer);
  root.classList.remove('theme-fade');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    return;
  }
  if (!document.startViewTransition || !CSS.supports('clip-path','circle(1px at 0 0)')) {
    root.classList.add('theme-fade');
    apply();
    fadeTimer = setTimeout(()=>root.classList.remove('theme-fade'),500);
    return;
  }

  // Start at the active thumb and end beyond the farthest viewport corner.
  const rect = button.getBoundingClientRect();
  const x = rect.left + (button.getAttribute('aria-checked')==='true' ? rect.width-16 : 16);
  const y = rect.top + rect.height/2;
  const radius = Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  root.style.setProperty('--reveal-x',x+'px');
  root.style.setProperty('--reveal-y',y+'px');
  root.style.setProperty('--reveal-radius',Math.ceil(radius)+'px');
  const transition = document.startViewTransition(apply);
  themeTransition = transition;
  transition.finished.finally(()=>{
    if (themeTransition===transition) themeTransition = null;
  });
}

export function mountNavigation({t, language, report}) {
  const controller = new AbortController();
  const {signal} = controller;
  const header = document.querySelector('#top');
  const switchMarkup = themeSwitch(t);
  document.body.insertAdjacentHTML('beforeend',`
    <button class="quick-launch" type="button" aria-haspopup="dialog" aria-controls="quick-menu"
      aria-expanded="false" aria-label="${t('Open menu','Abrir menú')}">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7">
        <rect x="2" y="3.5" width="20" height="17" rx="3"/>
        <path d="M8.5 4v16M12 9.5h6.5M12 14.5h4.5" stroke-linecap="round"/>
      </svg>
    </button>
    <dialog id="quick-menu" class="quick-menu" aria-label="${t('Navigation','Navegación')}">
      <div class="quick-top">
        <a class="brand" href="./"><img src="assets/icons/n30xsec.svg?v=2" alt=""><span>N30X <span>SEC</span></span></a>
        <button type="button" class="quick-close" autofocus aria-label="${t('Close menu','Cerrar menú')}">${icon('close')}</button>
      </div>
      <div class="quick-links" role="navigation"></div>
      <div class="quick-settings">
        <div><span>${t('Language','Idioma')}</span>
          <div class="languages">${['en','es'].map(l=>`<button type="button" data-lang="${l}" lang="${l}" aria-pressed="${language===l}">${l.toUpperCase()}</button>`).join('')}</div>
        </div>
        <div><span>${t('Appearance','Apariencia')}</span>${switchMarkup}</div>
      </div>
    </dialog>`);
  const dialog = document.querySelector('#quick-menu');
  const launch = document.querySelector('.quick-launch');
  const links = dialog.querySelector('.quick-links');
  const searchLink = document.createElement('a');
  searchLink.href = './#search';
  searchLink.innerHTML = icon('search') + t('Search publications','Buscar publicaciones');
  links.append(searchLink);
  const names = ['home','writeups','blog','research','about','contact'];
  header.querySelectorAll('nav a').forEach((link,i)=>{
    const copy = link.cloneNode(true);
    copy.insertAdjacentHTML('afterbegin',icon(names[i]));
    links.append(copy);
  });

  const switches = document.querySelectorAll('.theme-toggle');
  function syncTheme() {
    for (const button of switches) button.setAttribute('aria-checked',String(root.dataset.theme==='light'));
  }
  syncTheme();
  for (const button of switches) button.onclick = ()=>changeTheme(button,()=>{
    root.dataset.theme = root.dataset.theme==='light' ? 'dark' : 'light';
    try { localStorage.setItem('theme',root.dataset.theme); } catch {}
    syncTheme();
    window.dispatchEvent(new Event('journal-theme'));
  });

  const headings = report ? [...report.querySelectorAll('h2[id]')] : [];
  let updateReading;
  if (headings.length) {
    links.insertAdjacentHTML('afterend',`<details class="quick-index">
      <summary>${t('Contents','Contenido')} <span></span></summary>
      <div></div></details>`);
    const index = dialog.querySelector('.quick-index');
    const container = index.querySelector('div');
    for (const heading of headings) {
      const link = document.createElement('a');
      link.href = location.pathname + location.search + '#' + encodeURIComponent(heading.id);
      link.textContent = heading.textContent;
      container.append(link);
    }
    updateReading = ()=>{
      const rect = report.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, -rect.top / Math.max(1,rect.height-innerHeight)));
      const percent = Math.round(100*ratio);
      launch.style.setProperty('--read',percent+'%');
      index.querySelector('summary span').textContent = percent+'%';
      if (dialog.open) {
        let active = -1;
        headings.forEach((heading,i)=>{ if (heading.getBoundingClientRect().top <= 90) active=i; });
        [...container.children].forEach((link,i)=>{
          if (i===active) link.setAttribute('aria-current','location');
          else link.removeAttribute('aria-current');
        });
      }
    };
    window.addEventListener('scroll',updateReading,{passive:true,signal});
    window.addEventListener('resize',updateReading,{signal});
    updateReading();
  }

  launch.onclick = ()=>{
    if (dialog.open) return;
    dialog.showModal();
    launch.setAttribute('aria-expanded','true');
    root.classList.add('menu-open');
    updateReading?.();
  };
  function close() {
    root.classList.remove('menu-open');
    launch.setAttribute('aria-expanded','false');
    dialog.close();
  }
  dialog.oncancel = event=>{event.preventDefault();close();};
  dialog.onclick = event=>{
    if (searchLink.contains(event.target)) {
      event.preventDefault();
      close();
      document.querySelector('.search-launch')?.click();
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const outside = event.clientX<rect.left || event.clientX>rect.right ||
      event.clientY<rect.top || event.clientY>rect.bottom;
    if (event.target.closest('a,.quick-close') || (event.target===dialog && outside)) close();
  };
  return ()=>{
    if (dialog.open) close();
    controller.abort();
    dialog.remove();
    launch.remove();
  };
}
