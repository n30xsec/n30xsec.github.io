import * as THREE from './vendor/three.module.min.js';
import {portraitMask} from './portrait-mask.js?v=4';

// Dissolve the actual pixels of each portrait, independently of the particle layer.
function portraitMaterial(map, silhouette) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      portrait: {value: map},
      silhouette: {value: silhouette},
      lightMode: {value: false},
      dissolve: {value: 0},
      incoming: {value: false}
    },
    vertexShader: `
      varying vec2 texCoord;
      void main() {
        texCoord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 texCoord;
      uniform sampler2D portrait;
      uniform sampler2D silhouette;
      uniform bool lightMode;
      uniform float dissolve;
      uniform bool incoming;

      float grain(vec2 cell) {
        vec3 p = fract(vec3(cell.xyx) * vec3(.1031, .1030, .0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec2 grid = texCoord * vec2(260., 390.);
        float pattern = .46 * texCoord.y
                      + .20 * grain(floor(grid / 7.))
                      + .34 * grain(floor(grid));
        float threshold = incoming ? 1. - pattern : pattern;
        float edge = mix(-.065, 1.065, dissolve);
        float mask = smoothstep(edge - .065, edge + .065, threshold);
        vec4 sampleColor = texture2D(portrait, texCoord);
        if (lightMode) mask *= texture2D(silhouette, texCoord).a;
        gl_FragColor = vec4(sampleColor.rgb, sampleColor.a * mask);
        #include <colorspace_fragment>
      }
    `
  });
}

