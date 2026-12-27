export type SkillIconRect = { x:number; y:number; width:number; height:number };
export type SkillPixels = { width:number; height:number; data:ArrayLike<number> };

/** Ignore the frame and lower key label when deciding whether a slot is occupied. */
export function occupiedSkillSlot(image:SkillPixels, rect:SkillIconRect):boolean {
  const values:number[]=[]; let colorful=0, visible=0;
  for(let y=.18;y<.72;y+=.06)for(let x=.18;x<.82;x+=.06){
    const px=Math.min(image.width-1,Math.max(0,Math.round(rect.x+x*rect.width)));
    const py=Math.min(image.height-1,Math.max(0,Math.round(rect.y+y*rect.height)));
    const i=(py*image.width+px)*4,r=image.data[i]!,g=image.data[i+1]!,b=image.data[i+2]!;
    const l=.2126*r+.7152*g+.0722*b;values.push(l);
    if(l>32)visible++; if(Math.max(r,g,b)-Math.min(r,g,b)>18&&l>20)colorful++;
  }
  values.sort((a,b)=>a-b);
  const spread=values[Math.floor(values.length*.9)]!-values[Math.floor(values.length*.1)]!;
  const median=values[Math.floor(values.length*.5)]!;
  return spread>Math.max(8,median*.35) && (visible/values.length>.18 || colorful/values.length>.12);
}

/** Keyboard/mouse HUD: five lower slots, three upper slots above columns 3–5.
 * Fit complete frame borders together; never select independent squares inside artwork.
 */
export function detectSkillSlots(image: SkillPixels): SkillIconRect[] {
  const { width: w, height: h, data } = image;
  if (w < 80 || h < 50 || data.length !== w * h * 4) return [];
  const scale = Math.min(1, 150 / h), width = Math.round(w * scale), height = Math.round(h * scale);
  const light = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (Math.min(h - 1, Math.floor(y / scale)) * w + Math.min(w - 1, Math.floor(x / scale))) * 4;
    light[y * width + x] = .2126 * data[i]! + .7152 * data[i + 1]! + .0722 * data[i + 2]!;
  }
  const at = (x: number, y: number) => light[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))]!;
  // Prefix sums measure long straight borders, rather than a few high-contrast pixels.
  const horizontal = new Float32Array(width * height), vertical = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const edge = (a: number, b: number, centre: number) => Math.min(60, Math.max(Math.abs(a - b), centre - Math.min(a, b)));
    horizontal[y * width + x] = (x ? horizontal[y * width + x - 1]! : 0) + edge(at(x, y - 2), at(x, y + 2), at(x, y));
    vertical[y * width + x] = (y ? vertical[(y - 1) * width + x]! : 0) + edge(at(x - 2, y), at(x + 2, y), at(x, y));
  }
  const line = (x: number, y: number, side: number, alongX: boolean) => {
    let best = 0;
    const inset = Math.max(3, Math.round(side * .12)), length = side - 2 * inset;
    for (let offset = -1; offset <= 1; offset++) {
      const a = alongX ? (y + offset) * width + x + inset : (y + inset) * width + x + offset;
      const b = alongX ? a + length : a + length * width;
      const sums = alongX ? horizontal : vertical;
      best = Math.max(best, (sums[b]! - sums[a]!) / length);
    }
    return best;
  };
  const rectScore = (x: number, y: number, side: number) => {
    if (x < 2 || y < 2 || x + side >= width - 2 || y + side >= height - 2) return 0;
    const edges = [line(x, y, side, true), line(x, y + side, side, true), line(x, y, side, false), line(x + side, y, side, false)].sort((a,b) => a-b);
    return edges[0]! * .4 + edges[1]! * .3 + (edges[2]! + edges[3]!) * .15;
  };
  let best = 0, geometry: number[] | undefined;
  // Dimensions are relative to the height-scaled bottom-right capture, not monitor DPI.
  for (let side = Math.round(height * .17); side <= Math.round(height * .29); side++) {
    const scores = new Float32Array(width * height);
    for (let y = Math.round(height * .22); y + side < height - 2; y++)
      for (let x = 2; x + side < Math.min(width - 2, width * .59); x++) scores[y * width + x] = rectScore(x, y, side);
    const score = (x: number, y: number) => scores[y * width + x] ?? 0;
    for (let pitch = Math.ceil(side * 1.03); pitch <= Math.ceil(side * 1.3); pitch++) {
      for (let x = 2; x <= width * .10 && x + 4 * pitch + side < width * .61; x++) {
        for (let y = Math.round(height * .56); y + side < height - 2; y++) {
          const lower = Array.from({ length: 5 }, (_, col) => score(x + col * pitch, y));
          if (lower.filter(n => n >= 8).length < 4) continue;
          for (let gap = Math.round(side * 1.12); gap <= Math.round(side * 1.65); gap++) {
            const top = y - gap;
            if (top < height * .22) continue;
            const all = [...lower, ...[2,3,4].map(col => score(x + col * pitch, top))].sort((a,b) => a-b);
            if (all[1]! < 8) continue;
            const quality = all.slice(0,6).reduce((a,b) => a+b,0) / 6;
            if (quality > best) { best = quality; geometry = [x, y, side, pitch, gap]; }
          }
        }
      }
    }
  }
  if (!geometry || best < 10) return [];
  const makeSlots = (g:number[], normalized=false) => {
    const [x,y,side,pitch,gap]=g as [number,number,number,number,number];
    const rects=[...[2,3,4].map(col=>({x:x+col*pitch,y:y-gap,width:side,height:side})),
      ...[0,1,2,3,4].map(col=>({x:x+col*pitch,y,width:side,height:side}))];
    return normalized?rects.map(r=>({x:r.x/w,y:r.y/h,width:r.width/w,height:r.height/h})):rects;
  };
  // Refine against original pixels so downsampling does not shift the stored borders.
  let refined=geometry.map(n=>Math.round(n/scale));
  let quality=skillSlotsQuality(image,makeSlots(refined,true));
  const radius=Math.ceil(2/scale);
  for(let pass=0;pass<3;pass++) for(let axis=0;axis<5;axis++) {
    let chosen=refined;
    for(let delta=-radius;delta<=radius;delta++) {
      const trial=[...refined];trial[axis]!+=delta;
      const score=skillSlotsQuality(image,makeSlots(trial,true));
      if(score>quality){quality=score;chosen=trial;}
    }
    refined=chosen;
  }
  return quality>=10?makeSlots(refined,true):[];
}

