import {themes} from './trophy-data.js';

export const WIDTH = 1920;
export const HEIGHT = 1080;
const FRAME = 38;
const TITLE_AREA = 170;
const SHELF_FACE = 34;
const EDGE = 75;
const fonts = {classic: 'Georgia, serif', sport: 'Impact, sans-serif', modern: 'system-ui, sans-serif'};

export function layout(design, skin) {
  const width = WIDTH, height = HEIGHT;
  const ratio = skin ? Math.min(width / skin.naturalWidth, height / skin.naturalHeight) : 1;
  const w = skin ? skin.naturalWidth * ratio : width;
  const h = skin ? skin.naturalHeight * ratio : height;
  const box = {x:(width-w)/2, y:(height-h)/2, w, h};
  const row = (height - TITLE_AREA - FRAME) / design.shelves.length;
  const shelves = design.shelves.map((shelf, index) => {
    const y = skin ? box.y + box.h*shelf.y/100 : TITLE_AREA + row*(index+1) - SHELF_FACE;
    const left = box.x + (skin ? box.w*.04 : EDGE);
    const span = box.w - 2*(left-box.x);
    const slotWidth = span / shelf.slots.length;
    return {y, slots:shelf.slots.map((slot, column) => {
      const x = left + slotWidth * (column+.5) + (slot?.offset || 0)*slotWidth/100;
      const top = index ? (skin ? box.y + box.h*design.shelves[index-1].y/100 : y-row+SHELF_FACE) : (skin ? box.y : TITLE_AREA);
      return {x, y, w:slotWidth*.88, h:Math.max(18, y-top-18)};
    })};
  });
  return {box, shelves};
}

function gradient(ctx, x, y, w, h, stops, horizontal = false) {
  const fill = ctx.createLinearGradient(x,y,horizontal?x+w:x,horizontal?y:y+h);
  stops.forEach(([position,color]) => fill.addColorStop(position,color));
  ctx.fillStyle = fill;
  ctx.fillRect(x,y,w,h);
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fill();
}

function grain(ctx, x, y, w, h, vertical = false) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x,y,w,h);
  ctx.clip();
  if (vertical) {
    ctx.translate(x+w,y);
    ctx.rotate(Math.PI/2);
    [w,h] = [h,w];
    x = 0;
    y = 0;
  }
  for (let i = 0; i < h; i += 2) {
    const wave = Math.sin(i*.25);
    ctx.strokeStyle = wave > 0 ? 'rgba(255,207,158,.09)' : 'rgba(29,10,8,.11)';
    ctx.beginPath();
    ctx.moveTo(x,y+i);
    ctx.bezierCurveTo(x+w*.22,y+i+wave*4,x+w*.62,y+i-wave*9,x+w,y+i+wave*4);
    ctx.stroke();
  }
  ctx.restore();
}

