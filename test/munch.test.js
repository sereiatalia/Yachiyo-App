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
 const {book,bookTemplate}=await import('../src/ui/munch.js');
 const {handleMunchInteraction}=await import('../src/services/munch.js');
 for(const field of ['Nickname','Gender','Age','Birthday','Height','Hometown','Course/School','Job/Workplace','Languages Spoken','Motto in Life'])assert(bookTemplate.includes(field));
 assert.equal(book.length,5);
 const m={...member,roles:{cache:new Set([memberId])}};
 for(const customId of ['munch:intro','munch:extras']){
   let form;
   await handleMunchInteraction({customId,member:m,guild:m.guild,showModal:f=>form=f});
   assert.deepEqual(form.components.map(r=>r.components[0].required),[true,false,false,false,false]);
 }
 const pics=['letter','paw','hello','hug','ribbon','sparkle'].map(k=>art(k,'badge'));
 assert.equal(new Set(pics.map(x=>x.toString('base64'))).size,6);
 for(const x of pics)assert(x.length<256*1024&&x.readUInt32BE(16)===128);
});

test('private letter timer is shared across replies but independent per member',async t=>{
 const {reserveLetter,releaseLetter,letterSent,handleMunchInteraction}=await import('../src/services/munch.js');
 t.mock.timers.enable({apis:['Date','setTimeout'],now:123456});
 const edits=[];
 let blocked;
 const i={user:{id:'timer'},member:{...member,roles:{cache:new Set([memberId])}},guild:member.guild,
   customId:'confession_reply:3:thread',editReply:x=>edits.push(x.content),reply:x=>blocked=x};
 assert(reserveLetter(i));
 assert(!reserveLetter(i));
 releaseLetter(i);
 assert(reserveLetter(i));
 await letterSent(i,'Sent');
 releaseLetter(i);
 assert.match(edits[0],/10s/);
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
