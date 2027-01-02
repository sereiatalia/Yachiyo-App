import {startInviteTracking} from './services/inviteTracking.js';
import { startServerHealth } from './services/serverHealth.js';
import { sweepChatState, skipOverlap } from './services/maintenance.js';
import { startLauncher } from './ui/party.js';
import { MUNCH_ID, memberId, admitted, find as munchChannel, munchWelcome, row as munchRow, button as munchButton } from './ui/munch.js';
import { reserveLetter, releaseLetter, letterSent, startMunch, handleMunchInteraction, reactMunch, munchActivity } from './services/munch.js';
import { memberWelcome } from './ui/memberWelcome.js';
import { tempVoiceControls, tempVoicePrivacyControls, tempVoicePanel, tempVoiceInfo, privacyDescription, refreshTempVoiceWelcome, scheduleVoicePanel } from './ui/tempVoice.js';
import { manageGiveaway } from './services/giveawayLifecycle.js';
import { handleServerTools, startPartyExpiry } from './commands/serverTools.js';
import { interactionFeature } from './services/interactionFeatures.js';
import { dailyQuestion } from './services/communityPrompts.js';
import { queueAutoReactions, autoReactHealth, forgetAutoReacts } from './services/autoReactService.js';
import { editOrCreatePanel, withPanelLock, fetchOwnedPanel } from './services/panelMessage.js';
import {handlePza,ensurePzaEmojis,PZA_TITLE,syncPzaReactions,safeRole} from './services/pzaRoles.js';
import 'dotenv/config';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client, GatewayIntentBits, Partials, PermissionFlagsBits, REST, Routes, ChannelType, ActivityType, AuditLogEvent, UserSelectMenuBuilder } from 'discord.js';
import { commands, handleCommand, buildHelpView, GUESS_CHARACTERS } from './commands.js';
import { ensureGuild, getFishChannel, getVoiceChannels, getVoiceChannelId } from './services/guildService.js';
import { sendAuditLog } from './services/auditService.js';
import { fishInventory, fishAlmanac, fishCollection } from './services/economyService.js';
import { buildAlmanacView } from './ui/almanac.js';
import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder } from 'discord.js';
import { fishAgain } from './handlers/fishing.js';
import { ROD_TIERS, buyItem, getRod, upgradeRod, evolveRod, getActiveEffects, itemInventory } from './services/fishingProgression.js';
import { createConfession, getConfessionChannel, attachConfessionMessage, getConfession, createConfessionReply } from './services/confessionService.js';
import { getCurseSettings, findMatchedCurseWords, recordCurseWarning, getCurseExemptRoles } from './services/curseService.js';
import { getIntroductionSettings, recordIntroduction, setIntroductionPanelMessage, renderServerEmojis, getIntroductionByMessageId, resetIntroduction } from './services/introductionService.js';
import { getGiveaway, getGiveawayByMessage, getActiveGiveaways, getDueGiveaways, setGiveawayEmoji, addGiveawayEntry, removeGiveawayEntry, getPreviousGiveawayWinners, finishGiveaway } from './services/giveawayService.js';
import { selectGiveawayWinners } from './services/giveawayRandom.js';
import { getEligibleGiveawayEntrants } from './services/giveawayParticipants.js';
import { getRules, saveRulesPanel, updateRule } from './services/rulesService.js';
import { getTicketSettings, setTicketPanel, createTicket, getTicketByChannel, deleteTicket, getTicketAccessRoles } from './services/ticketService.js';
import { joinVoiceChannel, VoiceConnectionStatus, entersState } from '@discordjs/voice';
import { recordBump, getBumpTimer, getBumpPanel, setBumpPanelMessage, saveBumpReminder, markBumpReminderNotified, pendingBumpReminders } from './services/bumpService.js';
import { getServerInfo, saveServerInfoPanel, updateServerInfoField, updateServerInfoBanner, recordProfileMessage, replaceProfileMessageCounts, hasGeneratedServerInfo, stripGeneratedServerInfo } from './services/serverInfoService.js';
import { getShopSettings, listPurchases } from './services/serverShopService.js';
import { getOfflineBrainReply, isTimeQuestion, findCountryTime } from './services/offlineBrainService.js';
import { startVoiceActivity, stopVoiceActivity, reconcileVoiceActivity, addChatXp, eligibleActivityRewards, getActivityLeaderboardSettings } from './services/activityLeaderboardService.js';
import { matchingRewardAnnouncements } from './services/rewardAnnouncementService.js';
import { buildActivityLeaderboardEmbed, activityLeaderboardButtons } from './ui/activityLeaderboard.js';
import { getTruthOrDareSettings, saveTruthOrDarePanel, randomTruthOrDare, SAFE_TRUTHS, SAFE_DARES } from './services/truthOrDareService.js';
import { getAutoReacts } from './services/autoReactService.js';
import { listTempVoiceChannels, getTempVoiceSettings, saveTempVoicePanel, createTempVoiceChannel, getTempVoiceChannel, getTempVoiceForOwner, getTempVoicePreference, saveTempVoicePreference, addTempVoiceGuest, removeTempVoiceGuest, listTempVoiceGuests, deleteTempVoiceChannel } from './services/tempVoiceService.js';
import { getSpamSettings, recordSpamWarning, resetSpamWarnings } from './services/spamService.js';
import { isGuildPaused, loadPausedGuilds } from './services/botPauseService.js';
import { isFeatureEnabled, guildFeatures, loadGuildFeatures } from './services/guildFeatureService.js';
import { RETIRED_PANELS, getRetiredPanel } from './services/retiredPanelsService.js';
import { getRobloxProfile, resolveRobloxUser } from './services/robloxService.js';
import { getMlbbProfile } from './services/mlbbService.js';
import { getHsrProfile, fetchHsrProfile } from './services/hsrService.js';
import { buildHsrProfileEmbed } from './ui/hsrProfile.js';
import { getGenshinProfile, fetchGenshinProfile } from './services/genshinService.js';
import { buildGenshinProfileEmbed } from './ui/genshinProfile.js';
import { getActiveQuiz, joinQuiz, getPlayers, finishQuiz, nextQuestion, startRound, activateQuiz, answerQuiz, getCurrentRound } from './services/quizService.js';
import { getReactionRolePanels, getReactionRolePanel, createReactionRolePanel, addReactionRoleOption, removeReactionRoleOption, setReactionRolePanelMessage, getReactionRoleByMessage, deleteReactionRolePanel } from './services/reactionRoleService.js';
import { buildRobloxProfileEmbed } from './ui/robloxProfile.js';
import { db, query } from './database/db.js';
import { startFirebaseBackups } from './services/firebaseBackupService.js';
import { backupGuildToFirebase, listGuildBackups, getGuildBackup } from './services/firebaseBackupService.js';
import { exportGuildData, importGuildData, validateGuildBackup } from './services/guildBackupService.js';

if (!process.env.DISCORD_TOKEN) throw new Error('DISCORD_TOKEN is required');

const websiteRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'website');
const websiteTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const websiteServer = createServer(async (request, response) => {
  const route = request.url?.split('?')[0] ?? '/';
  if (route === '/api/auth/discord/token' && request.method === 'OPTIONS') return sendJson(response, 204, null);
  if (route === '/api/auth/discord/token' && request.method === 'POST') {
    try {
      if (!process.env.DISCORD_CLIENT_SECRET) return sendJson(response, 503, { error: 'Discord OAuth is not configured on the bot service.' });
      const body = await readJsonBody(request);
      const params = new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: body.grant_type === 'refresh_token' ? 'refresh_token' : 'authorization_code',
        redirect_uri: process.env.DISCORD_REDIRECT_URI || 'https://sereiatalia.github.io/Yachiyo-Website/',
        ...(body.grant_type === 'refresh_token' ? { refresh_token: body.refresh_token } : { code: body.code })
      });
      const discordResponse = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: params });
      const payload = await discordResponse.json();
      if (!discordResponse.ok) return sendJson(response, 401, { error: payload.error_description || 'Discord login could not be completed.' });
      return sendJson(response, 200, payload);
    } catch (error) { console.error('[DISCORD_OAUTH]', error); return sendJson(response, 500, { error: 'Discord login could not be completed.' }); }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/server-info')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      const auth = await authorizeDashboardRequest(request, guildId);
      if (request.method === 'GET') return sendJson(response, 200, await getServerInfo(guildId));
      if (request.method !== 'PUT') return sendJson(response, 405, { error: 'Method not allowed.' });
      const body = await readJsonBody(request);
      const allowed = ['title', 'description', 'extra_info', 'banner_url'];
      for (const field of allowed) {
        if (Object.prototype.hasOwnProperty.call(body, field)) {
          if (field === 'banner_url') await updateServerInfoBanner(guildId, body[field] || null);
          else await updateServerInfoField(guildId, field, String(body[field] ?? '').trim());
        }
      }
      client.emit('serverInfoPanelRefresh', guildId);
      return sendJson(response, 200, await getServerInfo(guildId));
    } catch (error) {
      console.error('[DASHBOARD_SERVER_INFO]', error);
      return sendJson(response, error.statusCode || 500, { error: error.message || 'Dashboard request failed.' });
    }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/export')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' });
      return sendJson(response, 200, await exportGuildData(guildId));
    } catch (error) {
      console.error('[DASHBOARD_EXPORT]', error);
      return sendJson(response, error.statusCode || 500, { error: error.message || 'Export failed.' });
    }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/overview')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' });
      const backup = await exportGuildData(guildId);
      return sendJson(response, 200, { guildId, exportedAt: backup.exportedAt, tables: backup.tables });
    } catch (error) {
      console.error('[DASHBOARD_OVERVIEW]', error);
      return sendJson(response, error.statusCode || 500, { error: error.message || 'Could not load server data.' });
    }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/import')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'POST') return sendJson(response, 405, { error: 'Method not allowed.' });
      const backup = await readJsonBody(request);
      const validation = await validateGuildBackup(guildId, backup);
      if (!validation.valid) return sendJson(response, 400, { error: validation.errors.join(' '), validation });
      const safetyBackup = await backupGuildToFirebase(guildId);
      if (safetyBackup.skipped) return sendJson(response, 503, { error: safetyBackup.reason || 'Could not save a recovery copy before restoring.' });
      const imported = await importGuildData(guildId, backup.tables);
      let voiceReconnected = false;
      const savedVoiceChannelId = (await query('SELECT voice_channel_id FROM guild_settings WHERE guild_id=$1', [guildId])).rows[0]?.voice_channel_id;
      if (savedVoiceChannelId) {
        try {
          await ensureSavedVoiceConnection(guildId);
          voiceReconnected = true;
        } catch (error) {
          console.warn(`[DASHBOARD_IMPORT_VOICE] Could not reconnect in ${guildId} to ${savedVoiceChannelId}:`, error.message);
        }
      }
      return sendJson(response, 200, { ok: true, imported, safetyBackupAt: safetyBackup.exportedAt, voiceReconnected });
    } catch (error) {
      console.error('[DASHBOARD_IMPORT]', error);
      return sendJson(response, error.statusCode || 500, { error: error.message || 'Import failed.' });
    }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/auto-redeploy')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'POST') return sendJson(response, 405, { error: 'Method not allowed.' });
      const latest = (await listGuildBackups(guildId, 1))[0];
      if (!latest) return sendJson(response, 404, { error: 'No Firebase backup exists for this server yet.' });
      const storedBackup = await getGuildBackup(guildId, latest.id);
      if (!storedBackup) return sendJson(response, 404, { error: 'The latest Firebase backup could not be found.' });
      const backup = { ...storedBackup, schemaVersion: storedBackup.schemaVersion ?? 1 };
      const validation = await validateGuildBackup(guildId, backup);
      if (!validation.valid) return sendJson(response, 400, { error: validation.errors.join(' '), validation });
      const safetyBackup = await backupGuildToFirebase(guildId);
      if (safetyBackup.skipped) return sendJson(response, 503, { error: safetyBackup.reason || 'Could not save a recovery copy before restoring.' });
      const imported = await importGuildData(guildId, backup.tables);
      let voiceReconnected = false;
      const savedVoiceChannelId = (await query('SELECT voice_channel_id FROM guild_settings WHERE guild_id=$1', [guildId])).rows[0]?.voice_channel_id;
      if (savedVoiceChannelId) {
        try { await ensureSavedVoiceConnection(guildId); voiceReconnected = true; }
        catch (error) { console.warn(`[AUTO_REDEPLOY_VOICE] ${guildId}:`, error.message); }
      }
      return sendJson(response, 200, { ok: true, guildId, sourceExportedAt: backup.exportedAt, safetyBackupAt: safetyBackup.exportedAt, imported, voiceReconnected });
    } catch (error) {
      console.error('[AUTO_REDEPLOY]', guildId, error);
      return sendJson(response, error.statusCode || 500, { error: error.message || 'Auto redeploy failed.' });
    }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/validate-import')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'POST') return sendJson(response, 405, { error: 'Method not allowed.' });
      return sendJson(response, 200, await validateGuildBackup(guildId, await readJsonBody(request)));
    } catch (error) {
      console.error('[DASHBOARD_VALIDATE_IMPORT]', error);
      return sendJson(response, error.statusCode || 500, { valid: false, error: error.message || 'Validation failed.' });
    }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/dashboard')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' });
      const guild = client.guilds.cache.get(guildId);
      const me = guild.members.me ?? await guild.members.fetch(client.user.id).catch(() => null);
      const required = ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'ManageChannels', 'ManageRoles', 'ModerateMembers', 'AddReactions'];
      const permissions = me ? required.filter(permission => me.permissions.has(PermissionFlagsBits[permission])) : [];
      return sendJson(response, 200, {
        status: client.ws.status === 0 ? 'online' : 'degraded',
        server: { id: guild.id, name: guild.name, icon: guild.iconURL({ extension: 'png', size: 128 }), memberCount: guild.memberCount },
        channels: { total: guild.channels.cache.size, text: guild.channels.cache.filter(channel => channel.isTextBased()).size, voice: guild.channels.cache.filter(channel => channel.isVoiceBased()).size },
        roles: { total: guild.roles.cache.size, manageable: guild.roles.cache.filter(role => role.editable).size },
        yachiyo: { id: client.user.id, permissions, missingPermissions: required.filter(permission => !permissions.includes(permission)) },
      });
    } catch (error) {
      console.error('[DASHBOARD_SERVER]', error);
      return sendJson(response, error.statusCode || 500, { error: error.message || 'Could not load server dashboard.' });
    }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/checklist')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' });
      const settings = {};
      for (const table of ['server_info_settings','rules_settings','ticket_settings','introduction_settings','curse_settings','spam_settings','truth_or_dare_settings','auto_react_settings','temp_voice_settings']) settings[table] = (await query(`SELECT * FROM "${table}" WHERE guild_id=$1 LIMIT 1`, [guildId])).rows[0] ?? null;
      const latestBackup = (await listGuildBackups(guildId, 1))[0] ?? null;
      const guild = client.guilds.cache.get(guildId), me = guild.members.me;
      const required = ['ViewChannel','SendMessages','ReadMessageHistory','ManageChannels','ManageRoles','ModerateMembers','AddReactions'];
      const missingPermissions = required.filter(permission => !me?.permissions.has(PermissionFlagsBits[permission]));
      return sendJson(response, 200, { checks: { yachiyoOnline: client.ws.status === 0, permissions: missingPermissions.length === 0, serverInfo: Boolean(settings.server_info_settings), rules: Boolean(settings.rules_settings), tickets: Boolean(settings.ticket_settings), introduction: Boolean(settings.introduction_settings), moderation: Boolean(settings.curse_settings || settings.spam_settings), backup: Boolean(latestBackup) }, missingPermissions, latestBackup, features: guildFeatures(guildId), paused: isGuildPaused(guildId), settings });
    } catch (error) { console.error('[DASHBOARD_CHECKLIST]', error); return sendJson(response, error.statusCode || 500, { error: error.message || 'Could not load checklist.' }); }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/commands')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' });
      return sendJson(response, 200, { commands: registeredCommands.map(command => typeof command?.toJSON === 'function' ? command.toJSON() : command) });
    } catch (error) { console.error('[DASHBOARD_COMMANDS]', error); return sendJson(response, error.statusCode || 500, { error: error.message || 'Could not load commands.' }); }
  }
  if (route.startsWith('/api/guilds/') && route.endsWith('/audit-logs')) {
    const guildId = route.split('/')[3];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' });
      const url = new URL(request.url, 'http://localhost');
      const search = (url.searchParams.get('search') || '').trim();
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 100), 1), 250);
      const result = search
        ? await query(`SELECT id,guild_id,event_type,actor_user_id,target_id,data,created_at FROM audit_logs WHERE guild_id=$1 AND (event_type ILIKE $2 OR actor_user_id ILIKE $2 OR target_id ILIKE $2 OR data::text ILIKE $2) ORDER BY created_at DESC LIMIT $3`, [guildId, `%${search}%`, limit])
        : await query(`SELECT id,guild_id,event_type,actor_user_id,target_id,data,created_at FROM audit_logs WHERE guild_id=$1 ORDER BY created_at DESC LIMIT $2`, [guildId, limit]);
      return sendJson(response, 200, { logs: result.rows });
    } catch (error) { console.error('[DASHBOARD_AUDIT_LOGS]', error); return sendJson(response, error.statusCode || 500, { error: error.message || 'Could not load audit logs.' }); }
  }
  if (route.match(/^\/api\/guilds\/[^/]+\/backups(?:\/[^/]+)?$/)) {
    const parts = route.split('/');
    const guildId = parts[3];
    const snapshotId = parts[5];
    if (request.method === 'OPTIONS') return sendJson(response, 204, null);
    try {
      await authorizeDashboardRequest(request, guildId);
      if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' });
      if (!snapshotId) return sendJson(response, 200, { backups: await listGuildBackups(guildId) });
      const backup = await getGuildBackup(guildId, snapshotId);
      return backup ? sendJson(response, 200, backup) : sendJson(response, 404, { error: 'Backup not found.' });
    } catch (error) {
      console.error('[DASHBOARD_BACKUPS]', error);
      return sendJson(response, error.statusCode || 500, { error: error.message || 'Could not load backups.' });
    }
  }
  if (route === '/api/bot/guilds') {
    response.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': 'no-store',
    });
    return response.end(JSON.stringify({
      guilds: [...client.guilds.cache.values()].map(guild => ({ id: guild.id, name: guild.name })),
    }));
  }
  const file = route === '/' ? 'index.html' : route === '/terms' ? 'terms.html' : route === '/privacy' ? 'privacy.html' : route.slice(1);
  if (!['index.html', 'terms.html', 'privacy.html', 'styles.css'].includes(file)) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    return response.end('Not found');
  }
  try {
    const content = await readFile(join(websiteRoot, file));
    response.writeHead(200, { 'content-type': websiteTypes[extname(file)] ?? 'text/plain; charset=utf-8' });
    response.end(content);
  } catch {
    response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Website unavailable');
  }
});
const websitePort = Number(process.env.PORT || 3000);
websiteServer.listen(websitePort, '0.0.0.0', () => console.log(`[WEB] Yachiyo website is online on port ${websitePort}`));

const filteredMessageIds = new Set();
const introductionPanelTimers = new Map();
const ticketPanelTimers = new Map();
const ticketPanelMessages = new Map();
const voiceConnections = new Map();
const CARL_BOT_ID = '235148962103951360';
const pendingBumps = new Map();
const bumpReminderTimers = new Map();
const profileRecounts = new Set();
const pendingTimeQuestions = new Map();
const tempVoiceDeleteTimers = new Map();
const spamMessageWindows = new Map();
const spamBurstWarnings = new Map();
setInterval(() => sweepChatState(spamMessageWindows, spamBurstWarnings, pendingTimeQuestions), 60_000).unref();

function sendJson(response, status, body) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': 'https://sereiatalia.github.io',
    'access-control-allow-headers': 'Authorization, Content-Type',
    'access-control-allow-methods': 'GET, PUT, POST, OPTIONS',
    'cache-control': 'no-store',
  });
  response.end(body === null ? '' : JSON.stringify(body));
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let raw = '';
    request.setEncoding('utf8');
    // Backups can contain message history and attachments metadata. Keep a generous
    // limit while still rejecting unexpectedly massive requests.
    request.on('data', chunk => { raw += chunk; if (raw.length > 15_000_000) reject(new Error('Request body is too large.')); });
    request.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON body.')); } });
    request.on('error', reject);
  });
}

