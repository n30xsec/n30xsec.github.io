export const credentials = [
  {name:'eJPT',title:'Junior Penetration Tester',issuer:'INE Security',image:'ejpt.jpg',height:1113,date:'2026-01-02'},
  {name:'CRTO',title:'Red Team Operator',issuer:'Zero-Point Security',image:'crto.jpg',height:1019,date:'2026-08-20'}
];

export const topics = p=>[...new Set([p.tags,p.category,p.topics,p.topic].flat().filter(Boolean))];
export const os = p=>p.os || topics(p).find(tag=>/^(Linux|Windows|macOS|Android|FreeBSD)$/i.test(tag));
export const label = (p,t)=>t(p.title,p.titleEs || p.title);
export const description = (p,t)=>t(p.description,p.descriptionEs || p.description) || '';
export const kindName = (p,t)=>p.kind==='blog'?'Blog':p.kind==='research'?t('Research','Investigación'):'Writeup';
export const minutes = p=>p.minutes || Math.max(1,Math.ceil((p.body || []).map(b=>b[1]).join(' ').trim().split(/\s+/).length/210));
export const local = (key,value)=>{
  try {
    if (value===undefined) return JSON.parse(localStorage.getItem('journal.'+key));
    localStorage.setItem('journal.'+key,JSON.stringify(value));
  } catch {}
};

export function certificationSection(t) {
  const month = new Intl.DateTimeFormat(t('en-US','es-EC'),{month:'short',year:'numeric',timeZone:'UTC'});
  return `<section id="certifications"><h2>${t('Certifications','Certificaciones')}</h2>
    <div class="credentials">${credentials.map(c=>`
      <article><div class="credential-preview"><img class="article-image" src="assets/images/certifications/${c.image}" alt="${c.name}" width="1440" height="${c.height}" loading="lazy"></div>
        <div class="credential-info"><small>${c.issuer}${c.date?`<time datetime="${c.date}">${month.format(new Date(c.date))}</time>`:''}</small><h3>${c.name}</h3>
        <p>${c.title}</p>${c.url?`<a href="${c.url}">${t('Verify credential','Ver credencial')} ↗</a>`:''}</div>
      </article>`).join('')}</div></section>`;
}

export function stats(posts,t) {
  const values = [
    ['Writeups',posts.filter(p=>p.kind==='writeups').length,'writeups/'],
    [t('Blog posts','Artículos'),posts.filter(p=>p.kind==='blog').length,'blog/'],
    [t('Research','Investigación'),posts.filter(p=>p.kind==='research').length,'research/'],
    [t('Topics','Temas'),new Set(posts.flatMap(topics)).size,'#map'],
    [t('Certifications','Certificaciones'),credentials.length,'about.html#certifications']
  ];
  return `<div class="stats">${values.map(([title,n,url])=>`<a href="${url}" ${url==='#map'?'data-map':''}>
    <strong>${n}</strong><small>${title}</small></a>`).join('')}</div>`;
}