// Sample the lit parts of each portrait into a cloud for the transitions.
function particles(image) {
  const surface = document.createElement('canvas');
  surface.width = 180;
  surface.height = 270;
  const ctx = surface.getContext('2d');
  ctx.drawImage(image, 0, 0, 180, 270);
  const pixels = ctx.getImageData(0, 0, 180, 270).data;
  const xyz = [], rgb = [];
  const color = new THREE.Color();
  for (let i = 0; i < pixels.length; i += 4) {
    const [r,g,b] = pixels.subarray(i, i+3);
    if (Math.max(r,g,b) < 24) continue;
    const x = (i/4 % 180 - 90)/270;
    const y = (135 - Math.floor(i/720))/270;
    xyz.push(x, y, Math.random()-.5);
    color.setRGB(r/255,g/255,b/255,THREE.SRGBColorSpace);
    rgb.push(color.r,color.g,color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  return new THREE.Points(geometry,new THREE.PointsMaterial({
    size:.004, transparent:true, vertexColors:true, depthWrite:false,
    blending:THREE.AdditiveBlending
  }));
}

export function mount(sequence) {
  const holder = sequence.querySelector('.portrait');
  const fallback = holder.querySelector('img');
  const indicators = sequence.querySelectorAll('i');
  const images = [fallback,...['laptop','radio'].map(name=>{
    const img = new Image();
    img.src = 'assets/images/'+name+'.webp';
    return img;
  })];
  let renderer, observer, frame, timer, closed = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 2/3, .1, 10);
  camera.position.z = .51/Math.tan(Math.PI/12);
  const poses = [];
  let progress, lastFrame, velocity = 0;
  let automaticTarget, lastScroll=performance.now(), autoAt=performance.now();

  function setPose({photo, cloud}, distance, direction) {
    // Each pair shares a local 0..1 timeline, including on reverse scroll.
    const fade = THREE.MathUtils.smoothstep(distance, 0, .84);
    const scatter = THREE.MathUtils.smoothstep(distance, 0, 1);
    const dust = Math.sin(Math.PI * scatter);
    photo.visible = fade < 1;
    photo.material.uniforms.dissolve.value = fade;
    photo.material.uniforms.incoming.value = direction < 0;
    cloud.visible = distance > 0 && distance < 1;
    cloud.scale.z = .85 * scatter;
    cloud.rotation.y = direction * .54 * scatter;
    cloud.position.y = .065 * scatter;
    cloud.material.size = .004 + dust * .002;
    cloud.material.opacity = dust * .48;
  }

  function draw(now) {
    const bounds = sequence.getBoundingClientRect();
    const travel = bounds.height - holder.parentElement.offsetHeight;
    // Keep the fractional scroll position. Only the active indicator snaps.
    const offset = parseFloat(getComputedStyle(holder.parentElement).top);
    const scrollTarget = (poses.length-1)*THREE.MathUtils.clamp((offset-bounds.top)/Math.max(1,travel),0,1);
    const inView=bounds.bottom>0&&bounds.top<innerHeight;
    const idle=performance.now()-lastScroll>4500;
    if(inView&&idle&&performance.now()-autoAt>5600){
      const current=Math.round(progress??scrollTarget);
      automaticTarget=(current+1)%poses.length;
      autoAt=performance.now();
    }
    const target = automaticTarget===undefined ? scrollTarget : automaticTarget;
    const dt = lastFrame === undefined ? 1/60 : Math.min((now-lastFrame)/1000, .04);
    progress ??= target;
    // Critically damped motion with a speed limit for large wheel deltas.
    const frequency = 14;
    const decay = Math.exp(-frequency * dt);
    const offsetFromTarget = progress - target;
    const impulse = velocity + frequency * offsetFromTarget;
    const next = target + (offsetFromTarget + impulse * dt) * decay;
    const maxSpeed = 2.4;
    velocity = THREE.MathUtils.clamp((velocity - frequency * impulse * dt) * decay, -maxSpeed, maxSpeed);
    progress += THREE.MathUtils.clamp(next - progress, -maxSpeed * dt, maxSpeed * dt);
    progress = THREE.MathUtils.clamp(progress, 0, poses.length - 1);
    const settled = Math.abs(target-progress) < .0005 && Math.abs(velocity) < .01;
    if (settled) {
      progress = target;
      velocity = 0;
    }
    lastFrame = settled ? undefined : now;

    const from = Math.min(Math.floor(progress), poses.length - 2);
    const phase = progress - from;
    poses.forEach(({photo, cloud}, index) => {
      indicators[index].classList.toggle('current', index === Math.round(progress));
      if (index !== from && index !== from + 1) {
        photo.visible = false;
        cloud.visible = false;
      }
    });
    setPose(poses[from], phase, 1);
    setPose(poses[from + 1], 1 - phase, -1);
    renderer.render(scene,camera);
    frame = settled ? 0 : requestAnimationFrame(draw);
  }

  function update() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function onScroll(){
    lastScroll=performance.now();
    automaticTarget=undefined;
    update();
  }

  function applyTheme(event) {
    const light = document.documentElement.dataset.theme === 'light';
    const blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    for (const {photo,cloud} of poses) {
      photo.material.uniforms.lightMode.value = light;
      photo.material.blending = blending;
      cloud.material.blending = blending;
      cloud.material.color.setHex(light ? 0x000000 : 0xffffff);
    }
    // The view transition captures the new canvas before the next animation frame.
    if (event && progress !== undefined) renderer.render(scene,camera);
    update();
  }

  function stop() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll',update);
    window.removeEventListener('scroll',onScroll);
    clearInterval(timer);
    window.removeEventListener('journal-theme',applyTheme);
    observer?.disconnect();
    sequence.classList.remove('active');
    fallback.hidden = false;
    scene.children.forEach(mesh=>{
      mesh.geometry.dispose();
      mesh.material.uniforms?.portrait?.value.dispose();
      mesh.material.uniforms?.silhouette?.value.dispose();
      mesh.material.dispose();
    });
    renderer?.domElement.remove();
    renderer?.dispose();
  }

  Promise.all(images.map(img=>img.decode())).then(()=>{
    if (closed) return;
    renderer = new THREE.WebGLRenderer({alpha:true,powerPreference:'low-power'});
    renderer.setClearColor(0x000000,0);
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.domElement.addEventListener('webglcontextlost',stop);
    for (const img of images) {
      const map = new THREE.Texture(img);
      map.colorSpace = THREE.SRGBColorSpace;
      map.needsUpdate = true;
      renderer.initTexture(map);
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(img.naturalWidth/img.naturalHeight,1),
        portraitMaterial(map,new THREE.CanvasTexture(portraitMask(img))));
      const cloud = particles(img);
      poses.push({photo,cloud});
      scene.add(photo,cloud);
    }
    holder.append(renderer.domElement);
    sequence.classList.add('active');
    fallback.hidden = true;
    observer = new ResizeObserver(()=>{
      camera.aspect = holder.clientWidth/holder.clientHeight;
      camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(Math.max(.51,.35/camera.aspect)/camera.position.z));
      camera.updateProjectionMatrix();
      renderer.setSize(holder.clientWidth,holder.clientHeight,false);
      update();
    });
    observer.observe(holder);
    window.addEventListener('journal-theme',applyTheme);
    applyTheme();
    window.addEventListener('scroll',onScroll,{passive:true});
    timer=setInterval(()=>{
      if(document.visibilityState==='visible') update();
    },1000);
  }).catch(error=>{stop();console.warn(error)});
  return stop;
}
