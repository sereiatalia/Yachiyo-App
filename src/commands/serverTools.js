import { MAX_PLAYERS, partyForm, readParty } from '../ui/party.js';
import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import { query, db } from '../database/db.js';
import { PZA_CLASSES, PZA_TITLE, pzaEmojiName, ensurePzaEmojis, syncPzaReactions } from '../services/pzaRoles.js';
import { getReactionRolePanels, getReactionRolePanel } from '../services/reactionRoleService.js';
import { getIntroductionStatus } from '../services/introductionService.js';
import { getActiveGiveaways, getGiveawayByMessageId } from '../services/giveawayService.js';
import { withPanelLock } from '../services/panelMessage.js';

export const serverToolCommands=[
  new SlashCommandBuilder().setName('pza').setDescription('Pixel Zombie Arena classes, parties, and safe panel refresh.').setDMPermission(false)
    .addSubcommand(s=>s.setName('classes').setDescription('Browse the server’s editable class guide.'))
    .addSubcommand(s=>s.setName('edit-class').setDescription('Admin: add or edit a class guide entry.')
      .addStringOption(o=>o.setName('name').setDescription('Class name').setRequired(true).setMaxLength(50))
      .addStringOption(o=>o.setName('description').setDescription('Short class description').setRequired(true).setMaxLength(150))
      .addStringOption(o=>o.setName('emoji').setDescription('Optional custom emoji or standard emoji').setMaxLength(100)))
    .addSubcommand(s=>s.setName('party').setDescription('Create a scheduled party and choose allowed classes.'))
    .addSubcommandGroup(g=>g.setName('panel').setDescription('Manage published class panels.').addSubcommand(s=>s.setName('refresh').setDescription('Admin: refresh artwork/text, preserving reactions and roles.'))),
  new SlashCommandBuilder().setName('profile').setDescription('Manage your saved game profiles.').setDMPermission(false)
    .addSubcommand(s=>s.setName('unlink').setDescription('Remove your own saved game profile after confirmation.')
      .addStringOption(o=>o.setName('game').setDescription('Game profile').setRequired(true).addChoices(...['roblox','mlbb','hsr','genshin'].map(value=>({name:value.toUpperCase(),value}))))),
  new SlashCommandBuilder().setName('storage').setDescription('Admin: inspect database storage without deleting records.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
    .addSubcommand(s=>s.setName('status').setDescription('Show database bytes, table sizes, and this server’s record counts.'))
].map(c=>c.toJSON());

let ready;
async function ensureTables() {
  await (ready??=(async()=>{
    await query(`CREATE TABLE IF NOT EXISTS pza_class_guide(guild_id TEXT NOT NULL,name TEXT NOT NULL,description TEXT NOT NULL,emoji TEXT,PRIMARY KEY(guild_id,name))`);
    await query(`CREATE TABLE IF NOT EXISTS pza_parties(id BIGSERIAL PRIMARY KEY,guild_id TEXT NOT NULL,channel_id TEXT NOT NULL,message_id TEXT,host_id TEXT NOT NULL,activity TEXT NOT NULL,capacity INTEGER NOT NULL CHECK(capacity BETWEEN 2 AND ${MAX_PLAYERS}),wanted_classes TEXT,members JSONB NOT NULL,status TEXT NOT NULL DEFAULT 'open',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW()+INTERVAL '24 hours')`);
    await query("ALTER TABLE pza_parties ADD COLUMN IF NOT EXISTS play_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS class_role_ids TEXT[]");
    await query("CREATE INDEX IF NOT EXISTS pza_party_deadline ON pza_parties(expires_at) WHERE status='open'");
    await query('CREATE INDEX IF NOT EXISTS pza_party_guild_host ON pza_parties(guild_id,host_id)');
  })().catch(e=>{ready=null;throw e;}));
}
const embed=(title,body)=>new EmbedBuilder().setColor(0xb59cdb).setTitle(title).setDescription(body);
const controls=(...buttons)=>new ActionRowBuilder().addComponents(buttons);
const button=(id,label,style=ButtonStyle.Secondary)=>new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const confirmations=new Map();
function confirm(i,data) {
  const token=i.id;
  const now=Date.now();
  for(const [key,value] of confirmations) if(value.expires<now) confirmations.delete(key);
  if(confirmations.size>=500) throw new Error('Too many pending confirmations. Please try again shortly.');
  confirmations.set(token,{...data,guildId:i.guildId,userId:i.user.id,expires:now+600_000});
  return controls(button('server_confirm:'+token,'Confirm',ButtonStyle.Danger),button('server_cancel:'+token,'Cancel'));
}
export function changePartyMembers(party,action,userId,classes='No class role selected',roles) {
  const members=[...party.members];
  const exists=members.some(m=>m.id===userId);
  if(action==='join') {
    if(exists) throw new Error('You already joined this party.');
    if(members.length>=Math.min(party.capacity,MAX_PLAYERS)) throw new Error('This party is full.');
    if(party.class_role_ids?.length && !party.class_role_ids.some(id=>roles?.has(id)))
      throw new Error('You need one of these class roles to join: '+party.wanted_classes);
    members.push({id:userId,classes});
  } else if(action==='leave') {
    if(userId===party.host_id) throw new Error('The host can close the party instead of leaving.');
    if(!exists) throw new Error('You have not joined this party.');
    return members.filter(m=>m.id!==userId);
  }
  return members;
}
export function partyView(party) {
  const capacity=Math.min(party.capacity,MAX_PLAYERS);
  const open=party.status==='open' && new Date(party.expires_at).getTime()>Date.now();
  const time=date=>Math.floor(new Date(date).getTime()/1000);
  const schedule=party.play_at ? 'Play: <t:'+time(party.play_at)+':F>\n' : '';
  const body=`Host: <@${party.host_id}>\nActivity: **${party.activity}**\n${schedule}Looking for: ${party.wanted_classes||'Any class'}\nPlayers: **${party.members.length}/${capacity}**\n\n${party.members.map((m,n)=>`${n+1}. <@${m.id}> · ${m.classes}`).join('\n')}\n\n${open?`Recruitment ends <t:${time(party.expires_at)}:f> (<t:${time(party.expires_at)}:R>).`:'Recruitment closed.'}`;
  return {embeds:[embed('PIXEL ZOMBIE ARENA · PARTY',body)],components:[controls(button('pza_party:join:'+party.id,'Join',ButtonStyle.Success).setDisabled(!open||party.members.length>=capacity),button('pza_party:leave:'+party.id,'Leave').setDisabled(!open),button('pza_party:close:'+party.id,'Close party',ButtonStyle.Danger).setDisabled(!open))],allowedMentions:{parse:[]}};
}
function memberClasses(member) { return member.roles.cache.filter(r=>r.name.startsWith('PZA · ')).map(r=>r.name.slice(6)).join(', ').slice(0,100)||'No class role selected'; }

async function handleParty(i) {
  await i.deferReply({ephemeral:true});
  const [,action,id]=i.customId.split(':');
  if(!['join','leave','close'].includes(action)) throw new Error('Unknown party action.');
  const member=await i.guild.members.fetch({user:i.user.id,force:true});
  await withPanelLock('party:'+id,async()=>{
    const connection=await db.connect();
    let party;
    try {
      await connection.query('BEGIN');
      party=(await connection.query('SELECT * FROM pza_parties WHERE id=$1 AND guild_id=$2 FOR UPDATE',[id,i.guildId])).rows[0];
      if(!party||party.message_id!==i.message.id||party.channel_id!==i.channelId) throw new Error('Use the original party panel.');
      if(party.status!=='open'||new Date(party.expires_at).getTime()<=Date.now()) throw new Error('Recruitment is closed. Use `/pza party` for a new group.');
      if(action==='close'&&party.host_id!==i.user.id&&!member.permissions.has(PermissionFlagsBits.ManageGuild)) throw new Error('Only the host or server staff can close this party.');
      party.members=changePartyMembers(party,action,i.user.id,memberClasses(member),member.roles.cache);
      if(action==='close') party.status='closed';
      await connection.query('UPDATE pza_parties SET members=$2::jsonb,status=$3 WHERE id=$1',[id,JSON.stringify(party.members),party.status]);
      await connection.query('COMMIT');
    } catch(e) { await connection.query('ROLLBACK'); throw e; } finally { connection.release(); }
    await i.message.edit(partyView(party));
    await i.editReply(action==='close'?'Party closed.':action==='join'?'You joined the party.':'You left the party.');
  });
}

const PROFILE_TABLES={roblox:'roblox_profiles',mlbb:'mlbb_profiles',hsr:'hsr_profiles',genshin:'genshin_profiles'};
async function cleanupPreview(i) {
  await i.deferReply({ephemeral:true});
  if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator)) throw new Error('Only administrators can review reward roles.');
  const settings=await getIntroductionStatus(i.guildId);
  if(!settings?.reward_role_id) return i.editReply('No introduction reward role is configured.');
  const members=await i.guild.members.fetch();
  const recorded=new Set((await query('SELECT user_id FROM introduction_counts WHERE guild_id=$1 AND count>0',[i.guildId])).rows.map(r=>r.user_id));
  const candidates=[...members.values()].filter(m=>!m.user.bot&&m.roles.cache.has(settings.reward_role_id)&&!recorded.has(m.id));
  const target=i.options.getUser('user');
  if(!target) {
    const file=new AttachmentBuilder(Buffer.from(candidates.map(m=>`${m.id}\t${m.user.username}`).join('\n')||'None'),{name:'unverified-introduction-rewards.txt'});
    return i.editReply({content:`**Preview only**\n${candidates.length} role holders have no current introduction record. This does not prove their reward is invalid.\n\nNo roles or records were changed. Review the attached list, then run this command with a specific user to request removal of only that member’s unverified reward role. Verified members and all saved introduction records are retained.`,files:[file]});
  }
  if(!candidates.some(m=>m.id===target.id)) return i.editReply('This member is not an unverified reward-role holder. Nothing changed.');
  return i.editReply({content:`Remove only <@&${settings.reward_role_id}> from <@${target.id}>? There is no current introduction record for this member. All saved records and other roles will remain.`,components:[confirm(i,{type:'intro',roleId:settings.reward_role_id,targetId:target.id})],allowedMentions:{parse:[]}});
}

