import {formatSnippets} from './snippets.js';
import {mountNavigation, changeLanguage, themeSwitch} from './navigation.js?v=4';
import {stats,animateStats,certificationSection,explorer} from './library.js';
import {setupReading,lightbox} from './reading.js';
import {mountMap} from './map.js';
import {maskStill} from './portrait-mask.js?v=4';

const page = document.body.dataset.page;
const report = document.querySelector('.report');
const navPage = report ? (location.pathname.includes('/research/') ? 'research' : 'writeups') : page;
const params = new URLSearchParams(location.search);
let language = 'en';
try { language = localStorage.getItem('language') || language; } catch {}
if (['en','es'].includes(params.get('lang'))) language = params.get('lang');
const t = (en,es) => language === 'es' ? es : en;
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const rich = value => escape(value).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
const date = post => new Date(post.date).toLocaleDateString(language, {
  day:'2-digit', month:'short', year:'numeric', timeZone:'UTC'
});
function localized(post,key) {
  return escape(t(post[key], post[key+'Es'] || post[key]));
}
function masthead(title, subtitle, photo) {
  return `<div class="masthead">
    <div><h1>${title}</h1><p>${subtitle}</p></div>
    <img src="assets/images/${photo}.webp" alt="">
  </div>`;
}

const about = () => `
<section id="about">
${page==='about' ? masthead(t('About me','Sobre mí'), 'Alan Chalco / Guayaquil, Ecuador', 'cover') : `<h2>${t('About me','Sobre mí')}</h2>`}
<div class="bio"><img src="assets/images/profile.png" alt="Alan Chalco">
<div><p>${t('I’m Alan, a software engineering student at Universidad Estatal de Milagro in Ecuador. I focus on vulnerability research and web application pentesting.', 'Soy Alan, estudiante de Ingeniería de Software en la Universidad Estatal de Milagro, Ecuador. Me dedico a investigar vulnerabilidades y a hacer pruebas de seguridad en aplicaciones web.')}</p>
<p>${t('When I read a CVE advisory, I want to know what went wrong in the code. Here I share my notes on the bug, the conditions that made it possible and what changed in the patch.', 'Cuando leo un aviso de CVE, quiero entender qué falló en el código. Aquí comparto mis notas sobre el origen de la vulnerabilidad, las condiciones que la hicieron posible y los cambios que introdujo el parche.')}</p>
<a class="section-link" href="about.html#certifications">${t('Certifications','Certificaciones')} ↗</a></div></div></section>`;
const latestResearch = (n=3) => posts.filter(p=>p.kind==='research').slice(0,n);
const research = () => `
<section id="research">${page==='research'?masthead(t('Research','Investigación'),t('Security research and public advisories.','Investigación de seguridad y avisos públicos.'),'laptop'):`<div class="section-row"><h2>${t('Research & advisories','Investigación y avisos')}</h2><a href="research/">${t('View research','Ver investigación')} ↗</a></div>`}
<div class="columns">
<article><h3>${t('Open-source security','Seguridad de código abierto')}</h3><p>${t('Source review and coordinated disclosure for self-hosted applications.', 'Revisión de código y divulgación coordinada en aplicaciones autoalojadas.')}</p></article>
<article><h3>${t('CVE research','Investigación de CVE')}</h3><p>${t('Comparing affected and patched versions to understand the root cause and scope of a vulnerability.', 'Comparo versiones afectadas y corregidas para entender el origen y el alcance de cada vulnerabilidad.')}</p></article>
<article><h3>${t('Web pentesting','Pentesting web')}</h3><p>${t('Testing how web applications and APIs handle identity, permissions and access to other users’ data.', 'Evalúo cómo las aplicaciones web y las API gestionan la identidad, los permisos y el acceso a datos de otros usuarios.')}</p></article>
</div>
${page==='home' && latestResearch().length ? `<div class="research-latest">
<h3>${t('Latest research','Última investigación')}</h3>
${latestResearch().map(p=>`<a class="research-item" href="${escape(p.link)}">
  <small>${date(p)}${p.cve?` · ${escape(p.cve)}`:''}</small>
  <span>${localized(p,'title')}</span>
</a>`).join('')}
</div>` : ''}</section>`;
const hero = latest => `
<div class="sequence">
<div class="hero">
<div class="portrait" aria-hidden="true">
<img src="assets/images/cover.webp" alt="" fetchpriority="high">
</div>
<h1><span>N30X</span> <span>SEC</span></h1>
<div class="intro"><small>Guayaquil, Ecuador</small>
<p>${t('CVE research, web pentesting and CTF writeups.', 'Investigación de CVE, pentesting web y writeups de CTF.')}</p></div>
${feature(latest)}
<div class="frames" aria-hidden="true"><i></i><i></i><i></i></div>
</div></div>`;

