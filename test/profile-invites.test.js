import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DATABASE_URL ||= 'postgresql://localhost/test';
const {attributeInvites}=await import('../src/services/inviteTracking.js');
const {handleBotProfile}=await import('../src/commands/botProfile.js');
const map=items=>new Map(items.map(i=>[i.code,i]));

test('invite attribution requires a unique matching usage delta',()=>{
 const a={code:'a',uses:2,creator:'owner'},b={code:'b',uses:1};
 assert.equal(attributeInvites(map([a,b]),map([{...a,uses:3},b]),1).code,'a');
 assert.equal(attributeInvites(map([a,b]),map([{...a,uses:4},b]),2).code,'a');
 assert.equal(attributeInvites(map([a,b]),map([{...a,uses:3},{...b,uses:2}]),2),null);
 assert.equal(attributeInvites(null,map([a,b]),1),null);
 assert.equal(attributeInvites(map([a,b]),map([b]),1),null);
 assert.equal(attributeInvites(map([a,b]),map([{...a,uses:7},b]),1),null);
});
test('server profile edits and resets use only the current guild member endpoint',async()=>{
 const calls=[];
 const i={commandName:'bot-profile',inGuild:()=>true,memberPermissions:{has:()=>true},guildId:'123',user:{id:'owner'},
   options:{getSubcommand:()=> 'edit',getString:()=> 'Bunny',getAttachment:()=>null},
   deferReply:async()=>{},editReply:async()=>{},client:{rest:{patch:async(...args)=>calls.push(args)}}};
 await handleBotProfile(i);
 assert.equal(calls[0][0],'/guilds/123/members/@me');
 assert.deepEqual(calls[0][1].body,{nick:'Bunny'});
 i.options.getSubcommand=()=> 'reset';
 await handleBotProfile(i);
 assert.deepEqual(calls[1][1].body,{nick:null,avatar:null});
 i.memberPermissions.has=()=>false;i.reply=async()=>{};
 await handleBotProfile(i);assert.equal(calls.length,2);
});
