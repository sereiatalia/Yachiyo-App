import {createCanvas,loadImage} from '@napi-rs/canvas';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const base='C:/Users/Alysa/Pictures/Screenshots/Screenshot 2026-12-19 ';
const sources=[['survivor','115608',22,15,70,73],['marksman','115608',22,109,74,74],['technician','115608',22,202,74,74],['medic','115608',22,295,74,74],['demolitionist','115608',22,389,74,74],['cryo','115608',22,476,74,88],['plague_doctor','115608',22,576,74,74],['brawler','115633',20,10,76,84],['sentinel','115633',20,102,72,76],['titan','115633',18,199,76,75],['necromancer','115656',1325,80,95,89],['ninja','115709',1299,79,97,88],['tidecaller','115633',19,479,75,74],['mechanist','115633',19,559,75,88],['frostbreaker','115752',1299,80,98,99],['dragon_slayer','115804',1316,133,90,93],['spirit_hunter','115656',48,850,76,75]];
for(const [name,file,x,y,w,h] of sources){
 const img=await loadImage(base+file+'.png'), c=createCanvas(w,h),ctx=c.getContext('2d');ctx.drawImage(img,x,y,w,h,0,0,w,h);
 const d=ctx.getImageData(0,0,w,h),counts=new Map();
 for(let k=0;k<d.data.length;k+=4){const key=[...d.data.slice(k,k+3)].join(',');counts.set(key,(counts.get(key)||0)+1);}
 // Sprite colors are flat blocks; the screenshot's dark UI texture is not part of the sprite.
 const palette=new Set([...counts].filter(([key,count])=>{const [r,g,b]=key.split(',').map(Number);return count>=12&&Math.max(r,g,b)>=32&&(r>=28||g>=28);}).map(([key])=>key));
 if(['brawler','frostbreaker','dragon_slayer'].includes(name))palette.add('26,20,34');
 if(name==='mechanist')for(const key of ['22,23,31'])palette.add(key);
 let left=w,top=h,right=-1,bottom=-1;
 for(let p=0;p<w*h;p++){const k=p*4;if(!palette.has([...d.data.slice(k,k+3)].join(','))){d.data[k+3]=0;continue;}const px=p%w,py=Math.floor(p/w);left=Math.min(left,px);top=Math.min(top,py);right=Math.max(right,px);bottom=Math.max(bottom,py);}
 assert.ok(right>=left&&bottom>=top,name+' must contain a sprite');
 const pixel=['necromancer','ninja','frostbreaker','dragon_slayer'].includes(name)?5:4;
 const width=right-left+1,height=bottom-top+1;
 assert.equal(width%pixel,0,name+' horizontal crop must align with game pixels');assert.equal(height%pixel,0,name+' vertical crop must align with game pixels');
 ctx.putImageData(d,0,0);const out=createCanvas(128,128),o=out.getContext('2d');o.imageSmoothingEnabled=false;
 const scale=Math.floor(112/Math.max(width/pixel,height/pixel))/pixel,ow=width*scale,oh=height*scale;
 o.drawImage(c,left,top,width,height,(128-ow)/2,(128-oh)/2,ow,oh);writeFileSync('assets/pza/'+name+'.png',out.toBuffer('image/png'));
}
const sheet=createCanvas(680,Math.ceil(sources.length/5)*158),s=sheet.getContext('2d');s.fillStyle='#313338';s.fillRect(0,0,sheet.width,sheet.height);s.font='13px sans-serif';s.fillStyle='white';
for(let i=0;i<sources.length;i++){const name=sources[i][0];s.drawImage(await loadImage('assets/pza/'+name+'.png'),(i%5)*136,Math.floor(i/5)*158,128,128);s.fillText(name,(i%5)*136+3,Math.floor(i/5)*158+146);}writeFileSync('assets/pza/preview.png',sheet.toBuffer('image/png'));




