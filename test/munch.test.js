import test from 'node:test';
import assert from 'node:assert/strict';
import {PermissionFlagsBits as P,PermissionsBitField,UserFlags,GuildMemberFlags,Collection} from 'discord.js';
import {allShades,palettes,MUNCH_ID,knownInviter,concerns,groups,names,admitted,alternatives,munchWelcome,memberId} from '../src/ui/munch.js';
import {art} from '../src/ui/munchArt.js';
const member={id:'1',user:{createdTimestamp:0,displayAvatarURL:()=>'https://example.org/a.png',username:'bun'},guild:{channels:{cache:new Collection()},memberCount:12},permissions:new PermissionsBitField(),roles:{cache:new Set()}};
test('unknown or self referrals require review',()=>{
 const members=new Collection([['1',{...member,roles:{cache:new Set([memberId])}}]]);
 assert(knownInviter(members,'2','@Bun'));
 assert(!knownInviter(members,'1','bun'));
 assert(!knownInviter(members,'2','random'));
});
test('unique display names and only eligible inviters pass',()=>{
 const a={...member,displayName:'Mochi',roles:{cache:new Set([memberId])}};
 const list=new Collection([['1',a]]);
 assert(knownInviter(list,'2',' mochi '));
 assert(!knownInviter(list,'2',' '));
 list.set('3',{...a,id:'3',user:{username:'second'}});
 assert(!knownInviter(list,'2','mochi'));
 assert(!knownInviter(list,'2','mo'));
 assert(!knownInviter(list,'1','bun'));
 assert.deepEqual(Object.values(palettes).map(x=>Object.keys(x).length),[5,5,5,5,5]);
 assert.equal(Object.keys(allShades).length,39);
 assert(alternatives('blue','Sky Blue').includes('Purple'));
});
test('Munch sender access is owner only and no automatic confession audits run',async()=>{
 process.env.DATABASE_URL ||= 'postgres://localhost/test';
 const {handleMunchInteraction}=await import('../src/services/munch.js');
 const {sendAuditLog}=await import('../src/services/auditService.js');
 for(const action of ['create','reply'])await sendAuditLog(null,{id:MUNCH_ID},{eventType:'confession.'+action});
 for(const customId of ['munch:lookup','munch:sender']){
   let result;
   await handleMunchInteraction({customId,user:{id:'2'},guild:{ownerId:'1'},reply:x=>result=x});
   assert(result.ephemeral&&result.content.includes('owner'));
 }
});
test('entrance separates regular members, new accounts and Discord flags',()=>{
 assert(!admitted(member));
 assert(admitted({...member,roles:{cache:new Set([memberId])}}));
 assert(admitted({...member,permissions:new PermissionsBitField(P.ModerateMembers)}));
 assert.deepEqual(concerns(member),[]);
 assert.equal(concerns({...member,user:{createdTimestamp:Date.now(),flags:{has:f=>f===UserFlags.Spammer}},flags:{any:f=>f&GuildMemberFlags.AutomodQuarantinedBio}},true).length,4);
 assert(concerns({...member,pending:true}).length);
});
test('no birthday or hyphens, distinct selections, one greeting channel',()=>{
 assert(!Object.values(names).join('').match(/bday|birth|-/i));
 assert.equal(groups.colors.length,14);
 assert.equal(alternatives('boundaries','DMs closed').length,3);
 assert(!alternatives('boundaries','DMs closed').includes('Friend requests okay'));
 assert.deepEqual(alternatives('pronouns','she / her'),[]);
 assert(!munchWelcome(member,true).content.includes('<@'));
 assert(munchWelcome(member).content.includes('<@1>'));
 assert(art('roles').length>1000);
});
test('old agree control and unauthorized review cannot grant access',async()=>{
 process.env.DATABASE_URL ||= 'postgres://localhost/test';
 const {handleMunchInteraction}=await import('../src/services/munch.js');
 const replies=[];
 const i={member,user:member.user,guild:member.guild,reply:async x=>replies.push(x.content),deferReply:async()=>{}};
 await handleMunchInteraction({...i,customId:'munch:agree'});
 await handleMunchInteraction({...i,customId:'munch:approve:2:123'});
 assert.match(replies[0],/Please use/);assert.equal(replies[1],'Staff only.');
});

