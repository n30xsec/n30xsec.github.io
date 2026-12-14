import {topics,label,description,kindName,picker} from './library.js';

// Relax springs in a fixed coordinate system so resizing preserves clusters.
function network(nodes){
  const points=nodes.map((node,i)=>{
    const angle=i*2.39996,r=32*Math.sqrt(i);
    return {node,x:r*Math.cos(angle),y:r*Math.sin(angle),vx:0,vy:0};
  });
  const lookup=new Map(points.map(p=>[p.node,p]));
  const edges=points.filter(p=>p.node.post).flatMap(p=>[...p.node.links].map(n=>[p,lookup.get(n)]));
  function push(a,b,k,dx,dy){
    a.vx+=dx*k;a.vy+=dy*k;
    b.vx-=dx*k;b.vy-=dy*k;
  }
  for(let step=0;step<260;step++){
    const cooling=1-step/260;
    for(let i=0;i<points.length;i++){
      const a=points[i];
      for(let j=0;j<i;j++){
        const b=points[j],dx=a.x-b.x,dy=a.y-b.y;
        const d2=dx*dx+dy*dy+0.01;
        const d=Math.sqrt(d2);
        push(a,b,85/(d2*(1+d/170))+.35*Math.max(0,44-d)/d,dx,dy);
      }
    }
    for(const [a,b] of edges){
      const dx=b.x-a.x,dy=b.y-a.y;
      const length=b.node.links.size===1?52:78;
      push(a,b,.095*(1-length/Math.max(1,Math.hypot(dx,dy))),dx,dy);
    }
    for(const p of points){
      p.vx=(p.vx-p.x*.003)*.68;
      p.vy=(p.vy-p.y*.008)*.68;
      p.x+=Math.max(-12,Math.min(12,p.vx))*cooling;
      p.y+=Math.max(-12,Math.min(12,p.vy))*cooling;
    }
  }
  for(const axis of ['x','y']){
    const values=points.map(p=>p[axis]);
    const min=Math.min(...values),range=Math.max(...values)-min;
    for(const p of points)p[axis]=range?(p[axis]-min)/range-.5:0;
  }
  return lookup;
}

