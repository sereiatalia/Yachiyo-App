import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
let lace;
const white='#fffdfc', pink='#ffbbd2', edge='#d78ca6', ink='#844e65';
export function art(title,kind='banner',color=pink){
 if(kind==='lace' && lace)return Buffer.from(lace);
 const {createCanvas}=require('@napi-rs/canvas');
 const size=kind==='banner'?[1080,264]:kind==='lace'?[920,38]:[128,128];
 const canvas=createCanvas(...size),x=canvas.getContext('2d');
 x.lineJoin='round';x.lineCap='round';x.textAlign='center';x.textBaseline='middle';
 function oval(a,b,w,h,c,rot=0,line=0,stroke=edge){
   x.beginPath();x.ellipse(a,b,w,h,rot,0,2*Math.PI);x.fillStyle=c;x.fill();
   if(line){x.lineWidth=line;x.strokeStyle=stroke;x.stroke()}
 }
 function bow(a,b,r){
   for(const d of [-1,1]){
     oval(a+d*r,b,r*.94,r*.78,pink,d*.25,r*.12);
     oval(a+d*r,b-r*.1,r*.62,r*.12,white,-d*.15);
   }
   oval(a,b,r*.51,r*.53,'#ffd8e4',0,r*.12);
 }
 function bun(a,b,r){
   x.save();x.translate(a,b);x.scale(r,r);
   for(const d of [-1,1]){
     oval(d*24,-43,15,39,white,d*.23,3);
     oval(d*24,-44,8,29,'#ffd6e5',d*.23);
   }
   oval(0,1,55,43,white,0,3);
   for(const d of [-1,1]){
     oval(d*34,11,12,6,pink);oval(d*20,-1,4.5,6.8,ink);
     oval(d*20-1,-4,1.5,2,white);
     x.beginPath();x.arc(d*4,8,4,0,Math.PI);x.strokeStyle=ink;x.lineWidth=2;x.stroke();
   }
   oval(0,6,3.3,2.1,edge);bow(35,-32,13);x.restore();
 }
 function heart(a,b,r,c){
   x.save();x.translate(a,b);x.scale(r,r);
   x.beginPath();x.moveTo(0,45);x.bezierCurveTo(-105,-25,-25,-70,0,-31);x.bezierCurveTo(25,-70,105,-25,0,45);
   x.fillStyle=c;x.fill();x.lineWidth=4;x.strokeStyle=edge;x.stroke();oval(-29,-22,10,5,white,-.7);x.restore();
 }
 if(kind==='badge'){
   if(title==='paw'){
     for(const d of [-1,1]){
       oval(64+d*17,28,13,19,white,d*.2,4);oval(64+d*44,51,12,17,white,d*.45,4);
     }
     oval(64,86,42,33,white,0,4);heart(64,86,.49,pink);
   }else{
     bun(64,70,.79);
     if(title==='letter'){
       x.fillStyle='#ffe3ed';x.strokeStyle=edge;x.lineWidth=4;x.beginPath();x.roundRect(20,78,88,45,7);x.fill();x.stroke();
       x.beginPath();x.moveTo(22,82);x.lineTo(64,108);x.lineTo(106,82);x.stroke();heart(64,102,.24,'#f487ad');
     }else if(title==='ribbon')bow(64,101,25);
     else if(title==='sparkle'){
       for(const [a,b,r] of [[22,92,19],[99,28,14],[104,100,12]]){
         x.beginPath();for(let i=0;i<8;i++){const radius=i%2?r*.42:r;x.lineTo(a+Math.cos(i*Math.PI/4)*radius,b+Math.sin(i*Math.PI/4)*radius)}
         x.closePath();x.fillStyle='#fff1ce';x.strokeStyle=edge;x.lineWidth=3;x.fill();x.stroke();
       }
     }else if(title==='hug'){
       heart(64,101,.54,'#fa94b9');for(const d of [-1,1])oval(64+d*27,100,10,13,white,d*.55,3);
     }else if(title==='hello'){
       oval(100,91,19,20,white,0,3);oval(100,95,8,6,pink);
       for(const d of [-1,0,1])oval(100+d*9,83+Math.abs(d)*3,3.5,4,pink);
     }
   }
 }else if(kind==='banner'){
   x.fillStyle='#fff3f6';x.fillRect(0,0,1080,264);
   x.fillStyle='rgba(244,162,187,.19)';
   for(let i=0;i<1080;i+=48){x.fillRect(i,0,24,264);x.fillRect(0,i,1080,24)}
   for(let i=0;i<=1080;i+=24)for(const j of [0,264]){oval(i,j,16,18,white);oval(i,j===0?9:255,3,3,pink)}
   oval(540,134,345,111,'#ffffffc9');
   for(const d of [-1,1]){
     bun(540+d*393,162,1.5);oval(540+d*435,227,23,14,white,0,3);oval(540+d*352,227,23,14,white,0,3);
     heart(540+d*295,63,.32,pink);bow(540+d*258,205,15);
     heart(540+d*504,170,.35,'#ffacc7');
   }
   x.font='bold 82px DejaVu Sans';const text=title.toUpperCase()+' !!';
   x.strokeStyle='#efbcd0';x.lineWidth=19;x.strokeText(text,540,136,548);
   x.strokeStyle=white;x.lineWidth=13;x.strokeText(text,540,132,548);
   x.fillStyle='#ec88ab';x.fillText(text,540,132,548);bow(540,48,20);
 }else if(kind==='lace'){
   for(let a=10;a<920;a+=16)oval(a,19,9,7,'#fff0f6',0,1);
   for(let a=28;a<920;a+=108){bow(a,19,12);heart(a+52,19,.23,pink)}
 }else if(kind==='bun')bun(64,82,.95);
 else if(kind==='heart')heart(64,64,1.07,color);
 else{
   oval(64,69,49,51,color,0,5);bow(64,20,17);
   x.font='bold 73px DejaVu Sans';x.strokeStyle=ink;x.lineWidth=6;x.strokeText(title,64,72);x.fillStyle=white;x.fillText(title,64,72);
 }
 const png=canvas.toBuffer('image/png');
 if(kind==='lace')lace=Buffer.from(png);
 return png;
}
