import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DATABASE_URL='postgresql://localhost/yachiyo_test';
const {db}=await import('../src/database/db.js');
const {handlePza,pzaPanel,PZA_TITLE,PZA_CLASSES,PZA_COLORS,ensurePzaRoles,syncPzaReactions}=await import('../src/services/pzaRoles.js');
const {Collection}=await import('discord.js');
test('class creator assigns individual icon colors, reuses roles and refuses unsafe existing roles',async()=>{
 const cache=new Collection(),writes=[];const guild={id:'colors',members:{fetchMe:async()=>({permissions:{has:()=>true}})},roles:{cache,fetch:async()=>cache,create:async options=>{assert.deepEqual(options.permissions,[]);const role={id:String(cache.size+1),guild,name:options.name,color:options.color,editable:true,managed:false,permissions:{bitfield:0n},setColor:async color=>{role.color=color;writes.push(role.id);}};cache.set(role.id,role);return role;}}};
 const first=await ensurePzaRoles(guild);assert.equal(first.created,17);assert.equal(first.roles.get('Medic').color,0x65ce5b);assert.equal(first.roles.get('Ninja').color,0xb83b62);assert.equal(new Set(Object.values(PZA_COLORS)).size,17);assert.deepEqual(Object.keys(PZA_COLORS),PZA_CLASSES);
 first.roles.get('Marksman').color=0;const second=await ensurePzaRoles(guild);assert.equal(second.created,0);assert.equal(second.updated,1);assert.equal(cache.size,17);assert.equal(writes.length,1);assert.equal((await ensurePzaRoles(guild)).updated,0);
 first.roles.get('Survivor').permissions.bitfield=8n;await assert.rejects(ensurePzaRoles(guild),/no permissions/);assert.equal(cache.size,17);
 const replies=[];await handlePza({guild,guildId:guild.id,isChatInputCommand:()=>true,commandName:'pzarolescreate',memberPermissions:{has:()=>false},reply:async p=>replies.push(p)});assert.match(replies[0].content,/administrators/);
});
test('update command recolors existing roles without creating missing roles and requires an admin',async()=>{
 const cache=new Collection(),answers=[];let writes=0;
 const guild={id:'update',members:{fetchMe:async()=>({permissions:{has:()=>true}})},roles:{cache,fetch:async()=>cache,create:async()=>assert.fail('Update must not create roles')}};
 const role={id:'medic',guild,name:'PZA · Medic',color:0x62a9ff,editable:true,managed:false,permissions:{bitfield:0n},setColor:async color=>{role.color=color;writes++;}};cache.set(role.id,role);
 const interaction={guild,isChatInputCommand:()=>true,commandName:'pzaupdateroles',memberPermissions:{has:()=>true},deferReply:async()=>{},editReply:async p=>answers.push(p),reply:async p=>answers.push(p)};
 assert.equal(await handlePza(interaction),true);assert.equal(role.color,PZA_COLORS.Medic);assert.equal(writes,1);assert.equal(cache.size,1);assert.match(answers.at(-1).content,/Missing: \*\*16\*\*/);
 await handlePza(interaction);assert.equal(writes,1);
 interaction.memberPermissions.has=()=>false;role.color=0;await handlePza(interaction);assert.equal(writes,1);assert.match(answers.at(-1).content,/administrators/);
});
test('PZA keeps exact copy and all 17 classes in a single editable panel',()=>{
 const options=PZA_CLASSES.map((name,n)=>({role_id:String(n),emoji:'<:pza_icon:123456789012345678>'}));const guild={roles:{cache:new Map(PZA_CLASSES.map((name,n)=>[String(n),{name:'PZA · '+name}]))}};
 const result=pzaPanel({id:'1',options},guild),embed=result.embeds[0].toJSON();assert.equal(embed.title,PZA_TITLE);assert.equal(embed.footer,undefined);assert.equal(embed.description.split('\n').length,20);assert.ok(embed.description.endsWith('Spirit Hunter'));assert.deepEqual(result.components,[]);assert.match(embed.description,/Remove your reaction/);
});
test('reaction migration seeds every icon, removes the button and is repeatable',async()=>{
 const panel={id:'1',options:PZA_CLASSES.map((name,n)=>({role_id:String(n),emoji:`<:pza_icon:${1000+n}>`}))};
 const guild={roles:{cache:new Map(PZA_CLASSES.map((name,n)=>[String(n),{name:'PZA · '+name}]))}};
 let seeds=0,edits=0;const cache=new Collection();const message={components:[{}],embeds:[],reactions:{cache},react:async emoji=>{const id=emoji.match(/:(\d+)>$/)[1];cache.set(id,{emoji:{id},me:true});seeds++;},edit:async payload=>{message.components=payload.components;message.embeds=payload.embeds.map(e=>e.toJSON());edits++;}};
 await syncPzaReactions(panel,guild,message);assert.equal(seeds,17);assert.equal(edits,1);assert.deepEqual(message.components,[]);
 await syncPzaReactions(panel,guild,message);assert.equal(seeds,17);assert.equal(edits,1);
 await assert.rejects(syncPzaReactions({...panel,options:Array(21).fill(panel.options[0])},guild,message),/20 classes/);
});
test('panel refresh preserves existing member reactions and counts',async()=>{
 const held={emoji:{id:'123456789012345678'},me:true,count:8},cache=new Collection([[held.emoji.id,held]]);
 const panel={id:'1',options:[{role_id:'medic',emoji:'<:medic:123456789012345678>'}]};
 const guild={roles:{cache:new Map([['medic',{name:'PZA · Medic'}]])}};
 const message={id:'same-message',components:[],embeds:[{description:'Old copy'}],reactions:{cache,removeAll:()=>assert.fail('Never clear reactions')},react:()=>assert.fail('Existing reactions must be reused'),edit:async()=>{}};
 await syncPzaReactions(panel,guild,message);assert.equal(cache.get(held.emoji.id),held);assert.equal(held.count,8);assert.equal(message.id,'same-message');
});
test('old panels display corrected artwork while keeping reaction mappings; custom icons stay intact',()=>{
 const old={id:'123456789012345678',name:'pza_medic',toString:()=>'<:pza_medic:123456789012345678>'};
 const fixed={id:'234567890123456789',name:'pza_v2_medic',toString:()=>'<:pza_v2_medic:234567890123456789>'};
 const cache=new Collection([[old.id,old],[fixed.id,fixed]]);
 const guild={client:{application:{emojis:{cache}}},roles:{cache:new Map([['medic',{name:'PZA · Medic'}],['custom',{name:'Custom class'}]])}};
 const options=[{role_id:'medic',emoji:old.toString()},{role_id:'custom',emoji:'<:custom:345678901234567890>'}];
 const before=JSON.stringify(options),description=pzaPanel({id:'old',options},guild).embeds[0].data.description;
 assert.ok(description.includes(fixed.toString()));assert.ok(description.includes(options[1].emoji));assert.equal(JSON.stringify(options),before);
 const fresh=pzaPanel({id:'new',options:[{role_id:'medic',emoji:fixed.toString()}]},guild);assert.ok(fresh.embeds[0].data.description.includes(fixed.toString()));
 cache.delete(fixed.id);assert.ok(pzaPanel({id:'old',options},guild).embeds[0].data.description.includes(old.toString()));
});
test('published role emoji IDs are protected across all panel editors',async()=>{
 const {addReactionRoleOption}=await import('../src/services/reactionRoleService.js');const original=db.query;let writes=0;
 db.query=async sql=>{if(sql.startsWith('SELECT p.message_id'))return {rows:[{message_id:'published',emoji:'<:old_name:123456789012345678>'}]};if(sql.startsWith('SELECT COALESCE'))return {rows:[{next:1}]};if(sql.startsWith('INSERT'))writes++;return {rows:[]};};
 try{await assert.rejects(addReactionRoleOption('1','r','<:new:234567890123456789>'),/preserve member reactions/);assert.equal(writes,0);await addReactionRoleOption('1','r','<:renamed:123456789012345678>');assert.equal(writes,1);}finally{db.query=original;}
});
test('role selection preserves unrelated roles, removes deselected classes, rejects privileged roles and non-admin edits',async()=>{
 const original=db.query;const options=[{role_id:'a',emoji:'x'},{role_id:'b',emoji:'y'}];db.query=async sql=>({rows:sql.startsWith('SELECT * FROM reaction_role_panels')?[{id:'1',title:PZA_TITLE,guild_id:'g'}]:sql.startsWith('SELECT * FROM reaction_role_options')?options:[]});
 const changes=[],answers=[],held=new Set(['a','unrelated']);const guild={id:'g',roles:{fetch:async()=>{},cache:new Map()},members:{fetch:async()=>({roles:{cache:{has:id=>held.has(id)},add:async id=>changes.push(['add',id]),remove:async id=>changes.push(['remove',id])}})}};for(const id of ['a','b'])guild.roles.cache.set(id,{id,guild,name:'PZA · '+id,editable:true,managed:false,permissions:{bitfield:0n}});
 const make=()=>({guild,guildId:'g',user:{id:'u'},customId:'pza:save:1',values:['b'],isChatInputCommand:()=>false,memberPermissions:{has:()=>false},deferReply:async()=>{},editReply:async p=>answers.push(p),reply:async p=>answers.push(p)});
 try{await handlePza(make());assert.deepEqual(changes,[['remove','a'],['add','b']]);changes.length=0;guild.roles.cache.get('b').permissions.bitfield=8n;await handlePza(make());assert.deepEqual(changes,[]);assert.match(answers.at(-1).content,/safely/);const edit=make();edit.customId='pza:publish:1';await handlePza(edit);assert.match(answers.at(-1).content,/administrators/);const invalid=make();invalid.values=['unrelated'];await handlePza(invalid);assert.match(answers.at(-1).content,/changed/);}finally{db.query=original;}
});
