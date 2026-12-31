import test from 'node:test';
import assert from 'node:assert/strict';
import {PermissionFlagsBits as P,PermissionsBitField,UserFlags,GuildMemberFlags,Collection} from 'discord.js';
import {knownInviter,concerns,groups,names,admitted,alternatives,munchWelcome,memberId} from '../src/ui/munch.js';
import {art} from '../src/ui/munchArt.js';
const member={id:'1',user:{createdTimestamp:0,displayAvatarURL:()=>'https://example.org/a.png',username:'bun'},guild:{channels:{cache:new Collection()},memberCount:12},permissions:new PermissionsBitField(),roles:{cache:new Set()}};
test('unknown or self referrals require review',()=>{
 const members=new Collection([['1',{...member,roles:{cache:new Set([memberId])}}]]);
 assert(knownInviter(members,'2','@Bun'));
 assert(!knownInviter(members,'1','bun'));
 assert(!knownInviter(members,'2','random'));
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