async function authorizeDashboardRequest(request, guildId) {
  const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) { const error = new Error('Discord authorization is required.'); error.statusCode = 401; throw error; }
  const discordResponse = await fetch('https://discord.com/api/users/@me/guilds', { headers: { authorization: `Bearer ${token}` } });
  if (!discordResponse.ok) { const error = new Error('Discord authorization expired. Please log in again.'); error.statusCode = 401; throw error; }
  const guilds = await discordResponse.json();
  const guild = guilds.find(item => item.id === guildId);
  const permissions = BigInt(guild?.permissions ?? 0);
  if (!guild || (permissions & 0x8n) !== 0x8n && (permissions & 0x20n) !== 0x20n && !guild.owner) {
    const error = new Error('You do not have permission to manage this server.'); error.statusCode = 403; throw error;
  }
  if (!client.guilds.cache.has(guildId)) { const error = new Error('Yachiyo is not installed in this server.'); error.statusCode = 404; throw error; }
  return guild;
}

function reactionRoleManager(panel = null) {
  const rows = [];
  if (panel) rows.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('rr_add:' + panel.id).setLabel('Add role').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('rr_publish:' + panel.id).setLabel('Publish panel').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('rr_delete:' + panel.id).setLabel('Delete panel').setStyle(ButtonStyle.Danger)
  ));
  else rows.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('rr_create').setLabel('Create Panel').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('rr_edit_choose').setLabel('Edit Panel').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('rr_list').setLabel('List Panels').setStyle(ButtonStyle.Secondary)
  ));
  const body = panel
    ? `**Channel:** <#${panel.channel_id}>\n**Title:** ${panel.title}\n**Options:** ${panel.options.length}\n\n${panel.options.length ? panel.options.map(option => `${option.emoji} <@&${option.role_id}>`).join('\n') : '*No roles added yet.*'}\n\nUse **Add role** to choose a role and emoji. Publishing edits the same message and preserves existing reactions.`
    : 'Create and edit reaction-role panels in one place. Each role gets its own emoji button. You can create as many panels as your server needs.';
  return { embeds: [new EmbedBuilder().setColor(0xf3a6c7).setTitle('୨୧ Reaction Role Manager').setDescription(body)], components: rows };
}

function parseRoleId(value) { const match = String(value ?? '').match(/^(?:<@&)?(\d{15,25})>?$/); return match?.[1] ?? null; }
const reactionRoleWizards = new Set();
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
async function wizardAnswer(interaction, prompt) {
  const promptMessage = await interaction.channel.send('୨୧ '+prompt+'\n*Reply in this channel within 10 minutes, or type `cancel`.*');
  const collected = await interaction.channel.awaitMessages({filter: message => message.author.id === interaction.user.id, max: 1, time: 600_000, errors: ['time']}).catch(() => null);
  if (!collected?.size) throw new Error('The setup timed out after 10 minutes. Run `/reaction-role setup` again.');
  const message = collected.first();
  if (message.content.trim().toLowerCase() === 'cancel') throw new Error('Reaction-role setup cancelled.');
  await promptMessage.delete().catch(() => null);
  return message.content.trim();
}
async function runReactionRoleWizard(interaction) {
  const key = interaction.guildId+':'+interaction.user.id;
  if (reactionRoleWizards.has(key)) return interaction.reply({content:'You already have a reaction-role setup in progress.',ephemeral:true});
  reactionRoleWizards.add(key);
  try {
    await interaction.reply({content:'୨୧ **Reaction-role setup started.** I’ll guide you through the panel step by step in this channel.',ephemeral:true});
    const name = await wizardAnswer(interaction, 'What should we call this panel?');
    await interaction.channel.send({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('Reaction-role preview').setDescription('*Title and description will appear here as you build the panel.*')]});
    await interaction.channel.send('⏳ Loading the panel name…'); await wait(700);
    const title = await wizardAnswer(interaction, 'Type the title design you want displayed in the panel.');
    await interaction.channel.send({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle(title).setDescription('*Waiting for the panel description…*')]});
    await interaction.channel.send('⏳ Loading the title…'); await wait(700);
    const description = await wizardAnswer(interaction, 'Type the panel description or instructions. Mention every role that should appear, for example `<@&123456789012345678>`.');
    await interaction.channel.send({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle(title).setDescription(description)]});
    await interaction.channel.send('⏳ Loading the title and description…'); await wait(700);
    let channel = null;
    while (!channel) {
      const channelText = await wizardAnswer(interaction, 'Which channel should receive the finished panel? Send a channel mention or channel ID.');
      const channelId = channelText.match(/\d{15,25}/)?.[0];
      channel = channelId ? await interaction.guild.channels.fetch(channelId).catch(() => null) : null;
      if (!channel?.isTextBased()) {
        channel = null;
        await interaction.channel.send('⚠️ I could not find that text channel. No progress was lost—please send the correct channel mention or ID.');
      }
    }
    const roleIds = [...description.matchAll(/<@&(\d{15,25})>/g)].map(match => match[1]);
    const uniqueRoleIds = [...new Set(roleIds)];
    if (!uniqueRoleIds.length) throw new Error('Mention at least one role in the description before continuing.');
    if (uniqueRoleIds.length > 25) throw new Error('Discord allows 25 reactions per panel. Create another panel for more roles.');
    const botMember = interaction.guild.members.me ?? await interaction.guild.members.fetch(client.user.id).catch(() => null);
    if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) throw new Error('Yachiyo needs the **Manage Roles** permission to assign reaction roles.');
    const channelPermissions = channel.permissionsFor(botMember);
    const requiredChannelPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ReadMessageHistory];
    if (!channelPermissions?.has(requiredChannelPermissions)) throw new Error('In the selected panel channel, Yachiyo needs **View Channel**, **Send Messages**, **Embed Links**, **Add Reactions**, and **Read Message History**.');
    if (!interaction.channel.permissionsFor(botMember)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ReadMessageHistory])) throw new Error('In the setup channel, Yachiyo needs **View Channel**, **Send Messages**, **Add Reactions**, and **Read Message History** to collect emoji choices.');
    const preview = await interaction.channel.send({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle(title).setDescription(description)]});
    await interaction.channel.send('୨୧ React to the preview panel with the emoji for each role. I will ask one by one, and confirm every match.');
    const roles=[];
    for (const roleId of uniqueRoleIds) {
      let role = await interaction.guild.roles.fetch(roleId).catch(() => null);
      if (!role) { await interaction.channel.send('⚠️ I could not find one of the mentioned roles. Please continue by checking the role mention in your description and run the setup again if needed.'); throw new Error('A mentioned role could not be found.'); }
      if (!role.editable) throw new Error('Yachiyo cannot assign **'+role.name+'**. Give Yachiyo Manage Roles and move its bot role above that role.');
      await interaction.channel.send('What reaction emoji should be used for **'+role.name+'**? React to the preview panel above now. Server emojis are supported. You have 10 minutes.');
      const collected = await preview.awaitReactions({filter: (reaction,user) => user.id === interaction.user.id, max: 1, time: 600_000, errors: ['time']}).catch(() => null);
      if (!collected?.size) throw new Error('No reaction was received for '+role.name+' within 10 minutes.');
      const reaction = collected.first();
      const emoji = reaction.emoji.toString();
      roles.push({role,emoji});
      await interaction.channel.send('✅ '+emoji+' is assigned to **'+role.name+'**.');
      await preview.reactions.removeAll().catch(() => null);
    }
    await interaction.channel.send('⏳ Finishing **'+name+'** and publishing the panel…'); await wait(700);
    const panel = await createReactionRolePanel(interaction.guildId, channel.id, title, description);
    for (const item of roles) await addReactionRoleOption(panel.id, item.role.id, item.emoji);
    const complete = await getReactionRolePanel(panel.id, interaction.guildId);
    const rows=[];
    for (let index=0; index<complete.options.length; index+=5) rows.push(new ActionRowBuilder().addComponents(complete.options.slice(index,index+5).map(option=>new ButtonBuilder().setCustomId('rr_role:'+complete.id+':'+option.role_id).setLabel((interaction.guild.roles.cache.get(option.role_id)?.name ?? 'Role').slice(0,80)).setEmoji(option.emoji).setStyle(ButtonStyle.Secondary))));
    const message = await channel.send({embeds:[new EmbedBuilder().setColor(complete.color).setTitle(complete.title).setDescription(complete.description).setFooter({text:'React to receive or remove a role.'})]});
    await setReactionRolePanelMessage(complete.id,message.id);
    for (const option of complete.options) {
      try { await message.react(option.emoji); }
      catch (error) {
        await message.delete().catch(() => null);
        await deleteReactionRolePanel(complete.id, interaction.guildId).catch(() => null);
        throw new Error('Discord would not add '+option.emoji+' to the role panel. Check Yachiyo’s Add Reactions permission and confirm the server emoji is available to Yachiyo. The unfinished panel was removed.');
      }
    }
 await interaction.channel.send('✅ The panel has been published in '+channel+'.');
  } catch (error) {
    await interaction.channel.send('⚠️ '+error.message).catch(() => null);
  } finally { reactionRoleWizards.delete(key); }
}


async function checkRapidSpam(message) {
  const settings = await getSpamSettings(message.guild.id).catch(() => ({enabled:false}));
  if (!settings.enabled) return false;
  const key = `${message.guild.id}:${message.author.id}`, now = Date.now();
  const messages = (spamMessageWindows.get(key) ?? []).filter(timestamp => now - timestamp < 1_000);
  messages.push(now); spamMessageWindows.set(key, messages);
  if (messages.length < 5 || now - (spamBurstWarnings.get(key) ?? 0) < 1_000) return false;
  spamBurstWarnings.set(key, now); spamMessageWindows.set(key, []);
  const warnings = await recordSpamWarning(message.guild.id, message.author.id);
  let timedOut = false;
  if (warnings >= 3 && message.member?.moderatable) {
    timedOut = await message.member.timeout(10 * 60_000, 'Automatic spam protection: 3 rapid-message warnings').then(() => true).catch(() => false);
    if (timedOut) await resetSpamWarnings(message.guild.id, message.author.id);
  }
  const warningMessage = await message.channel.send({
    content:'<@'+message.author.id+'>', allowedMentions:{users:[message.author.id]},
    embeds:[new EmbedBuilder().setColor(0xff6b9d).setTitle('⚠️ Rapid-message warning').setDescription('You sent **5 messages within 1 second**.\n\n**Warning '+Math.min(warnings,3)+'/3**'+(timedOut?'\n\nYou reached 3 warnings and have been timed out for **10 minutes**.':warnings>=3?'\n\nYachiyo could not apply the timeout. Check the bot role and **Moderate Members** permission.':'\n\nThree warnings result in a **10-minute timeout**.')).setFooter({text:'Yachiyo • server-wide spam protection'})]
  }).catch(() => null);
  if (warningMessage) setTimeout(() => warningMessage.delete().catch(() => null), 10_000);
  await sendAuditLog(client,message.guild,{eventType:'moderation.spam_warning',actorId:message.author.id,targetId:message.channelId,data:{channelName:message.channel?.name ?? 'unknown-channel',warningCount:warnings,timedOut,summary:message.author.tag+' sent 5 messages within one second.'}}).catch(console.error);
  return true;
}

function tempVoiceGuestControls() {
  return [
    new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('temp_vc_guest_add').setPlaceholder('Choose a member to allow').setMinValues(1).setMaxValues(1)),
    new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('temp_vc_guest_remove').setPlaceholder('Choose a guest to remove').setMinValues(1).setMaxValues(1))
  ];
}
async function findOwnedTempVoice(interaction) {
  const room = await getTempVoiceChannel(interaction.channelId);
  if (room && room.owner_id !== interaction.user.id) return null;
  const record = await getTempVoiceForOwner(interaction.guildId, interaction.user.id);
  const channel = record ? await interaction.guild.channels.fetch(record.channel_id).catch(() => null) : null;
  if (!channel?.isVoiceBased()) { if (record) await deleteTempVoiceChannel(record.channel_id); return null; }
  return channel;
}
async function createTempVoiceForMember(guild, member, settings) {
  const trigger = await guild.channels.fetch(settings.panel_channel_id).catch(() => null);
  if (!trigger?.isVoiceBased()) throw new Error('Join to Create voice channel is unavailable.');
  const parent = settings.category_id ? await guild.channels.fetch(settings.category_id).catch(() => null) : trigger.parent;
  const savedName = await getTempVoicePreference(guild.id,member.id).catch(()=>null);
  const name = (savedName || (guild.id===MUNCH_ID?'ᙏ̤̫・'+member.displayName:`${member.displayName}'s VC`)).replace(/[\\/:*?"<>|]/g, '').slice(0, 90) || 'Temporary VC';
  const channel = await guild.channels.create({name,type:ChannelType.GuildVoice,parent:parent?.type===ChannelType.GuildCategory ? parent.id : undefined,reason:'Temporary VC created by '+member.user.tag});
  if (!settings.category_id) await channel.setPosition((trigger.rawPosition ?? trigger.position ?? 0) + 1).catch(console.error);
  await createTempVoiceChannel(guild.id,channel.id,member.id);
  if (typeof channel.send === 'function') {
    await channel.send({
      content:'<@'+member.id+'>',
      allowedMentions:{users:[member.id]},
      ...tempVoicePanel(channel.id,channel,member.id)
    }).catch(error => console.error('[TEMP_VC_WELCOME]', error));
  }
  await member.voice.setChannel(channel, 'Moving member into their temporary VC');
  return channel;
}
function scheduleTempVoiceDeletion(channel) {
  if (!channel || channel.members.size) return;
  clearTimeout(tempVoiceDeleteTimers.get(channel.id));
  tempVoiceDeleteTimers.set(channel.id, setTimeout(async () => {
    tempVoiceDeleteTimers.delete(channel.id);
    const fresh = await channel.guild.channels.fetch(channel.id).catch(() => null);
    if (!fresh?.isVoiceBased() || fresh.members.size) return;
    try {
      await fresh.delete('Temporary voice channel was empty for 10 seconds');
      await deleteTempVoiceChannel(fresh.id);
    } catch(error) { console.error('[TEMP_VC_DELETE]',error.message); }
  }, 10_000));
}

function scheduleBumpReminder(guildId, userId, remindAt) {
  const key=guildId+':'+userId; clearTimeout(bumpReminderTimers.get(key));
  const delay=Math.max(0,new Date(remindAt).getTime()-Date.now());
  bumpReminderTimers.set(key,setTimeout(async()=>{ bumpReminderTimers.delete(key); if(isGuildPaused(guildId)) return; const user=await client.users.fetch(userId).catch(()=>null); if(user) await user.send('₊˚⊹ᰔ Your Carl-bot bump cooldown is over. You can use `/bump` again now!').catch(()=>null); await markBumpReminderNotified(guildId,userId).catch(console.error); },delay));
}

async function keepVoiceConnection(guildId, channelId) {
  const guild=client.guilds.cache.get(guildId); const channel=await client.channels.fetch(channelId).catch(()=>null);
  if(!guild || !channel?.isVoiceBased()) throw new Error('Voice channel unavailable.');
  const old=voiceConnections.get(guildId);
  if (old && old.state.status !== VoiceConnectionStatus.Destroyed) old.destroy();
  const connection=joinVoiceChannel({channelId:channel.id,guildId:guild.id,adapterCreator:guild.voiceAdapterCreator,selfDeaf:false,selfMute:true});
  voiceConnections.set(guildId,connection);
  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try { await entersState(connection, VoiceConnectionStatus.Ready, 5_000); }
    catch { if (voiceConnections.get(guildId)===connection) { if (connection.state.status !== VoiceConnectionStatus.Destroyed) connection.destroy(); setTimeout(()=>ensureSavedVoiceConnection(guildId).catch(error=>console.error('[VOICE_RECONNECT]',error)),2_000); } }
  });
  connection.on('error', error => console.error('[VOICE]', error));
  await entersState(connection,VoiceConnectionStatus.Ready,15_000);
}
const voiceReconnectTasks = new Map();
async function ensureSavedVoiceConnection(guildId) {
  if (voiceReconnectTasks.has(guildId)) return voiceReconnectTasks.get(guildId);
  const task = (async () => {
    const channelId = await getVoiceChannelId(guildId);
    if (!channelId) return;
    const guild = client.guilds.cache.get(guildId);
    if (!guild) return;
    const connection = voiceConnections.get(guildId);
    const sameTarget = connection?.joinConfig.channelId === channelId;
    if (sameTarget && [VoiceConnectionStatus.Signalling,VoiceConnectionStatus.Connecting].includes(connection.state.status)) {
      await entersState(connection,VoiceConnectionStatus.Ready,15_000);
      return;
    }
    if (sameTarget && connection.state.status === VoiceConnectionStatus.Ready) {
      try {
        // The gateway member cache can lag behind a healthy voice connection. Check
        // Discord's current voice state before replacing it, and detect silent kicks.
        const voiceState = await guild.voiceStates.fetch('@me', { force: true });
        if (voiceState.channelId === channelId) return;
        console.warn(`[VOICE_RESTORE] ${guildId}: voice moved away from the saved channel; rejoining.`);
      } catch (error) {
        if (error.status !== 404) {
          console.warn(`[VOICE_RESTORE] ${guildId}: could not verify voice state; keeping the current connection:`, error.message);
          return;
        }
        console.warn(`[VOICE_RESTORE] ${guildId}: bot is no longer in voice; rejoining.`);
      }
    }
    await keepVoiceConnection(guildId,channelId);
  })();
  voiceReconnectTasks.set(guildId,task);
  try { await task; } finally { voiceReconnectTasks.delete(guildId); }
}
const guessSessions = new Map();
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildInvites, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildModeration, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildMessageReactions, GatewayIntentBits.GuildVoiceStates],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

async function announceActivityReward(guild, member, role, conditionKey) {
  const announcements=await matchingRewardAnnouncements(guild.id,conditionKey,role.id);
  for(const announcement of announcements) {
    const channel=guild.channels.cache.get(announcement.channel_id) ?? await guild.channels.fetch(announcement.channel_id).catch(()=>null);
    if(!channel?.isTextBased()) continue;
    const message=announcement.message_template
      .replaceAll('{user}',`<@${member.id}>`)
      .replaceAll('{role}',role.name);
    await channel.send({
      embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle(announcement.title).setDescription(message).setTimestamp()],
      allowedMentions:{users:[member.id]},
    }).catch(error=>console.error(`[ACTIVITY_REWARD_ANNOUNCEMENT] Failed to post #${announcement.id} in ${guild.id}:`,error));
  }
}
client.announceRoleReward=announceActivityReward;

async function syncGuildVoiceActivity(guild) {
  const activeUserIds=[...guild.voiceStates.cache.values()]
    .filter(state=>state.channelId && !state.member?.user.bot)
    .map(state=>state.id);
  await reconcileVoiceActivity(guild.id,activeUserIds);
}

const voiceActivityReconcileTimer=setInterval(()=>{
  for(const guild of client.guilds.cache.values()) if(!isGuildPaused(guild.id) && isFeatureEnabled(guild.id,'activity')) syncGuildVoiceActivity(guild).catch(error=>console.error(`[VOICE_ACTIVITY_RECONCILE] ${guild.id}`,error));
},60_000);
voiceActivityReconcileTimer.unref?.();