test('only the QOTD role can ping and invites are private and include the inviter',async()=>{
 process.env.DATABASE_URL ||= 'postgres://localhost/test';
 const {handleMunchInteraction,qotdPost}=await import('../src/services/munch.js');
 const q=qotdPost('123','@everyone');
 assert.deepEqual(q.allowedMentions,{parse:[],roles:['123']});
 assert(q.content.includes('<@&123>'));
 let calls=0,reply;
 const invites=new Collection([['old',{inviterId:'bot',maxAge:604800,maxUses:0}]]);
 const entry={name:names.verify,type:0,fetchInvites:async()=>invites,createInvite:async opts=>{
   calls++;assert.equal(opts.maxAge,0);assert.equal(opts.maxUses,0);assert.equal(opts.temporary,false);
   const link={...opts,inviterId:'bot',url:'https://discord.gg/test'};invites.set('shared',link);return link;
 }};
 const i={customId:'munch:invite',client:{user:{id:'bot'}},guild:{channels:{cache:new Collection([['1',entry]])}},member,user:member.user,
   reply:async x=>reply=x,deferReply:async x=>{assert(x.ephemeral);i.deferred=true},editReply:async x=>reply=x};
 await handleMunchInteraction(i);assert.equal(calls,0);
 i.member={...member,roles:{cache:new Set([memberId])}};
 await handleMunchInteraction(i);
 assert.equal(calls,1);assert(reply.content.includes('@bun')&&reply.content.includes('https://discord.gg/test'));
 assert.deepEqual(reply.allowedMentions.parse,[]);
 await handleMunchInteraction({...i,user:{username:'mochi'}});
 assert.equal(calls,1);assert(reply.content.includes('@mochi')&&reply.content.includes('https://discord.gg/test'));
 assert(!reply.content.includes('@bun')&&!reply.content.includes('7 days'));
});

test('Munch intro fields are optional except nickname and bunny icons are distinct',async()=>{
 const {bottomPanel}=await import('../src/services/munch.js');
 assert.deepEqual(bottomPanel('intros').components[0].components.map(b=>b.label),['Introduce myself']);
 const pics=['letter','paw','hello','hug','ribbon','sparkle'].map(k=>art(k,'badge'));
 assert.equal(new Set(pics.map(x=>x.toString('base64'))).size,6);
 for(const x of pics)assert(x.length<256*1024&&x.readUInt32BE(16)===128);
});

test('private letter timer excludes replies and reports but independent per member',async t=>{
 const {reserveLetter,releaseLetter,letterSent,handleMunchInteraction}=await import('../src/services/munch.js');
 t.mock.timers.enable({apis:['Date','setTimeout'],now:123456});
 const edits=[];
 let blocked;
 const i={user:{id:'timer'},member:{...member,roles:{cache:new Set([memberId])}},guild:member.guild,
   customId:'confession_submit',editReply:x=>edits.push(x.content),reply:x=>blocked=x};
 assert(reserveLetter(i));
 assert(!reserveLetter(i));
 releaseLetter(i);
 assert(reserveLetter(i));
 await letterSent(i,'Sent');
 releaseLetter(i);
 assert.match(edits[0],/10s/);
 for(const customId of ['confession_reply:3:thread','confession_reply_option:3:private','confession_reply:3:private']){
   assert.equal(await handleMunchInteraction({...i,customId}),false);
 }
 let reports=0;
 const channel={name:names.reports,permissionsFor:()=>({has:()=>false}),send:()=>reports++};
 const guild={roles:{},channels:{cache:new Collection([['rep',channel]])}};
 for(let j=0;j<2;j++)await handleMunchInteraction({...i,customId:'munch:report',message:{url:'test'},guild});
 assert.equal(reports,2);
 assert.equal(await handleMunchInteraction({...i,user:{id:'another'}}),false);
 for(let n=1;n<=10;n++){
   t.mock.timers.tick(1000);
   await Promise.resolve();
   if(n<10)assert(edits.at(-1).endsWith((10-n)+'s'));
   if(n===6){
     assert(await handleMunchInteraction(i));
     assert(blocked.ephemeral);
     assert.match(blocked.content,/4s/);
   }
 }
 assert.match(edits.at(-1),/can send again/);
 assert.equal(await handleMunchInteraction(i),false);
});