export function mountMap(load,t,signal) {
  const title=t('Knowledge map','Mapa de conocimiento');
  const launch=document.createElement('button');
  launch.className='map-launch';
  launch.title=title;
  launch.setAttribute('aria-label',title);
  launch.setAttribute('aria-haspopup','dialog');
  launch.setAttribute('aria-controls','map');
  launch.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 8 10 16M14 17l4-5M9 6l7 2"/><circle cx="6" cy="6" r="3"/>
    <circle cx="11" cy="19" r="2.5"/><circle cx="19" cy="9" r="2.5"/></svg>`;
  const modal=document.createElement('dialog');
  modal.className='knowledge';
  modal.id='map';
  modal.setAttribute('aria-label',title);
  modal.innerHTML=`<div class="map-head">
    <h2>${title}</h2><button class="map-close" aria-label="${t('Close','Cerrar')}">×</button>
    </div>
    <div class="map-tools">
      <button class="map-reset">${t('Reset','Restablecer')}</button>
      <small>${t('● Publication　• Topic','● Publicación　• Tema')}</small>
    </div>
    <div class="atlas">
      <div class="constellation"><div class="map-canvas"><svg aria-hidden="true"></svg></div></div>
      <aside class="node-card" hidden></aside>
      <div class="map-hint"><span>${t('Select a node to explore its connections.','Selecciona un nodo para explorar sus conexiones.')}</span>
        <small class="map-instructions">${t('Zoom in to reveal names · Drag nodes to arrange the map','Acerca para ver los nombres · Arrastra los nodos para ordenar el mapa')}</small>
        <button aria-label="${t('Zoom out','Alejar')}">−</button><output>100%</output>
        <button aria-label="${t('Zoom in','Acercar')}">+</button></div>
    </div>`;
  document.body.append(launch,modal);
  const graph=modal.querySelector('.constellation');
  const canvas=graph.firstElementChild;
  const svg=graph.querySelector('svg');
  let select;
  const counts=new Map();
  const card=modal.querySelector('.node-card');
  const hint=modal.querySelector('.map-hint');
  const nodes=new Map();
  let selected,observer,overview;
  const manualPositions=new Map();
  function index(posts) {
    for(const post of posts){
      const node={id:post.link,name:label(post,t),post,links:new Set()};
      nodes.set(node.id,node);
      for(const topic of topics(post)){
        const key='tag:'+topic.toLowerCase();
        if(!nodes.has(key))nodes.set(key,{id:key,name:topic,links:new Set()});
        const tag=nodes.get(key);
        tag.links.add(node);
        node.links.add(tag);
      }
    }
    const choices=[['',t('Overview','Vista general')]];
    counts.set('',posts.length);
    for(const n of [...nodes.values()].sort((a,b)=>a.name.localeCompare(b.name))){
      choices.push([n.id,(n.post?'● ':'○ ')+n.name]);
      counts.set(n.id,n.links.size);
    }
    select?.field.remove();
    select=picker(t('Focus on a node','Enfocar un nodo'),choices,true,id=>focus(nodes.get(id)),signal);
    select.update('',counts);
    modal.querySelector('.map-tools').prepend(select.field);
    if(!nodes.size)hint.textContent=t('No publications yet.','Todavía no hay publicaciones.');
  }
  const [minus,plus]=hint.querySelectorAll('button');
  let zoom=1;
  function setZoom(value){
    const x=(graph.scrollLeft+graph.clientWidth/2)/zoom;
    const y=(graph.scrollTop+graph.clientHeight/2)/zoom;
    zoom=value;
    canvas.style.width=canvas.style.height=zoom*100+'%';
    canvas.classList.toggle('labels-visible',zoom>=1.5);
    minus.disabled=zoom<=1;
    plus.disabled=zoom>=3;
    hint.querySelector('output').value=zoom*100+'%';
    draw();
    graph.scrollTo(x*zoom-graph.clientWidth/2,y*zoom-graph.clientHeight/2);
  }
  minus.disabled=true;
  minus.onclick=()=>setZoom(zoom-.5);
  plus.onclick=()=>setZoom(zoom+.5);
  function focus(node) {
    selected=node;
    select?.update(node?.id||'',counts);
    hint.hidden=!!node;
    card.hidden=!node;
    card.replaceChildren();
    if(node){
      const close=document.createElement('button');
      close.textContent='×';
      close.setAttribute('aria-label',t('Close details','Cerrar detalles'));
      close.onclick=()=>focus(null);
      const meta=document.createElement('small');
      meta.textContent=node.post?kindName(node.post,t):t('Topic','Tema');
      const heading=document.createElement('h3');
      heading.textContent=node.name;
      const text=document.createElement('p');
      text.textContent=node.post?description(node.post,t)
        :node.links.size+' '+(node.links.size===1?t('publication','publicación'):t('publications','publicaciones'));
      card.append(close,meta,heading,text);
      if(node.post){
        const link=document.createElement('a');
        link.textContent=t('Open publication','Abrir publicación')+' ↗';
        link.href=node.post.link;
        link.onclick=()=>modal.close();
        card.append(link);
      }
      const related=document.createElement('div');
      for (const other of node.links){
        const link=document.createElement('button');
        link.textContent=other.name;
        link.onclick=()=>focus(other);
        related.append(link);
      }
      card.append(related);
    }
    setZoom(1);
    if(node)card.querySelector('button').focus({preventScroll:true});
  }

  function draw(){
    if(!modal.open || !nodes.size)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    graph.querySelectorAll('button').forEach(el=>el.remove());
    svg.replaceChildren();
    canvas.classList.remove('highlighting');
    const coords=new Map();
    const layout=selected ? [selected,...selected.links] : [...nodes.values()];
    const scale=Math.min(1,w/600,h/430);
    if(selected){
      coords.set(selected,{x:w/2,y:h/2});
      [...selected.links].forEach((n,i)=>{
        const a=2*Math.PI*i/selected.links.size-Math.PI/2;
        coords.set(n,{x:w/2+(w*.42)*Math.cos(a),y:h/2+(h*.38)*Math.sin(a)});
      });
    }else{
      overview??=network(layout);
      for(const [n,p] of overview){
        coords.set(n,{x:w*(.5+.88*p.x),y:h*(.5+.84*p.y)});
      }
    }
    for(const [node,point] of coords){
      const saved=manualPositions.get(node);
      if(saved)coords.set(node,{x:saved.x*w,y:saved.y*h});
    }
    const lines=[];
    const buttons=new Map();
    for(const [n,pos] of coords){
      if(n.post)for(const other of n.links){
        const end=coords.get(other);
        if(!end)continue;
        const line=document.createElementNS('http://www.w3.org/2000/svg','line');
        for(const [k,v] of Object.entries({x1:pos.x,y1:pos.y,x2:end.x,y2:end.y}))line.setAttribute(k,v);
        svg.append(line);
        lines.push({line,a:n,b:other});
      }
      const button=document.createElement('button');
      button.className='map-node'+(n.post?' publication':'')+(n===selected?' focused':'');
      button.style.left=pos.x+'px';
      button.style.top=pos.y+'px';
      button.setAttribute('aria-label',n.name);
      const size=(n.post?13:7)+Math.sqrt(n.links.size)*2.8;
      button.style.setProperty('--size',Math.max(7,size*scale)+'px');
      button.style.setProperty('--hit',Math.max(18,30*scale)+'px');
      const dot=document.createElement('i');
      const text=document.createElement('span');
      text.textContent=n.name;
      if(pos.x<80)text.style.transform='translateX(-10%)';
      else if(pos.x>w-80)text.style.transform='translateX(-90%)';
      if(pos.y>h-48){text.style.top='auto';text.style.bottom='100%'}
      button.append(dot,text);
      let drag=null,suppressClick=false;
      button.onpointerdown=e=>{
        if(e.pointerType==='mouse'&&e.button!==0)return;
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
        button.setPointerCapture(e.pointerId);
        button.classList.add('dragging');
      };
      button.onpointermove=e=>{
        if(!drag||drag.id!==e.pointerId)return;
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>3){drag.moved=true;suppressClick=true;}
        if(!drag.moved)return;
        const rect=canvas.getBoundingClientRect();
        const point={x:Math.max(12,Math.min(w-12,e.clientX-rect.left)),y:Math.max(12,Math.min(h-12,e.clientY-rect.top))};
        coords.set(n,point);
        manualPositions.set(n,{x:point.x/w,y:point.y/h});
        button.style.left=point.x+'px';
        button.style.top=point.y+'px';
        for(const edge of lines){
          if(edge.a!==n&&edge.b!==n)continue;
          const a=coords.get(edge.a),b=coords.get(edge.b);
          edge.line.setAttribute('x1',a.x);edge.line.setAttribute('y1',a.y);
          edge.line.setAttribute('x2',b.x);edge.line.setAttribute('y2',b.y);
        }
      };
      const endDrag=e=>{
        if(!drag||drag.id!==e.pointerId)return;
        drag=null;
        button.classList.remove('dragging');
      };
      button.onpointerup=endDrag;
      button.onpointercancel=endDrag;
      button.onclick=()=>{
        if(suppressClick){suppressClick=false;return;}
        focus(n===selected?null:n);
      };
      button.onpointerenter=button.onfocus=()=>highlight(n);
      button.onpointerleave=button.onblur=()=>highlight(null);
      canvas.append(button);
      buttons.set(n,button);
    }
    function highlight(active){
      canvas.classList.toggle('highlighting',!!active);
      for(const [n,el] of buttons)el.classList.toggle('dim',!!active&&active!==n&&!active.links.has(n));
      for(const {line,a,b} of lines)line.classList.toggle('lit',active===a||active===b);
    }
  }
  modal.querySelector('.map-reset').onclick=()=>focus(null);
  modal.querySelector('.map-close').onclick=()=>modal.close();
  modal.onclick=e=>{if(e.target===modal)modal.close()};
  modal.onclose=()=>{observer?.disconnect();launch.setAttribute('aria-expanded','false')};
  launch.onclick=async()=>{
    if(modal.open){modal.close();return}
    modal.showModal();
    launch.setAttribute('aria-expanded','true');
    try {
      if(!nodes.size){
        const posts=await load();
        if(signal.aborted||!modal.open)return;
        if(!nodes.size)index(posts);
      }
      draw();
      observer?.disconnect();
      observer=new ResizeObserver(draw);
      observer.observe(graph);
    } catch {hint.textContent=t('Map unavailable.','No se pudo cargar el mapa.');}
  };
  document.querySelector('[data-map]')?.addEventListener('click',e=>{
    e.preventDefault();launch.click();
  },{signal});
  signal.addEventListener('abort',()=>{observer?.disconnect();modal.remove();launch.remove()});
  if(location.hash==='#map')launch.click();
}
