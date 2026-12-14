import {local,label,topics} from './library.js';

export function lightbox(article,t,signal) {
  const pictures=[...article.querySelectorAll('.writeup-image img,.writeup-image svg, .article-image')];
  if(!pictures.length) return;
  const modal=document.createElement('dialog');
  modal.className='zoom-dialog';
  modal.setAttribute('aria-label',t('Image viewer','Visor de imágenes'));
  modal.innerHTML=`<div class="zoom-tools">
    <button aria-label="${t('Previous image','Imagen anterior')}">‹</button><span aria-live="polite"></span>
    <button aria-label="${t('Next image','Imagen siguiente')}">›</button>
    <button aria-label="${t('Zoom','Ampliar')}">2×</button>
    <button aria-label="${t('Close','Cerrar')}">×</button></div><div class="zoom-stage"></div>`;
  document.body.append(modal);
  const stage=modal.lastElementChild;
  const [previous,next,zoom,close]=modal.querySelectorAll('button');
  let current=0;
  function display(index) {
    current=(index+pictures.length)%pictures.length;
    const copy=pictures[current].cloneNode(true);
    copy.removeAttribute('style');
    copy.removeAttribute('tabindex');
    copy.removeAttribute('role');
    copy.removeAttribute('loading');
    copy.removeAttribute('id');
    stage.classList.remove('magnify');
    stage.replaceChildren(copy);
    zoom.textContent='2×';
    modal.querySelector('span').textContent=(current+1)+' / '+pictures.length;
    stage.scrollTo(0,0);
  }
  previous.onclick=()=>display(current-1);
  next.onclick=()=>display(current+1);
  previous.hidden=next.hidden=pictures.length<2;
  close.onclick=()=>modal.close();
  zoom.onclick=()=>{
    const large=stage.classList.toggle('magnify');
    zoom.textContent=large?'1×':'2×';
    stage.scrollTo((stage.scrollWidth-stage.clientWidth)/2,(stage.scrollHeight-stage.clientHeight)/2);
  };
  stage.onclick=e=>e.target===stage ? modal.close() : zoom.click();
  modal.onkeydown=e=>{
    if(e.key==='ArrowLeft')previous.click();
    if(e.key==='ArrowRight')next.click();
  };
  pictures.forEach((el,i)=>{
    el.tabIndex=0;
    el.setAttribute('role','button');
    el.setAttribute('aria-haspopup','dialog');
    el.setAttribute('aria-label',t('Enlarge image ','Ampliar imagen ')+(i+1));
    el.onclick=()=>{
      display(i);
      modal.showModal();
    };
    el.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click();}
    };
  });
  signal.addEventListener('abort',()=>modal.remove());
}

function recommendations(article,current,posts,t) {
  if (!current) return;
  const group=posts.filter(p=>p.kind===current.kind);
  const index=group.indexOf(current);
  const area=document.createElement('aside');
  area.className='more-reading';
  const nav=document.createElement('div');
  nav.className='reading-pair';
  area.append(nav);
  function append(container,post,caption){
    if(!post)return;
    const link=document.createElement('a');
    const title=document.createElement('strong');
    const detail=document.createElement('small');
    title.textContent=label(post,t);
    detail.textContent=caption;
    link.href=post.link;
    link.append(detail,title);
    container.append(link);
  }
  append(nav,group[index+1],t('Previous','Anterior'));
  append(nav,group[index-1],t('Next','Siguiente'));
  const keys=topics(current);
  const related=posts.filter(p=>p!==current).map(post=>({
    post,shared:topics(post).filter(tag=>keys.includes(tag))
  })).filter(e=>e.shared.length).sort((a,b)=>b.shared.length-a.shared.length).slice(0,3);
  if(related.length) {
    const heading=document.createElement('h3');
    heading.textContent=t('Related reading','Lecturas relacionadas');
    area.append(heading);
    for(const {post,shared} of related)append(area,post,shared.slice(0,3).join(' / '));
  }
  article.querySelector('.reading-end').before(area);
}

