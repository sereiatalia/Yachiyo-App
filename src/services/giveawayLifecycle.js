import { EmbedBuilder } from 'discord.js';
import { query } from '../database/db.js';
import { getGiveaway, getPreviousGiveawayWinners } from './giveawayService.js';
import { getEligibleGiveawayEntrants } from './giveawayParticipants.js';
import { selectGiveawayWinners } from './giveawayRandom.js';
import { withPanelLock, fetchOwnedPanel } from './panelMessage.js';
import { isGuildPaused } from './botPauseService.js';

export async function manageGiveaway(client,id,action='due',guildId=null) {
  return withPanelLock('giveaway:'+id,async()=>{
    let giveaway=await getGiveaway(id);
    if(!giveaway||!['active','ending','cancelling'].includes(giveaway.status)) { if(action==='due') return; throw new Error('This giveaway is no longer active.'); }
    if(guildId&&giveaway.guild_id!==guildId) throw new Error('This giveaway belongs to another server.');
    if(isGuildPaused(giveaway.guild_id)) { if(action==='due') return; throw new Error('Yachiyo is paused in this server.'); }
    if(action==='due'&&giveaway.status==='active'&&new Date(giveaway.ends_at).getTime()>Date.now()) return;
    const channel=await client.channels.fetch(giveaway.channel_id);
    if(!channel?.isTextBased()) throw new Error('The giveaway channel is unavailable.');
    const message=await fetchOwnedPanel(channel,giveaway.message_id);
    if(!message) throw new Error('The original giveaway panel was deleted. Entries were retained.');
    if(giveaway.status==='active') {
      let winners=[];
      if(action!=='cancel') {
        if(!giveaway.emoji) throw new Error('Choose an entry emoji before ending this giveaway.');
        const [entries,previous]=await Promise.all([getEligibleGiveawayEntrants(client,giveaway),getPreviousGiveawayWinners(giveaway.guild_id,id)]);
        winners=selectGiveawayWinners(entries,giveaway.winner_count,previous);
      }
      // Persist the chosen outcome before editing Discord. Retry uses these exact winners.
      const updated=await query("UPDATE giveaways SET status=$2,winner_user_ids=$3,ended_at=NOW() WHERE id=$1 AND status='active' RETURNING *",[id,action==='cancel'?'cancelling':'ending',winners]);
      giveaway=updated.rows[0]??await getGiveaway(id);
    }
    if(!['ending','cancelling'].includes(giveaway.status)) return;
    const cancelled=giveaway.status==='cancelling';
    if(action==='cancel'&&!cancelled) throw new Error('Winners are already chosen; the giveaway is finishing.');
    const winners=giveaway.winner_user_ids??[];
    try {
      await message.edit({embeds:[new EmbedBuilder().setColor(0xb59cdb).setTitle(cancelled?'GIVEAWAY · CANCELLED':'GIVEAWAY · ENDED').setDescription(giveaway.prize+'\n\n'+(cancelled?'Cancelled by server staff. No winners were drawn. Entry records and reactions were retained.':'Winner(s): '+(winners.length?winners.map(user=>'<@'+user+'>').join(', '):'No eligible participants.')))],components:[],allowedMentions:{parse:[]}});
      await query('UPDATE giveaways SET status=$2 WHERE id=$1 AND status=$3',[id,cancelled?'cancelled':'ended',giveaway.status]);
    } catch(error) { console.error('[GIVEAWAY_PUBLICATION]',error);throw new Error('The outcome was saved, but the panel update is pending. Yachiyo will retry automatically; no entries or reactions were removed.'); }
  });
}