async function grantEligibleActivityRewards(guild) {
  if (isGuildPaused(guild.id) || !isFeatureEnabled(guild.id,'activity')) return;
  const settings = await getActivityLeaderboardSettings(guild.id);
  if (!settings?.chat_reward_role_id && !settings?.voice_reward_role_id) return;
  const botMember = guild.members.me ?? await guild.members.fetch(client.user.id).catch(() => null);
  if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) return;
  const eligible = await eligibleActivityRewards(guild.id);
  for (const row of eligible) {
    const member = guild.members.cache.get(row.user_id) ?? await guild.members.fetch(row.user_id).catch(() => null);
    if (!member) continue;
    const rewards = [];
    if (Number(row.chat_xp) >= 5000 && settings.chat_reward_role_id) rewards.push([settings.chat_reward_role_id, '5,000 chat XP','leaderboard_chat']);
    if (Number(row.total_voice_seconds) >= 360000 && settings.voice_reward_role_id) rewards.push([settings.voice_reward_role_id, '100 voice hours','leaderboard_voice']);
    for (const [roleId, reason, conditionKey] of rewards) {
      if (member.roles.cache.has(roleId)) continue;
      const role = guild.roles.cache.get(roleId) ?? await guild.roles.fetch(roleId).catch(() => null);
      if (!role?.editable) {
        console.error(`[ACTIVITY_REWARD] Cannot assign role ${roleId} in ${guild.id}; check that it exists and is below Yachiyo's role.`);
        continue;
      }
      try {
        await member.roles.add(role, `Yachiyo leaderboard reward: ${reason}`);
        await announceActivityReward(guild,member,role,conditionKey).catch(error=>console.error('[ACTIVITY_REWARD_ANNOUNCEMENT]',error));
      } catch(error) {
        console.error(`[ACTIVITY_REWARD] Failed to give ${roleId} to ${member.id}:`,error);
      }
    }
  }
}
client.checkActivityRewards = grantEligibleActivityRewards;
const activityRewardTimer = setInterval(() => {
  for (const guild of client.guilds.cache.values()) grantEligibleActivityRewards(guild).catch(error => console.error('[ACTIVITY_REWARD_SCAN]', error));
}, 5 * 60 * 1000);
activityRewardTimer.unref?.();

client.once('ready', async () => {
  startMunch(client,isGuildPaused).catch(console.error);
  startLauncher(client, id => !isGuildPaused(id) && isFeatureEnabled(id,'pza'));
  startPartyExpiry(client);
  (async () => {
    for (const room of await listTempVoiceChannels()) {
      const channel = await client.channels.fetch(room.channel_id).catch(() => null);
      if (channel?.isVoiceBased()) {
        if(channel.guild.id===MUNCH_ID && channel.permissionOverwrites.cache.get(MUNCH_ID)?.deny.has('Connect') && !channel.permissionOverwrites.cache.get(memberId)?.deny.has('Connect')){
          await channel.permissionOverwrites.edit(memberId,{Connect:false}).catch(console.error);
        }
        await refreshTempVoiceWelcome(channel).catch(error => console.error('[TEMP_VC_PANEL]',error.message));
      }
    }
  })().catch(error => console.error('[TEMP_VC_PANEL]',error.message));
  ensurePzaEmojis(client).then(e=>console.log('[PZA] Class emojis ready')).catch(e=>console.error('[PZA_EMOJIS]',e.message));
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    if (configuredGuildIds.length) {
      for (const guildId of configuredGuildIds) await rest.put(Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, guildId), { body: registeredCommands });
      console.log(`Registered ${commands.length} guild slash commands.`);
      console.log('[COMMANDS] '+commands.map(command=>command.name).join(', '));
      await rest.put(Routes.applicationCommands(process.env.DISCORD_CLIENT_ID), { body: [] });
      console.log('Cleared stale global commands.');
    } else {
      for (const guild of client.guilds.cache.values()) {
        await rest.put(Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, guild.id), { body: [] });
        console.log(`Cleared stale guild commands for ${guild.id}.`);
      }
      await rest.put(Routes.applicationCommands(process.env.DISCORD_CLIENT_ID), { body: registeredCommands });
      console.log(`Registered ${commands.length} global slash commands.`);
      console.log('[COMMANDS] '+commands.map(command=>command.name).join(', '));
    }
  } catch (error) {
    console.error('[COMMAND_DEPLOY]', error?.rawError ? JSON.stringify(error.rawError, null, 2) : (error?.stack || error));
  }
  console.log(`Yachiyo is online as ${client.user.tag}`);
  await startInviteTracking(client);
  await restoreExistingReactionRoles();
  startFirebaseBackups(client);
  startServerHealth(client);
  client.user.setPresence({
    activities: [{ name: 'Yachiyo', state: 'Managing Servers', type: ActivityType.Custom }],
    status: 'online',
  });

const currentServerIds = client.guilds.cache.map(guild => guild.id);
  try {
      await db.query(`
          CREATE TABLE IF NOT EXISTS bot_metadata (
              key TEXT PRIMARY KEY,
              value JSONB,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
      `);
      await db.query(`
          INSERT INTO bot_metadata (key, value, updated_at)
          VALUES ($1, $2, CURRENT_TIMESTAMP)
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
      `, ['activeServers', JSON.stringify(currentServerIds)]);
      console.log("Synced active server list to PostgreSQL!");
  } catch (error) {
      console.error("Failed to sync servers to PostgreSQL:", error);
  }

  for (const voice of await getVoiceChannels().catch(() => [])) ensureSavedVoiceConnection(voice.guild_id).catch(error=>console.error('[VOICE_STARTUP]',error));
  const voiceWatchdog = setInterval(skipOverlap(async () => {
    for (const voice of await getVoiceChannels().catch(error=>{console.error('[VOICE_WATCHDOG]',error);return [];})) {
      ensureSavedVoiceConnection(voice.guild_id).catch(error=>console.error('[VOICE_WATCHDOG]',voice.guild_id,error));
    }
  }),30_000);
  voiceWatchdog.unref?.();
  for (const reminder of await pendingBumpReminders().catch(() => [])) scheduleBumpReminder(reminder.guild_id,reminder.user_id,reminder.remind_at);
  for (const guild of client.guilds.cache.values()) {
    for (const giveaway of await getActiveGiveaways(guild.id).catch(error => { console.error('[GIVEAWAY_RESTORE]',error); return []; })) {
      if (!giveaway.emoji || !giveaway.message_id) continue;
      const delay = Math.max(1_000,new Date(giveaway.ends_at).getTime()-Date.now());
      if(delay<=2_147_483_647) setTimeout(() => client.emit('giveawayEnd',giveaway.id),delay).unref?.();
      console.log(`[GIVEAWAY_RESTORE] Scheduled giveaway ending for guild ${guild.id}.`);
    }
  }
  const checkDueGiveaways = async () => {
    const dueGiveaways = await getDueGiveaways().catch(error => { console.error('[GIVEAWAY_DUE_CHECK]',error); return []; });
    for (const {id,guild_id} of dueGiveaways) if (!isGuildPaused(guild_id)) client.emit('giveawayEnd',id);
  };
  await checkDueGiveaways();
  const giveawayPoll = setInterval(skipOverlap(checkDueGiveaways),15_000);
  giveawayPoll.unref?.();
  for (const guild of client.guilds.cache.values()) {
    if (!isGuildPaused(guild.id)) {
      client.emit('serverInfoPanelRefresh',guild.id);
      if (isFeatureEnabled(guild.id,'activity')) await syncGuildVoiceActivity(guild).catch(error=>console.error(`[VOICE_ACTIVITY_RECONCILE] ${guild.id}`,error));
    }
  }
});
const disabledEconomyCommands = new Set(['balance','daily','work','fish','economy-add','admin-abuse','pay','deposit','withdraw','level','fish-setup','fishinventory','fishalmanac','give','gamble','rob','fishprofile','fishleaderboard','server-shop','server-inventory','fishshop','fishrod','fishstatuseffects','fishdrink','fishmarket','fishaquarium','fishbattle','fishbattlepvp','bump-panel','bump-status']);
const registeredCommands = commands.filter(command => !disabledEconomyCommands.has(command.name));
const configuredGuildIds = (process.env.DISCORD_GUILD_ID || '').split(',').map(id => id.trim()).filter(Boolean);
client.on('voiceStateUpdate', async (oldState, newState) => {
  if (!isGuildPaused(newState.guild.id) && isFeatureEnabled(newState.guild.id,'activity') && !newState.member?.user.bot) {
    if (!oldState.channelId && newState.channelId) await startVoiceActivity(newState.guild.id,newState.id).catch(console.error);
    if (oldState.channelId && !newState.channelId) {
      await stopVoiceActivity(newState.guild.id,newState.id).catch(console.error);
      await grantEligibleActivityRewards(newState.guild).catch(error => console.error('[ACTIVITY_REWARDS]',error));
    }
  }
  for (const channelId of new Set([oldState.channelId, newState.channelId].filter(Boolean))) {
    const record = await getTempVoiceChannel(channelId).catch(() => null);
    if (!record) continue;
    const channel = await newState.guild.channels.fetch(channelId).catch(() => null);
    if (!channel?.isVoiceBased()) { await deleteTempVoiceChannel(channelId).catch(console.error); continue; }
    if(newState.guild.id===MUNCH_ID&&channel.members.size)refreshTempVoiceWelcome(channel).catch(console.error);
    if (channel.members.size) {
      clearTimeout(tempVoiceDeleteTimers.get(channelId));
      tempVoiceDeleteTimers.delete(channelId);
    }
    else scheduleTempVoiceDeletion(channel);
  }
  if (!newState.member?.user.bot && newState.channelId) {
    const settings = await getTempVoiceSettings(newState.guild.id).catch(() => null);
    if (settings?.panel_channel_id === newState.channelId) {
      if(newState.guild.id===MUNCH_ID&&!admitted(newState.member))return;
      try {
        const existing = await getTempVoiceForOwner(newState.guild.id, newState.id);
        const existingChannel = existing ? await newState.guild.channels.fetch(existing.channel_id).catch(() => null) : null;
        if (existingChannel?.isVoiceBased()) await newState.member.voice.setChannel(existingChannel, 'Returning member to their existing temporary VC');
        else { if (existing) await deleteTempVoiceChannel(existing.channel_id); await createTempVoiceForMember(newState.guild, newState.member, settings); }
      } catch (error) { console.error('[TEMP_VC_JOIN_TO_CREATE]', error); }
    }
  }
  if (newState.id === client.user?.id) {
    setTimeout(() => ensureSavedVoiceConnection(newState.guild.id).catch(error=>console.error('[VOICE_STATE_RESTORE]',error)),1_500);
  }
});
client.on('voiceJoinRequest', async (guildId, channelId, respond) => {
  try {
    const savedChannelId=await getVoiceChannelId(guildId);
    if (savedChannelId !== channelId) throw new Error('The saved voice channel changed before the connection started. Run `/vc-join` again.');
    await ensureSavedVoiceConnection(guildId);
    const connection=voiceConnections.get(guildId);
    if (connection?.joinConfig.channelId !== channelId || connection.state.status !== VoiceConnectionStatus.Ready) throw new Error('Discord did not confirm that Yachiyo joined the selected channel.');
    respond?.({ok:true});
  } catch (error) {
    console.error(`[VOICE_JOIN_REQUEST] Failed to join ${channelId} in guild ${guildId}:`,error);
    respond?.({ok:false,error:error.message});
  }
});
client.manageGiveaway=(id,action,guildId)=>manageGiveaway(client,id,action,guildId);
client.on('giveawayEnd',id=>manageGiveaway(client,id).catch(error=>console.error('[GIVEAWAY_END]',error)));
client.on('rulesPanelRefresh', guildId => withPanelLock('rulesPanelRefresh:'+guildId, async () => {
  if (isGuildPaused(guildId)) return;
  const rules=await getRules(guildId).catch(()=>null); if(!rules) return;
  const channel=await client.channels.fetch(rules.channel_id).catch(()=>null); if(!channel?.isTextBased()) return;
  const menu=new StringSelectMenuBuilder().setCustomId('rules_section_select').setPlaceholder('୨୧ Browse the rulebook').addOptions(rules.sections.map(s=>({label:s.section_number.toString().padStart(3,'0')+' · '+s.title,value:String(s.section_number)})));
  const panelEmbed=new EmbedBuilder().setColor(0xd9b8e8).setTitle('°❀⋆.ೃ࿔*:･°❀⋆.ೃ࿔*:･\n📖  RULE BOOK').setDescription('₊˚⊹ᰔ  Welcome to our little corner of the server.\n\nBy remaining in this server, you agree to follow all rules listed below. These guidelines help keep our community safe, comfortable, and welcoming.\n\n°❀⋆.ೃ࿔*:･°❀⋆.ೃ࿔*:･').setFooter({text:'♡ please help keep the server warm and safe ♡'}); if(rules.banner_url) panelEmbed.setImage(rules.banner_url);
  const panel=await editOrCreatePanel(channel, rules.panel_message_id, {embeds:[panelEmbed],components:[new ActionRowBuilder().addComponents(menu)]});
  await saveRulesPanel(guildId,panel.id);
}).catch(error=>{console.error(error);return false;}));
client.on('truthOrDarePanelRefresh', guildId => withPanelLock('truthOrDarePanelRefresh:'+guildId, async () => {
  if (isGuildPaused(guildId)) return;
  const settings=await getTruthOrDareSettings(guildId).catch(()=>null); if(!settings) return;
  const channel=await client.channels.fetch(settings.channel_id).catch(()=>null); if(!channel?.isTextBased()) return;
  const embed=new EmbedBuilder().setColor(0xf3a6c7).setTitle('TRUTH OR DARE').setDescription('Choose **Truth**, **Dare**, or **Random** for a fresh prompt.\n\nExpect specific questions about favorites, interests, habits, memories, friendships, goals, boundaries, and personality.\n\n✦ **PG + PG-13 • SFW only**\n✦ **2,000 built-in prompts:** '+SAFE_TRUTHS.length+' Truths + '+SAFE_DARES.length+' Dares.').setFooter({text:'Yachiyo • honest, social, and never spicy'});
  const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('tod_truth').setLabel('TRUTH').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('tod_dare').setLabel('DARE').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('tod_random').setLabel('RANDOM').setStyle(ButtonStyle.Success));
  const panel=await editOrCreatePanel(channel, settings.panel_message_id, {embeds:[embed],components:[row]}); await saveTruthOrDarePanel(guildId,panel.id);
}).catch(error=>{console.error(error);return false;}));
async function sendRobloxProfile(interaction, user, ephemeral = true) {
  const saved=await getRobloxProfile(interaction.guildId,user.id); if(!saved) return interaction.reply({content:'You have not saved a Roblox username yet. Use `/roblox-user` first.',ephemeral:true});
  await interaction.deferReply({ephemeral});
  try { return interaction.editReply({embeds:[buildRobloxProfileEmbed(user,await resolveRobloxUser(saved.username),'Yachiyo • Roblox profile')]}); } catch(error) { return interaction.editReply({content:'⚠️ '+error.message}); }
}
async function sendMlbbProfile(interaction, user, ephemeral = true) {
  const saved=await getMlbbProfile(interaction.guildId,user.id); if(!saved) return interaction.reply({content:'You have not saved an MLBB UID yet. Use `/mlbb uid` first.',ephemeral:true});
  return interaction.reply({embeds:[new EmbedBuilder().setColor(0x3d8ee8).setAuthor({name:user.globalName||user.username,iconURL:user.displayAvatarURL()}).setTitle('MOBILE LEGENDS: BANG BANG').setDescription('**Player UID**\n```\n'+saved.player_uid+'\n```').setFooter({text:'Yachiyo • MLBB profile'})],ephemeral});
}
async function sendHsrProfile(interaction, user, ephemeral = true) {
  const saved=await getHsrProfile(interaction.guildId,user.id); if(!saved) return interaction.reply({content:'You have not saved an HSR UID yet. Use `/hsr uid` first.',ephemeral:true});
  await interaction.deferReply({ephemeral});
  try { return interaction.editReply({embeds:[buildHsrProfileEmbed(user,await fetchHsrProfile(saved.player_uid))]}); }
  catch(error) { return interaction.editReply({content:'⚠️ '+error.message}); }
}
async function sendGenshinProfile(interaction, user, ephemeral = true) {
  const saved = await getGenshinProfile(interaction.guildId, user.id); if (!saved) return interaction.reply({ content: 'You have not saved a Genshin UID yet. Use `/genshin uid` first.', ephemeral: true });
  await interaction.deferReply({ ephemeral });
  try { return interaction.editReply({ embeds: [buildGenshinProfileEmbed(user, await fetchGenshinProfile(saved.player_uid))] }); }
  catch (error) { return interaction.editReply({ content: '⚠️ ' + error.message }); }
}
client.on('tempVoicePanelRefresh', guildId => withPanelLock('tempVoicePanelRefresh:'+guildId, async () => {
  for (const room of (await listTempVoiceChannels()).filter(room => room.guild_id === guildId)) {
    const active = await client.channels.fetch(room.channel_id).catch(() => null);
    if (active?.isVoiceBased()) await refreshTempVoiceWelcome(active).catch(error => console.error('[TEMP_VC_PANEL]',error.message));
  }
  const settings = await getTempVoiceSettings(guildId).catch(() => null); if (!settings) return;
  const channel = await client.channels.fetch(settings.panel_channel_id).catch(() => null); if (!channel?.isTextBased()) return;
  const panel = await editOrCreatePanel(channel, settings.panel_message_id, {embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('୨୧ Create your own VC').setDescription('Join the voice channel below to create a room just for you. Use the buttons in your room’s chat to customize it; Yachiyo remembers your chosen name for next time. Empty rooms disappear **10 seconds after they become empty**.').setFooter({text:'Yachiyo • temporary voice rooms'})],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('temp_vc_create').setLabel('Create your own VC').setStyle(ButtonStyle.Primary))]});
  await saveTempVoicePanel(guildId, panel.id);
}).catch(error=>{console.error(error);return false;}));
client.on('tempVoiceControlsRequest', async interaction => {
  const channel = await findOwnedTempVoice(interaction);
  if (!channel) return interaction.reply({content:'You do not have an active temporary voice channel. Create one from the panel first.',ephemeral:true});
  refreshTempVoiceWelcome(channel).catch(error => console.error('[TEMP_VC_PANEL]',error));
  return interaction.reply({...tempVoicePanel(channel.id,channel,interaction.user.id),ephemeral:true});
});
async function createServerInfoEmbed(guild, info) {

  const created=Math.floor(guild.createdTimestamp/1000);
  const embed=new EmbedBuilder().setColor(0xf3a6c7).setTitle(String(info.title ?? '').trim() || guild.name || 'Server Information').setDescription(`${info.description}\n\n₊˚⊹ᰔ **Server Name:** ${guild.name}\n˚. ᵎᵎ **Date Created:** <t:${created}:D>\n⊹ ࣪ ˖ **Members:** ${guild.memberCount.toLocaleString()}\n\n♡ ${info.extra_info || 'A little place to belong, a little warmth to share.'}`).setFooter({text:'‎ꫂ᭪݁ Yachiyo • server information'});
  if(info.banner_url) embed.setImage(info.banner_url);
  return embed;
}
client.createServerInfoEmbed=createServerInfoEmbed;
client.profileRecounts=profileRecounts;
client.recountProfiles=async guild => {
  if(profileRecounts.has(guild.id)) throw new Error('Recount already running');
  profileRecounts.add(guild.id);
  try {
    const counts=new Map(); let messages=0, channels=0;
    const readable=[...guild.channels.cache.values()].filter(channel=>channel.isTextBased?.() && channel.messages?.fetch && channel.permissionsFor(guild.members.me)?.has(PermissionFlagsBits.ViewChannel));
    for(const channel of readable) {
      channels++; let before;
      while(true) {
        const batch=await channel.messages.fetch({limit:100,before,cache:false}).catch(()=>null);
        if(!batch?.size) break;
        for(const message of batch.values()) if(!message.author?.bot) { counts.set(message.author.id,(counts.get(message.author.id)??0)+1); messages++; }
        if(batch.size<100) break;
        before=batch.last().id;
      }
    }
    await replaceProfileMessageCounts(guild.id,counts);
    return {messages,channels};
  } finally { profileRecounts.delete(guild.id); }
};
// Refresh existing messages; preserve reactions, IDs, roles, and retired settings.
client.refreshServerPanels = async guild => {
  const updated = [];
  const verified = [];
  const issues = [];
  const removed = [];
  const repaired = [];

  const info = await getServerInfo(guild.id).catch(() => null);
  if (!info) {
    issues.push({ label: 'Server Info', reason: 'not set up' });
  } else {
    const channel = await client.channels.fetch(info.channel_id).catch(() => null);
    const existing = channel?.isTextBased() && info.panel_message_id
      ? await channel.messages.fetch(info.panel_message_id).catch(() => null)
      : null;
    if (!channel?.isTextBased()) issues.push({ label: 'Server Info', reason: 'channel is unavailable' });
    else if (!existing) issues.push({ label: 'Server Info', reason: 'panel message is gone — republish with `/server-info-setup`' });
    else if (existing.author?.id !== client.user?.id) issues.push({ label: 'Server Info', reason: 'saved message was not sent by Yachiyo' });
    else {
      // Self-heal: an earlier /recover-server stored the panel's rendered description, generated
      // stats block and all. Left alone it duplicates that block on every render, so strip it back
      // to the authored text once and save the clean version.
      if (hasGeneratedServerInfo(info.description)) {
        const clean = stripGeneratedServerInfo(info.description);
        await updateServerInfoField(guild.id, 'description', clean);
        info.description = clean;
        repaired.push('Server Info description (removed a duplicated stats block)');
      }
      const embed = await createServerInfoEmbed(guild, info);
      // Carry the existing banner across untouched; only /server-info-banner should change it.
      const previousImage = existing.embeds?.[0]?.image?.url;
      if (previousImage) embed.setImage(previousImage);
      const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('server_info_profile').setLabel('YOUR PROFILE ♡').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('server_info_bot').setLabel('SERVER BOT ˚').setStyle(ButtonStyle.Secondary));
      await existing.edit({ embeds: [embed], components: [buttons] });
      updated.push({ label: 'Server Info', channelId: channel.id });
    }
  }

  const panels = [
    ['Rule Book', await getRules(guild.id).catch(() => null)],
    ['Ticket panel', await getTicketSettings(guild.id).catch(() => null)],
    ['Introduction panel', await getIntroductionSettings(guild.id).catch(() => null)],
    ['Truth or Dare panel', await getTruthOrDareSettings(guild.id).catch(() => null)],
    ['Temp voice panel', await getTempVoiceSettings(guild.id).catch(() => null)],
    ['Bump panel', await getBumpPanel(guild.id).catch(() => null)],
  ];
  for (const [label, settings] of panels) {
    if (!settings) continue;
    const channelId = settings.channel_id ?? settings.panel_channel_id;
    if (!channelId || !settings.panel_message_id) { issues.push({ label, reason: 'set up but never published' }); continue; }
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) { issues.push({ label, reason: 'channel is unavailable' }); continue; }
    const message = await channel.messages.fetch(settings.panel_message_id).catch(() => null);
    if (!message) issues.push({ label, reason: 'panel message is gone — republish it to restore the buttons' });
    else {
      try {
        const events={'Rule Book':'rulesPanelRefresh','Truth or Dare panel':'truthOrDarePanelRefresh','Temp voice panel':'tempVoicePanelRefresh','Bump panel':'bumpPanelRefresh'};
        if(label==='Ticket panel') await refreshTicketPanel(guild.id);
        else if(label==='Introduction panel') await refreshIntroductionPanel(guild.id);
        else if(events[label]) { const result=await client.listeners(events[label])[0](guild.id); if(result===false) throw new Error('Refresh failed; original message retained'); }
        updated.push({label,channelId});
      } catch(error) { issues.push({label,reason:error.message}); }
    }
  }

  for (const panel of await getReactionRolePanels(guild.id).catch(() => [])) {
    const label = 'Reaction roles: ' + (panel.title ?? 'untitled');
    if (!panel.message_id) { issues.push({ label, reason: 'created but never published' }); continue; }
    const channel = await client.channels.fetch(panel.channel_id).catch(() => null);
    if (!channel?.isTextBased()) { issues.push({ label, reason: 'channel is unavailable' }); continue; }
    const message = await channel.messages.fetch(panel.message_id).catch(() => null);
    if (!message) issues.push({ label, reason: 'panel message is gone — republish it' });
    else {
      try {
        if(panel.title===PZA_TITLE) { await syncPzaReactions(await getReactionRolePanel(panel.id,guild.id),guild,message); updated.push({label,channelId:panel.channel_id}); }
        else verified.push({label,channelId:panel.channel_id});
      } catch(error) { issues.push({label,reason:error.message}); }
    }
  }

  for (const panel of RETIRED_PANELS) {
    const settings=await getRetiredPanel(panel.table,guild.id).catch(()=>null);
    if(settings) issues.push({label:panel.label,reason:'Retired feature; existing panel and saved settings preserved.'});
  }

  return { updated, verified, issues, removed, repaired };
};

