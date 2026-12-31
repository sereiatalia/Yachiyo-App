import {escapeMarkdown} from 'discord.js';
import {button, row, safe, find, pink} from '../ui/munch.js';
import {art} from '../ui/munchArt.js';


const pages=[
 ['about me','ribbon',['Nickname','Gender / Pronouns','Age / Birthday','Height / Hometown','Course, school or work / Languages spoken']],
 ['personality & interests','hug',['Personality / MBTI','Hobbies','Talents','Love language','Pet peeves']],
 ['my favorites','sparkle',['Color / Food / Drink','Song / Artist','Movie or series','Game','Animal']]
];
const drafts=new Map();
const field=(p,n)=>p+'_'+n;
const prefix='munch:book:';
function form(d,p){
 const [title,,questions]=pages[p];
 return {custom_id:prefix+d.id+':save:'+p,title:(p+1)+'/3 ♡ '+title,components:questions.map((label,n)=>{
   const key=field(p,n),multi=label.includes(' / ');
   return row({type:4,custom_id:key,label,style:multi?2:1,required:key==='0_0',max_length:key==='0_0'?40:110,
     ...(multi?{placeholder:'One answer per line. Use a blank line to skip.'}:{}),
     ...(d.values[key]?{value:d.values[key]}:{})});
 })};
}

function profile(i,d){
 const text=['૮꒰ ˶• ༝ •˶꒱ა　say hello to <@'+i.user.id+'>!'];
 pages.forEach(([title,icon,questions],p)=>{
   const lines=[];
   questions.forEach((label,n)=>{
     const labels=label.split(' / '),value=d.values[field(p,n)]||'';
     const parts=labels.length===1?[value]:value.split('\n');
     labels.forEach((key,k)=>{
       const answer=(k===labels.length-1?parts.slice(k).join(' / '):parts[k]||'').trim();
       if(answer)lines.push('୨　'+key+' ・ '+escapeMarkdown(answer));
     });
   });
   const emoji=i.guild.emojis.cache.find(e=>e.name==='munch_'+icon);
   if(lines.length)text.push('**꒰ '+(emoji||'♡')+' ꒱　'+title+'**\n'+lines.join('\n'));
 });
 return {color:pink,title:'୨୧　・　'+escapeMarkdown(d.values['0_0'])+'’s little page　♡',
   description:text.join('\n\n'),thumbnail:{url:i.user.displayAvatarURL()},
   footer:{text:'Munch’s friendship book'+(d.number?'　・　page '+String(d.number).padStart(3,'0'):'')}};
}

export async function handleBook(i,{load,save,serial,nextPage}){
 const uid=i.user.id,key='intro:'+uid;
 const expired=()=>i.reply({ephemeral:true,content:'Please open Introduce myself again ♡'});
 if(i.customId==='munch:intro'){
   if(drafts.get(uid)?.busy)return i.reply({ephemeral:true,content:'Your page is being published ♡'});
   const old=await load(key);
   const draft={...old,id:i.id,values:{...old?.values}};
   drafts.set(uid,draft);
   setTimeout(()=>{if(drafts.get(uid)===draft)drafts.delete(uid)},900000).unref();
   return i.showModal(form(draft,0));
 }
 const [id,action,page]=i.customId.slice(prefix.length).split(':');
 const d=drafts.get(uid),p=Number(page);
 if(!d||id!==d.id||d.busy||!pages[p])return expired();
 const control=(label,a,n,style)=>button(label,prefix+d.id+':'+a+':'+n,style);
 if(action==='open')return i.showModal(form(d,p));
 if(action==='save'){
   for(const n of pages[p][2].keys()){
     const k=field(p,n);
     d.values[k]=i.fields.getTextInputValue(k).trimEnd();
   }
   d.values['0_0']=d.values['0_0']?.trim();
   d.id=i.id;
   d.preview=false;
   if(!d.values['0_0'])return i.reply({ephemeral:true,content:'Please enter a nickname ♡',components:[row(control('Back','open',0))]});
   d.last=p;
   const buttons=p?[control('Back','open',p-1)]:[];
   buttons.push(control('Edit','open',p));
   if(p<2)buttons.push(control('Next','open',p+1,1));
   buttons.push(control('Preview','preview',p));
   return i.reply({ephemeral:true,content:'♡　'+(p+1)+'/3　'+pages[p][0]+' saved in your private draft. Only submit what you want members to see.',components:[row(...buttons)]});
 }
 if(!d.values['0_0']||p!==d.last)return expired();
 const embed=profile(i,d);
 if(embed.description.length>4096)return i.reply({ephemeral:true,content:'Please shorten your answers a little ♡',components:[row(...pages.map(([name],n)=>control(name,'open',n)))]});
 if(action==='preview'){
   d.preview=true;
   embed.image={url:'attachment://lace.png'};
   return i.reply({ephemeral:true,files:[{name:'lace.png',attachment:art('','lace')}],content:'Only you can see this preview. Submit to share with members ♡',embeds:[embed],allowedMentions:safe,
     components:[row(control('Back','open',p),...pages.map((_,n)=>control('Edit '+(n+1),'open',n)),control('Submit','publish',p,1))]});
 }
 if(action!=='publish'||!d.preview)return expired();
 d.busy=true;
 try{
   await i.deferReply({ephemeral:true});
   const channel=find(i.guild,'intros');
   await serial(key,async()=>{
     if(drafts.get(uid)!==d)throw Error('Draft changed');
     const old=d.message&&await channel.messages.fetch(d.message).catch(e=>{if(e.code!==10008)throw e});
     if(old&&old.author.id!==i.client.user.id)throw Error('Unexpected intro author');
     if(!d.number)d.number=await nextPage();
     const post=profile(i,d);
     post.image={url:'attachment://lace.png'};
     const payload={embeds:[post],allowedMentions:safe,attachments:[],files:[{name:'lace.png',attachment:art('','lace')}]};
     const msg=old?await old.edit(payload):await channel.send(payload);
     d.message=msg.id;
     await save(key,{message:msg.id,number:d.number,values:d.values});
     drafts.delete(uid);
     await msg.react('🩷').catch(e=>console.error('[intro reaction]',e.code));
   });
   return i.editReply({content:'Your page is up ♡ Use Introduce myself to edit it anytime.'});
 }finally{d.busy=false}
}