function feature(p) {
  if (!p) return '';
  return `<a class="feature" href="${escape(p.link)}">
  ${p.image ? `<img src="${escape(p.image)}" alt="">` : ''}
  <div><small>${t('Latest publication','Última publicación')}</small>
  <h2>${localized(p,'title')}</h2>
  <small>${date(p)}${p.language==='es' && !p.bilingual && language==='en'?' / ES':''}</small></div></a>`;
}
function advisories() {
  const list = posts.filter(p=>p.kind==='research');
  return `<section id="advisories"><div class="section-row"><h2>${t('Advisories','Avisos de seguridad')}</h2>${list.length?`<span class="advisory-count">${list.length}</span>`:''}</div>
  <div class="advisory-list">
    ${list.map(p=>{
      const sev=String(p.severity || 'info').toLowerCase();
      return `<details id="advisory-${escape(p.id)}" class="advisory" data-report="${escape(p.link)}">
      <summary>
        <span class="advisory-caret" aria-hidden="true">&#9656;</span>
        <span class="advisory-id">${escape(p.cve || p.id)}</span>
        <span class="advisory-title">${localized(p,'title')}</span>
        <span class="advisory-side">${p.severity?`<span class="advisory-sev ${escape(sev)}">${escape(p.severity)}${p.cvss!=null?' '+p.cvss:''}</span>`:''}<time datetime="${escape(p.date)}">${date(p)}</time></span>
      </summary>
      <div class="advisory-body"><button type="button" class="advisory-close" aria-label="${t('Close','Cerrar')}" title="${t('Close','Cerrar')}">&#9652;</button>
        <p class="advisory-desc">${localized(p,'description')}</p>
        <p class="advisory-facts-line">${[p.product,p.versions,p.cvss!=null?'CVSS '+p.cvss:''].filter(Boolean).map(escape).join(' \u00b7 ')}</p>
        <dl class="advisory-timeline">${(p.timeline || []).map(e=>`<div><dt>${date(e)}</dt><dd>${localized(e,'text')}</dd></div>`).join('')}</dl>
        <p class="advisory-links">${(p.references || []).map(r=>`<a href="${escape(r.url)}">${escape(r.name)} \u2197</a>`).join(' ')}
        ${p.link.includes('research/#')?'':`<a class="advisory-read" href="${escape(p.link)}">${t('Read report','Leer informe')} \u2197</a>`}</p>
      </div>
    </details>`}).join('') || `<p>${t('No advisories published yet.','Todavía no hay avisos publicados.')}</p>`}
  </div></section>`;
}
function archive(posts,kind) {
  const heading = kind==='blog' ? 'Blog' : 'Writeups';
  const entries = posts.filter(p=>p.kind===kind);
  if (!entries.length && page==='home') return '';
  const intro = kind==='blog'
    ? t('Technical notes on software and security.','Notas técnicas sobre software y seguridad.')
    : t('CTF challenges and lab reports.','Retos de CTF e informes de laboratorio.');
  return `<section id="${kind}">
  ${page==='home' ? `<div class="section-row"><h2>${heading}</h2><a href="${kind}/">${t('View all','Ver todos')} ↗</a></div>` : masthead(heading,intro,kind==='blog'?'laptop':'radio')}
  ${entries.slice(0,page==='home'?4:entries.length).map(p=>`<a class="entry" href="${escape(p.link)}">
    <small>${date(p)}${p.status==='Draft'?t(' · Draft',' · Borrador'):''}</small><h3>${page!=='home' && p.image ? `<img src="${escape(p.image)}" alt="">` : ''}${localized(p,'title')}</h3>
    <span>${localized(p,'description')}</span>
    <small>${escape(p.platform || p.category || heading)} ${p.difficulty ? '/ '+escape(p.difficulty):''} ${p.language==='es' && !p.bilingual?' / ES':''}</small>
  </a>`).join('') || `<div class="empty"><p>${t('No articles published yet.','Todavía no hay artículos publicados.')}</p><a class="return" href="writeups/">${t('Browse writeups','Ver writeups')}</a></div>`}</section>`;
}

