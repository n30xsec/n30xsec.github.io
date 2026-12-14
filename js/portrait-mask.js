// One solid silhouette per pose. Dark fabric and the inside of the hood
// must stay opaque regardless of the brightness of the source pixels.
const outlines = {
  cover: [-12,15,520,780,`
    M96 795 L99 726 104 710 101 691 105 664 113 642 118 607
    Q111 583 100 572 Q70 570 56 546 L46 516
    Q41 499 55 475 L36 431 Q30 417 36 395
    L54 324 Q67 282 95 254 Q112 230 181 208
    Q137 180 129 143 Q126 131 139 119 L164 89
    Q185 55 216 37 Q233 28 250 37 Q262 46 277 64
    Q286 78 292 113 Q308 143 305 160
    L303 174 313 196 Q346 208 385 232
    Q401 242 415 272 L438 306 467 397
    Q474 421 464 433 Q471 452 448 473
    Q465 498 449 523 Q439 550 414 559
    L392 579 Q385 596 372 611 L379 653 386 701 383 717
    Q393 748 395 795 Z`],
  laptop: [0,0,724,1086,`
    M218 1086 L214 1010 225 940 240 882 246 773
    Q201 758 173 688 L148 666 126 651 97 645 28 442
    Q27 435 37 435 L148 430 Q158 430 160 442 L216 627
    L227 602 259 570 286 549 293 473 283 445 319 355
    Q260 322 228 249 Q210 218 237 185 L257 148 283 94
    Q313 45 368 34 Q395 29 423 63 L499 198 523 241
    Q578 271 619 312 Q659 368 672 426 L697 590
    Q708 662 656 699 L564 759 569 792 591 863
    L604 943 626 1086 Z`],
  radio: [0,0,724,1086,`
    M221 1086 L222 1010 236 947 236 901 207 876
    L189 792 Q111 759 75 702 L37 611 30 484 35 403
    Q55 340 145 293 L194 258 220 210 255 118
    Q307 45 355 31 Q400 31 446 78 L505 187
    Q531 228 426 316 L447 375 491 449 519 520 553 580
    L570 623 598 627 636 466 642 467 605 629 611 663
    Q604 718 537 728 L535 760 516 787 513 869
    L498 937 510 1086 Z`]
};

const masks = new WeakMap();
export function portraitMask(image) {
  if (masks.has(image)) return masks.get(image);
  const name = new URL(image.currentSrc || image.src).pathname.split('/').pop().split('.')[0];
  const [x,y,width,height,path] = outlines[name];
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(2,0,0,2,-2*x,-2*y);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(path));
  masks.set(image,canvas);
  return canvas;
}

export function maskStill(image) {
  image.decode().then(()=>{
    if (!image.isConnected) return;
    image.style.setProperty('--silhouette','url("'+portraitMask(image).toDataURL()+'")');
  }).catch(()=>{});
}