client.on('serverInfoPanelRefresh', (guildId, options = {}) => withPanelLock('server-info:'+guildId, async () => {
  if (isGuildPaused(guildId)) return;
  const info=await getServerInfo(guildId).catch(()=>null); if(!info) return;
  const channel=await client.channels.fetch(info.channel_id).catch(()=>null); if(!channel?.isTextBased()) return;
  const buttons=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('server_info_profile').setLabel('YOUR PROFILE ♡').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('server_info_bot').setLabel('SERVER BOT ˚').setStyle(ButtonStyle.Secondary));
  const existing=await fetchOwnedPanel(channel,info.panel_message_id);
  const embed=await createServerInfoEmbed(channel.guild,info);
  if(existing?.author?.id===client.user?.id) {
    const previousImage=existing.embeds?.[0]?.image?.url;
    if(!options.refreshBanner && previousImage) embed.setImage(previousImage);
    await existing.edit({embeds:[embed],components:[buttons]}).catch(console.error);
    return;
  }
  const panel=await channel.send({embeds:[embed],components:[buttons]});
  await saveServerInfoPanel(guildId,panel.id);
}).catch(console.error));
async function refreshTicketPanel(guildId) { return withPanelLock('ticket:'+guildId, async () => {
  const settings=await getTicketSettings(guildId); if(!settings) throw new Error('Ticket setup was not found.');
  const channel=await client.channels.fetch(settings.channel_id).catch(()=>null); if(!channel?.isTextBased()) throw new Error('Yachiyo cannot access the selected ticket channel.');
  if(guildId===MUNCH_ID&&settings.panel_message_id)return;
  const menu=new StringSelectMenuBuilder().setCustomId('ticket_category_select').setPlaceholder('୨୧ Choose a ticket category').addOptions({label:'Reports',value:'reports',description:'Report a concern to staff'},{label:'Suggestions',value:'suggestions',description:'Share an idea for the server'},{label:'Feedback',value:'feedback',description:'Send feedback to staff'});
  const panel=await editOrCreatePanel(channel, settings.panel_message_id, {embeds:[new EmbedBuilder().setColor(0xd9b8e8).setTitle('₊˚⊹ᰔ  Contact Yachiyo’s staff').setDescription('Choose a category below to privately share a report, suggestion, or feedback. A temporary private channel will be created for you.')],components:[new ActionRowBuilder().addComponents(menu)]});
  await setTicketPanel(guildId,panel.id);
}); }
client.refreshTicketPanel = refreshTicketPanel;
client.on('ticketPanelRefresh', guildId => { if (!isGuildPaused(guildId)) refreshTicketPanel(guildId).catch(console.error); });
client.on('bumpPanelRefresh', guildId => withPanelLock('bumpPanelRefresh:'+guildId, async () => {
  if (isGuildPaused(guildId)) return;
  const settings=await getBumpPanel(guildId).catch(()=>null); if(!settings) return;
  const channel=await client.channels.fetch(settings.channel_id).catch(()=>null); if(!channel?.isTextBased()) return;
  const panel=await editOrCreatePanel(channel, settings.panel_message_id, {embeds:[new EmbedBuilder().setColor(0xd9b8e8).setTitle('°❀⋆.ೃ࿔*:･ BUMP CORNER °❀⋆.ೃ࿔*:･').setDescription('₊˚⊹ᰔ Help the server grow and keep your personal bump streak glowing.\n\nBefore clicking **Remind me to bump**, please use Carl-bot’s `/bump` command first.\n\nYachiyo starts your reminder only after Carl confirms a successful bump. ♡')],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('bump_remind').setLabel('🔔 Remind me to bump').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('bump_my_status').setLabel('⏳ My timer').setStyle(ButtonStyle.Secondary))]});
  await setBumpPanelMessage(guildId,panel.id);
}).catch(error=>{console.error(error);return false;}));
function reactionEmojiKey(value) {
  const emoji = String(value ?? '');
  const custom = emoji.match(/^<a?:[^:]+:(\d+)>$/);
  return custom ? 'custom:' + custom[1] : emoji.normalize('NFC').replace(/[\uFE0E\uFE0F]/g, '');
}
async function recoverReactionRoleOptions(panel, guild, sourceMessage = null, force = false) {
  let existing = panel ? await getReactionRolePanel(panel.id, guild.id).catch(() => null) : null;
  if (existing?.options.length && !force) return 0;
  const channel = sourceMessage?.channel ?? (existing ? await guild.channels.fetch(existing.channel_id).catch(() => null) : null);
  if (!channel?.isTextBased()) return 0;
  const message = sourceMessage ?? await channel.messages.fetch(existing.message_id).catch(() => null);
  if (!message || message.author.id !== client.user?.id) return 0;
  const text = message.embeds.map(embed => [embed.description, ...(embed.fields ?? []).map(field => field.value)].filter(Boolean).join('\n')).join('\n');
  const reactions = [...message.reactions.cache.values()];
  const byEmoji = new Map(reactions.map(reaction => [reactionEmojiKey(reaction.emoji.toString()), reaction.emoji.toString()]));
  const emojiPattern = /<a?:[A-Za-z0-9_]+:\d{15,25}>|(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\uFE0E\uFE0F\p{Emoji_Modifier}]*(?:\u200D(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\uFE0E\uFE0F\p{Emoji_Modifier}]*)*|\p{Regional_Indicator}{2}/gu;
  const pairs = [];
  for (const line of text.split(/\r?\n/)) {
    const roleMention = /<@&(\d{15,25})>/.exec(line);
    if (!roleMention) continue;
    const role = await guild.roles.fetch(roleMention[1]).catch(() => null);
    if (!role) continue;
    const beforeMention = line.slice(0, roleMention.index);
    const afterMention = line.slice(roleMention.index + roleMention[0].length);
    const beforeTokens = [...beforeMention.matchAll(emojiPattern)].map(match => match[0]);
    const afterTokens = [...afterMention.matchAll(emojiPattern)].map(match => match[0]);
    const roleNameTokens = [...role.name.matchAll(emojiPattern)].map(match => match[0]);
    // Support both panel styles: a reaction emoji in the line before the role
    // mention (Pronouns) or the emoji embedded in the role name (Age Range).
    const roleNameEmoji = roleNameTokens.map(token => byEmoji.get(reactionEmojiKey(token))).find(Boolean);
    const beforeEmoji = beforeTokens.map(token => byEmoji.get(reactionEmojiKey(token))).filter(Boolean).at(-1);
    const afterEmoji = afterTokens.map(token => byEmoji.get(reactionEmojiKey(token))).find(Boolean);
    const emoji = roleNameEmoji ?? beforeEmoji ?? afterEmoji ?? roleNameTokens[0] ?? beforeTokens.at(-1) ?? afterTokens[0];
    if (!emoji) continue;
    pairs.push({ roleId: role.id, emoji });
  }
  if (!pairs.length) return 0;
  if (!existing) {
    const embed = message.embeds[0];
    const recoveredPanel = await createReactionRolePanel(guild.id, channel.id, embed?.title || 'Recovered reaction roles', embed?.description || 'Recovered from the existing Yachiyo panel.', embed?.color ?? 0xf3a6c7);
    await setReactionRolePanelMessage(recoveredPanel.id, message.id);
    existing = { ...recoveredPanel, options: [] };
  }
  if (force && existing.options?.length) {
    for (const option of existing.options) await removeReactionRoleOption(existing.id, option.role_id);
  }
  for (const pair of pairs) await addReactionRoleOption(existing.id, pair.roleId, pair.emoji);
  console.log('[REACTION_ROLE_RECOVERY] Restored ' + pairs.length + ' emoji-to-role mapping(s) from existing panel ' + message.id + ' in guild ' + guild.id + '.');
  return pairs.length;
}
async function findReactionRoleForEvent(reaction) {
  const messageId = reaction.message.id;
  const emoji = reaction.emoji.toString();
  let mapping = await getReactionRoleByMessage(messageId, emoji).catch(error => {
    console.error('[REACTION_ROLE_LOOKUP]', error);
    return null;
  });
  if (mapping || !reaction.message.guild) return mapping;
  const panel = (await getReactionRolePanels(reaction.message.guild.id).catch(error => {
    console.error('[REACTION_ROLE_PANEL_LOOKUP]', error);
    return [];
  })).find(candidate => candidate.message_id === messageId);
  await recoverReactionRoleOptions(panel ?? null, reaction.message.guild, reaction.message).catch(error => console.error('[REACTION_ROLE_RECOVERY]', error));
  mapping = await getReactionRoleByMessage(messageId, emoji).catch(error => {
    console.error('[REACTION_ROLE_LOOKUP]', error);
    return null;
  });
  return mapping;
}
async function restoreExistingReactionRoles(onlyGuildId = null, onlyMessageId = null) {
  for (const guild of client.guilds.cache.values()) {
    if (isGuildPaused(guild.id)) continue;
    if (onlyGuildId && guild.id !== onlyGuildId) continue;
    const panels = await getReactionRolePanels(guild.id).catch(error => {
      console.error('[REACTION_ROLE_STARTUP]', guild.id, error);
      return [];
    });
    for (const panel of panels) {
      if (onlyMessageId && panel.message_id !== onlyMessageId) continue;
      if(panel.title===PZA_TITLE&&!isFeatureEnabled(guild.id,'pza')) continue;
      try {
        await recoverReactionRoleOptions(panel, guild);
        const restored = await getReactionRolePanel(panel.id, guild.id);
        if (!restored?.options.length) continue;
        const channel = await guild.channels.fetch(restored.channel_id).catch(() => null);
        if (!channel?.isTextBased()) continue;
        const message = await channel.messages.fetch(restored.message_id).catch(() => null);
        if (!message || message.author.id !== client.user?.id) continue;
        if (restored.title === PZA_TITLE) {
          await guild.roles.fetch();
          await syncPzaReactions(restored, guild, message);
          console.log('[PZA] Reaction panel ready: ' + message.id);
        }
        for (const option of restored.options) {
          const reaction = message.reactions.cache.find(item => reactionEmojiKey(item.emoji.toString()) === reactionEmojiKey(option.emoji));
          const role = await guild.roles.fetch(option.role_id).catch(() => null);
          if (!reaction || !role?.editable || (restored.title === PZA_TITLE && !safeRole(role))) continue;
          const users = await reaction.users.fetch().catch(error => {
            console.error('[REACTION_ROLE_SYNC] Could not load reactors for panel ' + message.id + ':', error);
            return null;
          });
          if (!users) continue;
          for (const user of users.values()) {
            if (user.bot) continue;
            const member = await guild.members.fetch(user.id).catch(() => null);
            if (member && !member.roles.cache.has(role.id)) {
              await member.roles.add(role, 'Restore existing reaction-role selection').catch(error => console.error('[REACTION_ROLE_SYNC] Could not restore role ' + role.id + ' for ' + user.id + ':', error));
            }
          }
        }
      } catch (error) {
        console.error('[REACTION_ROLE_STARTUP] Failed to restore panel ' + panel.message_id + ' in guild ' + guild.id + ':', error);
      }
    }
  }
}
async function hydrateReactionEvent(reaction) {
  if (reaction.partial) reaction = await reaction.fetch();
  if (reaction.message?.partial) await reaction.message.fetch();
  return reaction;
}
client.on('messageReactionAdd', async (reaction, user) => {
  if (user.bot) return;
  try { reaction = await hydrateReactionEvent(reaction); }
  catch (error) { console.error('[REACTION_PARTIAL_FETCH]', error); return; }
  if (!reaction.message.guild) return;
  if (isGuildPaused(reaction.message.guild.id)) return;
  if (reaction.message.guild.id===MUNCH_ID && await reactMunch(reaction,user,true).catch(e=>{console.error(e);return true})) return;
  const giveawayId = client.pendingGiveawayEmoji?.get(reaction.message.id);
  if (giveawayId) {
    const giveaway = await getGiveaway(giveawayId).catch(() => null);
    if (giveaway?.host_user_id === user.id) {
      await setGiveawayEmoji(giveawayId, reaction.emoji.toString());
      client.pendingGiveawayEmoji.delete(reaction.message.id);
      await reaction.message.react(reaction.emoji).catch(() => null);
      await reaction.users.remove(user.id).catch(() => null);
      await reaction.message.channel.send('✅ Giveaway reaction set to ' + reaction.emoji.toString() + '. Members with the required role can now enter!');
      return;
    }
  }
  const reactionRole = await findReactionRoleForEvent(reaction);
  if (reactionRole) {
    if(reactionRole.title===PZA_TITLE&&!isFeatureEnabled(reaction.message.guild.id,'pza')) return;
    const member = await reaction.message.guild.members.fetch(user.id).catch(() => null);
    const role = await reaction.message.guild.roles.fetch(reactionRole.role_id).catch(() => null);
    if (!member || !role) {
      console.error(`[REACTION_ROLE] Could not load member or role for guild ${reaction.message.guild.id}.`);
      await user.send('Yachiyo could not load that role. Please ask a server admin to check the role panel.').catch(() => null);
      return;
    }
    if (!role.editable || (reactionRole.title === PZA_TITLE && !safeRole(role))) {
      console.error(`[REACTION_ROLE] Cannot assign role ${role.id} in guild ${reaction.message.guild.id}; check Manage Roles and role hierarchy.`);
      await user.send('Yachiyo cannot assign **' + role.name + '** yet. An admin needs to enable **Manage Roles** and move Yachiyo’s bot role above that role.').catch(() => null);
      return;
    }
    try {
      await member.roles.add(role, 'Reaction role selection');
    } catch (error) {
      console.error(`[REACTION_ROLE] Failed to assign ${role.id} to ${user.id} in ${reaction.message.guild.id}:`, error);
      await user.send('Yachiyo could not add **' + role.name + '**. Please ask an admin to check Yachiyo’s role permissions.').catch(() => null);
    }
    return;
  }
  const giveaway = await getGiveawayByMessage(reaction.message.id);
  if (!giveaway || giveaway.status !== 'active' || giveaway.emoji !== reaction.emoji.toString() || new Date(giveaway.ends_at).getTime() <= Date.now()) return;
  const member = await reaction.message.guild.members.fetch(user.id).catch(() => null);
  if (!member) return;
  const canBypassRoleRequirement = user.id === reaction.message.guild.ownerId || member?.permissions.has(PermissionFlagsBits.Administrator) || member?.permissions.has(PermissionFlagsBits.ManageGuild);
  if (giveaway.required_role_id && !member?.roles.cache.has(giveaway.required_role_id) && !canBypassRoleRequirement) return reaction.users.remove(user.id).catch(() => null);
  try {
    const newlyEntered = await addGiveawayEntry(giveaway.id, user.id);
    if (newlyEntered) {
      const giveawayLink = `https://discord.com/channels/${giveaway.guild_id}/${giveaway.channel_id}/${giveaway.message_id}`;
      await user.send({ content: `♡ You're in the giveaway for **${giveaway.prize}**! Good luck ✧\n${giveawayLink}`, allowedMentions: { parse: [] } }).catch(() => null);
    }
  } catch (error) { console.error('[GIVEAWAY_ENTRY]', giveaway.id, user.id, error); }
});
client.on('messageReactionRemove', async (reaction, user) => {
  // Hydrate partials before handling role removals.
  if (user.bot) return;
  try { reaction = await hydrateReactionEvent(reaction); }
  catch (error) { console.error('[REACTION_PARTIAL_FETCH]', error); return; }
  if (!reaction.message.guild) return;
  if (isGuildPaused(reaction.message.guild.id)) return;
  if (reaction.message.guild.id===MUNCH_ID && await reactMunch(reaction,user,false).catch(e=>{console.error(e);return true})) return;
  const giveaway = await getGiveawayByMessage(reaction.message.id);
  if (giveaway?.emoji === reaction.emoji.toString()) {
    await removeGiveawayEntry(giveaway.id, user.id).catch(error => console.error('[GIVEAWAY_ENTRY_REMOVE]', giveaway.id, user.id, error));
  }
  const reactionRole = await findReactionRoleForEvent(reaction);
  if (!reactionRole) return;
  if(reactionRole.title===PZA_TITLE&&!isFeatureEnabled(reaction.message.guild.id,'pza')) return;
  const member = await reaction.message.guild.members.fetch(user.id).catch(() => null);
  const role = await reaction.message.guild.roles.fetch(reactionRole.role_id).catch(() => null);
  if (!member || !role) return console.error(`[REACTION_ROLE] Could not load member or role for guild ${reaction.message.guild.id}.`);
  if (!role.editable || (reactionRole.title === PZA_TITLE && !safeRole(role))) return console.error(`[REACTION_ROLE] Cannot remove role ${role.id} in guild ${reaction.message.guild.id}; check Manage Roles and role hierarchy.`);
  await member.roles.remove(role, 'Reaction role selection removed').catch(error => console.error(`[REACTION_ROLE] Failed to remove ${role.id} from ${user.id} in ${reaction.message.guild.id}:`, error));
});
client.on('introductionPanelRefresh', (guildId) => {
  if (isGuildPaused(guildId)) return;
  clearTimeout(introductionPanelTimers.get(guildId));
  introductionPanelTimers.set(guildId, setTimeout(() => {
    introductionPanelTimers.delete(guildId);
    refreshIntroductionPanel(guildId).catch(console.error);
  }, 1500));
});
async function refreshIntroductionPanel(guildId) { return withPanelLock('intro:'+guildId, async () => {
  if (isGuildPaused(guildId)) return;
  const settings = await getIntroductionSettings(guildId);
  if (!settings) return;
  const channel = await client.channels.fetch(settings.channel_id).catch(() => null);
  if (!channel?.isTextBased()) return;
  const panel = await editOrCreatePanel(channel, settings.panel_message_id, { embeds: [new EmbedBuilder().setColor(0xf3a6c7).setTitle(renderServerEmojis(settings.panel_title, channel.guild)).setDescription(renderServerEmojis(settings.panel_message, channel.guild))], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('introduction_get_template').setLabel('୨୧ Introduction').setStyle(ButtonStyle.Primary))] });
  await setIntroductionPanelMessage(guildId, panel.id);
}); }
client.on('guildCreate', guild => { if (!isGuildPaused(guild.id)) ensureGuild(guild.id).catch(console.error); });
client.on('guildMemberAdd', m => {
  if (isGuildPaused(m.guild.id)) return;
  (async () => {
    const settings = (await query('SELECT audit_channels FROM guild_settings WHERE guild_id=$1', [m.guild.id])).rows[0] ?? {};
    const welcomeChannelId = settings.audit_channels?.welcome;
    if (welcomeChannelId && isFeatureEnabled(m.guild.id,'welcome')) {
      const channel = await m.guild.channels.fetch(welcomeChannelId).catch(() => null);
      if (channel?.isTextBased()) await channel.send(memberWelcome(m)).catch(console.error);
    }
  })().catch(console.error);
  client.emit('serverInfoPanelRefresh',m.guild.id);
});
client.on('guildMemberRemove', m => {
  if (isGuildPaused(m.guild.id)) return;
  if (m.guild.id===MUNCH_ID&&!m.user.bot&&isFeatureEnabled(MUNCH_ID,'welcome')) munchChannel(m.guild,'welcome')?.send(munchWelcome(m,true)).catch(console.error);
  sendAuditLog(client,m.guild,{eventType:'member.leave',targetId:m.id,data:{displayName:m.displayName || m.user.globalName || m.user.username,username:m.user.username,leftAt:new Date().toISOString(),summary:m.user.tag+' left the server.'}}).catch(console.error);
  client.emit('serverInfoPanelRefresh',m.guild.id);
});
client.on('messageDelete', async msg => {
  if (isGuildPaused(msg.guild?.id)) return;
  if (filteredMessageIds.delete(msg.id)) return;
  if (!msg.guild) return;
  const intro = await getIntroductionByMessageId(msg.guild.id, msg.id).catch(() => null);
  if (intro) {
    const settings = await getIntroductionSettings(msg.guild.id).catch(() => null);
    await resetIntroduction(msg.guild.id, intro.user_id).catch(console.error);
    const member = await msg.guild.members.fetch(intro.user_id).catch(() => null);
    if (settings?.reward_role_id && member?.roles.cache.has(settings.reward_role_id)) {
      await member.roles.remove(settings.reward_role_id, 'Introduction message deleted').catch(console.error);
    }
    await sendAuditLog(client, msg.guild, { eventType:'moderation.introduction_deleted', actorId:intro.user_id, targetId:msg.channelId, data:{messageId:msg.id, summary:'An introduction was deleted; its reward role was removed.'} }).catch(console.error);
  }
  const deletedMessage = msg.partial ? await msg.fetch().catch(() => msg) : msg;
  if (!deletedMessage.author || deletedMessage.author.bot || deletedMessage.author.id === client.user?.id) return;
  const attachments = [...(deletedMessage.attachments?.values?.() ?? [])];
  // The audit log may arrive slightly after the gateway delete event. Poll briefly
  // and match the affected author, channel, and a tight time window before using it.
  let entry = null;
  const deleteObservedAt = Date.now();
  for (let attempt = 0; attempt < 4 && !entry; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 1_000));
    const audit = await msg.guild.fetchAuditLogs({ type: AuditLogEvent.MessageDelete, limit: 10 }).catch(() => null);
    entry = audit?.entries.find(item => {
      const targetId = item.target?.id ?? item.targetId;
      const entryChannelId = item.extra?.channel?.id ?? item.extra?.channel_id ?? item.extra?.channelId;
      const age = deleteObservedAt - item.createdTimestamp;
      return targetId === deletedMessage.author.id && entryChannelId === msg.channelId && age >= -2_000 && age < 8_000;
    }) ?? null;
  }
  const deleterId = entry?.executor?.id ?? null;
  sendAuditLog(client, msg.guild, { eventType:'message.delete', actorId:deleterId, targetId:msg.channelId, data:{ channelName:msg.channel?.name, messageId:msg.id, authorId:deletedMessage.author.id, deleterId, deleterFallback:!entry, createdTimestamp:deletedMessage.createdTimestamp, content:deletedMessage.content, attachments:attachments.length, attachmentUrls:attachments.map(a => a.url), attachmentDetails:attachments.map(a => ({name:a.name,url:a.url,contentType:a.contentType,size:a.size})), summary:'A message was deleted.' } }).catch(console.error);
});
client.on('messageUpdate', async (oldMsg, newMsg) => {
  if (isGuildPaused(newMsg.guild?.id)) return;
  if (!newMsg.guild || (oldMsg.content === newMsg.content && oldMsg.attachments?.size === newMsg.attachments?.size)) return;
  const message = newMsg.partial ? await newMsg.fetch().catch(() => newMsg) : newMsg;
  const author = message.author;
  if (!author || author.bot || author.id === client.user?.id) return;
  await new Promise(resolve => setTimeout(resolve, 500));
  const audit = await message.guild.fetchAuditLogs({ type: AuditLogEvent.MessageUpdate, limit: 10 }).catch(() => null);
  const entry = audit?.entries.find(item => item.target?.id === author.id && (!item.extra?.channel?.id || item.extra.channel.id === message.channelId));
  sendAuditLog(client, message.guild, { eventType:'message.edit', actorId:entry?.executor?.id ?? author.id, targetId:message.channelId, data:{ channelName:message.channel?.name, messageId:message.id, authorId:author.id, editorId:entry?.executor?.id ?? null, createdTimestamp:message.createdTimestamp, before:oldMsg.content, after:message.content, attachmentUrls:[...message.attachments.values()].map(a => a.url), attachmentDetails:[...message.attachments.values()].map(a => ({name:a.name,url:a.url,contentType:a.contentType})), previousAttachmentUrls:[...(oldMsg.attachments?.values?.() ?? [])].map(a => a.url), summary:'A message was edited.' } }).catch(console.error);
});
client.on('roleCreate', role => { if (!isGuildPaused(role.guild.id)) sendAuditLog(client,role.guild,{eventType:'role.create',targetId:role.id,data:{summary:`Role **${role.name}** was created.`}}).catch(console.error); });
client.on('roleDelete', role => { if (!isGuildPaused(role.guild.id)) sendAuditLog(client,role.guild,{eventType:'role.delete',targetId:role.id,data:{summary:`Role **${role.name}** was deleted.`}}).catch(console.error); });
client.on('channelCreate', async channel => {
  if (isGuildPaused(channel.guild?.id)) return;
  if (!channel.guild) return;
  await new Promise(resolve => setTimeout(resolve, 500));
  const audit = await channel.guild.fetchAuditLogs({ type: AuditLogEvent.ChannelCreate, limit: 8 }).catch(() => null);
  const entry = audit?.entries.find(item => (item.target?.id ?? item.targetId) === channel.id);
  const createdBy = entry?.executor ? `${entry.executor.tag} (<@${entry.executor.id}>)` : 'Unknown creator';
  sendAuditLog(client,channel.guild,{eventType:'channel.create',actorId:entry?.executor?.id ?? null,targetId:channel.id,data:{createdBy,summary:`Channel **${channel.name}** was created by **${entry?.executor?.tag ?? 'an unknown user'}**.`}}).catch(console.error);
});
client.on('channelDelete', async channel => {
  clearTimeout(ticketPanelTimers.get(channel.id));
  ticketPanelTimers.delete(channel.id);
  ticketPanelMessages.delete(channel.id);
  forgetAutoReacts(channel.guildId, channel.id);
  if (isGuildPaused(channel.guild?.id)) return;
  if (!channel.guild) return;
  await new Promise(resolve => setTimeout(resolve, 500));
  const audit = await channel.guild.fetchAuditLogs({ type: AuditLogEvent.ChannelDelete, limit: 8 }).catch(() => null);
  const entry = audit?.entries.find(item => item.target?.id === channel.id);
  const deletedBy = entry?.executor ? `${entry.executor.tag} (<@${entry.executor.id}>)` : 'Unknown moderator';
  sendAuditLog(client, channel.guild, { eventType:'channel.delete', actorId:entry?.executor?.id ?? null, targetId:channel.id, data:{channelName:channel.name, deletedBy, summary:`Channel **${channel.name}** was deleted by **${entry?.executor?.tag ?? 'an unknown moderator'}**.`}}).catch(console.error);
});
client.on('reactionRoleWizardStart', interaction => { if (!isGuildPaused(interaction.guildId)) runReactionRoleWizard(interaction).catch(error => console.error('[REACTION_ROLE_WIZARD]', error)); });
client.on('reactionRoleRepair', async interaction => {
  if (isGuildPaused(interaction.guildId)) return;
  try {
    await interaction.deferReply({ ephemeral: true });
    const input = interaction.options.getString('message', true).trim();
    const link = input.match(/discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)/i);
    const plainMessageId = input.match(/^\d{15,25}$/)?.[0] ?? null;
    if (!link && !plainMessageId) return interaction.editReply('Send a Discord message link to the old reaction-role panel, or its saved message ID.');
    if (link && link[1] !== interaction.guildId) return interaction.editReply('That message link points to a different server.');
    const messageId = link?.[3] ?? plainMessageId;
    let panel = (await getReactionRolePanels(interaction.guildId)).find(item => item.message_id === messageId) ?? null;
    const channelId = link?.[2] ?? panel?.channel_id;
    if (!channelId) return interaction.editReply('I could not find that saved panel. Please use its full Discord message link so I can locate the channel.');
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) return interaction.editReply('I cannot access the old panel channel. Check Yachiyo’s View Channel and Read Message History permissions.');
    const message = await channel.messages.fetch(messageId).catch(() => null);
    if (!message) return interaction.editReply('I could not find that message. Make sure the message link is from the existing Yachiyo panel.');
    if (message.author.id !== client.user?.id) return interaction.editReply('That message was not posted by Yachiyo, so I left it unchanged.');
    const restoredCount = await recoverReactionRoleOptions(panel, interaction.guild, message, true);
    if (!restoredCount) return interaction.editReply('I found the panel, but could not read any emoji-to-role pairs from its embed. The panel was left untouched; please make sure each line has an emoji followed by a role mention.');
    panel = (await getReactionRolePanels(interaction.guildId)).find(item => item.message_id === messageId) ?? panel;
    const restored = panel ? await getReactionRolePanel(panel.id, interaction.guildId) : null;
    for (const option of restored?.options ?? []) {
      if (!message.reactions.cache.some(item => reactionEmojiKey(item.emoji.toString()) === reactionEmojiKey(option.emoji))) {
        await message.react(option.emoji).catch(error => console.error('[REACTION_ROLE_REPAIR] Could not add reaction ' + option.emoji + ':', error));
      }
    }
    const blockedRoles = [];
    for (const option of restored?.options ?? []) {
      const role = await interaction.guild.roles.fetch(option.role_id).catch(() => null);
      if (!role?.editable) blockedRoles.push(role?.name ?? option.role_id);
    }
    await restoreExistingReactionRoles(interaction.guildId, messageId);
    const permissionNote = blockedRoles.length
      ? '\n\nYachiyo cannot assign: **' + blockedRoles.join(', ') + '**. Enable **Manage Roles** and move Yachiyo’s bot role above these roles.'
      : '';
    return interaction.editReply('✨ Repaired the existing panel and restored ' + restoredCount + ' emoji-to-role link(s). Existing reactions were synced; no new panel was created.' + permissionNote);
  } catch (error) {
    console.error('[REACTION_ROLE_REPAIR]', error);
    if (interaction.deferred || interaction.replied) return interaction.editReply('Yachiyo could not repair that panel. Check the bot’s Manage Roles, Add Reactions, View Channel, and role hierarchy permissions.');
    return interaction.reply({ content: 'Yachiyo could not repair that panel.', ephemeral: true }).catch(() => null);
  }
});
async function publishQuizRound(session) {
  if (isGuildPaused(session.guild_id)||!isFeatureEnabled(session.guild_id,'games')) return;
  const channel=await client.channels.fetch(session.channel_id).catch(()=>null); if(!channel?.isTextBased()) return;
  const round=Number(session.current_round)+1, question=await nextQuestion(session); if(!question) return;
  await startRound(session.id,round,question);
  const panel=await channel.send({embeds:[new EmbedBuilder().setColor(0x8e7dff).setTitle('☾ QUIZ BEE • ROUND '+round+' / '+session.rounds).setDescription('**'+question.question+'**\n\nType your answer directly in this channel. The first correct answer wins the round.\n\nAnswers are not case-sensitive.').setFooter({text:'Yachiyo • type your answer in chat'})],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('quiz_stop:'+session.id).setLabel('Stop Quiz').setStyle(ButtonStyle.Danger))]});
  await activateQuiz(session.id,round,session.panel_message_id,panel.id);
}
client.on('interactionCreate', async interaction => {
  if (isGuildPaused(interaction.guildId) && !(interaction.isChatInputCommand() && ['yachiyo-mode','vc-join','temp-vc-setup','temp-vc-panel','my-voice','my-vc','setup','diagnose','features','backup','storage'].includes(interaction.commandName)) && !(interaction.isButton() && interaction.customId.startsWith('temp_vc_')) && !(interaction.isModalSubmit() && interaction.customId.startsWith('temp_vc_')) && !(interaction.isUserSelectMenu() && interaction.customId.startsWith('temp_vc_'))) {
    return interaction.reply({content:'Yachiyo is in VC-only mode here. An admin can use `/yachiyo-mode on` to restore all features.',ephemeral:true}).catch(error=>console.error('[PAUSED_INTERACTION]',error));
  }
  const feature=interactionFeature(interaction);
  if(feature&&!isFeatureEnabled(interaction.guildId,feature)) return interaction.reply({content:`${feature.replaceAll('_',' ')} is off in this server. Saved data and roles are retained.`,ephemeral:true});
  if (interaction.guildId === MUNCH_ID) {
    if (interaction.commandName?.startsWith('pza') || interaction.customId?.startsWith('pza')) {
      return interaction.reply({content:'This feature is unavailable in Munch.', ephemeral:true});
    }
    try { if (await handleMunchInteraction(interaction)) return; }
    catch (error) {
      console.error('[MUNCH]',error.message);
      const content='Please retry or use the tickets channel for private help ♡';
      if(interaction.deferred)return interaction.editReply({content}).catch(console.error);
      if(!interaction.replied)return interaction.reply({content,ephemeral:true}).catch(console.error);
      return;
    }
  }
  if(await handleServerTools(interaction)) return;
  if (await handlePza(interaction)) return;
  if (interaction.isButton() && interaction.customId.startsWith('activity_leaderboard:')) {
    if (!isFeatureEnabled(interaction.guildId,'activity')) return interaction.reply({content:'Leaderboards are off in this server.',ephemeral:true});
    const type = interaction.customId.split(':').at(-1) === 'voice' ? 'voice' : 'chat';
    await interaction.deferUpdate();
    return interaction.editReply({ embeds:[await buildActivityLeaderboardEmbed(interaction.guildId,type,interaction.user.id)], components:activityLeaderboardButtons(type) });
  }
  if (interaction.isButton() && interaction.customId==='games_quiz') return interaction.reply({content:'Use `/quiz start` to open a Quiz Bee with rounds, difficulty, and topics.',ephemeral:true});
  if (interaction.isButton() && interaction.customId==='games_question') { await interaction.deferReply(); return interaction.editReply({embeds:[new EmbedBuilder().setColor(0xb59cdb).setTitle('DAILY QUESTION').setDescription(await dailyQuestion(interaction.guildId,{next:true}))],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('daily_question_next').setLabel('New Question').setStyle(ButtonStyle.Secondary))]}); }
  if (interaction.isButton() && interaction.customId==='games_daily') { await interaction.deferReply(); return interaction.editReply({embeds:[new EmbedBuilder().setColor(0xb59cdb).setTitle('DAILY QUESTION').setDescription(await dailyQuestion(interaction.guildId,{next:false}))],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('daily_question_next').setLabel('New Question').setStyle(ButtonStyle.Secondary))]}); }
  if (interaction.isButton() && interaction.customId==='games_rate') return interaction.reply({content:'Use `/rate user:@member` to give someone a playful rating. ♡',ephemeral:true});
  if (interaction.isButton() && interaction.customId==='daily_question_next') { await interaction.deferReply(); return interaction.editReply({embeds:[new EmbedBuilder().setColor(0xb59cdb).setTitle('DAILY QUESTION').setDescription(await dailyQuestion(interaction.guildId,{next:true}))],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('daily_question_next').setLabel('New Question').setStyle(ButtonStyle.Secondary))]}); }
  if (interaction.isButton() && interaction.customId==='games_guess') return interaction.reply({content:'Choose a category below to start.',components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('guess_new:random').setLabel('Start Random').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('guess_new:anime').setLabel('Anime').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('guess_new:games').setLabel('Games').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('guess_new:movies').setLabel('Movies').setStyle(ButtonStyle.Secondary))],ephemeral:true});
  if (interaction.isButton() && interaction.customId.startsWith('guess_new:')) { const category=interaction.customId.split(':')[1], pool=GUESS_CHARACTERS.filter(item=>category==='random'||item.category===category), character=pool[Math.floor(Math.random()*pool.length)]??GUESS_CHARACTERS[0], key=interaction.guildId+':'+interaction.channelId; guessSessions.set(key,{character,clue:0}); return interaction.reply({embeds:[new EmbedBuilder().setColor(0x8e7dff).setTitle('✦ GUESS THE CHARACTER').setDescription('**Clue 1:** '+character.clues[0]+'\n\nGuess publicly or use the button below.')],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('guess_submit').setLabel('Submit Guess').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('guess_hint').setLabel('Hint').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('guess_stop').setLabel('Stop').setStyle(ButtonStyle.Danger))]}); }
  if (interaction.isButton() && interaction.customId==='guess_submit') { const modal=new ModalBuilder().setCustomId('guess_answer_modal').setTitle('Submit your guess'); modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('guess').setLabel('Character name').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100))); return interaction.showModal(modal); }
  if (interaction.isButton() && interaction.customId==='guess_hint') { const game=guessSessions.get(interaction.guildId+':'+interaction.channelId); if(!game) return interaction.reply({content:'There is no active character game.',ephemeral:true}); game.clue=Math.min(game.clue+1,game.character.clues.length-1); return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('✦ Another clue').setDescription(game.character.clues[game.clue])]}); }
  if (interaction.isButton() && interaction.customId==='guess_stop') { const key=interaction.guildId+':'+interaction.channelId, game=guessSessions.get(key); if(!game) return interaction.reply({content:'There is no active character game.',ephemeral:true}); guessSessions.delete(key); return interaction.reply({content:'The character was **'+game.character.name+'**. Start another round whenever you like.'}); }
  if (interaction.isModalSubmit() && interaction.customId==='guess_answer_modal') { const key=interaction.guildId+':'+interaction.channelId, game=guessSessions.get(key); if(!game) return interaction.reply({content:'There is no active character game.',ephemeral:true}); const guess=interaction.fields.getTextInputValue('guess').trim().toLowerCase(); if(guess!==game.character.name.toLowerCase()) return interaction.reply({content:'Not quite—try another guess!',ephemeral:true}); guessSessions.delete(key); return interaction.reply({content:'🎉 <@'+interaction.user.id+'> guessed it! The answer was **'+game.character.name+'**.',allowedMentions:{users:[interaction.user.id]}}); }
  if (interaction.isButton() && interaction.customId.startsWith('quiz_start:')) { const session=await getActiveQuiz(interaction.guildId,interaction.channelId); if(!session) return interaction.reply({content:'This Quiz Bee is no longer active.',ephemeral:true}); if(session.host_id!==interaction.user.id) return interaction.reply({content:'Only the host can start the Quiz Bee.',ephemeral:true}); await interaction.reply({content:'☾ The first Quiz Bee round is opening below.',ephemeral:true}); return publishQuizRound(session); }
  if (interaction.isButton() && interaction.customId.startsWith('quiz_join:')) {
    const sessionId=interaction.customId.split(':')[1], session=await getActiveQuiz(interaction.guildId,interaction.channelId);
    if(!session || String(session.id)!==sessionId) return interaction.reply({content:'This Quiz Bee is no longer active.',ephemeral:true});
    await joinQuiz(session.id,interaction.user.id); const players=await getPlayers(session.id); const old=interaction.message.embeds[0]; const oldDescription=old?.description??''; await interaction.message.edit({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('☾ QUIZ BEE LOBBY').setDescription(oldDescription+'\n\n**Players joined ('+players.length+'):**\n'+players.map(p=>'<@'+p.user_id+'>').join(' '))],components:interaction.message.components});
    return interaction.reply({content:'✅ You joined the Quiz Bee. Players joined: **'+players.length+'**.',ephemeral:true});
  }
  if (interaction.isButton() && interaction.customId.startsWith('quiz_stop:')) {
    const session=await getActiveQuiz(interaction.guildId,interaction.channelId);
    if(!session) return interaction.reply({content:'This Quiz Bee is no longer active.',ephemeral:true});
    if(session.host_id!==interaction.user.id) return interaction.reply({content:'Only the Quiz Bee host can stop this game.',ephemeral:true});
    const players=await finishQuiz(session.id); return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('☾ Quiz Bee stopped').setDescription(players.length?players.map((p,i)=>`${i<3?['🥇','🥈','🥉'][i]:'✦'} <@${p.user_id}> — **${p.score} point${p.score===1?'':'s'}**`).join('\n'):'No players joined.').setFooter({text:'Yachiyo • Quiz Bee'})]});
  }
  if (interaction.isButton() && interaction.customId.startsWith('quiz_answer:')) { const [,sessionId,round]=interaction.customId.split(':'); const modal=new ModalBuilder().setCustomId('quiz_answer_modal:'+sessionId+':'+round).setTitle('Submit your answer'); modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('answer').setLabel('Your answer').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(200))); return interaction.showModal(modal); }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('quiz_answer_modal:')) { const [,sessionId,round]=interaction.customId.split(':'), session=await getActiveQuiz(interaction.guildId,interaction.channelId); if(!session || String(session.id)!==sessionId) return interaction.reply({content:'This Quiz Bee is no longer active.',ephemeral:true}); const result=await answerQuiz(session.id,Number(round),interaction.user.id,interaction.fields.getTextInputValue('answer')); if(!result) return interaction.reply({content:'That round already has a winner.',ephemeral:true}); if(result.wrong) return interaction.reply({content:'Not quite—your answer was not correct. Try again while the round is open.',ephemeral:true}); const players=await getPlayers(session.id); await interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('✦ Correct answer!').setDescription('<@'+interaction.user.id+'> was first and earned **1 point**.\n\nAnswer: **'+result.answer+'**\n\n'+players.map((p,i)=>`${i<3?['🥇','🥈','🥉'][i]:'✦'} <@${p.user_id}> — **${p.score}**`).join('\n'))]}); if(Number(round)<Number(session.rounds)) setTimeout(()=>publishQuizRound({...session,current_round:Number(round)}).catch(console.error),2500); else setTimeout(()=>finishQuiz(session.id).catch(console.error),2500); return; }
  if (interaction.isButton() && interaction.customId === 'server_shop_inventory') return interaction.reply({content:'Use `/server-inventory` to view your purchased server roles.',ephemeral:true});
  if (interaction.isButton() && interaction.customId === 'server_shop_unequip_premium') { const settings=await getShopSettings(interaction.guildId); const owned=await listPurchases(interaction.guildId,interaction.user.id); let removed=0; if(settings.one_premium_only) for(const item of owned) if(item.premium && interaction.member.roles.cache.has(item.role_id)) { await interaction.member.roles.remove(item.role_id,'Member unequipped premium shop role'); removed++; } return interaction.reply({content:removed?'Unequipped your premium role. You can now equip another premium role from your inventory.':'You do not currently have an equipped premium role.',ephemeral:true}); }
  if (interaction.isButton() && interaction.customId === 'temp_vc_info') return interaction.reply({embeds:[tempVoiceInfo()],ephemeral:true});
  if (interaction.isButton() && interaction.customId === 'temp_vc_create') {
    return interaction.reply({content:'Join the configured **Create your own VC** voice channel to receive your room.',ephemeral:true});
  }
  if (interaction.isButton() && (interaction.customId === 'temp_vc_privacy' || interaction.customId === 'temp_vc_guests')) {
    const channel = await findOwnedTempVoice(interaction);
    if (!channel) return interaction.reply({content:'Only the owner of an active room can use these controls.',ephemeral:true});
    if (interaction.customId === 'temp_vc_privacy') return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('Room privacy').setDescription(privacyDescription)],components:tempVoicePrivacyControls(),ephemeral:true});
    return interaction.reply({content:'୨୧ **Guest access**\nChoose a member to allow into your room, or select a guest to remove their access.',components:tempVoiceGuestControls(),ephemeral:true});
  }
  if (interaction.isButton() && ['temp_vc_lock','temp_vc_unlock','temp_vc_hide','temp_vc_show','temp_vc_unlimit'].includes(interaction.customId)) {
    const channel = await findOwnedTempVoice(interaction);
    if (!channel) return interaction.reply({content:'Only the owner of an active room can use these controls.',ephemeral:true});
    const action = interaction.customId;
    try {
      if (action === 'temp_vc_unlimit') {
        await channel.setUserLimit(0,'Temporary VC owner removed the user limit');
      if(interaction.guildId===MUNCH_ID)refreshTempVoiceWelcome(channel).catch(console.error);
        const updated = await interaction.guild.channels.fetch(channel.id);
        if (updated.userLimit !== 0) throw new Error(`Expected unlimited room, received limit ${updated.userLimit}`);
        return interaction.reply({content:'✅ Your room is now unlimited.',ephemeral:true});
      }
      const lock = action === 'temp_vc_lock', unlock = action === 'temp_vc_unlock';
      const hide = action === 'temp_vc_hide', show = action === 'temp_vc_show';
      if (lock || unlock) {
        if(interaction.guildId===MUNCH_ID)await interaction.deferReply({ephemeral:true});
        await channel.permissionOverwrites.edit(interaction.guild.id,{Connect:lock?false:null});
        if(interaction.guildId===MUNCH_ID)await channel.permissionOverwrites.edit(memberId,{Connect:lock?false:null});
        for (const guestId of await listTempVoiceGuests(interaction.guildId,channel.id)) {
          await channel.permissionOverwrites.edit(guestId,{ViewChannel:true,Connect:true});
        }
      }
      if (hide || show) {
        if(interaction.guildId===MUNCH_ID)await channel.permissionOverwrites.edit(memberId,{ViewChannel:!hide});
        else await channel.permissionOverwrites.edit(interaction.guild.id,{ViewChannel:hide?false:null});
        for (const guestId of await listTempVoiceGuests(interaction.guildId,channel.id)) {
          await channel.permissionOverwrites.edit(guestId,{ViewChannel:true});
        }
      }
      if (lock || unlock || hide || show) await channel.permissionOverwrites.edit(interaction.user.id,{ViewChannel:true,Connect:true});
      if(interaction.guildId===MUNCH_ID){
        const fresh=await interaction.guild.channels.fetch(channel.id,{force:true});
        if(lock||unlock){
          if([memberId,MUNCH_ID].some(id=>Boolean(fresh.permissionOverwrites.cache.get(id)?.deny.has('Connect'))!==lock))throw Error('Connect overwrite not saved');
          await interaction.editReply('♡ Your room is now '+(lock?'locked':'unlocked')+'.');
          refreshTempVoiceWelcome(fresh).catch(console.error);
          return;
        }
        refreshTempVoiceWelcome(fresh).catch(console.error);
      }
      const text = lock?'locked':unlock?'unlocked':hide?'hidden':'visible';
      return interaction.reply({content:`✅ Your voice room is now **${text}**.`,ephemeral:true});
    } catch (error) {
      console.error('[TEMP_VC_PRIVACY]',error);
      if(interaction.deferred)return interaction.editReply('Room settings could not be confirmed. Please retry.');
      return interaction.reply({content:'Yachiyo could not update that room setting. Please check her **Manage Channels** permission.',ephemeral:true});
    }
  }
  if (interaction.isButton() && interaction.customId === 'temp_vc_limit') {
    const channel = await findOwnedTempVoice(interaction);
    if (!channel) return interaction.reply({content:'Only the owner of an active room can use these controls.',ephemeral:true});
    const modal = new ModalBuilder().setCustomId('temp_vc_save_limit').setTitle('Set your room limit');
    const input = new TextInputBuilder().setCustomId('limit').setLabel('Member limit (1–99, or 0 for unlimited)').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(2).setValue(String(channel.userLimit||0)).setPlaceholder('Stops new joins; existing members stay connected');
    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }
  if (interaction.isButton() && (interaction.customId === 'temp_vc_rename' || interaction.customId === 'temp_vc_status')) {
    const channel = await findOwnedTempVoice(interaction);
    if (!channel) return interaction.reply({content:'Your temporary VC is no longer active.',ephemeral:true});
    const isName = interaction.customId === 'temp_vc_rename';
    const modal = new ModalBuilder().setCustomId(isName ? 'temp_vc_save_name' : 'temp_vc_save_status').setTitle(isName ? 'Edit your VC name' : 'Edit your VC status');
    const input = new TextInputBuilder().setCustomId(isName ? 'name' : 'status').setLabel(isName ? 'Voice channel name' : 'Voice channel status').setStyle(isName ? TextInputStyle.Short : TextInputStyle.Paragraph).setRequired(isName).setMaxLength(isName ? 100 : 500).setPlaceholder(isName ? "e.g. Aly's comfy room" : 'e.g. studying — feel free to join');
    if (isName) input.setValue(channel.name); else if (channel.status) input.setValue(channel.status);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }
  if (interaction.isModalSubmit() && (interaction.customId === 'temp_vc_save_name' || interaction.customId === 'temp_vc_save_status' || interaction.customId === 'temp_vc_save_limit')) {
    const channel = await findOwnedTempVoice(interaction);
    if (!channel) return interaction.reply({content:'Your temporary VC is no longer active.',ephemeral:true});
    try {
      if (interaction.customId === 'temp_vc_save_name') {
        const name=interaction.fields.getTextInputValue('name').trim();
        if(!name) return interaction.reply({content:'Please enter a room name.',ephemeral:true});
        await channel.setName(name, 'Temporary VC owner updated the name');
        await saveTempVoicePreference(interaction.guildId,interaction.user.id,name);
        return interaction.reply({content:'✅ Room name saved. Yachiyo will reuse it the next time you create a room.',ephemeral:true});
      }
      if (interaction.customId === 'temp_vc_save_status') {
        const status=interaction.fields.getTextInputValue('status').trim();
        await interaction.client.rest.put(`/channels/${channel.id}/voice-status`,{body:{status}});
        return interaction.reply({content:status?'✅ Your temporary VC status was updated.':'✅ Your temporary VC status was cleared.',ephemeral:true});
      }
      const limit=Number(interaction.fields.getTextInputValue('limit').trim());
      if(!Number.isInteger(limit)||limit<0||limit>99) return interaction.reply({content:'Enter a whole number from **0 to 99**. Use **0** for unlimited.',ephemeral:true});
      await channel.setUserLimit(limit,'Temporary VC owner updated the user limit');
      if(interaction.guildId===MUNCH_ID)refreshTempVoiceWelcome(channel).catch(console.error);
      const updated = await interaction.guild.channels.fetch(channel.id);
      if (updated.userLimit !== limit) throw new Error(`Expected room limit ${limit}, received ${updated.userLimit}`);
      return interaction.reply({content:limit?`✅ Discord confirmed a **${updated.userLimit}-member limit** for your room. This blocks new joins, but does not remove anyone already inside. Members with **Move Members** or **Administrator** permission may bypass the limit.`:'✅ Discord confirmed your room is now unlimited.',ephemeral:true});
    } catch (error) {
      console.error('[TEMP_VC_EDIT]',error);
      return interaction.reply({content:'Yachiyo could not update your temporary VC. Check her **Manage Channels** permission.',ephemeral:true});
    }
  }
  if (interaction.isButton() && (interaction.customId==='tod_truth'||interaction.customId==='tod_dare'||interaction.customId==='tod_random')) {
    const type=interaction.customId==='tod_random'?(Math.random()<0.5?'truth':'dare'):(interaction.customId==='tod_dare'?'dare':'truth');
    const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('tod_truth').setLabel('TRUTH').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('tod_dare').setLabel('DARE').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('tod_random').setLabel('RANDOM').setStyle(ButtonStyle.Success));
    return interaction.reply({content:'<@'+interaction.user.id+'> chose **'+type.toUpperCase()+'**!',allowedMentions:{users:[interaction.user.id]},embeds:[new EmbedBuilder().setColor(type==='truth'?0x8e7dff:0xf3a6c7).setTitle(type==='truth'?'TRUTH':'DARE').setDescription(randomTruthOrDare(type)).setFooter({text:'Yachiyo • choose the next prompt below'})],components:[row]});
  }
  if (interaction.isStringSelectMenu() && interaction.customId === 'yachiyo_help_category') return interaction.update(buildHelpView(interaction.values[0]));
  if (interaction.isButton() && interaction.customId === 'rr_create') {
    const modal = new ModalBuilder().setCustomId('rr_create_modal').setTitle('Create reaction-role panel');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('channel_id').setLabel('Channel ID or #channel mention').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(30)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('title').setLabel('Panel title').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(256)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('description').setLabel('Panel instructions').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(2000))
    );
    return interaction.showModal(modal);
  }
  if (interaction.isButton() && interaction.customId === 'rr_edit_choose') {
    const panels = await getReactionRolePanels(interaction.guildId);
    if (!panels.length) return interaction.reply({content:'No reaction-role panels exist yet. Choose **Create Panel** first.',ephemeral:true});
    const menu = new StringSelectMenuBuilder().setCustomId('rr_choose_panel').setPlaceholder('Choose a panel to edit').addOptions(panels.slice(0,25).map(panel => ({label:panel.title.slice(0,100),value:String(panel.id),description:'<#'+panel.channel_id+'>'})));
    return interaction.reply({content:'Choose the panel you want to edit:',components:[new ActionRowBuilder().addComponents(menu)],ephemeral:true});
  }
  if (interaction.isButton() && interaction.customId === 'rr_list') {
    const panels = await getReactionRolePanels(interaction.guildId);
    return interaction.reply({content:panels.length ? '୨୧ **Reaction-role panels**\n'+panels.map(panel=>'`#'+panel.id+'` **'+panel.title+'** — <#'+panel.channel_id+'>').join('\n') : 'No reaction-role panels exist yet.',ephemeral:true});
  }
  if (interaction.isModalSubmit() && interaction.customId === 'rr_create_modal') {
    try {
      const channelId = String(interaction.fields.getTextInputValue('channel_id')).match(/\d{15,25}/)?.[0];
      const channel = channelId ? await interaction.guild.channels.fetch(channelId).catch(() => null) : null;
      if (!channel?.isTextBased()) return interaction.reply({content:'Choose a valid text channel mention or channel ID.',ephemeral:true});
      const panel = await createReactionRolePanel(interaction.guildId, channel.id, interaction.fields.getTextInputValue('title').trim(), interaction.fields.getTextInputValue('description').trim());
      return interaction.reply({...reactionRoleManager(await getReactionRolePanel(panel.id, interaction.guildId)),ephemeral:true});
    } catch (error) { console.error('[REACTION_ROLE_CREATE]',error); return interaction.reply({content:'Yachiyo could not create that panel.',ephemeral:true}); }
  }
  if (interaction.isStringSelectMenu() && interaction.customId === 'rr_choose_panel') {
    const panel = await getReactionRolePanel(interaction.values[0], interaction.guildId);
    if (!panel) return interaction.update({content:'That panel no longer exists.',components:[],embeds:[]});
    return interaction.update({...reactionRoleManager(panel),content:''});
  }
  if (interaction.isButton() && interaction.customId.startsWith('rr_add:')) {
    const panelId = interaction.customId.split(':')[1];
    if (!await getReactionRolePanel(panelId, interaction.guildId)) return interaction.reply({content:'That panel no longer exists.',ephemeral:true});
    const modal = new ModalBuilder().setCustomId('rr_add_modal:'+panelId).setTitle('Add role to panel');
    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('role').setLabel('Role mention or role ID').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(30).setPlaceholder('@Gamers or 123456789012345678')),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('emoji').setLabel('Emoji or emoticon').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100).setPlaceholder('🎮 or ♡')));
    return interaction.showModal(modal);
  }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('rr_add_modal:')) {
    try {
      const panelId = interaction.customId.split(':')[1], roleId = parseRoleId(interaction.fields.getTextInputValue('role'));
      const role = roleId ? await interaction.guild.roles.fetch(roleId).catch(() => null) : null;
      const emoji = interaction.fields.getTextInputValue('emoji').trim();
      if (!role) return interaction.reply({content:'That role could not be found. Use a role mention or ID.',ephemeral:true});
      if (!emoji) return interaction.reply({content:'Please provide an emoji or emoticon.',ephemeral:true});
      await addReactionRoleOption(panelId, role.id, emoji);
      return interaction.reply({...reactionRoleManager(await getReactionRolePanel(panelId, interaction.guildId)),ephemeral:true});
    } catch (error) { console.error('[REACTION_ROLE_ADD]',error); return interaction.reply({content:'Yachiyo could not add that role.',ephemeral:true}); }
  }
  if (interaction.isButton() && interaction.customId.startsWith('rr_publish:')) {
    const panel = await getReactionRolePanel(interaction.customId.split(':')[1], interaction.guildId);
    if (!panel) return interaction.reply({content:'That panel no longer exists.',ephemeral:true});
    if (!panel.options.length) return interaction.reply({content:'Add at least one role before publishing.',ephemeral:true});
    const channel = await interaction.guild.channels.fetch(panel.channel_id).catch(() => null);
    if (!channel?.isTextBased()) return interaction.reply({content:'The panel channel is unavailable.',ephemeral:true});
    await interaction.deferReply({ephemeral:true});
    const old = await fetchOwnedPanel(channel,panel.message_id);
    if (old && old.author.id !== client.user.id) return interaction.editReply('This message does not belong to Yachiyo.');
    if (old && panel.title === PZA_TITLE) {
      await syncPzaReactions(panel,interaction.guild,old);
      return interaction.editReply('Class panel updated. Existing reactions were preserved.');
    }
    const rows=[];
    for (let index=0; index<panel.options.length && index<25; index+=5) rows.push(new ActionRowBuilder().addComponents(panel.options.slice(index,index+5).map(option=>new ButtonBuilder().setCustomId('rr_role:'+panel.id+':'+option.role_id).setLabel((interaction.guild.roles.cache.get(option.role_id)?.name ?? 'Role').slice(0,80)).setEmoji(option.emoji).setStyle(ButtonStyle.Secondary))));
    const payload = {embeds:[new EmbedBuilder().setColor(panel.color).setTitle(panel.title).setDescription(panel.description).setFooter({text:'Click a role button to receive or remove the role.'})],components:rows};
    const message = old ? await old.edit(payload) : await channel.send(payload);
    await setReactionRolePanelMessage(panel.id,message.id);
    return interaction.editReply({content:'✅ Reaction-role panel published in '+channel+'.'});
  }
  if (interaction.isButton() && interaction.customId.startsWith('rr_delete:')) {
    const panelId=interaction.customId.split(':')[1], panel=await getReactionRolePanel(panelId,interaction.guildId);
    if (!panel) return interaction.reply({content:'That panel no longer exists.',ephemeral:true});
    const channel=await interaction.guild.channels.fetch(panel.channel_id).catch(()=>null); const message=channel?.messages?.fetch?await channel.messages.fetch(panel.message_id).catch(()=>null):null;
    if (message?.author?.id===client.user?.id) await message.delete().catch(()=>null);
    await deleteReactionRolePanel(panelId,interaction.guildId); return interaction.update({content:'✅ Reaction-role panel deleted.',embeds:[],components:[]});
  }
  if (interaction.isButton() && interaction.customId.startsWith('rr_role:')) {
    try {
      const [, panelId, roleId] = interaction.customId.split(':');
      const panel = await getReactionRolePanel(panelId, interaction.guildId);
      const option = panel?.options.find(item => item.role_id === roleId);
      if (!option) return interaction.reply({ content: 'That role option is no longer available.', ephemeral: true });
      const role = await interaction.guild.roles.fetch(roleId).catch(() => null);
      if (!role) return interaction.reply({ content: 'That role no longer exists.', ephemeral: true });
      const botMember = interaction.guild.members.me ?? await interaction.guild.members.fetch(client.user.id).catch(() => null);
      if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) return interaction.reply({ content: 'Yachiyo is missing the Manage Roles permission.', ephemeral: true });
      if (!role.editable) return interaction.reply({ content: 'Yachiyo cannot manage that role. Move Yachiyo’s bot role above it and check Manage Roles.', ephemeral: true });
      const member = await interaction.guild.members.fetch(interaction.user.id);
      const has = member.roles.cache.has(role.id);
      await member.roles[has ? 'remove' : 'add'](role, 'Reaction role panel selection');
      return interaction.reply({ content: (has ? '➖ Removed ' : '✅ Added ') + role + ' ' + option.emoji, ephemeral: true });
    } catch (error) {
      console.error('[REACTION_ROLE_BUTTON]', error);
      const message = { content: 'Yachiyo could not update that role. Please ask an admin to check Yachiyo’s role permissions and position.', ephemeral: true };
      if (interaction.replied || interaction.deferred) return interaction.followUp(message).catch(() => null);
      return interaction.reply(message).catch(() => null);
    }
  }
  if (interaction.isUserSelectMenu() && ['temp_vc_guest_add','temp_vc_guest_remove'].includes(interaction.customId)) {
    const channel = await findOwnedTempVoice(interaction);
    if (!channel) return interaction.reply({content:'Only the owner of an active room can use these controls.',ephemeral:true});
    const guestId=interaction.values[0];
    if(guestId===interaction.user.id) return interaction.reply({content:'You already have access to your own room.',ephemeral:true});
    const guest=await interaction.guild.members.fetch(guestId).catch(()=>null);
    if(!guest) return interaction.reply({content:'That member is no longer in this server.',ephemeral:true});
    try {
      if(interaction.customId==='temp_vc_guest_add') {
        if(interaction.guildId===MUNCH_ID&&!admitted(guest))return interaction.reply({content:'Guests must finish verification first.',ephemeral:true});
        await channel.permissionOverwrites.edit(guestId,{ViewChannel:true,Connect:true});
        await addTempVoiceGuest(interaction.guildId,channel.id,guestId);
        return interaction.reply({content:`✅ ${guest} now has **View Channel** and **Connect** permission for your room, even when it is locked.`,ephemeral:true});
      }
      await channel.permissionOverwrites.delete(guestId,'Temporary VC owner removed guest access');
      await removeTempVoiceGuest(interaction.guildId,channel.id,guestId);
      return interaction.reply({content:`✅ ${guest} no longer has special access to your room.`,ephemeral:true});
    } catch(error) {
      console.error('[TEMP_VC_GUEST]',error);
      return interaction.reply({content:'Yachiyo could not change guest access. Please check her **Manage Channels** permission.',ephemeral:true});
    }
  }
  if (interaction.isButton() && interaction.customId === 'server_info_staffs') {
    return interaction.reply({content:'The staff list is no longer shown here. Ask a staff member directly, or open a ticket if you need help.',ephemeral:true});
  }
  if (interaction.isButton() && interaction.customId === 'server_info_profile') {
    const member=await interaction.guild.members.fetch(interaction.user.id).catch(()=>null);
    if(!member) return interaction.reply({content:'I could not load your server profile.',ephemeral:true});
    const roles=[...member.roles.cache.values()].filter(role=>role.id!==interaction.guild.id);
    const joined=Math.floor(member.joinedTimestamp/1000), created=Math.floor(member.user.createdTimestamp/1000);
    return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setAuthor({name:member.displayName,iconURL:member.user.displayAvatarURL({extension:'png',size:128})}).setTitle('₊˚⊹ᰔ Your Profile').setDescription(`♡ **Name:** ${member.user.username}\n⭑.ᐟ **Display Name:** ${member.displayName}\n˚. ᵎᵎ **Joined Server:** <t:${joined}:D>\n⊹ ࣪ ˖ **Discord Account:** <t:${created}:D>\n♡ **Roles:** ${roles.length}\n⸝⸝ **Highest Role:** ${member.roles.highest.id===interaction.guild.id?'None':member.roles.highest}\n⋆.˚ **User ID:** ${member.id}`).setFooter({text:'‎ꫂ᭪݁ Your profile is visible only to you.'})],ephemeral:true});
  }
  if (interaction.isButton() && interaction.customId === 'server_info_bot') return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('⭑.ᐟ Meet Yachiyo').setDescription('₊˚⊹ᰔ **Yachiyo** is this server’s cozy little guardian.\n\nShe helps with introductions, tickets, rulebooks, moderation logs, giveaways, reminders, server panels, and more.\n\n♡ Mention me for a small offline English/Filipino helper reply, or use `/help` to explore my commands.').setFooter({text:'Yachiyo • made with care for your community'})],ephemeral:true});
  if (interaction.isButton() && (interaction.customId === 'bump_remind' || interaction.customId === 'bump_my_status')) {
    const next=await getBumpTimer(interaction.guildId,interaction.user.id);
    if(!next || new Date(next)<=new Date()) return interaction.reply({content:'Use Carl-bot’s `/bump` first, then click this after Carla confirms the successful bump.',ephemeral:true});
    const timestamp=Math.floor(new Date(next).getTime()/1000);
    if(interaction.customId === 'bump_my_status') return interaction.reply({content:'⏳ Your next bump is available <t:'+timestamp+':R>.',ephemeral:true});
    await saveBumpReminder(interaction.guildId,interaction.user.id,next); scheduleBumpReminder(interaction.guildId,interaction.user.id,next);
    return interaction.reply({content:'🔔 Reminder saved! I’ll DM you <t:'+timestamp+':R> when it is time to bump again.',ephemeral:true});
  }
  if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_category_select') {
    const modal=new ModalBuilder().setCustomId('ticket_form:'+interaction.values[0]).setTitle('Submit '+interaction.values[0]+' ticket');
    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('ticket_subject').setLabel('Short subject').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100)),new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('ticket_details').setLabel('Tell us what happened').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(interaction.guildId===MUNCH_ID?3000:4000)));
    return interaction.showModal(modal);
  }
  if (interaction.isButton() && interaction.customId === 'ticket_close') {
    const ticket=await getTicketByChannel(interaction.channelId).catch(()=>null); if(!ticket) return interaction.reply({content:'This ticket is already closed.',ephemeral:true});
    await interaction.reply({content:'🕊️ This ticket will close shortly.',ephemeral:true}); await deleteTicket(interaction.channelId).catch(()=>null); return setTimeout(()=>interaction.channel.delete('Ticket closed').catch(()=>null),1500);
  }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_form:')) {
    if(interaction.guildId===MUNCH_ID)await interaction.deferReply({ephemeral:true});
    const settings=await getTicketSettings(interaction.guildId); if(!settings) return interaction.reply({content:'Tickets are not set up yet.',ephemeral:true});
    const category=interaction.customId.split(':')[1], subject=interaction.fields.getTextInputValue('ticket_subject'), details=interaction.fields.getTextInputValue('ticket_details');
    const safe=interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,18)||'member';
    const staffRoles=await getTicketAccessRoles(interaction.guildId);
    const permissions=[{id:interaction.guild.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]},{id:interaction.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]},...staffRoles.map(item=>({id:item.role_id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]}))];
    const channel=await interaction.guild.channels.create({name:interaction.guildId===MUNCH_ID?'♡・'+interaction.id.slice(-6):'ticket-'+safe,type:ChannelType.GuildText,parent:settings.ticket_category_id ?? undefined,permissionOverwrites:permissions});
    await createTicket({guildId:interaction.guildId,channelId:channel.id,userId:interaction.user.id,category,subject});
    if(interaction.guildId===MUNCH_ID)await channel.send({content:'୨୧　staff desk',components:[munchRow(munchButton('Claim','munch:ticketclaim'))]});
    const closeRow=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Close ticket').setStyle(ButtonStyle.Danger));
    const staffMentions=staffRoles.map(item=>'<@&'+item.role_id+'>').join(' ');
    await channel.send({content:staffMentions||undefined,allowedMentions:{roles:staffRoles.map(item=>item.role_id)},embeds:[new EmbedBuilder().setColor(0xd9b8e8).setAuthor({name:interaction.user.globalName||interaction.user.username,iconURL:interaction.user.displayAvatarURL()}).setTitle('₊˚⊹ᰔ New '+category[0].toUpperCase()+category.slice(1)+' ticket').setDescription('♡ **From:** <@'+interaction.user.id+'>\n⭑ **Subject:** '+subject+'\n\n'+details+'\n\n₊˚⊹ᰔ Staff will be with you shortly.')]});
    const closePanel=await channel.send({embeds:[new EmbedBuilder().setColor(0xd9b8e8).setDescription('♡ When you are finished, use the button below to close this ticket. Staff may also close it when your concern has been resolved.')],components:[closeRow]}); ticketPanelMessages.set(channel.id,closePanel.id);
    if(interaction.guildId===MUNCH_ID)return interaction.editReply('♡ Your private ticket is ready · <#'+channel.id+'>');
    return interaction.reply({content:'✅ Your private ticket has been created: <#'+channel.id+'>',ephemeral:true});
  }
  if (interaction.isStringSelectMenu() && interaction.customId === 'rules_section_select') {
    const rules=await getRules(interaction.guildId); const section=rules?.sections.find(s=>String(s.section_number)===interaction.values[0]);
    if(!section) return interaction.reply({content:'That rule section is unavailable.',ephemeral:true});
    return interaction.reply({embeds:[new EmbedBuilder().setColor(0xd9b8e8).setTitle('⭑.ᐟ  '+String(section.section_number).padStart(3,'0')+' · '+section.title).setDescription(section.content+'\n\n⋆.˚  please help keep the community comfortable  ⋆.˚')],ephemeral:true});
  }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('rules_edit:')) {
    const section=Number(interaction.customId.split(':')[1]); await updateRule(interaction.guildId,section,interaction.fields.getTextInputValue('title').trim(),interaction.fields.getTextInputValue('content').trim()); await interaction.reply({content:'✅ Rule section updated.',ephemeral:true}); return interaction.client.emit('rulesPanelRefresh',interaction.guildId);
  }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('server_info_edit:')) {
    const field=interaction.customId.split(':')[1];
    const value=interaction.fields.getTextInputValue(field).trim();
    await updateServerInfoField(interaction.guildId,field,value);
    await interaction.reply({content:'✅ Server information '+({title:'title',description:'welcome text',extra_info:'extra information'}[field]||'field')+' updated. Other panel details were left unchanged.',ephemeral:true});
    return interaction.client.emit('serverInfoPanelRefresh',interaction.guildId);
  }
  if (interaction.isModalSubmit() && (interaction.customId === 'introduction_edit_template' || interaction.customId === 'introduction_edit_panel')) {
    try {
      const { getIntroductionSettings, saveIntroductionSettings } = await import('./services/introductionService.js');
      const current = await getIntroductionSettings(interaction.guildId);
      if (!current) return interaction.reply({content:'Introduction is not set up yet.', ephemeral:true});
      const template = interaction.customId === 'introduction_edit_template'
        ? interaction.fields.getTextInputValue('template').trim()
        : current.template;
      const panelTitle = interaction.customId === 'introduction_edit_panel'
        ? interaction.fields.getTextInputValue('panel_title').trim()
        : current.panel_title;
      const panelMessage = interaction.customId === 'introduction_edit_panel'
        ? interaction.fields.getTextInputValue('panel_message').trim()
        : current.panel_message;
      await saveIntroductionSettings({guildId: interaction.guildId, channelId: current.channel_id, template, panelTitle, panelMessage, rewardRoleId: current.reward_role_id});
      await interaction.reply({content:'✅ Introduction ' + (interaction.customId.endsWith('template') ? 'template' : 'panel') + ' updated.', ephemeral:true});
      if (interaction.customId === 'introduction_edit_panel') interaction.client.emit('introductionPanelRefresh', interaction.guildId);
      return;
    } catch (error) {
      console.error('[INTRODUCTION_EDIT]', error);
      return interaction.reply({content:'Yachiyo could not save that introduction edit.', ephemeral:true});
    }
  }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('introduction_setup:')) {
    try {
      const [, channelId, rewardRoleId] = interaction.customId.split(':');
      const settings = await (await import('./services/introductionService.js')).saveIntroductionSettings({
        guildId: interaction.guildId,
        channelId,
        template: interaction.fields.getTextInputValue('template').trim(),
        panelTitle: interaction.fields.getTextInputValue('panel_title').trim(),
        panelMessage: interaction.fields.getTextInputValue('panel_message').trim(),
        rewardRoleId: rewardRoleId || null,
      });
      await interaction.reply({content: '✅ Introduction settings saved. I am refreshing the panel in <#' + channelId + '>.', ephemeral:true});
      return interaction.client.emit('introductionPanelRefresh', interaction.guildId, settings);
    } catch (error) {
      console.error('[INTRODUCTION_SETUP]', error);
      return interaction.reply({content:'Yachiyo could not save the introduction settings.', ephemeral:true});
    }
  }
  if (interaction.isModalSubmit() && interaction.customId === 'confession_submit') {
    const munch=interaction.guildId===MUNCH_ID;
    if(munch&&!reserveLetter(interaction))return interaction.reply({content:'Please wait for your letter ♡',ephemeral:true});
    try {
      await interaction.deferReply({ephemeral:true});
      const content=interaction.fields.getTextInputValue('confession_content').trim();
      const channelId=interaction.guildId===MUNCH_ID?munchChannel(interaction.guild,'confessions')?.id:await getConfessionChannel(interaction.guildId);
      if(!channelId) return interaction.editReply({content:'💌 Confessions are not set up yet. Ask an administrator to run /confession-setup.'});
      const channel=await client.channels.fetch(channelId).catch(()=>null);
      if(!channel?.isTextBased()||channel.guildId!==interaction.guildId)return interaction.editReply('The confession channel is unavailable.');
      if(!content)return interaction.editReply('Please write a letter first.');
      const row=await createConfession({guildId:interaction.guildId,authorId:interaction.user.id,content});
      const confessionEmbed=new EmbedBuilder().setColor(0xf3a6c7).setTitle('💌 Confession (#'+row.confession_number+')').setDescription('> '+content.replace(/\n/g,'\n> ')+'\n\nHey anon! Please use this space wisely.');
      const buttons=new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('confession_submit_again').setLabel('Submit a confession (ง •̀_•́)ง').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('confession_reply:'+row.id).setLabel('Reply ◎☆').setStyle(ButtonStyle.Danger)
      );

      if(interaction.guildId===MUNCH_ID){confessionEmbed.setTitle('ᝰ　little letter　♡　'+row.confession_number);buttons.addComponents(new ButtonBuilder().setLabel('Report').setCustomId('munch:report').setStyle(ButtonStyle.Secondary));}
      const message=await channel.send({embeds:[confessionEmbed],components:[buttons],allowedMentions:{parse:[]}});
      await attachConfessionMessage(row.id,channelId,message.id);
      if(interaction.guildId!==MUNCH_ID)await sendAuditLog(client,interaction.guild,{eventType:'confession.create',actorId:interaction.user.id,targetId:channelId,data:{senderName:interaction.member?.displayName || interaction.member?.nick || interaction.user.globalName || interaction.user.username,summary:'A new confession was submitted.',confession:content,confessionId:row.confession_number,serverName:interaction.guild?.name ?? 'this server'}});
      const receipt='💌 Your confession was submitted anonymously.';
      return munch?letterSent(interaction,receipt):interaction.editReply({content:receipt});
    } catch(error) {
      console.error('[CONFESSION]',error.code||error.name);
      return interaction.editReply({content:'Yachiyo could not save that confession. Please try again.'});
    } finally {
      if(munch)releaseLetter(interaction);
    }
  }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('confession_reply:')) {
    try {
      await interaction.deferReply({ephemeral:true});
      const parts=interaction.customId.split(':');
      const confessionId=parts[1];
      const mode=parts[2];
      const content=interaction.fields.getTextInputValue('confession_reply_content').trim();
      const confession=await getConfession(confessionId,interaction.guildId);
      if(!confession) return interaction.editReply({content:'That confession no longer exists.'});
      await createConfessionReply({confessionId,guildId:interaction.guildId,authorId:interaction.user.id,mode,content});
      const serverName=interaction.guild?.name ?? 'this server';
      const anonymousEmbed=new EmbedBuilder().setColor(0xf3a6c7).setTitle('💬 Anonymous reply • '+serverName+' • Confession #'+confession.confession_number).setDescription('> '+content.replace(/\n/g,'\n> ')+'\n\n*Anonymous reply from Yachiyo.*');
      if(mode==='thread') {
        const channel=await client.channels.fetch(confession.channel_id).catch(()=>null);
        const message=channel?.messages?.fetch?await channel.messages.fetch(confession.message_id).catch(()=>null):null;
        if(!message) return interaction.editReply({content:'The original confession message could not be found.'});
        const thread=message.thread??await message.startThread({name:'Confession #'+confession.confession_number+' replies',autoArchiveDuration:1440});
        const threadReply=await thread.send({embeds:[anonymousEmbed]});
        const originalSender=await client.users.fetch(confession.author_user_id).catch(()=>null);
        if(originalSender && originalSender.id!==interaction.user.id) {
          const threadUrl='https://discord.com/channels/'+interaction.guildId+'/'+thread.id+'/'+threadReply.id;
          await originalSender.send({
            embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('💬 Someone replied to your confession').setDescription('An anonymous reply was added to **'+serverName+' • Confession #'+confession.confession_number+'**.\n\nUse the button below to view the thread.')],
            components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Open Thread').setStyle(ButtonStyle.Link).setURL(threadUrl))]
          }).catch(()=>null);
        }
      } else {
        const recipient=await client.users.fetch(confession.author_user_id).catch(()=>null);
        if(!recipient) return interaction.editReply({content:'The confession sender could not be reached.'});
        await recipient.send({embeds:[anonymousEmbed]});
      }
      if(interaction.guildId!==MUNCH_ID)await sendAuditLog(client,interaction.guild,{eventType:'confession.reply',actorId:interaction.user.id,targetId:confession.channel_id,data:{senderName:interaction.member?.displayName || interaction.member?.nick || interaction.user.globalName || interaction.user.username,channelName:interaction.guild.channels.cache.get(confession.channel_id)?.name ?? 'confessions',summary:'An anonymous '+mode+' reply was sent for confession #'+confession.confession_number+'.',confession:content,confessionId:confession.confession_number,serverName}});
      const receipt='✅ Your anonymous reply was sent.';
      return interaction.editReply({content:receipt});
    } catch(error) {
      console.error('[CONFESSION_REPLY]',error.code||error.name);
      return interaction.editReply({content:'Yachiyo could not send that reply.'});
    }
  }
  if (interaction.isButton() && interaction.customId === 'confession_submit_again') {
    const modal=new ModalBuilder().setCustomId('confession_submit').setTitle('☾ Send a private confession');
    const input=new TextInputBuilder().setCustomId('confession_content').setLabel('What would you like to confess?').setStyle(TextInputStyle.Paragraph).setPlaceholder('Write your confession here...').setRequired(true).setMaxLength(1000);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }
  if (interaction.isModalSubmit() && interaction.customId === 'introduction_submit') {
    try {
      const settings = await getIntroductionSettings(interaction.guildId);
      if (!settings) return interaction.reply({content:'Introduction is not set up yet.', ephemeral:true});
      const channel = await interaction.client.channels.fetch(settings.channel_id).catch(() => null);
      if (!channel?.isTextBased()) return interaction.reply({content:'The configured introduction channel is unavailable.', ephemeral:true});
      const content = interaction.fields.getTextInputValue('introduction_content').trim();
      const posted = await channel.send({
        content: '<@' + interaction.user.id + '>',
        embeds: [new EmbedBuilder()
          .setColor(0xf3a6c7)
          .setAuthor({name: interaction.user.globalName || interaction.user.username, iconURL: interaction.user.displayAvatarURL({ extension: 'png', size: 128 })})
          .setDescription(renderServerEmojis(content, interaction.guild))
          .setFooter({text: 'Yachiyo • member introduction'})]
      });
      await recordIntroduction(interaction.guildId, interaction.user.id, posted.id);
      setTimeout(() => interaction.client.emit('introductionPanelRefresh', interaction.guildId), 3000);
      const role = settings.reward_role_id ? (interaction.guild.roles.cache.get(settings.reward_role_id) ?? await interaction.guild.roles.fetch(settings.reward_role_id).catch(() => null)) : null;
      if (!role) return interaction.reply({content:'✅ Your introduction was posted, but no reward role is configured. Ask an admin to use `/introduction-reward-role`.', ephemeral:true});
      if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles) || !role.editable) return interaction.reply({content:'✅ Your introduction was posted, but Yachiyo cannot assign <@&' + role.id + '>. Give Yachiyo Manage Roles and move its bot role above the reward role.', ephemeral:true});
      const alreadyHadRewardRole=interaction.member.roles.cache.has(role.id);
      await interaction.member.roles.add(role, 'Introduction submitted');
      if(!alreadyHadRewardRole) await interaction.client.announceRoleReward?.(interaction.guild,interaction.member,role,'introduction').catch(error=>console.error('[REWARD_ANNOUNCEMENT]',error));
      return interaction.reply({content:'✅ Your introduction was posted in <#' + settings.channel_id + '> and you received <@&' + role.id + '>!', ephemeral:true});
    } catch (error) {
      console.error('[INTRODUCTION_SUBMIT]', error);
      return interaction.reply({content:'Yachiyo could not submit your introduction or assign the reward role.', ephemeral:true});
    }
  }
  if (interaction.isButton() && interaction.customId === 'introduction_get_template') {
    const settings = await getIntroductionSettings(interaction.guildId);
    if (!settings) return interaction.reply({content:'Introduction is not set up yet.', ephemeral:true});
    const modal = new ModalBuilder().setCustomId('introduction_submit').setTitle('Submit your introduction');
    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('introduction_content').setLabel('Your introduction').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000).setValue(settings.template)));
    return interaction.showModal(modal);
  }
  if (interaction.isButton() && interaction.customId.startsWith('confession_reply:')) {
    const confessionId=interaction.customId.split(':')[1];
    const options=new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('confession_reply_option:'+confessionId+':thread').setLabel('Reply Thread').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('confession_reply_option:'+confessionId+':private').setLabel('Reply Privately').setStyle(ButtonStyle.Secondary)
    );
    return interaction.reply({content:'Choose how you want to reply anonymously:',components:[options],ephemeral:true});
  }
  if (interaction.isButton() && interaction.customId.startsWith('confession_reply_option:')) {
    const parts=interaction.customId.split(':');
    const modal=new ModalBuilder().setCustomId('confession_reply:'+parts[1]+':'+parts[2]).setTitle(parts[2]==='thread'?'Reply in confession thread':'Reply privately');
    const input=new TextInputBuilder().setCustomId('confession_reply_content').setLabel('Anonymous reply').setStyle(TextInputStyle.Paragraph).setPlaceholder('Write your reply...').setRequired(true).setMaxLength(1000);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }
  if (interaction.isButton() && (interaction.customId === 'rod_upgrade' || interaction.customId === 'rod_evolve')) {
    try {
      const b = await (await import('./services/economyService.js')).balance(interaction.user.id);
      const current = await getRod(interaction.user.id);
      const rod = interaction.customId === 'rod_upgrade'
        ? await upgradeRod(interaction.user.id, Number(b.wallet))
        : await evolveRod(interaction.user.id, Number(b.wallet));
      const nextTier = ROD_TIERS.find(tier => tier.level === rod.level + 1) ?? null;
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('rod_upgrade').setLabel(rod.upgradeLevel < rod.upgradeMax ? 'Upgrade Rod' : 'Fully Upgraded').setEmoji('⬆️').setStyle(ButtonStyle.Primary).setDisabled(rod.upgradeLevel >= rod.upgradeMax)
      );
      if (nextTier) row.addComponents(new ButtonBuilder().setCustomId('rod_evolve').setLabel('Evolve Rod').setEmoji('✨').setStyle(ButtonStyle.Success).setDisabled(rod.upgradeLevel < rod.upgradeMax));
      const title = interaction.customId === 'rod_evolve' ? '✨ Rod evolved' : '⬆️ Rod upgraded';
      const text = interaction.customId === 'rod_evolve'
        ? 'Your new **' + rod.tier.name + '** begins at **1/' + rod.upgradeMax + '**. Keep upgrading to reveal its full cosmic power.'
        : '**' + rod.tier.name + '** is now at **' + rod.upgradeLevel + '/' + rod.upgradeMax + '**.\n🍀 Luck: **+' + rod.luck + '%**\n💎 Value: **+' + rod.value + '%**' + (rod.upgradeLevel >= rod.upgradeMax ? '\n\n✨ Ready to evolve.' : '\n\nNext upgrade: **' + rod.nextUpgradeCost.toLocaleString() + '** coins.');
      return interaction.update({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle(title).setDescription(text)],components:[row]});
    } catch(error) {
      return interaction.reply({content:'Yachiyo says: '+error.message,ephemeral:true});
    }
  }
  if (interaction.isButton() && interaction.customId.startsWith('fish_buy:')) {
    const itemId=interaction.customId.split(':')[1];
    const labels={luck_drink:'🍀 Luck Drink',value_drink:'💎 Value Drink'};
    try {
      await buyItem(interaction.user.id,itemId,1000);
      return interaction.reply({content:'✅ '+labels[itemId]+' added to your cosmic pouch. Use /fishdrink to activate it.',ephemeral:true});
    } catch(error) {
      return interaction.reply({content:'Yachiyo says: '+error.message,ephemeral:true});
    }
  }
  if (interaction.isButton() && /^(fish_almanac_prev|fish_almanac_next):/.test(interaction.customId)) {
    const [action, rawPage] = interaction.customId.split(':');
    const rows = await fishCollection(interaction.user.id);
    const page = Number(rawPage) + (action.endsWith('next') ? 1 : -1);
    const view = buildAlmanacView(rows, page, interaction.user.username);
    return interaction.update({ embeds: [view.embed], components: [view.controls] });
  }
  if (interaction.isButton()) {
    if (interaction.customId === 'fish_again') { const fishChannel=await getFishChannel(interaction.guildId); if(fishChannel && interaction.channelId!==fishChannel) return interaction.reply({content:'🎣 Fishing is only available in <#'+fishChannel+'>.',ephemeral:true}); return fishAgain(interaction); }
    if (interaction.customId === 'fish_inventory') {
      const rows = await itemInventory(interaction.user.id);
      const labels = { luck_drink: '🍀 Luck Drink', value_drink: '💎 Value Drink', speed_drink: '⚡ Speed Drink' };
      return interaction.reply({
        ephemeral: true,
        embeds: [new EmbedBuilder()
          .setColor(0xf3a6c7)
          .setTitle('👜 ' + interaction.user.username + '’s Cosmic Pouch')
          .setDescription(rows.length ? rows.map(x => '**' + (labels[x.item_id] || x.item_id) + '** • ×' + x.quantity).join('\n') : '*Your pouch is empty. Visit /fishshop to collect a drink.*')
          .setFooter({ text: 'Fish are recorded in your Fish Almanac.' })],
      });
    }

    if (interaction.customId === 'fish_almanac') {
      const rows = await fishCollection(interaction.user.id);
      const view = buildAlmanacView(rows, 0, interaction.user.username);
      return interaction.reply({ephemeral:true, embeds:[view.embed], components:[view.controls]});
    }
    if (interaction.customId === 'fish_effects') {
      const effects = await getActiveEffects(interaction.user.id);
      const labels = { luck_drink: '🍀 Luck Drink', value_drink: '💎 Value Drink', speed_drink: '⚡ Speed Drink' };
      const body = effects.length
        ? effects.map(effect => '**' + (labels[effect.item_id] || effect.item_id) + '** • ' + Math.max(0, effect.seconds_left) + 's remaining').join('\n')
        : '*No active buffs right now.*';
      return interaction.reply({
        ephemeral: true,
        embeds: [new EmbedBuilder()
          .setColor(0x8e7dff)
          .setTitle('🧪 Active Tide Effects')
          .setDescription(body)
          .setFooter({ text: 'Drink effects are stored in your global fishing profile.' })],
      });
    }
  }

  if (interaction.isChatInputCommand()) {
    handleCommand(interaction).catch(async error => {
      console.error(error);
      if (interaction.deferred && !interaction.replied) await interaction.editReply({content:'Yachiyo encountered an error. Please check the bot logs for details.'}).catch(console.error);
      else if (!interaction.replied) await interaction.reply({content:'Yachiyo encountered an error. Please check the bot logs for details.',ephemeral:true}).catch(console.error);
    });
  }
});
client.on('messageCreate', async message => {
  if (!message.guild) return;
  if (isGuildPaused(message.guild.id)) return;
  if (!message.author.bot && !message.system && message.channel.type === ChannelType.GuildVoice) {
    scheduleVoicePanel(message.channel, id => isGuildPaused(message.guildId) ? null : getTempVoiceChannel(id));
  }
  const interactionName = message.interactionMetadata?.name ?? message.interaction?.commandName;
  if (interactionName === 'bump') {
    const userId = message.interactionMetadata?.user?.id ?? message.interaction?.user?.id ?? (!message.author.bot ? message.author.id : null);
    if (userId) {
      const key = message.guild.id + ':' + message.channelId;
      pendingBumps.set(key, userId);
      setTimeout(() => pendingBumps.delete(key), 30_000);
    }
  }
  // Include Yachiyo's own panels, embeds, and messages in auto-reactions, but
  // leave other bots alone so integrations such as Carl do not get reactions.
  if (isFeatureEnabled(message.guild.id,'auto_react') && (!message.author.bot || message.author.id === client.user?.id)) {
    const autoReacts = await getAutoReacts(message.guild.id, message.channelId).catch(() => []);
    queueAutoReactions(message,autoReacts,()=>!isGuildPaused(message.guild.id)&&isFeatureEnabled(message.guild.id,'auto_react'));
  }
  if (message.author.bot && (message.author.id === CARL_BOT_ID || /carl/i.test(message.author.username || message.author.tag || ''))) {
    if (/you'?ve successfully bumped this server/i.test(message.content || '')) {
      const userId = message.interactionMetadata?.user?.id ?? message.interaction?.user?.id ?? pendingBumps.get(message.guild.id + ':' + message.channelId);
      if (userId) await recordBump(message.guild.id, userId, 6).catch(console.error);
    }
    return;
  }
  if (message.author.bot) return;
  if (isFeatureEnabled(message.guild.id,'moderation_filters') && await checkRapidSpam(message)) return;
  const chatXp=isFeatureEnabled(message.guild.id,'activity') ? await addChatXp(message.guild.id,message.author.id).catch(error=>{console.error(error);return null;}) : null;
  if(message.guild.id===MUNCH_ID)munchActivity(message,chatXp).catch(console.error);
  if(chatXp===5000) await grantEligibleActivityRewards(message.guild).catch(error=>console.error('[ACTIVITY_REWARDS]',error));
  await recordProfileMessage(message.guild.id,message.author.id).catch(console.error);
  const quizSession=isFeatureEnabled(message.guild.id,'games')?await getActiveQuiz(message.guild.id,message.channelId).catch(()=>null):null;
  if (quizSession?.status==='active') {
    const quizRound=await getCurrentRound(quizSession.id).catch(()=>null);
    if (quizRound) {
      const result=await answerQuiz(quizSession.id,quizRound.round_number,message.author.id,message.content).catch(()=>null);
      if (!result?.wrong && result) {
        const players=await getPlayers(quizSession.id);
        await message.channel.send({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('✦ Correct answer!').setDescription('<@'+message.author.id+'> was first and earned **1 point**.\n\nAnswer: **'+result.answer+'**\n\n'+players.map((p,i)=>`${i<3?['🥇','🥈','🥉'][i]:'✦'} <@${p.user_id}> — **${p.score}**`).join('\n'))]});
        if(Number(quizRound.round_number)<Number(quizSession.rounds)) setTimeout(()=>publishQuizRound({...quizSession,current_round:Number(quizRound.round_number)}).catch(console.error),2500); else setTimeout(()=>finishQuiz(quizSession.id).catch(console.error),2500);
        return;
      }
    }
  }
  const timeKey=message.guild.id+':'+message.author.id;
  const pendingTime=pendingTimeQuestions.get(timeKey);
  if (!message.mentions.everyone && pendingTime && pendingTime.expiresAt>Date.now()) {
    const countryReply=findCountryTime(message.content,pendingTime.language);
    if(countryReply) { pendingTimeQuestions.delete(timeKey); await message.reply({content:countryReply,allowedMentions:{repliedUser:false}}).catch(console.error); return; }
  } else if (pendingTime) pendingTimeQuestions.delete(timeKey);
  // Discord adds a mention when someone replies to Yachiyo's panel/message. Those
  // are normal conversation replies, not requests for her offline brain.
  const isReplyToYachiyo = Boolean(
    client.user
    && message.reference?.messageId
    && (await message.fetchReference().then(reference => reference.author.id === client.user.id).catch(() => false))
  );
  if (client.user && message.mentions.has(client.user) && !message.mentions.everyone && !isReplyToYachiyo && !message.content.startsWith(process.env.PREFIX || '.')) {
    const clean=message.content.replace(new RegExp('<@!?' + client.user.id + '>', 'g'), '').trim();
    if(isTimeQuestion(clean) && !findCountryTime(clean)) pendingTimeQuestions.set(timeKey,{expiresAt:Date.now()+120_000,language:/\b(ano|anong|oras|saan|petsa|kailan|sino|sinong|maganda|pinaka)\b/i.test(clean)?'tl':'en'});
    const reply=await getOfflineBrainReply({text:clean,guild:message.guild,user:message.author.username,member:message.member});
    await message.reply({content:reply,allowedMentions:{repliedUser:false}}).catch(console.error);
  }
  const ticket=await getTicketByChannel(message.channelId).catch(()=>null);
  if (ticket) {
    clearTimeout(ticketPanelTimers.get(message.channelId));
    ticketPanelTimers.set(message.channelId,setTimeout(async()=>{
      ticketPanelTimers.delete(message.channelId);
      const oldId=ticketPanelMessages.get(message.channelId);
      const panel=await editOrCreatePanel(message.channel,oldId,{embeds:[new EmbedBuilder().setColor(0xd9b8e8).setDescription('♡ When you are finished, use the button below to close this ticket. Staff may also close it when your concern has been resolved.')],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Close ticket').setStyle(ButtonStyle.Danger))]}).catch(()=>null); if(panel) ticketPanelMessages.set(message.channelId,panel.id);
    },2000));
  }
  try {
    const settings = isFeatureEnabled(message.guild.id,'moderation_filters') ? await getCurseSettings(message.guild.id) : null;
    const exemptRoles=settings?.enabled ? await getCurseExemptRoles(message.guild.id).catch(()=>[]) : [];
    const isExempt=exemptRoles.some(item=>message.member?.roles.cache.has(item.role_id));
    const matchedWords = settings?.enabled && !isExempt ? findMatchedCurseWords(message.content, settings.words) : [];
    if (matchedWords.length) {
      filteredMessageIds.add(message.id);
      await message.delete().catch(() => filteredMessageIds.delete(message.id));
      const warningCounts = [];
      for (const word of matchedWords) {
        warningCounts.push({ word, count: await recordCurseWarning({ guildId: message.guild.id, userId: message.author.id, word }) });
      }
      const timeoutRequested = warningCounts.some(item => item.count >= 3);
      let timeoutApplied = false;
      if (timeoutRequested && message.member?.moderatable) {
        timeoutApplied = Boolean(await message.member.timeout(60_000, 'Curse filter: ' + matchedWords.join(', ')).then(() => true).catch(() => false));
      }
      const lines = warningCounts.map(item => '**' + item.word + '** — warning ' + item.count + '/3').join('\n');
      const warning = await message.channel.send({
        embeds: [new EmbedBuilder()
          .setColor(0xff6b9d)
          .setTitle('⚠️ Please watch your words')
          .setDescription('Your message was removed because it contained: **' + matchedWords.join('**, **') + '**.\n\n' + lines + (timeoutApplied ? '\n\nThird warning reached — you are timed out for **1 minute**.' : '\n\nThree warnings for the same word result in a 1-minute timeout.'))],
      }).catch(() => null);
      if (warning) setTimeout(() => warning.delete().catch(() => null), 10_000);
      await sendAuditLog(client, message.guild, {
        eventType: 'moderation.curse_warning',
        actorId: message.author.id,
        targetId: message.channelId,
        data: {
          channelName: message.channel?.name ?? 'unknown-channel',
          matchedWords,
          warningCounts,
          timeoutApplied,
          content: message.content,
          summary: message.author.tag + ' used a filtered word.',
        },
      });
      return;
    }
  } catch (error) {
    console.error('[CURSE_FILTER]', error);
  }
  const prefix = process.env.PREFIX || '.';
  if (!message.content.startsWith(prefix)) return;
  const [name] = message.content.slice(prefix.length).trim().split(/\s+/);
  if (name === 'ping') return message.reply('Yachiyo is watching over this server.');
});
client.on('error', error => console.error('[DISCORD]', error));

await loadPausedGuilds();
await loadGuildFeatures();
client.login(process.env.DISCORD_TOKEN);