function paintWood(ctx, design, shelves, texture) {
  const [,frame,back,shelf,,stripes] = themes[design.theme];
  const colors = design.colors || {frame,back,shelf};
  const {frame:f,back:b,shelf:s} = colors;
  gradient(ctx,0,0,WIDTH,HEIGHT,[[0,s],[.35,f],[1,s]]);
  grain(ctx,0,0,WIDTH,HEIGHT);
  ctx.save();
  ctx.beginPath();
  ctx.rect(FRAME,FRAME,WIDTH-2*FRAME,HEIGHT-2*FRAME);
  ctx.clip();
  ctx.fillStyle = b;
  ctx.fillRect(0,0,WIDTH,HEIGHT);
  grain(ctx,FRAME,FRAME,WIDTH-2*FRAME,HEIGHT-2*FRAME,true);
  let top = TITLE_AREA;
  gradient(ctx,FRAME,FRAME,WIDTH-2*FRAME,TITLE_AREA-FRAME,[[0,'#0009'],[.6,'#ffffff08'],[1,'#0004']]);
  for (const {y} of shelves) {
    gradient(ctx,FRAME,top,WIDTH-2*FRAME,y-top,[[0,'#0009'],[.3,'#ffffff10'],[.75,'#0000'],[1,'#000a']]);
    polygon(ctx,'#0006',[[FRAME,top],[EDGE,top+12],[EDGE,y-16],[FRAME,y]]);
    polygon(ctx,'#0006',[[WIDTH-FRAME,top],[WIDTH-EDGE,top+12],[WIDTH-EDGE,y-16],[WIDTH-FRAME,y]]);
    polygon(ctx,f,[[EDGE,y-21],[WIDTH-EDGE,y-21],[WIDTH-FRAME,y+8],[FRAME,y+8]]);
    gradient(ctx,EDGE,y-20,WIDTH-EDGE*2,25,[[0,'#0005'],[1,'#ffdfab30']]);
    gradient(ctx,FRAME,y+8,WIDTH-2*FRAME,SHELF_FACE-8,[[0,s],[.28,f],[.67,s],[1,f]]);
    grain(ctx,FRAME,y+8,WIDTH-2*FRAME,SHELF_FACE-8);
    stripes.forEach((color,index) => {
      ctx.fillStyle = color;
      ctx.fillRect(FRAME,y+24+index*3,WIDTH-2*FRAME,3);
    });
    top = y + SHELF_FACE;
  }
  ctx.restore();
  gradient(ctx,0,0,FRAME,HEIGHT,[[0,s],[.6,f],[1,s]],true);
  gradient(ctx,WIDTH-FRAME,0,FRAME,HEIGHT,[[0,s],[.45,f],[1,s]],true);
  grain(ctx,0,0,FRAME,HEIGHT,true);
  grain(ctx,WIDTH-FRAME,0,FRAME,HEIGHT,true);
  if (texture) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = .72;
    ctx.drawImage(texture,0,0,WIDTH,HEIGHT);
    ctx.restore();
  }
  stripes.forEach((color,index) => {
    ctx.fillStyle=color;
    ctx.fillRect(52,145+index*4,WIDTH-104,4);
  });
}

export function drawCabinet(canvas, design, skin, images, texture) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0,0,WIDTH,HEIGHT);
  const {box,shelves} = layout(design,skin);
  if (skin) ctx.drawImage(skin,box.x,box.y,box.w,box.h);
  else paintWood(ctx,design,shelves,texture);

  if (design.titleVisible && design.title.trim()) {
    ctx.save();
    ctx.fillStyle = design.titleColor;
    ctx.font = '900 '+design.titleSize+'px '+fonts[design.font];
    ctx.textAlign = design.align;
    ctx.textBaseline = 'middle';
    if (design.titleShadow) {
      ctx.shadowColor = '#160804dd';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 6;
    }
    const x = design.align === 'left' ? box.x+box.w*.06 : design.align === 'right' ? box.x+box.w*.94 : WIDTH/2;
    ctx.fillText(design.title,x,box.y+box.h*design.titleY/100,box.w*.88);
    ctx.restore();
  }

  shelves.forEach(({slots}, row) => slots.forEach(({x,y,w,h}, column) => {
    const slot = design.shelves[row].slots[column];
    const image = slot && images.get(slot.asset || slot.id);
    if (!image) return;
    const cap = Math.min(w/image.naturalWidth,h/image.naturalHeight);
    const scale = cap*slot.scale/100;
    const tw = image.naturalWidth*scale, th = image.naturalHeight*scale;
    ctx.save();
    ctx.fillStyle = '#12080355';
    ctx.beginPath();
    ctx.ellipse(x,y+1,tw*.36,Math.max(3,tw*.055),0,0,Math.PI*2);
    ctx.fill();
    ctx.shadowColor = '#170a08aa';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.drawImage(image,x-tw/2,y-th,tw,th);
    ctx.restore();
  }));
}
