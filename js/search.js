import {local,kindName} from './library.js';
const state = {query:'',tags:new Set(),expanded:false};
const normalize = value => String(value ?? '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();

function indexPost(post) {
  const labels = [post.tags,post.tagsEs,post.category,post.categoryEs,
    post.topic,post.topicEs,post.topics,post.topicsEs].flat().filter(Boolean);
  const prose = [post.body,post.bodyEs].flatMap(blocks=>
    Array.isArray(blocks) ? blocks.filter(([tag])=>tag!=='pre').map(([,text])=>text) : []);
  // The interface language never limits which version is searchable.
  const text = normalize([post.title,post.titleEs,post.description,post.descriptionEs,
    post.kind,post.platform,post.difficulty,...labels,...prose].join(' '));
  return {post,labels,text,tags:new Set(labels.map(normalize))};
}

const magnifier = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>';

export function mountSearch(loadPublications,t,signal) {
  const title = t('Search publications','Buscar publicaciones');
  const launch = document.createElement('button');
  launch.type = 'button';
  launch.className = 'search-launch';
  launch.setAttribute('aria-label',title);
  launch.setAttribute('aria-haspopup','dialog');
  launch.setAttribute('aria-controls','search');
  launch.setAttribute('aria-keyshortcuts','Control+k Meta+k');
  launch.title=title+' · Ctrl / ⌘ K';
  launch.innerHTML = magnifier;
  document.querySelector('header .header-tools').prepend(launch);

  const dialog = document.createElement('dialog');
  dialog.id = 'search';
  dialog.className = 'archive-search';
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML = `
    <div class="search-bar" role="search">
      <label class="search-field">${magnifier}
        <input type="search" autofocus aria-label="${title}" placeholder="${t('Search or jump to…','Buscar o ir a…')}" autocomplete="off" spellcheck="false">
      </label>
      <button type="button" class="search-filter" aria-controls="tag-panel" aria-expanded="false">
        ${t('Tags','Etiquetas')}<span></span>
      </button>
      <button type="button" class="search-close" aria-label="${t('Close search','Cerrar buscador')}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
      </button>
    </div>
    <div class="tag-panel" id="tag-panel" inert>
      <div class="tag-clip">
        <label class="tag-query">${magnifier}
          <input type="search" autocomplete="off" spellcheck="false"
            aria-label="${t('Find a tag','Buscar etiqueta')}" placeholder="${t('Find a tag','Buscar etiqueta')}">
        </label>
        <div class="search-tags" id="search-tags"></div>
        <p class="tag-empty" hidden>${t('No matching tags','No se encontraron etiquetas')}</p>
      </div>
    </div>
    <div class="selected-tags" hidden></div>
    <div class="search-summary">
      <span role="status" aria-live="polite"></span>
      <button type="button" hidden>${t('Clear filters','Limpiar filtros')}</button>
    </div>
    <div class="search-results"></div>
    <div class="commands"></div>
    <small class="shortcuts">↑ ↓ &nbsp; ${t('Navigate','Navegar')} &nbsp; · &nbsp; Enter &nbsp; ${t('Open','Abrir')} &nbsp; · &nbsp; Esc</small>`;
  document.body.append(dialog);
  const input = dialog.querySelector('.search-field input');
  const filter = dialog.querySelector('.search-filter');
  const tagPanel = dialog.querySelector('.tag-panel');
  const tagQuery = dialog.querySelector('.tag-query input');
  const tagEmpty = dialog.querySelector('.tag-empty');
  const selected = dialog.querySelector('.selected-tags');
  const chips = dialog.querySelector('.search-tags');
  const summary = dialog.querySelector('[role=status]');
  const clear = dialog.querySelector('.search-summary button');
  const results = dialog.querySelector('.search-results');
  const commands=dialog.querySelector('.commands');
  const pages=[...document.querySelectorAll('#top nav a')].map(a=>[a.textContent,a.href]);
  pages.push([t('Certifications','Certificaciones'),'about.html#certifications']);
  const actions=[
    [t('Switch theme','Cambiar tema'),()=>document.querySelector('header .theme-toggle').click()],
    [t('Switch to Spanish','Cambiar a inglés'),()=>document.querySelector('header [data-lang][aria-pressed=false]').click()],
    [t('Knowledge map','Mapa de conocimiento'),()=>document.querySelector('.map-launch').click()]
  ];
  let active=-1;
  const choices=()=>[...dialog.querySelectorAll('.search-results a,.commands a,.commands button')];
  function drawCommands(query) {
    active=-1;
    input.removeAttribute('aria-activedescendant');
    commands.replaceChildren();
    if(state.tags.size)return;
    for(const [heading,items] of [[t('Navigation','Navegación'),pages],[t('Actions','Acciones'),actions]]){
      const filtered=items.filter(([name])=>query.every(word=>normalize(name).includes(word)));
      if(!filtered.length)continue;
      const group=document.createElement('div');
      const caption=document.createElement('small');
      caption.textContent=heading;
      group.append(caption);
      for(const [name,action] of filtered){
        const link=document.createElement(typeof action==='string'?'a':'button');
        link.textContent=name;
        if(typeof action==='string'){
          link.href=action;
          link.onclick=()=>dialog.close();
        }else link.onclick=()=>{
          dialog.close();
          document.documentElement.classList.remove('search-open');
          requestAnimationFrame(action);
        };
        group.append(link);
      }
      commands.append(group);
    }
  }
  const buttons = new Map();
  let entries;
  input.value = state.query;

  function filterLabels() {
    const query = normalize(tagQuery.value).replace(/^#/,'');
    let visible = 0;
    for (const [key,button] of buttons) {
      button.hidden = !key.includes(query);
      if (!button.hidden) visible++;
    }
    tagEmpty.hidden = visible!==0;
  }

  function updatePanel() {
    const open = state.expanded && buttons.size>0;
    tagPanel.inert = !open;
    tagPanel.classList.toggle('expanded',open);
    filter.setAttribute('aria-expanded',String(open));
    selected.hidden = open || !state.tags.size;
  }

  function update() {
    if (!entries) return;
    const words = normalize(state.query).split(' ').map(w=>w.replace(/^#/,'')).filter(Boolean);
    const tags = [...state.tags];
    const matches = entries.filter(entry=>words.every(w=>entry.text.includes(w)) &&
      tags.every(tag=>entry.tags.has(tag)));
    const rows = document.createDocumentFragment();
    const recent=local('recent') || [];
    const initial=!words.length&&!tags.length;
    const ordered=initial?matches.slice().sort((a,b)=>{
      const rank=p=>recent.includes(p.link)?recent.indexOf(p.link):999;
      return rank(a.post)-rank(b.post);
    }).slice(0,5):matches;
    for (const {post} of ordered) {
      const link = document.createElement('a');
      link.href = post.link;
      const heading = document.createElement('strong');
      heading.textContent = t(post.title,post.titleEs || post.title);
      const detail = document.createElement('small');
      detail.textContent = [initial && recent.includes(post.link)?t('Recent','Reciente'):kindName(post,t),post.platform || post.category,
        post.difficulty].filter(Boolean).join(' / ');
      link.append(heading,detail);
      link.onclick=()=>dialog.close();
      rows.append(link);
    }
    results.replaceChildren(rows);
    drawCommands(words);
    choices().forEach((el,i)=>el.id='choice-'+i);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      results.animate?.([{opacity:.72,transform:'translateY(3px)'},{opacity:1,transform:'none'}],
        {duration:170,easing:'ease-out'});
    }
    selected.replaceChildren();
    for (const [key,button] of buttons) {
      button.setAttribute('aria-pressed',String(state.tags.has(key)));
      if (state.tags.has(key)) {
        const remove = document.createElement('button');
        remove.type = 'button';
        const name = button.firstElementChild.textContent;
        remove.textContent = name+' ×';
        remove.setAttribute('aria-label',t('Remove ','Quitar ')+name);
        remove.onclick = ()=>{
          state.tags.delete(key);
          update();
          (selected.querySelector('button') || filter).focus({preventScroll:true});
        };
        selected.append(remove);
      }
    }
    filter.hidden = !buttons.size;
    filter.querySelector('span').textContent = tags.length ? ' ('+tags.length+')' : '';
    updatePanel();
    clear.hidden = !words.length && !tags.length;
    summary.textContent = !matches.length ? t('No matches. Try a different term.','Sin resultados. Prueba otra búsqueda.')
      : clear.hidden ? t('Recent publications','Publicaciones recientes')
      : matches.length+' '+(matches.length===1 ? t('result','resultado') : t('results','resultados'));
  }

  function buildIndex(posts) {
    entries = posts.map(indexPost);
    const labels = new Map();
    for (const entry of entries) {
      // Count publications, not repeated occurrences in tags and categories.
      for (const key of entry.tags) {
        if (!key) continue;
        if (!labels.has(key)) {
          const name = entry.labels.find(label=>normalize(label)===key);
          labels.set(key,{name:String(name).trim(),count:0});
        }
        labels.get(key).count++;
      }
    }
    const ordered = [...labels].sort(([a,x],[b,y])=>y.count-x.count || a.localeCompare(b));
    for (const [key,{name,count}] of ordered) {
      const button = document.createElement('button');
      button.type = 'button';
      const label = document.createElement('span');
      label.textContent = name;
      const badge = document.createElement('span');
      badge.className = 'tag-count';
      badge.textContent = String(count);
      button.append(label,badge);
      const unit = count===1 ? t('publication','publicación') : t('publications','publicaciones');
      button.setAttribute('aria-label',name+', '+count+' '+unit);
      button.onclick = ()=>{
        if (state.tags.has(key)) state.tags.delete(key);
        else state.tags.add(key);
        update();
      };
      chips.append(button);
      buttons.set(key,button);
    }
  }

  launch.onclick = async ()=>{
    if (dialog.open) return;
    dialog.showModal();
    document.documentElement.classList.add('search-open');
    dialog.scrollTop=0;
    input.focus({preventScroll:true});
    input.select();
    tagQuery.value = '';
    if (!entries) {
      summary.textContent = t('Loading…','Cargando…');
      try {
        const posts = await loadPublications();
        if (!entries && dialog.isConnected) buildIndex(posts);
      } catch {
        drawCommands([]);
        summary.textContent = t('Unable to load publications.','No se pudieron cargar las publicaciones.');
        return;
      }
    }
    filterLabels();
    update();
  };
  dialog.onclose = ()=>document.documentElement.classList.remove('search-open');
  dialog.querySelector('.search-close').onclick = ()=>dialog.close();
  dialog.onclick = event=>{
    if (event.target!==dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX<rect.left || event.clientX>rect.right ||
        event.clientY<rect.top || event.clientY>rect.bottom) dialog.close();
  };
  input.oninput = ()=>{state.query=input.value;update();};
  input.onkeydown = event=>{
    const items=choices();
    if(items.length && ['ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();
      const change=event.key==='ArrowDown'?1:-1;
      active=active<0?(change>0?0:items.length-1):(active+change+items.length)%items.length;
      items.forEach((el,i)=>el.classList.toggle('chosen',i===active));
      input.setAttribute('aria-activedescendant',items[active].id);
      items[active].scrollIntoView({block:'nearest'});
    }
    if (event.key==='Enter' && !event.isComposing) items[Math.max(0,active)]?.click();
    if (event.key==='Escape') {event.preventDefault();dialog.close();}
  };
  tagQuery.oninput = ()=>{
    filterLabels();
    chips.scrollTop = 0;
  };
  tagQuery.onkeydown = event=>{
    if (event.key==='Enter' && !event.isComposing) {
      chips.querySelector('button:not([hidden])')?.click();
    } else if (event.key==='Escape') {
      event.preventDefault();
      state.expanded = false;
      updatePanel();
      filter.focus({preventScroll:true});
    }
  };
  filter.onclick = ()=>{
    state.expanded = !state.expanded;
    tagQuery.value = '';
    filterLabels();
    chips.scrollTop = 0;
    updatePanel();
    if (state.expanded) tagQuery.focus({preventScroll:true});
  };
  clear.onclick = ()=>{
    input.value = state.query = '';
    state.tags.clear();
    state.expanded = false;
    tagQuery.value = '';
    filterLabels();
    update();
    input.focus({preventScroll:true});
  };
  window.addEventListener('keydown',event=>{
    if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='k')return;
    event.preventDefault();
    if(dialog.open){dialog.close();return}
    document.querySelector('.quick-menu[open] .quick-close')?.click();
    document.querySelector('dialog[open]')?.close();
    launch.click();
  },{signal});
  if (location.hash==='#search') launch.click();
}