async function handleConfirmation(i) {
  const token=i.customId.split(':')[1], data=confirmations.get(token);
  if(!data||data.expires<Date.now()) return i.reply({content:'This confirmation expired. Run the command again. Nothing changed.',ephemeral:true});
  if(data.guildId!==i.guildId||data.userId!==i.user.id) return i.reply({content:'Only the person who opened this confirmation can use it.',ephemeral:true});
  await i.deferUpdate();
  confirmations.delete(token);
  if(i.customId.startsWith('server_cancel:')) return i.editReply({content:'Cancelled. Nothing changed.',components:[]});
  if(data.type==='profile') {
    const result=await query(`DELETE FROM ${PROFILE_TABLES[data.game]} WHERE guild_id=$1 AND discord_user_id=$2 AND updated_at=$3`,[i.guildId,i.user.id,data.updatedAt]);
    return i.editReply({content:result.rowCount?'Your selected saved profile was unlinked. Your roles and other profiles were kept.':'The profile changed since this preview. Nothing was removed; run the command again.',components:[]});
  }
  if(data.type==='intro') {
    const member=await i.guild.members.fetch(i.user.id);
    if(!member.permissions.has(PermissionFlagsBits.Administrator)) throw new Error('Administrator permission is required.');
    const settings=await getIntroductionStatus(i.guildId);
    const verified=(await query('SELECT count FROM introduction_counts WHERE guild_id=$1 AND user_id=$2',[i.guildId,data.targetId])).rows[0];
    if(settings?.reward_role_id!==data.roleId||Number(verified?.count)>0) throw new Error('The settings or introduction record changed. Nothing was removed.');
    const target=await i.guild.members.fetch(data.targetId);
    await target.roles.remove(data.roleId,'Admin confirmed removal of one unverified introduction reward');
    return i.editReply({content:'The selected reward role was removed from that member. All saved records and other roles were preserved.',components:[]});
  }
  if(data.type==='giveaway') {
    if(!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) throw new Error('Manage Server permission is required.');
    await i.client.manageGiveaway(data.id,data.action,i.guildId);
    return i.editReply({content:data.action==='end'?'Giveaway ended and results published.':'Giveaway cancelled. The panel and entry records were retained.',components:[]});
  }
}