export function animateStats(signal) {
  const row = document.querySelector('.stats');
  if (!row || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const observer = new IntersectionObserver(([entry])=>{
    if (!entry.isIntersecting) return;
    observer.disconnect();
    const counters = [...row.querySelectorAll('strong')].map(el=>[el,Number(el.textContent)]);
    const start = performance.now();
    function tick(now) {
      if (signal.aborted) return;
      const f = Math.min(1,Math.max(0,(now-start)/650));
      for (const [el,n] of counters) el.textContent = Math.round(n*(1-(1-f)**3));
      if (f<1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  observer.observe(row);
  signal.addEventListener('abort',()=>observer.disconnect());
}

const filters = {difficulty:'',os:'',platform:'',tag:'',sort:'new',query:''};
export function picker(title,choices,counted,change,signal){
    const field=document.createElement('details');
    field.className='picker';
    field.innerHTML='<summary><span></span></summary><div class="filter-options"></div>';
    const trigger=field.firstElementChild;
    const menu=field.lastElementChild;
    for(const [value,name] of choices){
      const button=document.createElement('button');
      button.type='button';
      button.value=value;
      const caption=document.createElement('span');
      caption.textContent=name;
      button.append(caption);
      if(counted) button.append(document.createElement('small'));
      button.onclick=()=>{
        field.open=false;
        trigger.focus({preventScroll:true});
        change(value);
      };
      menu.append(button);
    }
    field.ontoggle=()=>{
      if(!field.open) return;
      const rect=trigger.getBoundingClientRect();
      const bounds=field.closest("dialog")?.getBoundingClientRect();
      const below=(bounds?.bottom??innerHeight)-rect.bottom;
      const above=rect.top-(bounds?.top??0);
      const up=below<260 && above>below;
      field.classList.toggle('above',up);
      menu.style.maxHeight=Math.min(300,Math.max(60,(up?above:below)-20))+'px';
      const active=menu.querySelector('[aria-pressed=true]');
      menu.scrollTop=active.offsetTop-menu.clientHeight/2;
    };
    field.onkeydown=e=>{
      if(e.key==='Escape'&&field.open){e.preventDefault();e.stopPropagation();field.open=false;trigger.focus();return}
      if(!['ArrowDown','ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      field.open=true;
      const next=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;
      (e.target===trigger?menu.querySelector('[aria-pressed=true]'):next||e.target).focus();
    };
    function dismiss(e){
      if(field.open&&!field.contains(e.target)) field.open=false;
    }
    document.addEventListener('pointerdown',dismiss,{signal});
    document.addEventListener('focusin',dismiss,{signal});
    function update(value,counts){
      for(const button of menu.children){
        const active=button.value===value;
        button.setAttribute('aria-pressed',String(active));
        if(counted) button.lastElementChild.textContent=counts.get(button.value)||0;
        if(active){
          const name=button.firstElementChild.textContent;
          trigger.firstElementChild.textContent=name;
          trigger.title=button.value?title+' · '+name:title;
          trigger.setAttribute('aria-label',trigger.title);
        }
      }
    }
    return {field,update};
}

let currentPage=1;
export function explorer(posts,t,signal) {
  const section = document.querySelector('main > #writeups');
  if (!section || !posts.length) return;
  const toolbar = document.createElement('div');
  toolbar.className = 'explore';
  toolbar.innerHTML = `<div class="explore-top"><input type="search" aria-label="${t('Search writeups','Buscar writeups')}" placeholder="${t('Filter by name or tag','Filtrar por nombre o etiqueta')}">
    <div class="view-toggle">${['list','grid'].map((v,i)=>`<button type="button" data-view="${v}" aria-label="${i?t('Grid','Cuadrícula'):t('List','Lista')}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${i?'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z':'M3 5h18M3 12h18M3 19h18'}"/></svg></button>`).join('')}</div></div>
    <div class="explore-fields"></div><div class="explore-summary"><small role="status"></small><button type="button">${t('Reset','Restablecer')}</button></div>`;
  const list = document.createElement('div');
  list.className = 'explore-list';
  const rows = [...section.querySelectorAll('.entry')];
  let viewMode=local('view')||'list';
  const pager=document.createElement('div');
  pager.className='explore-pages';
  pager.setAttribute('role','navigation');
  pager.setAttribute('aria-label',t('Writeup pages','Páginas de writeups'));
  list.tabIndex=-1;
  rows[0].before(toolbar,list,pager);
  const items = posts.map((p,i)=>{
    const row=rows[i];
    // Only draw() should attach rows to the document.
    row.remove();
    const meta=row.querySelector('small:last-child');
    const time=document.createElement('span');
    time.textContent = [os(p),minutes(p)+' min'].filter(Boolean).join(' / ');
    meta.append(time);
    return {p,row};
  });
  const status=toolbar.querySelector('[role=status]');
  const fields=toolbar.querySelector('.explore-fields');
  const input=toolbar.querySelector('input');
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const unique=values=>[...new Set(values.filter(Boolean))].sort();
  const levels=['Easy','Medium','Hard','Insane'];
  const specs=[
    ['difficulty',t('Difficulty','Dificultad'),unique(posts.map(p=>p.difficulty)).sort((a,b)=>levels.indexOf(a)-levels.indexOf(b))],
    ['os',t('Operating system','Sistema operativo'),unique(posts.map(os))],
    ['platform',t('Platform','Plataforma'),unique(posts.map(p=>p.platform))],
    ['tag',t('Tag','Etiqueta'),unique(posts.flatMap(topics))],
    ['sort',t('Order','Orden'),[['new',t('Newest first','Más recientes')],['old',t('Oldest first','Más antiguos')],['short',t('Shortest first','Más breves')],['name','A–Z']]]
  ];
  const facets=specs.map(([key,title,options])=>{
    const choices=key==='sort'?options:[['',title],...options.map(value=>[value,value])];
    const {field,update}=picker(title,choices,key!=='sort',value=>{
      filters[key]=value;
      draw();
    },signal);
    fields.append(field);
    return {key,update};
  });
  function draw(page=1){
    const {query,sort}=filters;
    const terms=normalize(query).trim().split(/\s+/);
    const searched=items.filter(({p})=>{
      const text=normalize([p.title,p.titleEs,p.description,p.descriptionEs,...topics(p),...(p.tagsEs||[])].join(' '));
      return terms.every(w=>text.includes(w));
    });
    const values=(p,key)=>key==='tag'?topics(p):[key==='os'?os(p):p[key]];
    const accepts=(p,except)=>facets.every(({key})=>key==='sort'||key===except||
      !filters[key]||values(p,key).includes(filters[key]));
    for(const {key,update} of facets){
      // Count alternatives using every active filter except this one.
      const counts=new Map();
      if(key!=='sort') for(const {p} of searched){
        if(!accepts(p,key)) continue;
        for(const value of ['',...values(p,key)]) counts.set(value,(counts.get(value)||0)+1);
      }
      update(filters[key],counts);
    }
    const matches=searched.filter(({p})=>accepts(p));
    if(sort==='old')matches.reverse();
    if(sort==='short')matches.sort((a,b)=>minutes(a.p)-minutes(b.p));
    if(sort==='name')matches.sort((a,b)=>label(a.p,t).localeCompare(label(b.p,t)));
    const total=matches.length;
    const pageSize=viewMode==='grid'?12:10;
    const pages=Math.ceil(total/pageSize);
    currentPage=page=Math.min(page,Math.max(1,pages));
    const start=(page-1)*pageSize;
    const end=Math.min(start+pageSize,total);
    list.replaceChildren(...matches.slice(start,end).map(m=>m.row));
    status.textContent=total ? `${start+1}–${end} ${t('of','de')} ${total} writeups` : t('No matches. Try fewer filters.','Sin resultados. Prueba con menos filtros.');
    pager.replaceChildren();
    pager.hidden=pages<=1;
    if(pager.hidden) return;
    function addPage(n,text,name){
      const button=document.createElement('button');
      button.type='button';
      if(text==='←'||text==='→'){
        button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
        if(text==='←') button.firstChild.style.transform='rotate(180deg)';
      }else button.textContent=text;
      button.setAttribute('aria-label',name);
      button.disabled=n<1||n>pages;
      if(n===page) button.setAttribute('aria-current','page');
      button.onclick=()=>{
        if(n===page) return;
        draw(n);
        list.focus({preventScroll:true});
        const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
        toolbar.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
      };
      pager.append(button);
    }
    addPage(page-1,'←',t('Previous page','Página anterior'));
    const first=Math.max(1,Math.min(page-1,pages-2));
    for(let n=first;n<=Math.min(first+2,pages);n++){
      addPage(n,String(n),t('Page ','Página ')+n+t(' of ',' de ')+pages);
    }
    addPage(page+1,'→',t('Next page','Página siguiente'));
  }
  input.value=filters.query;
  input.oninput=()=>{filters.query=input.value;draw()};
  toolbar.querySelector('.explore-summary button').onclick=()=>{
    for(const {key} of facets) filters[key]=key==='sort'?'new':'';
    input.value=filters.query='';
    draw();
  };
  function view(nextMode) {
    currentPage=1;
    viewMode=nextMode;
    list.classList.toggle('cards',viewMode==='grid');
    for (const b of toolbar.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed',String(viewMode===b.dataset.view));
    local('view',viewMode);
    draw(1);
  }
  for (const b of toolbar.querySelectorAll('[data-view]')) b.onclick=()=>view(b.dataset.view);
  view(viewMode);
}
