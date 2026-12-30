'use strict';
// Pocket's four film-print approximations. All processing runs locally on the canvas.
const PocketFilm=(()=>{
 const clamp=(v,min=0,max=255)=>Math.max(min,Math.min(max,v));
 const mix=(a,b,k)=>a+(b-a)*k;
 // Separate negative response (tone and dye colour) from print ageing.
 // Matrices are creative approximations, not measured film-stock profiles.
 const profiles={
  natural:{curve:[0,7,39,125,200,246,255],sat:.88,red:.24,green:-.13,blue:-.17,skyFade:.10,skinWarm:1.25,shadow:[1,1,0],mid:[6,2,-3],high:[3,1,-1],vignette:.15,ageTint:[3,1,-2],paper:[6,5,5],fade:[.09,.15,.19],bloom:.15,grain:1},
  night:{curve:[0,2,21,115,207,251,255],sat:.98,red:.15,green:.04,blue:.02,skyFade:0,skinWarm:.65,shadow:[-2,3,5],mid:[2,1,2],high:[0,1,3],vignette:.24,ageTint:[1,0,0],paper:[4,5,5],fade:[.04,.06,.07],bloom:.22,grain:1.32},
  album:{curve:[1,9,44,124,190,232,247],sat:.76,red:.32,green:-.24,blue:-.31,skyFade:.25,skinWarm:1.65,shadow:[5,2,-1],mid:[7,4,-4],high:[4,2,-4],vignette:.21,ageTint:[5,3,-4],paper:[9,8,7],fade:[.13,.21,.28],bloom:.18,grain:1.15},
  mono:{curve:[0,4,27,121,201,244,255],sat:0,red:0,green:0,blue:0,skyFade:0,skinWarm:0,shadow:[0,0,0],mid:[0,0,0],high:[0,0,0],vignette:.20,ageTint:[0,0,0],paper:[5,5,5],fade:[.09,.09,.09],bloom:.12,grain:1.25}
 };
 const stops=[0,24,64,128,192,236,255];
 function makeCurve(profile){
  const lut=new Float32Array(256);
  for(let x=0,j=0;x<256;x++){while(j<stops.length-2&&x>stops[j+1])j++;let k=(x-stops[j])/(stops[j+1]-stops[j]);lut[x]=mix(profile.curve[j],profile.curve[j+1],k);}
  return lut;
 }
 function makeCanvas(w,h){const width=Math.max(1,Math.round(w)),height=Math.max(1,Math.round(h));if(typeof document==='undefined')return new OffscreenCanvas(width,height);const c=document.createElement('canvas');c.width=width;c.height=height;return c;}
 function soften(target,factor,alpha){
  if(alpha<=0||factor>=.999)return;
  const w=target.width,h=target.height,c=target.getContext('2d'),small=makeCanvas(w*factor,h*factor);
  const sc=small.getContext('2d');sc.imageSmoothingQuality='high';sc.drawImage(target,0,0,small.width,small.height);
  c.save();c.imageSmoothingQuality='high';c.globalAlpha=alpha;c.drawImage(small,0,0,w,h);c.restore();small.width=1;small.height=1;
 }
 // Segments have deliberate gaps at corners and around the centre bar.
 const digits=[[0,1,2,3,4,5],[1,2],[0,1,3,4,6],[0,1,2,3,6],[1,2,5,6],[0,2,3,5,6],[0,2,3,4,5,6],[0,1,2],[0,1,2,3,4,5,6],[0,1,2,3,5,6]];
 const segments=[
  [[5,0],[12,0],[13.5,1.5],[12,3],[5,3],[3.5,1.5]],
  [[15,4],[16.5,2.5],[18,4],[18,12],[16.5,13.5],[15,12]],
  [[15,17],[16.5,15.5],[18,17],[18,25],[16.5,26.5],[15,25]],
  [[5,26],[12,26],[13.5,27.5],[12,29],[5,29],[3.5,27.5]],
  [[0,17],[1.5,15.5],[3,17],[3,25],[1.5,26.5],[0,25]],
  [[0,4],[1.5,2.5],[3,4],[3,12],[1.5,13.5],[0,12]],
  [[5,13],[12,13],[13.5,14.5],[12,16],[5,16],[3.5,14.5]]
 ];
 function dateDigits(date){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';
  return date.slice(2,4)+date.slice(5,7)+date.slice(8,10);
 }
 function stamp(target,date,ink,mode,age){
  const str=dateDigits(date);if(!str||ink<=0)return;
  const w=target.width,h=target.height,c=target.getContext('2d'),scale=Math.min(w,h)*.19/150;
  const stampWidth=150*scale,margin=Math.min(w,h)*.036;
  c.save();c.translate(w-margin-stampWidth,h-margin-29*scale);c.scale(scale,scale);
  // Keep type relatively small, like an actual date-back. Add a gentle optical halo, not digital neon.
  const alpha=ink*(1-.10*age);c.globalAlpha=alpha;c.fillStyle=mode==='night'?'#f14e25':'#ff7026';c.shadowColor='#d74416';c.shadowBlur=Math.max(.3,scale*.65);
  for(let i=0;i<6;i++){
   const x=i*22+Math.floor(i/2)*9;
   for(const seg of digits[Number(str[i])]){
    const points=segments[seg];c.beginPath();c.moveTo(x+points[0][0],points[0][1]);for(const [px,py] of points.slice(1))c.lineTo(x+px,py);c.closePath();c.fill();
   }
  }
  c.restore();
 }
 function filmPixels(data,mode,color){
  const p=data.data,profile=profiles[mode],lut=makeCurve(profile);
  if(color<=0)return;
  for(let i=0;i<p.length;i+=4){
   const r=p[i],g=p[i+1],b=p[i+2],l=.299*r+.587*g+.114*b;
   if(mode==='mono'){const gray=clamp(mix(l,lut[Math.round(clamp(.34*r+.53*g+.13*b))],color));p[i]=p[i+1]=p[i+2]=gray;continue;}
   // Continuous hue weights: avoid sudden tint changes at hue boundaries.
   const red=Math.max(0,r-Math.max(g,b))/255,green=Math.max(0,g-Math.max(r,b))/255,blue=Math.max(0,b-Math.max(r,g))/255;
   const skin=Math.min(1,Math.max(0,Math.min(r-g,g-b))/36);
   const sky=Math.min(1,Math.max(0,Math.min(b-r,g-r))/75);
   const foliage=Math.min(1,Math.max(0,g-Math.max(r,b))/45);
   // Cyan-leaning blue, warm red/skin and restrained olive foliage, not a global yellow overlay.
   const rr=r+foliage*(mode==='album'?11:7)+skin*6*profile.skinWarm,gg=g+sky*(mode==='album'?4:7)+skin*2*profile.skinWarm,bb=b-foliage*5-skin*4*profile.skinWarm;
   const s=1-l/255,m=4*(l/255)*s,h=l/255;
   const y=lut[Math.round(l)];
   // Saturation rolls off in highlights, as in an overexposed print.
   const saturation=(profile.sat+profile.red*red*2+profile.green*green*2+profile.blue*blue*2-profile.skyFade*sky)*(1-.24*Math.max(0,(l-205)/50));
   for(let k=0;k<3;k++){
    const value=k===0?rr:k===1?gg:bb;
    const tint=profile.shadow[k]*s*s+profile.mid[k]*m+profile.high[k]*h*h;
    const curved=.72*(y+(value-l)*saturation)+.28*lut[Math.round(clamp(l+(value-l)*saturation))];
    p[i+k]=clamp(mix(k===0?r:k===1?g:b,curved+tint,color));
   }
  }
 }
 function printPixels(data,w,h,mode,age,grain,soft,preview){
  const p=data.data,profile=profiles[mode];
  let seed=73129;const u=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const vx=new Float32Array(w),vy=new Float32Array(h);
  for(let x=0;x<w;x++)vx[x]=((x+.5)/w*2-1)**2;for(let y=0;y<h;y++)vy[y]=((y+.5)/h*2-1)**2;
  // Fine irregular grain plus a lower-frequency film clump component.
  const cell=preview?1:Math.max(2,Math.round(Math.max(w,h)/1100)),cols=Math.ceil(w/cell),rows=Math.ceil(h/cell);
  const clumps=new Float32Array(cols*rows);
  for(let j=0;j<clumps.length;j++)clumps[j]=u()+u()-1;
  for(let row=0,i=0;row<h;row++)for(let x=0;x<w;x++,i+=4){
   const l=.299*p[i]+.587*p[i+1]+.114*p[i+2];
   const radius=Math.min(1,(vx[x]+vy[row])*.58);
   const v=1-profile.vignette*soft*radius*radius;
   // Grain strongest in shadow / lower midtones, subdued at paper white and near black.
   const weight=(.25+.75*(1-l/255))*Math.min(1,l/32+.10);
   const cluster=clumps[Math.floor(row/cell)*cols+Math.floor(x/cell)];
   const n=((u()+u()+u()-1.5)*.65+cluster*.54)*grain*profile.grain*(7+weight*31)*(preview?.72:1);
   const chroma=mode==='mono'?0:(u()-.5)*grain*weight*7;
   // Worn colour paper retains reds better than blue/green dyes in these profiles.
   const redHold=mode==='mono'?0:Math.min(1,Math.max(0,(p[i]-Math.max(p[i+1],p[i+2]))/75));
   const shadowLift=.22+.78*Math.min(1,l/70);
   for(let k=0;k<3;k++){
    // Dye fade reduces chroma by channel, while aged paper gives a slight black lift.
    const val=l+(p[i+k]-l)*(1-age*profile.fade[k]*(1-.72*redHold));
    const aged=val*(1-age*.055)+profile.paper[k]*age*shadowLift+profile.ageTint[k]*age*(.12+.88*l/255)*shadowLift;
    p[i+k]=clamp(aged*v+n+(k===0?chroma:k===2?-chroma:0));
   }
  }
 }
 // A tiny highlight map gives bright points a soft spill without a full-image blur.
 function highlightBloom(target,mode,strength,preview){
  if(strength<=0)return;
  const w=target.width,h=target.height,long=Math.max(w,h),scale=Math.min(1,(preview?80:180)/long);
  const map=makeCanvas(w*scale,h*scale),mc=map.getContext('2d',{willReadFrequently:true});
  mc.imageSmoothingQuality='high';mc.drawImage(target,0,0,map.width,map.height);
  const img=mc.getImageData(0,0,map.width,map.height),p=img.data;
  for(let i=0;i<p.length;i+=4){
   const r=p[i],g=p[i+1],b=p[i+2],l=.299*r+.587*g+.114*b;
   const bright=clamp((Math.max(l,Math.max(r,g,b)*.88)-175)/80,0,1);
   p[i]=mode==='mono'?l:clamp(r*1.04+3);p[i+1]=mode==='mono'?l:g;p[i+2]=mode==='mono'?l:mode==='night'?b:clamp(b*.93);
   p[i+3]=Math.round(bright*bright*255);
  }
  mc.putImageData(img,0,0);
  const c=target.getContext('2d');c.save();c.globalCompositeOperation='screen';c.globalAlpha=strength;c.imageSmoothingQuality='high';c.drawImage(map,0,0,w,h);c.restore();
  map.width=1;map.height=1;
 }
 // Use an effective optical detail ceiling as well as downsampling ratio.
 // At default strengths, the older print stays distinctly soft even on a phone-size view.
 function softnessSpec(w,h,mode,soft,preview=false){
  const longest=Math.max(w,h);
  const limits={natural:800,night:690,album:480,mono:850};
  const goal=preview?longest*(1-soft*.58):mix(longest,Math.min(longest,limits[mode]),soft);
  return {factor:clamp(Math.min(goal/longest,1-soft*.66),.12,1),alpha:Math.min(1,soft*1.28)};
 }
 function render(target,settings,mode,preview=false){
  if(!profiles[mode])return;
  const {color,grain,age,soft,ink,date}=settings,w=target.width,h=target.height,c=target.getContext('2d',{willReadFrequently:true});
  // Lens: remove fine details before negative and print rendering.
  const optics=softnessSpec(w,h,mode,soft,preview);soften(target,optics.factor,optics.alpha);
  let data=c.getImageData(0,0,w,h);filmPixels(data,mode,color);c.putImageData(data,0,0);
  highlightBloom(target,mode,profiles[mode].bloom*soft*color,preview);
  // The stamp is exposed onto the negative, before the common print ageing and grain.
  stamp(target,date,ink,mode,age);
  soften(target,1-age*(preview?.12:.18),age*.42);
  data=c.getImageData(0,0,w,h);printPixels(data,w,h,mode,age,grain,soft,preview);c.putImageData(data,0,0);
 }
 return {render,dateDigits,profiles,makeCurve,filmPixels,printPixels,stamp,segments,softnessSpec};
})();
