import {createCanvas,loadImage} from '@napi-rs/canvas';
import {writeFileSync} from 'node:fs';
const base='C:/Users/Alysa/Pictures/Screenshots/Screenshot 2026-12-19 ';
const sources=[['survivor','115608',22,15,70,73],['marksman','115608',22,109,74,74],['technician','115608',22,202,74,74],['medic','115608',22,295,74,74],['demolitionist','115608',22,389,74,74],['cryo','115608',22,484,74,74],['plague_doctor','115608',22,576,74,74],['brawler','115608',22,670,74,74],['sentinel','115633',20,102,72,76],['titan','115633',18,199,76,75],['necromancer','115656',1325,80,95,89],['ninja','115709',1299,79,97,88],['tidecaller','115633',19,479,75,74],['mechanist','115633',19,571,75,74],['frostbreaker','115752',1299,80,98,99],['dragon_slayer','115804',1316,133,90,93],['spirit_hunter','115656',48,850,76,75]];
for(const [name,file,x,y,w,h] of sources){
 const img=await loadImage(base+file+'.png'), c=createCanvas(w,h),ctx=c.getContext('2d');ctx.drawImage(img,x,y,w,h,0,0,w,h);
 const d=ctx.getImageData(0,0,w,h), seen=new Set(),queue=[];
 for(let i=0;i<w;i++)queue.push(i,(h-1)*w+i);for(let j=0;j<h;j++)queue.push(j*w,j*w+w-1);
 while(queue.length){const p=queue.pop();if(seen.has(p))continue;seen.add(p);const k=p*4;if(Math.max(...d.data.slice(k,k+3))>48)continue;d.data[k+3]=0;const px=p%w,py=Math.floor(p/w);if(px)queue.push(p-1);if(px<w-1)queue.push(p+1);if(py)queue.push(p-w);if(py<h-1)queue.push(p+w);}
 ctx.putImageData(d,0,0);const out=createCanvas(128,128),o=out.getContext('2d');o.imageSmoothingEnabled=false;const scale=112/Math.max(w,h);o.drawImage(c,Math.round((128-w*scale)/2),Math.round((128-h*scale)/2),Math.round(w*scale),Math.round(h*scale));writeFileSync('assets/pza/'+name+'.png',out.toBuffer('image/png'));
}
const sheet=createCanvas(680,Math.ceil(sources.length/5)*158),s=sheet.getContext('2d');s.fillStyle='#313338';s.fillRect(0,0,sheet.width,sheet.height);s.font='13px sans-serif';s.fillStyle='white';
for(let i=0;i<sources.length;i++){const name=sources[i][0];s.drawImage(await loadImage('assets/pza/'+name+'.png'),(i%5)*136,Math.floor(i/5)*158,128,128);s.fillText(name,(i%5)*136+3,Math.floor(i/5)*158+146);}writeFileSync('assets/pza/preview.png',sheet.toBuffer('image/png'));