async function storageStatus(i) {
  if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator)) throw new Error('Only administrators can inspect storage.');
  await i.deferReply({ephemeral:true});
  const connection=await db.connect();
  try {
    await connection.query('BEGIN READ ONLY');
    await connection.query("SET LOCAL statement_timeout='3s'");
    const size=(await connection.query('SELECT pg_size_pretty(pg_database_size(current_database())) AS size')).rows[0].size;
    const tables=(await connection.query(`SELECT relname,pg_size_pretty(pg_total_relation_size(relid)) AS size FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 10`)).rows;
    const names=(await connection.query("SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='guild_id' ORDER BY table_name")).rows;
    const counts=[];
    for(const {table_name:name} of names) {
      const count=(await connection.query(`SELECT COUNT(*) AS count FROM "${name.replaceAll('"','""')}" WHERE guild_id=$1`,[i.guildId])).rows[0].count;
      counts.push(`${name}\t${count}`);
    }
    await connection.query('COMMIT');
    await i.editReply({embeds:[embed('YACHIYO · STORAGE',`Database disk usage (all servers): **${size}**\n\nLargest tables (all servers):\n${tables.map(t=>`${t.relname}: **${t.size}**`).join('\n')}\n\nAttached: record counts belonging to this server. Disk storage is separate from Northflank/Aiven RAM; this command does not measure hosting memory or delete data.`)],files:[new AttachmentBuilder(Buffer.from('table\tserver_records\n'+counts.join('\n')),{name:'server-storage.tsv'})]});
  } catch(e) { await connection.query('ROLLBACK'); throw e; } finally { connection.release(); }
}

