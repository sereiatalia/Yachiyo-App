import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DATABASE_URL='postgresql://localhost/yachiyo_test';
const {db}=await import('../src/database/db.js');
const {handlePza,pzaPanel,PZA_TITLE,PZA_CLASSES}=await import('../src/services/pzaRoles.js');
test('PZA keeps exact copy and all 17 classes in a single editable panel',()=>{
 const options=PZA_CLASSES.map((name,n)=>({role_id:String(n),emoji:'<:pza_icon:123456789012345678>'}));const guild={roles:{cache:new Map(PZA_CLASSES.map((name,n)=>[String(n),{name:'PZA · '+name}]))}};
 const result=pzaPanel({id:'1',options},guild),embed=result.embeds[0].toJSON();assert.equal(embed.title,PZA_TITLE);assert.equal(embed.footer,undefined);assert.equal(embed.description.split('\n').length,20);assert.ok(embed.description.endsWith('Spirit Hunter'));assert.equal(result.components[0].toJSON().components[0].custom_id,'pza:choose:1');
});
test('role selection preserves unrelated roles, removes deselected classes, rejects privileged roles and non-admin edits',async()=>{
 const original=db.query;const options=[{role_id:'a',emoji:'x'},{role_id:'b',emoji:'y'}];db.query=async sql=>({rows:sql.startsWith('SELECT * FROM reaction_role_panels')?[{id:'1',title:PZA_TITLE,guild_id:'g'}]:sql.startsWith('SELECT * FROM reaction_role_options')?options:[]});
 const changes=[],answers=[],held=new Set(['a','unrelated']);const guild={id:'g',roles:{fetch:async()=>{},cache:new Map()},members:{fetch:async()=>({roles:{cache:{has:id=>held.has(id)},add:async id=>changes.push(['add',id]),remove:async id=>changes.push(['remove',id])}})}};for(const id of ['a','b'])guild.roles.cache.set(id,{id,guild,name:'PZA · '+id,editable:true,managed:false,permissions:{bitfield:0n}});
 const make=()=>({guild,guildId:'g',user:{id:'u'},customId:'pza:save:1',values:['b'],isChatInputCommand:()=>false,memberPermissions:{has:()=>false},deferReply:async()=>{},editReply:async p=>answers.push(p),reply:async p=>answers.push(p)});
 try{await handlePza(make());assert.deepEqual(changes,[['remove','a'],['add','b']]);changes.length=0;guild.roles.cache.get('b').permissions.bitfield=8n;await handlePza(make());assert.deepEqual(changes,[]);assert.match(answers.at(-1).content,/safely/);const edit=make();edit.customId='pza:publish:1';await handlePza(edit);assert.match(answers.at(-1).content,/administrators/);const invalid=make();invalid.values=['unrelated'];await handlePza(invalid);assert.match(answers.at(-1).content,/changed/);}finally{db.query=original;}
});