export function occupiedSkillIcons(image: SkillPixels, slots: SkillIconRect[]): SkillIconRect[] {
  return slots.filter(r => occupiedSkillSlot(image, { x:r.x*image.width, y:r.y*image.height, width:r.width*image.width, height:r.height*image.height }));
}

/** Sample long frame edges in the original pixels, with capped contrast. */
export function skillSlotsQuality(image: SkillPixels, slots: SkillIconRect[]): number {
  if(slots.length!==8)return 0;
  const scores:number[]=[];
  const at=(x:number,y:number)=>{
    const i=(Math.round(y)*image.width+Math.round(x))*4;
    return .2126*image.data[i]!+.7152*image.data[i+1]!+.0722*image.data[i+2]!;
  };
  for(const r of slots){
    const x=r.x*image.width,y=r.y*image.height,s=r.width*image.width,t=r.height*image.height;
    const radius=Math.max(2,s*.045), edges=[0,0,0,0];
    if(x-radius<0||y-radius<0||x+s+radius>=image.width||y+t+radius>=image.height)return 0;
    for(let n=2;n<18;n++){
      const dx=s*n/20,dy=t*n/20;
      const edge=(a:number,b:number,c:number)=>Math.min(60,Math.max(Math.abs(a-b),c-Math.min(a,b)));
      edges[0]!+=edge(at(x+dx,y-radius),at(x+dx,y+radius),at(x+dx,y));
      edges[1]!+=edge(at(x+dx,y+t-radius),at(x+dx,y+t+radius),at(x+dx,y+t));
      edges[2]!+=edge(at(x-radius,y+dy),at(x+radius,y+dy),at(x,y+dy));
      edges[3]!+=edge(at(x+s-radius,y+dy),at(x+s+radius,y+dy),at(x+s,y+dy));
    }
    edges.sort((a,b)=>a-b);
    scores.push((edges[0]!*.4+edges[1]!*.3+(edges[2]!+edges[3]!)*.15)/16);
  }
  scores.sort((a,b)=>a-b);
  if(scores[1]!<8)return 0;
  return scores.slice(0,6).reduce((a,b)=>a+b,0)/6;
}

/** A cheap border check permits reusing a resolution profile without searching again. */
export function matchesSkillSlots(image: SkillPixels, slots: SkillIconRect[]): boolean {
  return skillSlotsQuality(image,slots)>=10;
}

export function detectSkillIcons(image: SkillPixels): SkillIconRect[] {
  return occupiedSkillIcons(image, detectSkillSlots(image));
}