function article(post) {
  const spanish = language==='es' && post.bodyEs;
  return `<article class="reader" lang="${spanish?'es':'en'}">
  <small><a href="blog/">Blog</a> / ${date(post)}</small>
  <h1>${localized(post,'title')}</h1>

  ${language==='es' && !spanish ? '<p lang="es">Disponible en inglés.</p>' : ''}
  ${(spanish || post.body).map(([tag,content,syntax])=>{
    if (tag==='image') return `<figure><img class="article-image" src="${escape(content)}" alt="${escape(syntax||'')}" loading="lazy"></figure>`;
    if (tag==='facts') return `<aside class="post-facts">${content.map(([label,value])=>`<div><small>${escape(label)}</small><span>${rich(value)}</span></div>`).join('')}</aside>`;
    if (tag==='ul') return `<ul class="post-list">${content.map(item=>`<li>${rich(item)}</li>`).join('')}</ul>`;
    const safeTag = ['h2','pre','p','blockquote'].includes(tag)?tag:'p';
    if (safeTag==='pre') return `<pre data-language="${escape(syntax||'')}"><code>${escape(content)}</code></pre>`;
    return `<${safeTag}>${rich(content)}</${safeTag}>`;
  }).join('')}</article>`;
}

function notFound() {
  return `<section class="missing">
    <div class="missing-code" aria-hidden="true">404</div>
    <div class="missing-content">
      <small class="missing-label">${t('PAGE STATUS / 404','ESTADO DE PÁGINA / 404')}</small>
      <h1>${t('This page isn’t here.','Esta página no está aquí.')}</h1>
      <p>${t('The address may be outdated, or the page may have moved. Try the home page or browse the latest writeups.', 'La dirección puede estar desactualizada o la página pudo cambiar de lugar. Vuelve al inicio o explora los writeups.')}</p>
      <div class="missing-actions">
        <a class="return" href="./">${t('Back home','Volver al inicio')} <span aria-hidden="true">↗</span></a>
        <a class="missing-secondary" href="writeups/">${t('Browse writeups','Explorar writeups')} <span aria-hidden="true">→</span></a>
      </div>
    </div>
  </section>`;
}