export function setupReading(article,posts,t,signal) {
  const key=location.pathname+(new URLSearchParams(location.search).get('post')||'');
  const current=posts.find(p=>{
    const url=new URL(p.link,document.baseURI);
    return url.pathname+(url.searchParams.get('post')||'')===key;
  });
  if(current){
    const recent=local('recent')||[];
    local('recent',[current.link,...recent.filter(link=>link!==current.link)].slice(0,5));
  }
  const controls=document.createElement('div');
  controls.className='reading-controls';
  controls.innerHTML=`<label for="reading-size">${t('Text size','Tamaño del texto')}</label>
    <button type="button" title="${t('Reset to 100%','Restablecer al 100 %')}"></button>
    <div><span aria-hidden="true">A</span>
      <input type="range" id="reading-size" min="80" max="140" step="1" value="100">
      <span aria-hidden="true">A</span></div>`;
  const slider=controls.querySelector('input');
  const reset=controls.querySelector('button');
  function resize(size) {
    size=Math.min(140,Math.max(80,size));
    article.style.setProperty('--text-scale',size/100);
    reset.textContent=size+'%';
    slider.value=size;
    slider.setAttribute('aria-valuetext',size+'%');
    slider.style.setProperty('--filled',(size-80)/60*100+'%');
  }
  slider.oninput=()=>{resize(slider.valueAsNumber);update()};
  slider.onchange=()=>local('text-size',slider.valueAsNumber);
  reset.onclick=()=>{resize(100);local('text-size',100);update()};
  resize(Number(local('text-size'))||100);
  const anchors=[];
  article.querySelectorAll('h2,h3').forEach((heading,i)=>{
    heading.id ||= 'section-'+(i+1);
    const button=document.createElement('button');
    const title=t('Copy section link','Copiar enlace de sección');
    button.className='share-heading';
    button.setAttribute('aria-label',title);
    button.title=title;
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/></svg>';
    const glyph=button.innerHTML;
    let timer;
    button.onclick=async()=>{
      const url=new URL(location.href);
      url.hash=heading.id;
      try {
        await navigator.clipboard.writeText(url.href);
        button.textContent='✓';
        clearTimeout(timer);
        timer=setTimeout(()=>button.innerHTML=glyph,1600);
      }catch{window.prompt(title,url.href);}
    };
    heading.append(button);
    anchors.push(button);
  });
  lightbox(article,t,signal);
  recommendations(article,current,posts,t);
  const progress=document.createElement('div');
  progress.className='read-meter';
  document.body.append(progress);
  const positionKey='position:'+key;
  const saved=local(positionKey);
  const blocks=[...article.querySelectorAll('.writeup-content > *, .reader > p, .reader > h2, .reader > blockquote, .reader > figure')];
  if(!location.hash && scrollY < 100 && saved?.percent>2 && saved.percent<99 && blocks[saved.block]){
    const resume=document.createElement('button');
    resume.className='resume';
    resume.textContent=t('Continue at ','Continuar en ')+saved.percent+'%';
    resume.onclick=()=>{
      resume.remove();
      blocks[saved.block].scrollIntoView({block:'start'});
    };
    article.querySelector('.writeup-header,h1').after(resume);
    signal.addEventListener('abort',()=>resume.remove());
  }
  let timer;
  function save() {
    let block=0;
    for(let i=0;i<blocks.length;i++){
      if(blocks[i].getBoundingClientRect().top>80)break;
      block=i;
    }
    local(positionKey,{block,percent:Math.round(ratio()*100)});
  }
  function ratio(){
    const rect=article.getBoundingClientRect();
    return Math.min(1,Math.max(0,-rect.top/Math.max(1,rect.height-innerHeight)));
  }
  function update(){progress.style.transform='scaleX('+ratio()+')';}
  update();
  window.addEventListener('scroll',()=>{
    update();
    clearTimeout(timer);
    timer=setTimeout(save,250);
  },{passive:true,signal});
  window.addEventListener('resize',update,{signal});
  window.addEventListener('pagehide',()=>{if(scrollY>100)save()},{signal});
  signal.addEventListener('abort',()=>{
    clearTimeout(timer);
    anchors.forEach(el=>el.remove());
    article.querySelector('.more-reading')?.remove();
    controls.remove();
    progress.remove();
  });
  return controls;
}