export async function handleServerTools(i) {
  const command=i.isChatInputCommand();
  const owned=command&&(['pza','profile','storage','introduction-reward-cleanup'].includes(i.commandName)||(i.commandName==='giveaway'&&['list','end','cancel'].includes(i.options.getSubcommand()))) || /^(pza_party:|server_confirm:|server_cancel:)/.test(i.customId??'');
  if(!owned) return false;
  try {
    if(!i.guild) throw new Error('Use this in a server.');
    if(/^server_(confirm|cancel):/.test(i.customId??'')) { await handleConfirmation(i); return true; }
    if(i.customId==='pza_party:create' || (i.commandName==='pza' && i.options.getSubcommand()==='party')) {
      await i.showModal(partyForm(i.guild)); return true;
    }
    if(i.customId==='pza_party:submit') {
      const input=readParty(i.fields,i.guild);
      await i.deferReply({ephemeral:true});
      await ensureTables();
      await withPanelLock('party-create:'+i.guildId+':'+i.user.id,async()=>{
        const existing=await query("SELECT id FROM pza_parties WHERE guild_id=$1 AND host_id=$2 AND status='open' AND expires_at>NOW()",[i.guildId,i.user.id]);
        if(existing.rows.length>=3) throw new Error('Close one of your three open parties first.');
        const members=[{id:i.user.id,classes:memberClasses(i.member)}];
        const party=(await query(`INSERT INTO pza_parties(guild_id,channel_id,host_id,activity,capacity,wanted_classes,members,play_at,expires_at,class_role_ids)
          VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10) RETURNING *`,[i.guildId,i.channelId,i.user.id,input.activity,input.slots,input.classes,JSON.stringify(members),input.play,input.until,input.ids])).rows[0];
        const message=await i.channel.send(partyView(party)).catch(async error=>{
          await query("UPDATE pza_parties SET status='closed' WHERE id=$1",[party.id]);
          throw error;
        });
        await query('UPDATE pza_parties SET message_id=$2 WHERE id=$1',[party.id,message.id]);
        await i.editReply('Party posted: '+message.url);
      });
      return true;
    }
    if(i.customId?.startsWith('pza_party:')) { await handleParty(i); return true; }
    if(i.commandName==='introduction-reward-cleanup') { await cleanupPreview(i); return true; }
    if(i.commandName==='storage') { await storageStatus(i); return true; }
    await i.deferReply({ephemeral:true});
    if(i.commandName==='profile') {
      const game=i.options.getString('game'),table=PROFILE_TABLES[game];
      if(!table) throw new Error('Unknown game.');
      const exists=(await query('SELECT to_regclass($1) AS name',[table])).rows[0]?.name;
      const saved=exists?(await query(`SELECT updated_at::text AS updated_at FROM ${table} WHERE guild_id=$1 AND discord_user_id=$2`,[i.guildId,i.user.id])).rows[0]:null;
      if(!saved) { await i.editReply('You have no saved profile for that game in this server.'); return true; }
      await i.editReply({content:`Unlink your saved ${game.toUpperCase()} profile in this server? This does not change the game account or any Discord roles.`,components:[confirm(i,{type:'profile',game,updatedAt:saved.updated_at})]}); return true;
    }
    if(i.commandName==='giveaway') {
      if(!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) throw new Error('Manage Server permission is required.');
      const action=i.options.getSubcommand();
      if(action==='list') {
        const items=await getActiveGiveaways(i.guildId);
        const lines=items.map(g=>`${g.prize} · <#${g.channel_id}> · <t:${Math.floor(new Date(g.ends_at).getTime()/1000)}:R>\nMessage ID: ${g.message_id??'not published'}`);
        await i.editReply({embeds:[embed('ACTIVE GIVEAWAYS',lines.slice(0,15).join('\n\n')||'No active giveaways.')],...(items.length>15?{files:[new AttachmentBuilder(Buffer.from(lines.join('\n\n')),{name:'active-giveaways.txt'})]}:{})}); return true;
      }
      const giveaway=await getGiveawayByMessageId(i.options.getString('message_id'));
      if(!giveaway||giveaway.guild_id!==i.guildId||giveaway.status!=='active') throw new Error('That active giveaway was not found in this server.');
      await i.editReply({content:`${action==='end'?'End now and draw winners for':'Cancel without drawing winners for'} **${giveaway.prize}**? Existing entries and the panel will be kept.`,components:[confirm(i,{type:'giveaway',id:giveaway.id,action})]}); return true;
    }
    await ensureTables();
    const action=i.options.getSubcommand();
    if(action==='refresh') {
      if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator)) throw new Error('Only administrators can refresh class panels.');
      await ensurePzaEmojis(i.client); await i.guild.roles.fetch();
      const panels=(await getReactionRolePanels(i.guildId)).filter(p=>p.title===PZA_TITLE);
      const results=[];
      for(const p of panels) {
        try {
          const channel=await i.guild.channels.fetch(p.channel_id);
          const message=p.message_id?await channel?.messages?.fetch(p.message_id):null;
          if(!message) throw new Error('Original message unavailable; no replacement created.');
          await syncPzaReactions(await getReactionRolePanel(p.id,i.guildId),i.guild,message);
          results.push(`Updated <#${p.channel_id}> · message ${p.message_id}`);
        } catch(e) { results.push(`Panel ${p.id}: ${e.message}`); }
      }
      await i.editReply({content:(results.join('\n')||'No published PZA panels found. Use `/pzarolesetup`.').slice(0,1900),allowedMentions:{parse:[]}}); return true;
    }
    if(action==='edit-class') {
      if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator)) throw new Error('Only administrators can edit the guide.');
      const name=i.options.getString('name').trim(),description=i.options.getString('description').trim(),emoji=i.options.getString('emoji');
      if(!name||!description) throw new Error('Enter a class name and description.');
      if(emoji&&!/^<a?:\w{2,32}:\d{15,25}>$/.test(emoji)&&!/^\p{Extended_Pictographic}[\p{Extended_Pictographic}\uFE0F\u200D]*$/u.test(emoji)) throw new Error('Use one custom emoji or standard emoji.');
      await query(`INSERT INTO pza_class_guide(guild_id,name,description,emoji) VALUES($1,$2,$3,$4) ON CONFLICT(guild_id,name) DO UPDATE SET description=EXCLUDED.description,emoji=COALESCE(EXCLUDED.emoji,pza_class_guide.emoji)`,[i.guildId,name,description,emoji]);
      await i.editReply('Class guide saved. Reaction panels and role mappings were not changed. Use `/pzarolesetup` to add a new selectable role separately.'); return true;
    }
    if(action==='classes') {
      const edits=(await query('SELECT * FROM pza_class_guide WHERE guild_id=$1 ORDER BY name',[i.guildId])).rows;
      const emojis=await ensurePzaEmojis(i.client);
      const classes=[...new Set([...PZA_CLASSES,...edits.map(e=>e.name)])];
      const lines=classes.map(name=>{const custom=edits.find(e=>e.name===name),icon=custom?.emoji??emojis.find(e=>e.name===pzaEmojiName(name))?.toString()??'';return `${icon} **${name}**\n${custom?.description??`Choose the ${name} role if you play or main this class.`}`;});
      const pages=[];for(let n=0;n<lines.length;n+=8) pages.push(embed('PIXEL ZOMBIE ARENA · CLASSES',lines.slice(n,n+8).join('\n\n')));
      const shown=[];let characters=0;
      for(const page of pages) { const length=page.data.title.length+page.data.description.length;if(characters+length>5500||shown.length===3) break;shown.push(page);characters+=length; }
      await i.editReply({embeds:shown,...(shown.length<pages.length?{files:[new AttachmentBuilder(Buffer.from(lines.join('\n\n')),{name:'all-classes.txt'})]}:{}),allowedMentions:{parse:[]}}); return true;
    }
    throw new Error('Unknown server tool.');
  } catch(error) {
    console.error('[SERVER_TOOLS]',error);
    const payload={content:error.message||'Unable to complete this action.',components:[],embeds:[],allowedMentions:{parse:[]}};
    if(i.deferred||i.replied) await i.editReply(payload).catch(console.error);
    else await i.reply({...payload,ephemeral:true}).catch(console.error);
    return true;
  }
}

export function startPartyExpiry(client) {
  let busy=false;
  async function expire() {
    if(busy) return;
    busy=true;
    try {
      await ensureTables();
      const due=await query("SELECT id FROM pza_parties WHERE status='open' AND play_at IS NOT NULL AND expires_at<=NOW() AND message_id IS NOT NULL ORDER BY expires_at LIMIT 30");
      for(const {id} of due.rows) await withPanelLock('party:'+id,async()=>{
        const party=(await query("SELECT * FROM pza_parties WHERE id=$1 AND status='open'",[id])).rows[0];
        if(!party) return;
        const channel=await client.channels.fetch(party.channel_id);
        if(channel.guildId!==party.guild_id) return;
        await channel.messages.edit(party.message_id,partyView(party));
        await query("UPDATE pza_parties SET status='closed' WHERE id=$1",[id]);
      }).catch(async error=>{
        if([10003,10008,50001,50013].includes(error.code)) await query("UPDATE pza_parties SET status='closed' WHERE id=$1",[id]);
        else console.error('[PARTY_CLOSE]',error.message);
      });
    } catch(error) { console.error('[PARTY_EXPIRY]',error.message); }
    finally { busy=false; }
  }
  setInterval(expire,15000).unref();
  void expire();
}