let posts = [];
let failed = false;
let stopScene, stopNavigation;
let lifecycle;
function render() {
  lifecycle?.abort();
  lifecycle = new AbortController();
  const {signal} = lifecycle;
  const existingSequence = document.querySelector('.sequence');
  stopNavigation?.();
  if (!existingSequence) stopScene?.();
  document.documentElement.lang = language;
  const current = page==='blog' && params.has('post') && posts.find(p=>p.kind==='blog' && p.slug===params.get('post'));
  const missing = page==='404' || (page==='blog' && params.has('post') && !current);
  document.title = (report ? report.querySelector('h1').textContent : current ? t(current.title,current.titleEs || current.title) : missing?'404':({home:t('Security research','Investigación en seguridad'),about:t('About','Sobre mí'),research:t('Research & advisories','Investigación y avisos'),blog:'Blog',writeups:'Writeups'})[page])+' - n30xsec';
  const content = report ? '' : missing ? notFound()
    : current ? article(current)
    : page==='home' ? hero(posts[0])+stats(posts,t)+archive(posts,'writeups')+archive(posts,'blog')+research()+about()
    : page==='research' ? research()+advisories()
    : page==='about' ? about()+certificationSection(t)+research() : archive(posts,page);
  document.body.innerHTML = `
  <header id="top"><a class="brand" href="./"><img src="assets/icons/n30xsec.svg?v=2" alt=""><span>N30X <span>SEC</span></span></a>
  <nav>${[['home','./',t('Home','Inicio')],['writeups','writeups/','Writeups'],['blog','blog/','Blog'],['research','research/',t('Research','Investigación')],['about','about.html',t('About','Sobre mí')],['contact',location.pathname+location.search+'#contact',t('Contact','Contacto')]].map(([id,url,label])=>`<a href="${escape(url)}" ${navPage===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
  <div class="header-tools"><div class="header-controls">
    <div class="languages">${['en','es'].map(l=>`<button lang="${l}" aria-pressed="${l===(report?report.lang:language)}" data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</div>
    ${themeSwitch(t)}
  </div></div></header>
  <main>${failed ? t('Unable to load publications. Reload the page.', 'No se pudieron cargar las publicaciones. Recarga la página.') : content}</main>
  <footer id="contact"><div><small>${t('Contact','Contacto')}</small><a href="mailto:n30xx7@gmail.com">n30xx7@gmail.com</a></div>
  <div><a href="https://github.com/n30xsec">GitHub</a><a href="https://www.linkedin.com/in/ne0xx-18a9152a7">LinkedIn</a><a href="https://app.hackthebox.com/profile/2067867">Hack The Box</a><a href="https://tryhackme.com/p/ne0X">TryHackMe</a><a href="files/pgp-key.txt">PGP</a></div></footer>`;

  if (report) {
    report.lang = report.dataset.originalLanguage || language;
    for (const span of report.querySelectorAll('[data-en]')) {
      span.dataset.es ??= span.textContent;
      span.textContent = t(span.dataset.en, span.dataset.es);
    }
    document.querySelector('main').append(report);
    report.querySelector('.back').textContent = location.pathname.includes('/research/') ? t('Research','Investigación') : t('All writeups','Todos los writeups');
  }
  const reading = document.querySelector('.report, .reader');
  if (reading) {
    const archiveLink = reading.querySelector('a');
    let end = reading.querySelector('.reading-end');
    if (!end) {
      end = document.createElement('div');
      end.className = 'reading-end';
      reading.append(end);
    }
    end.innerHTML = `<a href="${archiveLink.href}">${archiveLink.textContent}</a>
      <a href="${escape(location.pathname+location.search)}#top">${t('Back to top','Volver arriba')} ↑</a>`;
  }
  const sequence = document.querySelector('.sequence');
  if (existingSequence && sequence) {
    // Keep the WebGL canvas and scroll progress while updating translated copy.
    for (const selector of ['.intro','.feature']) {
      const translated = sequence.querySelector(selector);
      if (translated) existingSequence.querySelector(selector)?.replaceWith(translated);
    }
    sequence.replaceWith(existingSequence);
  }
  document.querySelectorAll(existingSequence ? '.masthead img' : '.portrait img,.masthead img').forEach(maskStill);
  if (!existingSequence && sequence && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    import('./scene.js?v=dissolve-5').then(({mount}) => {
      if (sequence.isConnected) stopScene = mount(sequence);
    }).catch(console.warn);
  }
  if (reading) formatSnippets(reading,t);
  const readingControls=reading && setupReading(reading,posts,t,signal);
  if (page==='about') lightbox(document.getElementById('certifications'),t,signal);
  if (page==='writeups' && !failed) explorer(posts.filter(p=>p.kind==='writeups'),t,signal);
  if (page==='home') animateStats(signal);
  if (page==='research') {
    const openAdvisory=()=>{
      const item=document.getElementById(location.hash.slice(1));
      if(item?.matches('.advisory')) item.open=true;
    };
    openAdvisory();
    window.addEventListener('hashchange',openAdvisory,{signal});
    for (const summary of document.querySelectorAll('details.advisory > summary')) {
      summary.addEventListener('click', event => {
        const box = summary.parentElement;
        if (event.target.closest('.advisory-caret')) {
          event.preventDefault();
          box.open = !box.open;
          return;
        }
        if (!box.open) return;
        const href = box.dataset.report;
        if (!href) return;
        event.preventDefault();
        location.href = href;
      });
    }
    for (const button of document.querySelectorAll('button.advisory-close')) {
      button.addEventListener('click', () => {
        const box = button.closest('details.advisory');
        if (!box) return;
        box.open = false;
        box.querySelector('summary')?.focus({preventScroll:true});
      });
    }
  }
  stopNavigation = mountNavigation({t, language, report:reading});
  if(readingControls) document.querySelector('.quick-menu .quick-settings').prepend(readingControls);
  mountMap(loadPublications,t,signal);
  const currentHeader = document.querySelector('#top');
  import('./search.js?v=4').then(({mountSearch})=>{
    if (currentHeader.isConnected) mountSearch(loadPublications,t,signal);
  }).catch(error=>console.error('Search unavailable',error));
  for (const button of document.querySelectorAll('button[data-lang]')) button.onclick = () => {
    const inMenu = !!button.closest('dialog');
    if (report) {
      if (report.lang === button.dataset.lang) return;
      const path = location.pathname;
      const inEs = /\/es\//.test(path);
      const slug = path.split('/').pop().replace(/\.html$/, '');
      const dir = path.replace(/\/[^/]*$/, '');
      if (slug) {
        try { localStorage.setItem('language', button.dataset.lang); } catch {}
        location.href = (inEs ? dir.replace(/\/es$/, '') : dir + '/es') + '/' + slug + '.html';
        return;
      }
    }
    if (language === button.dataset.lang) return;
    const menu = button.closest('dialog');
    const expanded = menu?.querySelector('details')?.open;
    const menuScroll = menu?.scrollTop;
    changeLanguage(()=>{
      language = button.dataset.lang;
      try { localStorage.setItem('language',language); } catch {}
      params.set('lang',language);
      history.replaceState(null,'',location.pathname+'?'+params+location.hash);
      render();
      if (inMenu) {
        document.querySelector('.quick-launch').click();
        const panel = document.querySelector('.quick-menu');
        if (expanded) panel.querySelector('details').open = true;
        panel.scrollTop = menuScroll;
        panel.querySelector('[data-lang][aria-pressed=true]').focus({preventScroll:true});
      } else {
        document.querySelector('header [data-lang][aria-pressed=true]').focus({preventScroll:true});
      }
    });
  };
}
async function loadPublications() {
    if (posts.length) return posts;
    const response = await fetch('files/json/lastest.json',{cache:'no-store'});
    if (!response.ok) throw Error(response.status);
    const data = await response.json();
    const today = new Date(Date.now()-5*3600000).toISOString().slice(0,10);
    posts = [...data.writeups.map(p=>({...p,kind:'writeups'})),
      ...(data.advisories || []).map(p=>({...p,kind:'research',link:p.link || 'research/#advisory-'+p.id})),
      ...data.blogs.map(p=>({...p,kind:'blog',link:p.slug && 'blog/?post='+encodeURIComponent(p.slug)}))]
      .filter(p=>p.link && p.link!=='#' && p.date && (
        (p.status==='Completed' && p.date<=today) ||
        (page==='writeups' && p.kind==='writeups' && p.status==='Draft' &&
          ['localhost','127.0.0.1','[::1]'].includes(location.hostname))))
      .sort((a,b)=>b.date.localeCompare(a.date) || b.id-a.id);
    return posts;
}
if (['home','writeups','blog','research'].includes(page) || report) {
  try { await loadPublications(); }
  catch (error) { console.error(error); failed=!report; }
}
render();
document.getElementById(location.hash.slice(1))?.scrollIntoView();
