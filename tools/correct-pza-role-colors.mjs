// One-off correction of the previous rarity palette; does not create any roles.
import {REST,Routes} from 'discord.js';
import {PZA_COLORS} from '../src/services/pzaRoles.js';
const rest=new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);
const oldColors=new Set([0x9ca3af,0x78cd68,0x62a9ff,0xb574ff,0xffca52]);
let changed=0,verified=0;
for(const guild of await rest.get(Routes.userGuilds())){
 const roles=await rest.get(Routes.guildRoles(guild.id)),updates=[];
 for(const role of roles){const name=role.name.replace(/^PZA · /,'');if(role.name!=='PZA · '+name||!Object.hasOwn(PZA_COLORS,name)||role.managed||BigInt(role.permissions)!==0n||!oldColors.has(role.color))continue;
 await rest.patch(Routes.guildRole(guild.id,role.id),{body:{color:PZA_COLORS[name]},reason:'Correct class role to match the game icon'});updates.push([role.id,PZA_COLORS[name]]);changed++;}
 if(updates.length){const fresh=await rest.get(Routes.guildRoles(guild.id));for(const [id,color] of updates){if(fresh.find(r=>r.id===id)?.color!==color)throw new Error('Role color verification failed');verified++;}console.log('Corrected and verified',updates.length,'class roles in',guild.name);}
}
console.log(JSON.stringify({changed,verified}));process.exit(0);