test('three private intro pages preview, publish once, edit in place and reject stale controls',async()=>{
 const {handleBook}=await import('../src/services/munchBook.js');
 let state,form,output,post,count=0,edits=0,seq=0;
 const msg={id:'msg',author:{id:'bot'},react:async()=>{},edit:async x=>{edits++;post=x;return msg}};
 const channel={name:names.intros,send:async x=>{post=x;count++;return msg},messages:{fetch:async()=>msg}};
 const guild={channels:{cache:new Collection([['c',channel]])},emojis:{cache:new Collection()}};
 const store={load:async()=>state,save:async(k,v)=>state=v,serial:(k,f)=>f(),nextPage:async()=>1};
 const run=(customId,values={})=>handleBook({id:String(++seq),customId,guild,user:{...member.user,id:'42'},
   client:{user:{id:'bot'}},showModal:x=>form=x,fields:{getTextInputValue:k=>values[k]||''},
   reply:x=>{assert(x.ephemeral);output=x},deferReply:async x=>assert(x.ephemeral),editReply:x=>output=x},store);
 const btn=name=>output.components[0].components.find(b=>b.label===name).custom_id;
 await run('munch:intro');
 for(let p=0;p<3;p++){
   assert.equal(form.components.length,5);
   assert.equal(form.components.filter(r=>r.components[0].required).length,p===0?1:0);
   assert(!/motto|friendship corner/i.test(JSON.stringify(form)));
   await run(form.custom_id,{'0_0':'Bun','0_2':'\nMay 6','1_1':'Art','2_0':'Pink\nCake\nMilk'});
   if(p<2)await run(btn('Next'));
 }
 await run(btn('Preview'));
 assert.equal(count,0);
 const text=output.embeds[0].description;
 for(const v of ['Bun','Birthday ・ May 6','Hobbies ・ Art','Drink ・ Milk'])assert(text.includes(v));
 assert(!text.includes('Age ・'));
 const stale=btn('Submit');
 await run(btn('Back'));
 await run(form.custom_id,{'2_4':'Bunnies'});
 const preview=btn('Preview');
 await run(stale);
 assert.equal(count,0);
 await run(preview);
 await run(btn('Submit'));
 assert.equal(count,1);
 assert.match(post.embeds[0].footer.text,/001/);
 await run('munch:intro');
 assert.equal(form.components[0].components[0].value,'Bun');
 await run(form.custom_id,{'0_0':'Mochi'});
 await run(btn('Preview'));
 await run(btn('Submit'));
 assert.equal(count,1);assert.equal(edits,1);
 assert.match(post.embeds[0].title,/Mochi/);
 assert.match(post.embeds[0].description,/Bunnies/);
});

test('staff threads separate arrivals and departures, keep sensitive desks separate and reject public access',async()=>{
 const {logRoutes,privateHub}=await import('../src/services/munchLogs.js');
 const routes=logRoutes({server:'s',join:'j',leave:'l',mod:'m',chat:'c',alerts:'a'});
 assert.equal(routes.members,'j');assert.equal(routes['member-leave'],'l');
 assert.equal(routes['message-edited'],'c');assert.equal(routes['message-deleted'],'c');
 assert.equal(routes.kick,'m');assert.equal(routes.curse,'m');assert.equal(routes.server,'s');
 assert.equal(routes.alerts,'a');assert(!routes.confessions&&!routes.reports);
 const cache=new Collection([[MUNCH_ID,{deny:new PermissionsBitField(P.ViewChannel),allow:new PermissionsBitField()}]]);
 const hub={guildId:MUNCH_ID,id:'1588090660840284163',permissionOverwrites:{cache},guild:{roles:{cache:new Collection()}}};
 assert(privateHub(hub));
 cache.set(memberId,{type:0,allow:new PermissionsBitField(P.ViewChannel)});
 assert(!privateHub(hub));
 cache.clear();assert(!privateHub(hub));
});

test('staff log threads do not feed the weekly chat ranking',async()=>{
 const {munchActivity}=await import('../src/services/munch.js');
 const guild={channels:{cache:new Collection([['s',{name:names.staff,id:'s'}],['h',{name:names.helpdesk,id:'h'}]])}};
 await munchActivity({member:{...member,guild,roles:{cache:new Set([memberId])}},channel:{isThread:()=>true,parentId:'logs',parent:{parentId:'s'}}},5);
});
