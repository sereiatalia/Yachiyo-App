import { buildAlmanacView } from './ui/almanac.js';
import { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, AttachmentBuilder } from 'discord.js';
import { isGuildPaused, setGuildPaused } from './services/botPauseService.js';
import { guildFeatures, isFeatureEnabled, setGuildFeature } from './services/guildFeatureService.js';
import { getServerSetup, getServerDiagnostics } from './services/serverSetupService.js';
import { listGuildBackups } from './services/firebaseBackupService.js';
import { exportGuildData } from './services/guildBackupService.js';
import { query } from './database/db.js';
import { reconcileVoiceActivity } from './services/activityLeaderboardService.js';
import { balance, claim, castFish, addMoney, transfer, bankMove, leaderboard, fishPointsLeaderboard, rollFish, saveFish, fishInventory, fishAlmanac, fishCollection, cooldownRemaining } from './services/economyService.js';
import { FISH_RARITIES, FISH_TABLE } from './config/fishRarities.js';
import { createFishCard } from './ui/fishCard.js';
import { handleFishCommand } from './commands/fishing/fish.js';
import { runPullSequence } from './services/fishingPresentation.js';
import { setLogChannel, setAuditCategoryChannel, setFishChannel, getFishChannel, ensureGuild, setVoiceChannel } from './services/guildService.js';
import { createCase, warn, recentCases } from './services/moderationService.js';
import { sendAuditLog } from './services/auditService.js';
import { setConfessionChannel, setConfessionStartNumber, getConfessionNextNumber, highestConfessionNumber } from './services/confessionService.js';
import { parseCurseWords, addCurseWords, setCurseWords, setCurseEnabled, getCurseSettings, addCurseExemptRole, removeCurseExemptRole, getCurseExemptRoles } from './services/curseService.js';
import { getMarketSnapshot, getMarketFish, formatMarketLines, recordSupply } from './services/fishMarketService.js';
import { ROD_TIERS, getRod, upgradeRod, evolveRod, getActiveEffects, getFishingBonuses, buyItem, drinkItem, itemInventory } from './services/fishingProgression.js';
import { DEFAULT_INTRODUCTION_TEMPLATE, getIntroductionStatus, getIntroductionSettings, resetIntroduction, saveIntroductionSettings, clearIntroductionRecords } from './services/introductionService.js';
import { createGiveaway, setGiveawayMessage, setGiveawayEmoji, getGiveawayByMessageId, getMostRecentEndedGiveaway, getPreviousGiveawayWinners, setGiveawayWinners, finishGiveaway } from './services/giveawayService.js';
import { selectGiveawayWinners } from './services/giveawayRandom.js';
import { getEligibleGiveawayEntrants } from './services/giveawayParticipants.js';
import { setupRules, getRules, updateRule, updateRulesBanner } from './services/rulesService.js';
import { saveTicketSettings, addTicketAccessRole, removeTicketAccessRole, getTicketAccessRoles } from './services/ticketService.js';
import { getBumpTimer, saveBumpPanel } from './services/bumpService.js';
import { setupServerInfo, getServerInfo, updateServerInfoField, updateServerInfoBanner, addServerInfoStaffRole, removeServerInfoStaffRole, getServerInfoStaffRoles } from './services/serverInfoService.js';
import { addBrainFaq, removeBrainFaq, getBrainFaqs, addRoleGuide, removeRoleGuide, getRoleGuides } from './services/brainMemoryService.js';
import { chatLevelFromXp, chatXpForNextLevel, getChatXp, addChatXpAmount, saveActivityLeaderboardSettings, getActivityLeaderboardSettings } from './services/activityLeaderboardService.js';
import { createRewardAnnouncement, listRewardAnnouncements, removeRewardAnnouncement } from './services/rewardAnnouncementService.js';
import { buildActivityLeaderboardEmbed, activityLeaderboardButtons } from './ui/activityLeaderboard.js';
import { addShopItem, removeShopItem, listShopItems, getShopItem, getShopSettings, updateShopSettings, addPurchase, listPurchases, removePurchase } from './services/serverShopService.js';
import { saveTruthOrDareSettings, getTruthOrDareSettings } from './services/truthOrDareService.js';
import { parseAutoReactEmojis, saveAutoReacts, listAutoReacts, clearAutoReacts } from './services/autoReactService.js';
import { saveTempVoiceSettings, getTempVoiceSettings } from './services/tempVoiceService.js';
import { getSpamSettings, setSpamEnabled, resetSpamWarnings } from './services/spamService.js';
import { resolveRobloxUser, saveRobloxProfile, getRobloxProfile } from './services/robloxService.js';
import { buildRobloxProfileEmbed } from './ui/robloxProfile.js';
import { normalizeMlbbUid, saveMlbbProfile, getMlbbProfile } from './services/mlbbService.js';
import { normalizeHsrUid, fetchHsrProfile, saveHsrProfile, getHsrProfile } from './services/hsrService.js';
import { buildHsrProfileEmbed } from './ui/hsrProfile.js';
import { getReactionRolePanels, getReactionRolePanel, createReactionRolePanel, addReactionRoleOption, removeReactionRoleOption, deleteReactionRolePanel } from './services/reactionRoleService.js';
import { normalizeGenshinUid, fetchGenshinProfile, saveGenshinProfile, getGenshinProfile } from './services/genshinService.js';
import { buildGenshinProfileEmbed } from './ui/genshinProfile.js';
import { seedQuizQuestions, createQuiz, getActiveQuiz, joinQuiz, getPlayers, finishQuiz } from './services/quizService.js';
import { scanGuildForRecovery, applyRecovery, UNRECOVERABLE } from './services/recoveryService.js';
const YACHIYO_PURPLE = 0x8e7dff;
const YACHIYO_BLUE = 0x4db8e8;
export const GUESS_CHARACTERS = [
  {category:'anime',name:'Sailor Moon',clues:['This character protects Earth with a magical brooch.','Her iconic hairstyle has two buns and long pigtails.']},
  {category:'games',name:'Mario',clues:['This hero wears a red cap and blue overalls.','He often rescues Princess Peach.']},
  {category:'cartoons',name:'SpongeBob SquarePants',clues:['This character lives in a pineapple under the sea.','His best friend is a pink starfish.']},
  {category:'movies',name:'Elsa',clues:['This character can create ice and snow.','She is the queen of Arendelle.']},
  {category:'general',name:'Sherlock Holmes',clues:['This character solves mysteries in London.','His companion is Dr. Watson.']},
];
const yEmbed = (title, description, color = YACHIYO_PURPLE) => new EmbedBuilder().setColor(color).setTitle(title).setDescription(description).setFooter({ text: 'Yachiyo • Cosmic server manager' });
const HELP_CATEGORIES = {
  start: {label:'Start here',description:'The essentials for every member.',body:'Welcome to Yachiyo’s Command Center.\n\nChoose a category below to see every command and a short explanation of how it works.\n\n**Yachiyo App Birthday:** <t:1785715200:D>\n**Created:** August 3, 2026\n\n`/report-bug` — Report a bug or error through Yachiyo’s official form.\n`/want-your-own-bot` — Contact Yachiyo’s creator about a custom Discord bot.\n\n♡ Some commands are limited to staff or administrators.'},
  community: {label:'Community',description:'Server information and member tools.',body:'**Community & Profiles**\n\n`/server-info` — View the Server Info hub and its interactive buttons.\n`/server-status` — View live server name, owner, members, roles, channels, and creation date.\n`/member-info [user]` — View a member’s join date, roles, and message count.\n`/roblox-user` / `/roblox-checkuser` — Save or view Roblox profiles.\n`/mlbb` / `/mlbb-checkuser` — Save or view Mobile Legends UIDs.\n`/hsr` / `/hsr-checkuser` — Save or view Honkai: Star Rail profiles.\n`/genshin` / `/genshin-checkuser` — Save or view Genshin public profiles.\n`/ping` — Check whether Yachiyo is online.\n`/help` — Reopen this command center.'},
  introductions: {label:'Introductions & Tickets',description:'Introduce yourself or contact staff.',body:'**Introductions & Tickets**\n\n`/introduction-template` — View the introduction template.\n`/introduction-panel` — Admin: refresh or edit the introduction panel.\n`/introduction-setup` — Admin: choose the introduction channel and reward role.\n`/ticket-setup` — Admin: set the ticket panel and category.\n`/ticket-role` — Admin: choose staff roles who can access tickets.\n\nUse the **Introduction** or ticket category button in the configured panel to begin.'},
  server: {label:'Server panels',description:'Rulebook, server info, logs, and emojis.',body:'**Server Panels & Setup**\n\n`/rules-setup`, `/rules-panel`, `/rules-edit`, `/rules-banner` — Build and edit the Rule Book.\n`/server-info-setup`, `/server-info-edit`, `/server-info-banner` — Build and style Server Info.\n`/server-info-staff` — Add staff roles in display order.\n`/reaction-role panel` — Admin: create and edit role panels in one manager.\n`/server-info-recount` — Admin: count readable message history.\n`/refresh-panels` — Admin: update Server Info in place and check the other panels.\n`/recover-server` — Admin: rebuild saved settings by re-reading Yachiyo’s own panels.\n`/emoji-upload` — Admin: turn image attachments into server emojis.\n`/auto-react-setup`, `/auto-react-list`, `/auto-react-clear` — Add emoji reactions to every message in selected channels.\n`/setup`, `/diagnose` — Admin: check setup and permissions.\n`/features status|set` — Admin: control leaderboards, welcome messages, and scheduled backups.\n`/backup status|export` — Admin: check the last backup or download server data.\n`/logs`, `/logs-category` — Admin: choose audit-log destinations.'},
  moderation: {label:'Moderation',description:'Warnings, filters, and channel controls.',body:'**Moderation Tools**\n\n`/warn`, `/warnings` — Staff: create or view moderation cases.\n`/kick`, `/ban`, `/unban` — Staff: manage server membership.\n`/timeout`, `/untimeout` — Staff: manage member timeouts.\n`/purge` — Staff: remove recent messages.\n`/lock`, `/unlock` — Staff: control the current channel.\n`/curse-setup`, `/curse`, `/curse-list` — Admin: manage the whole-word curse filter.\n`/spam-setup` — Admin: enable the server-wide 5-messages-per-second spam warnings.'},
  events: {label:'Giveaways and voice',description:'Giveaways, games, and voice tools.',body:'**Events, Games, and Voice**\n\n`/giveaway start` — Staff: create a giveaway with prize, duration, winners, channel, and required role.\n`/giveaway repick` — Staff: choose replacement winners randomly.\n`/quiz start` — Start a public Quiz Bee with rounds, difficulty, and topics.\n`/games` — Open the button-based games hub.\n`/guess-character` — Start a character guessing game.\n`/daily-question` — Post a daily conversation prompt.\n`/rate user` — Give a playful, non-serious community rating.\n`/leaderboard` — Switch between server-wide Chat and Voice rankings.\n`/leaderboard-reward-setup` — Admin: set roles awarded at 5,000 chat XP and 100 voice hours.\n`/announcement-reward add` — Admin: announce leaderboard, introduction, or server-shop role rewards.\n`/announcement-reward list|remove` — Admin: manage saved announcements.\n`/temp-vc-setup` — Admin: choose the Join to Create voice channel.\n`/my-voice` — Set a remembered room name/status, manage privacy, set a member limit, and control guest access.\n`/vc-join` — Admin: keep Yachiyo in a voice channel while she is online.'},
  economy: {label:'Server management',description:'Logs, panels, and configuration.',body:'**Server Management**\n\n`/logs`, `/logs-category` — Configure audit-log destinations.\n`/rules-setup`, `/rules-panel`, `/rules-edit`, `/rules-banner` — Manage the Rule Book.\n`/server-info-setup`, `/server-info-edit`, `/server-info-banner`, `/server-info-staff` — Manage Server Info.\n`/reaction-role panel` — Create and edit reaction-role panels.\n`/emoji-upload` — Create server emojis from images.'},
  brain: {label:'Yachiyo brain',description:'Offline helper, FAQ memory, and role guides.',body:'**Yachiyo’s Offline Brain**\n\nMention `@Yachiyo` for server facts, time by country, maths, public channel finding, quotes, fortunes, dice, coin flips, and more.\n\n`/brain-faq add|list|remove` — Admin: teach Yachiyo exact server answers.\n`/role-guide add|list|remove` — Admin: explain how members get roles.\n\nYachiyo answers in English, Filipino/Taglish, and selected basic language phrases. She does not use an AI API or credits.'},
};
export function buildHelpView(category='start') {
  const current=HELP_CATEGORIES[category] ?? HELP_CATEGORIES.start;
  const menu=new StringSelectMenuBuilder().setCustomId('yachiyo_help_category').setPlaceholder('Choose a command category').addOptions(Object.entries(HELP_CATEGORIES).map(([value,item])=>({label:item.label,value,description:item.description,default:value===category})));
  return {embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('YACHIYO COMMAND CENTER').setDescription(current.body).setFooter({text:'Choose a category below to explore Yachiyo’s commands.'})],components:[new ActionRowBuilder().addComponents(menu)]};
}
export const commands = [
  new SlashCommandBuilder().setName('pzarolescreate').setDescription('Create PZA class roles with colors matching their game icons.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false),
  new SlashCommandBuilder().setName('pzaupdateroles').setDescription('Update existing PZA class role colors to match their game icons.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false),
  new SlashCommandBuilder().setName('pzarolesetup').setDescription('Create or edit the Pixel Zombie Arena class role panel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Channel for a new panel; omit to edit an existing panel').addChannelTypes(ChannelType.GuildText)),
  new SlashCommandBuilder().setName('ping').setDescription('Check whether Yachiyo is online.'),
  new SlashCommandBuilder().setName('help').setDescription('Open Yachiyo’s command center.'),
  new SlashCommandBuilder().setName('yachiyo').setDescription('Open the Yachiyo website dashboard.'),
  new SlashCommandBuilder().setName('setup').setDescription('Admin: check Yachiyo setup in this server.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false),
  new SlashCommandBuilder().setName('diagnose').setDescription('Admin: check Yachiyo connection and configured channel permissions.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false),
  new SlashCommandBuilder().setName('features').setDescription('Admin: enable or disable Yachiyo features in this server.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
    .addSubcommand(s=>s.setName('status').setDescription('Show feature switches.'))
    .addSubcommand(s=>s.setName('set').setDescription('Change one feature without deleting saved data.')
      .addStringOption(o=>o.setName('feature').setDescription('Feature to change').setRequired(true).addChoices({name:'Chat and voice leaderboards',value:'activity'},{name:'Welcome messages',value:'welcome'},{name:'Scheduled backups',value:'backups'}))
      .addStringOption(o=>o.setName('state').setDescription('On or off').setRequired(true).addChoices({name:'On',value:'on'},{name:'Off',value:'off'}))),
  new SlashCommandBuilder().setName('backup').setDescription('Admin: check the last backup or export this server’s data.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
    .addSubcommand(s=>s.setName('status').setDescription('Show last successful Firebase backup.'))
    .addSubcommand(s=>s.setName('export').setDescription('Download a current JSON copy of this server’s data.')),
  new SlashCommandBuilder().setName('report-bug').setDescription('Open Yachiyo’s bug and error report form.'),
  new SlashCommandBuilder().setName('want-your-own-bot').setDescription('Contact Yachiyo’s creator about getting your own bot.'),
  new SlashCommandBuilder().setName('quiz').setDescription('Start a public Quiz Bee game.').setDMPermission(false).addSubcommand(s=>s.setName('start').setDescription('Start a Quiz Bee.').addIntegerOption(o=>o.setName('rounds').setDescription('Number of rounds').setMinValue(1).setMaxValue(50).setRequired(false)).addStringOption(o=>o.setName('difficulty').setDescription('Question difficulty').addChoices({name:'Easy',value:'easy'},{name:'Normal',value:'normal'},{name:'Hard',value:'hard'},{name:'Mixed',value:'mixed'}).setRequired(false)).addStringOption(o=>o.setName('topic').setDescription('Topic, or random').setRequired(false))).addSubcommand(s=>s.setName('stop').setDescription('Stop the active Quiz Bee.')),
  new SlashCommandBuilder().setName('games').setDescription('Open Yachiyo’s community games hub.').setDMPermission(false),
  new SlashCommandBuilder().setName('guess-character').setDescription('Start a button-based character guessing game.').setDMPermission(false),
  new SlashCommandBuilder().setName('daily-question').setDescription('Post a friendly daily conversation question.').setDMPermission(false),
  new SlashCommandBuilder().setName('rate').setDescription('Give a playful, non-serious rating.').setDMPermission(false).addUserOption(o=>o.setName('user').setDescription('Member to rate').setRequired(true)),
  new SlashCommandBuilder().setName('balance').setDescription('View your global Yachiyo balance.').addUserOption(o=>o.setName('user').setDescription('User to view').setRequired(false)),
  new SlashCommandBuilder().setName('daily').setDescription('Claim your daily cosmic allowance.'),
  new SlashCommandBuilder().setName('work').setDescription('Work for coins.'),
  new SlashCommandBuilder().setName('fish').setDescription('Go fishing for coins.'),
  new SlashCommandBuilder().setName('economy-add').setDescription('Add global coins to a user.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild).addUserOption(o=>o.setName('user').setDescription('Target').setRequired(true)).addIntegerOption(o=>o.setName('amount').setDescription('Amount').setRequired(true)),
  new SlashCommandBuilder().setName('admin-abuse').setDescription('Owner-only economy testing tools.').setDMPermission(false)
    .addSubcommand(s=>s.setName('money').setDescription('Give coins to a member.').addUserOption(o=>o.setName('user').setDescription('Target member').setRequired(true)).addIntegerOption(o=>o.setName('amount').setDescription('Coins to add').setRequired(true).setMinValue(1)))
    .addSubcommand(s=>s.setName('xp').setDescription('Give chat XP to a member.').addUserOption(o=>o.setName('user').setDescription('Target member').setRequired(true)).addIntegerOption(o=>o.setName('amount').setDescription('XP to add').setRequired(true).setMinValue(1)))
    .addSubcommand(s=>s.setName('fish').setDescription('Give a specific fish to a member.').addUserOption(o=>o.setName('user').setDescription('Target member').setRequired(true)).addStringOption(o=>o.setName('fish').setDescription('Exact fish name').setRequired(true).setAutocomplete(true))),
  new SlashCommandBuilder().setName('logs').setDescription('Set the audit-log channel.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild).addChannelOption(o=>o.setName('channel').setDescription('Text channel').setRequired(true))
  ,new SlashCommandBuilder().setName('logs-category').setDescription('Route an audit-log category to a channel.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild).addStringOption(o=>o.setName('category').setDescription('Event category').setRequired(true).addChoices({name:'Messages',value:'messages'},{name:'Message deleted',value:'message-deleted'},{name:'Message edited',value:'message-edited'},{name:'Member leave',value:'member-leave'},{name:'Kick',value:'kick'},{name:'Members',value:'members'},{name:'Moderation',value:'moderation'},{name:'Curse warnings',value:'curse'},{name:'Channels and roles',value:'server'},{name:'Confessions',value:'confessions'})).addChannelOption(o=>o.setName('channel').setDescription('Destination channel').setRequired(true))
  ,new SlashCommandBuilder().setName('welcome-setup').setDescription('Choose where Yachiyo welcomes new members.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Channel for welcome messages').setRequired(true))
  ,new SlashCommandBuilder().setName('confession').setDescription('Submit an anonymous confession.').setDMPermission(false)
  ,new SlashCommandBuilder().setName('confession-setup').setDescription('Set the confession channel, and optionally the number to start counting from.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Confession channel').setRequired(true)).addIntegerOption(o=>o.setName('start_number').setDescription('Number the next confession should use. Leave empty to continue from where it is.').setRequired(false).setMinValue(1).setMaxValue(1000000))
  ,new SlashCommandBuilder().setName('introduction-setup').setDescription('Set up the member introduction channel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Introduction channel').setRequired(true)).addRoleOption(o=>o.setName('reward_role').setDescription('Role awarded after a valid introduction').setRequired(false))
  ,new SlashCommandBuilder().setName('introduction-panel').setDescription('Refresh or edit the introduction panel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('action').setDescription('Panel action').setRequired(false).addChoices({name:'Refresh panel',value:'refresh'},{name:'Edit panel',value:'edit'}))
  ,new SlashCommandBuilder().setName('introduction-template').setDescription('View or edit the introduction template.').setDMPermission(false).addStringOption(o=>o.setName('action').setDescription('Template action').setRequired(false).addChoices({name:'View template',value:'view'},{name:'Edit template',value:'edit'}))
  ,new SlashCommandBuilder().setName('introduction-reset').setDescription('Reset a member introduction limit.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addUserOption(o=>o.setName('user').setDescription('Member to reset').setRequired(true))
  ,new SlashCommandBuilder().setName('introduction-status').setDescription('View introduction system status.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
  ,new SlashCommandBuilder().setName('introduction-reward-role').setDescription('Set or clear the introduction reward role.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addRoleOption(o=>o.setName('role').setDescription('Role to award; leave empty to clear').setRequired(false))
  ,new SlashCommandBuilder().setName('introduction-reward-cleanup').setDescription('Remove legacy introduction rewards and clear old records.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
  ,new SlashCommandBuilder().setName('emoji-upload').setDescription('Upload multiple images as server emojis.').setDefaultMemberPermissions(PermissionFlagsBits.ManageEmojisAndStickers).setDMPermission(false)
  ,new SlashCommandBuilder().setName('giveaway').setDescription('Create and manage giveaways.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild).setDMPermission(false)
    .addSubcommand(s=>s.setName('start').setDescription('Start a giveaway.').addStringOption(o=>o.setName('prize').setDescription('What is being given away').setRequired(true).setMaxLength(200)).addStringOption(o=>o.setName('duration').setDescription('Duration, e.g. 30m, 1h, 2d').setRequired(true)).addChannelOption(o=>o.setName('channel').setDescription('Giveaway channel').setRequired(true)).addIntegerOption(o=>o.setName('winners').setDescription('Number of winners').setMinValue(1).setMaxValue(20).setRequired(true)).addStringOption(o=>o.setName('emoji').setDescription('Reaction emoji members click to enter').setRequired(true).setMaxLength(100)).addUserOption(o=>o.setName('host').setDescription('Giveaway host').setRequired(false)).addRoleOption(o=>o.setName('required_role').setDescription('Role required to enter').setRequired(false)))
    .addSubcommand(s=>s.setName('repick').setDescription('Randomly choose replacement giveaway winner(s).').addStringOption(o=>o.setName('message_id').setDescription('Giveaway panel message ID; leave blank for the latest ended giveaway').setRequired(false).setMinLength(17).setMaxLength(20)))
  ,new SlashCommandBuilder().setName('rules-setup').setDescription('Set up the rulebook panel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Rulebook channel').setRequired(true)).addAttachmentOption(o=>o.setName('banner').setDescription('Optional rulebook banner image').setRequired(false))
  ,new SlashCommandBuilder().setName('rules-panel').setDescription('Refresh the rulebook panel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
  ,new SlashCommandBuilder().setName('rules-edit').setDescription('Edit a rulebook section.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addIntegerOption(o=>o.setName('section').setDescription('Section number 1-6').setMinValue(1).setMaxValue(6).setRequired(true))
  ,new SlashCommandBuilder().setName('rules-banner').setDescription('Replace the rulebook banner.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addAttachmentOption(o=>o.setName('banner').setDescription('New banner image').setRequired(true))
  ,new SlashCommandBuilder().setName('ticket-setup').setDescription('Set up the private support ticket panel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Ticket panel channel').setRequired(true)).addChannelOption(o=>o.setName('ticket_category').setDescription('Category for new ticket channels').setRequired(false))
  ,new SlashCommandBuilder().setName('ticket-role').setDescription('Manage staff roles that can access tickets.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('action').setDescription('Role action').setRequired(true).addChoices({name:'Add role',value:'add'},{name:'Remove role',value:'remove'},{name:'List roles',value:'list'})).addRoleOption(o=>o.setName('role').setDescription('Staff role').setRequired(false))
  ,new SlashCommandBuilder().setName('vc-join').setDescription('Keep Yachiyo connected to a voice channel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Voice channel').setRequired(true))
  ,new SlashCommandBuilder().setName('server-info').setDescription('View this server’s information panel.').setDMPermission(false)
  ,new SlashCommandBuilder().setName('server-info-setup').setDescription('Set up the editable server information panel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Panel channel').setRequired(true)).addAttachmentOption(o=>o.setName('banner').setDescription('Optional header banner').setRequired(false))
  ,new SlashCommandBuilder().setName('server-info-edit').setDescription('Choose one part of the server information panel to edit.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('field').setDescription('Choose what to edit').setRequired(true).addChoices({name:'Panel title',value:'title'},{name:'Welcome text',value:'description'},{name:'Extra information',value:'extra_info'},{name:'Header GIF or banner',value:'banner'})).addAttachmentOption(o=>o.setName('banner').setDescription('GIF or image used when editing the header').setRequired(false))
  ,new SlashCommandBuilder().setName('server-info-banner').setDescription('Replace the server information header banner.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addAttachmentOption(o=>o.setName('banner').setDescription('New header banner').setRequired(true))
  ,new SlashCommandBuilder().setName('server-info-staff').setDescription('Choose staff roles; add roles in the order they should appear.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('action').setDescription('What to do').setRequired(true).addChoices({name:'Add staff role',value:'add'},{name:'Remove staff role',value:'remove'},{name:'List staff roles',value:'list'})).addRoleOption(o=>o.setName('role').setDescription('Role to manage').setRequired(false))
  ,new SlashCommandBuilder().setName('server-info-recount').setDescription('Recount all readable server message history for profiles.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
  ,new SlashCommandBuilder().setName('refresh-panels').setDescription('Update the Server Info panel in place and check every other panel is still intact.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
  ,new SlashCommandBuilder().setName('recover-server').setDescription('Rebuild Yachiyo’s saved settings by reading her own panels in this server.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addBooleanOption(o=>o.setName('apply').setDescription('Write the results to the database. Leave off for a preview.').setRequired(false)).addIntegerOption(o=>o.setName('depth').setDescription('Messages to read per channel (default 2000).').setRequired(false).setMinValue(100).setMaxValue(20000))
  ,new SlashCommandBuilder().setName('brain-faq').setDescription('Manage Yachiyo’s editable server FAQ memory.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addSubcommand(s=>s.setName('add').setDescription('Save a question and answer.').addStringOption(o=>o.setName('question').setDescription('Question members may ask').setRequired(true).setMaxLength(300)).addStringOption(o=>o.setName('answer').setDescription('Yachiyo’s answer').setRequired(true).setMaxLength(1500))).addSubcommand(s=>s.setName('remove').setDescription('Remove a saved FAQ.').addIntegerOption(o=>o.setName('id').setDescription('FAQ ID from list').setRequired(true))).addSubcommand(s=>s.setName('list').setDescription('List saved FAQs.'))
  ,new SlashCommandBuilder().setName('role-guide').setDescription('Manage explanations for how members get roles.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addSubcommand(s=>s.setName('add').setDescription('Add or update a role guide.').addRoleOption(o=>o.setName('role').setDescription('Role to explain').setRequired(true)).addStringOption(o=>o.setName('description').setDescription('How members get this role').setRequired(true).setMaxLength(1000))).addSubcommand(s=>s.setName('remove').setDescription('Remove a role guide.').addRoleOption(o=>o.setName('role').setDescription('Role guide to remove').setRequired(true))).addSubcommand(s=>s.setName('list').setDescription('List role guides.'))
  ,new SlashCommandBuilder().setName('member-info').setDescription('View a member’s server profile.').setDMPermission(false).addUserOption(o=>o.setName('user').setDescription('Member to view').setRequired(false))
  ,new SlashCommandBuilder().setName('server-status').setDescription('View live server status.').setDMPermission(false)
  ,new SlashCommandBuilder().setName('tod-setup').setDescription('Set up the safe Truth or Dare game panel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Channel for the Truth or Dare panel').setRequired(true))
  ,new SlashCommandBuilder().setName('tod-panel').setDescription('Refresh the Truth or Dare game panel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
  ,new SlashCommandBuilder().setName('auto-react-setup').setDescription('Make Yachiyo react to every member message in a channel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Channel to auto-react in').setRequired(true)).addStringOption(o=>o.setName('emojis').setDescription('Emoji list, separated with commas or spaces (max 20)').setRequired(true).setMaxLength(1000))
  ,new SlashCommandBuilder().setName('auto-react-list').setDescription('View every auto-react channel and emoji list.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
  ,new SlashCommandBuilder().setName('auto-react-clear').setDescription('Turn off auto-reactions in one channel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Channel to turn off').setRequired(true))
  ,new SlashCommandBuilder().setName('temp-vc-setup').setDescription('Set the Join to Create voice channel.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Members join this to create their own VC').addChannelTypes(ChannelType.GuildVoice).setRequired(true)).addChannelOption(o=>o.setName('category').setDescription('Optional category for created voice channels').addChannelTypes(ChannelType.GuildCategory).setRequired(false))
  ,new SlashCommandBuilder().setName('temp-vc-panel').setDescription('View the current Join to Create VC setup.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
  ,new SlashCommandBuilder().setName('my-voice').setDescription('Manage your voice room, privacy, capacity, and guests.').setDMPermission(false)
  // `/my-vc` is intentionally omitted: keep only the canonical `/my-voice` command registered.
  ,new SlashCommandBuilder().setName('roblox-user').setDescription('Save and verify your Roblox username.').setDMPermission(false).addStringOption(o=>o.setName('username').setDescription('Your Roblox username, not display name').setRequired(true).setMaxLength(20))
  ,new SlashCommandBuilder().setName('roblox-checkuser').setDescription('View a member’s saved Roblox profile.').setDMPermission(false).addUserOption(o=>o.setName('user').setDescription('Discord member to check').setRequired(true))
  ,new SlashCommandBuilder().setName('mlbb').setDescription('Save your Mobile Legends: Bang Bang player UID.').setDMPermission(false).addStringOption(o=>o.setName('uid').setDescription('Your numeric MLBB player UID').setRequired(true).setMaxLength(20))
  ,new SlashCommandBuilder().setName('mlbb-checkuser').setDescription('View a member’s saved Mobile Legends UID.').setDMPermission(false).addUserOption(o=>o.setName('user').setDescription('Discord member to check').setRequired(true))
  ,new SlashCommandBuilder().setName('hsr').setDescription('Save and verify your Honkai: Star Rail UID.').setDMPermission(false).addStringOption(o=>o.setName('uid').setDescription('Your 9-digit HSR UID').setRequired(true).setMaxLength(9))
  ,new SlashCommandBuilder().setName('hsr-checkuser').setDescription('View a member’s detailed Honkai: Star Rail profile.').setDMPermission(false).addUserOption(o=>o.setName('user').setDescription('Discord member to check').setRequired(true))
  ,new SlashCommandBuilder().setName('genshin').setDescription('Save and verify your Genshin Impact UID.').setDMPermission(false).addStringOption(o=>o.setName('uid').setDescription('Your 9-digit Genshin UID').setRequired(true).setMaxLength(9))
  ,new SlashCommandBuilder().setName('genshin-checkuser').setDescription('View a member’s Genshin public profile.').setDMPermission(false).addUserOption(o=>o.setName('user').setDescription('Discord member to check').setRequired(true))
  ,new SlashCommandBuilder().setName('reaction-role').setDescription('Manage and repair reaction-role panels.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addSubcommand(s=>s.setName('panel').setDescription('Open the reaction-role panel manager.')).addSubcommand(s=>s.setName('setup').setDescription('Build a panel step by step in chat.')).addSubcommand(s=>s.setName('repair').setDescription('Reuse an existing Yachiyo panel without rebuilding it.').addStringOption(o=>o.setName('message').setDescription('Discord message link or saved message ID').setRequired(true)))
  ,new SlashCommandBuilder().setName('fish-setup').setDescription('Set the only channel where fishing is allowed.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addChannelOption(o=>o.setName('channel').setDescription('Fishing channel').setRequired(true))
  ,new SlashCommandBuilder().setName('curse-setup').setDescription('Save curse words and activate the server filter.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('words').setDescription('Comma or newline separated words, in any language.').setRequired(true))
  ,new SlashCommandBuilder().setName('curse').setDescription('Activate, deactivate, or view the curse filter.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('action').setDescription('Filter action').setRequired(true).addChoices({name:'Activate',value:'on'},{name:'Deactivate',value:'off'},{name:'View status',value:'status'}))
  ,new SlashCommandBuilder().setName('curse-list').setDescription('View the saved curse words.').setDMPermission(false)
  ,new SlashCommandBuilder().setName('curse-exempt-role').setDescription('Manage roles exempt from the curse filter.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('action').setDescription('Exemption action').setRequired(true).addChoices({name:'Add exempt role',value:'add'},{name:'Remove exempt role',value:'remove'},{name:'List exempt roles',value:'list'})).addRoleOption(o=>o.setName('role').setDescription('Role to exempt or remove').setRequired(false))
  ,new SlashCommandBuilder().setName('spam-setup').setDescription('Manage server-wide rapid-message spam protection.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('action').setDescription('Spam protection action').setRequired(true).addChoices({name:'Activate',value:'on'},{name:'Deactivate',value:'off'},{name:'View status',value:'status'},{name:'Reset member warnings',value:'reset'})).addUserOption(o=>o.setName('user').setDescription('Member whose spam warnings should be reset').setRequired(false))
  ,new SlashCommandBuilder().setName('warn').setDescription('Warn a member.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('Member').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(false))
  ,new SlashCommandBuilder().setName('warnings').setDescription('View recent warnings and cases.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('Member').setRequired(true))
  ,new SlashCommandBuilder().setName('kick').setDescription('Kick a member.').setDefaultMemberPermissions(PermissionFlagsBits.KickMembers).addUserOption(o=>o.setName('user').setDescription('Member').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(false))
  ,new SlashCommandBuilder().setName('ban').setDescription('Ban a member.').setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addUserOption(o=>o.setName('user').setDescription('Member').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(false))
  ,new SlashCommandBuilder().setName('timeout').setDescription('Timeout a member.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('Member').setRequired(true)).addIntegerOption(o=>o.setName('minutes').setDescription('Minutes, max 28 days').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(false))
  ,new SlashCommandBuilder().setName('purge').setDescription('Delete recent messages.').setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages).addIntegerOption(o=>o.setName('amount').setDescription('1–100').setRequired(true))
  ,new SlashCommandBuilder().setName('pay').setDescription('Transfer global coins.').addUserOption(o=>o.setName('user').setDescription('Recipient').setRequired(true)).addIntegerOption(o=>o.setName('amount').setDescription('Amount').setRequired(true))
  ,new SlashCommandBuilder().setName('deposit').setDescription('Move coins into your bank.').addIntegerOption(o=>o.setName('amount').setDescription('Amount').setRequired(true))
  ,new SlashCommandBuilder().setName('withdraw').setDescription('Withdraw coins from your bank.').addIntegerOption(o=>o.setName('amount').setDescription('Amount').setRequired(true))
  ,new SlashCommandBuilder().setName('yachiyo-mode').setDescription('Turn Yachiyo features off or on; VC Join and Create VC stay active.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addStringOption(o=>o.setName('action').setDescription('Choose VC-only mode, resume, or check status').setRequired(true).addChoices({name:'Off • VC only',value:'off'},{name:'On • all features',value:'on'},{name:'Status',value:'status'}))
  ,new SlashCommandBuilder().setName('leaderboard').setDescription('View this server’s chat or voice leaderboard.').setDMPermission(false).addStringOption(o=>o.setName('type').setDescription('Choose Chat or Voice').setRequired(false).addChoices({name:'Chat • 1 XP per message',value:'chat'},{name:'Voice • time in channel',value:'voice'}))
  ,new SlashCommandBuilder().setName('leaderboard-reward-setup').setDescription('Choose reward roles for chat XP and voice-time milestones.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false).addRoleOption(o=>o.setName('chat_role').setDescription('Role awarded at 5,000 chat XP').setRequired(true)).addRoleOption(o=>o.setName('voice_role').setDescription('Role awarded at 100 voice hours').setRequired(true))
  ,new SlashCommandBuilder().setName('announcement-reward').setDescription('Manage announcements for earned role rewards.').setDefaultMemberPermissions(PermissionFlagsBits.Administrator).setDMPermission(false)
    .addSubcommand(s=>s.setName('add').setDescription('Choose a default reward announcement or create your own.').addStringOption(o=>o.setName('category').setDescription('Use a preset or create a custom announcement').setRequired(true).addChoices({name:'Use default',value:'default'},{name:'Make one',value:'custom'})).addChannelOption(o=>o.setName('channel').setDescription('Where Yachiyo should announce it').setRequired(true).addChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement)).addStringOption(o=>o.setName('default_reward').setDescription('Pick which leaderboard default to use').setRequired(false).addChoices({name:'Chat • 5,000 XP',value:'leaderboard_chat'},{name:'Voice • 100 hours',value:'leaderboard_voice'})).addStringOption(o=>o.setName('condition').setDescription('For Make one: what earns this reward').setRequired(false).addChoices({name:'Chat leaderboard • 5,000 XP',value:'leaderboard_chat'},{name:'Voice leaderboard • 100 hours',value:'leaderboard_voice'},{name:'Introduction reward',value:'introduction'},{name:'Server shop purchase',value:'server_shop'})).addStringOption(o=>o.setName('title').setDescription('For Make one: announcement title').setRequired(false).setMaxLength(100)).addRoleOption(o=>o.setName('role').setDescription('For Make one: the role being awarded; defaults use configured role').setRequired(false)).addStringOption(o=>o.setName('message').setDescription('For Make one: message; supports {user} and {role}').setRequired(false).setMaxLength(1200)))
    .addSubcommand(s=>s.setName('list').setDescription('View your saved role reward announcements.'))
    .addSubcommand(s=>s.setName('remove').setDescription('Remove a saved announcement by its ID.').addIntegerOption(o=>o.setName('id').setDescription('ID shown by /announcement-reward list').setRequired(true).setMinValue(1)))
  ,new SlashCommandBuilder().setName('level').setDescription('View your chat level and XP.').setDMPermission(false)
  ,new SlashCommandBuilder().setName('unlock').setDescription('Unlock the current channel.').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  ,new SlashCommandBuilder().setName('lock').setDescription('Lock the current channel.').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  ,new SlashCommandBuilder().setName('unban').setDescription('Unban a user.').setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addStringOption(o=>o.setName('user_id').setDescription('User ID').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(false))
  ,new SlashCommandBuilder().setName('untimeout').setDescription('Remove a member timeout.').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('Member').setRequired(true))
  ,new SlashCommandBuilder().setName('fishinventory').setDescription('View your caught fish collection.')
  ,new SlashCommandBuilder().setName('fishalmanac').setDescription('View your fishing discoveries.')
  ,new SlashCommandBuilder().setName('give').setDescription('Give global coins to another user.').addUserOption(o=>o.setName('user').setDescription('Recipient').setRequired(true)).addIntegerOption(o=>o.setName('amount').setDescription('Amount').setRequired(true))
  ,new SlashCommandBuilder().setName('gamble').setDescription('Risk coins for a chance at a larger reward.').addIntegerOption(o=>o.setName('amount').setDescription('Amount').setRequired(true)).addStringOption(o=>o.setName('multiplier').setDescription('Choose your risk and reward multiplier.').setRequired(true).addChoices({name:'x1.5 • Safe • 65% chance',value:'1.5'},{name:'x2 • Balanced • 45% chance',value:'2'},{name:'x3 • Risky • 25% chance',value:'3'}))
  ,new SlashCommandBuilder().setName('rob').setDescription('Attempt to rob another user.').addUserOption(o=>o.setName('user').setDescription('Target').setRequired(true))
  ,new SlashCommandBuilder().setName('fishprofile').setDescription('View a global fishing profile.').addUserOption(o=>o.setName('user').setDescription('User').setRequired(false))
  ,new SlashCommandBuilder().setName('fishleaderboard').setDescription('View the global fishing leaderboard.')
  ,new SlashCommandBuilder().setName('server-shop').setDescription('View or manage the server role shop.').setDMPermission(false).addSubcommand(s=>s.setName('view').setDescription('View roles sold by this server.')).addSubcommand(s=>s.setName('guide').setDescription('View the shop guide.')).addSubcommand(s=>s.setName('buy').setDescription('Buy an unlocked server role.').addRoleOption(o=>o.setName('role').setDescription('Role to buy').setRequired(true))).addSubcommand(s=>s.setName('add').setDescription('Admin: add or update a role in the shop.').addRoleOption(o=>o.setName('role').setDescription('Role to sell').setRequired(true)).addIntegerOption(o=>o.setName('price').setDescription('Price in coins').setRequired(true).setMinValue(1)).addIntegerOption(o=>o.setName('level').setDescription('Required chat level').setRequired(true).setMinValue(1)).addBooleanOption(o=>o.setName('premium').setDescription('Make this a premium role').setRequired(false))).addSubcommand(s=>s.setName('remove').setDescription('Admin: remove a role from the shop.').addRoleOption(o=>o.setName('role').setDescription('Role to remove').setRequired(true))).addSubcommand(s=>s.setName('settings').setDescription('Admin: edit guide and premium restriction.').addStringOption(o=>o.setName('guide').setDescription('Guide text').setRequired(false)).addBooleanOption(o=>o.setName('one_premium').setDescription('Allow only one premium role equipped').setRequired(false)))
  ,new SlashCommandBuilder().setName('server-inventory').setDescription('View your purchased server shop roles.').setDMPermission(false)
  ,new SlashCommandBuilder().setName('fishshop').setDescription('Open the cosmic fish shop.')
  ,new SlashCommandBuilder().setName('fishrod').setDescription('View or upgrade your fishing rod.').addStringOption(o=>o.setName('action').setDescription('Rod action').setRequired(false).addChoices({name:'View rod',value:'view'},{name:'Upgrade rod',value:'upgrade'},{name:'Evolve rod',value:'evolve'}))
  ,new SlashCommandBuilder().setName('fishstatuseffects').setDescription('View active fishing effects.')
  ,new SlashCommandBuilder().setName('fishdrink').setDescription('Drink a fishing buff.').addStringOption(o=>o.setName('item').setDescription('Buff drink').setRequired(true).addChoices({name:'Luck drink • 5 minutes',value:'luck_drink'},{name:'Value drink • 5 minutes',value:'value_drink'}))
  ,new SlashCommandBuilder().setName('fishmarket').setDescription('View the changing fish market.')
  ,new SlashCommandBuilder().setName('fishaquarium').setDescription('Open your personal fish aquarium.')
  ,new SlashCommandBuilder().setName('fishbattle').setDescription('Battle your equipped fish.')
  ,new SlashCommandBuilder().setName('fishbattlepvp').setDescription('Challenge another fisher.').addUserOption(o=>o.setName('user').setDescription('Opponent').setRequired(true))
].filter(c=>!['balance','daily','work','fish','economy-add','admin-abuse','pay','deposit','withdraw','level','fish-setup','fishinventory','fishalmanac','give','gamble','rob','fishprofile','fishleaderboard','server-shop','server-inventory','fishshop','fishrod','fishstatuseffects','fishdrink','fishmarket','fishaquarium','fishbattle','fishbattlepvp','bump-panel','bump-status'].includes(c.name)).map(c=>c.toJSON());
export async function handleCommand(interaction) {
  const name=interaction.commandName;
  if (['setup','diagnose','features','backup'].includes(name)) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return interaction.reply({content:'Only server administrators can use this command.',ephemeral:true});
    await interaction.deferReply({ephemeral:true});
    if (name==='setup') {
      const report=await getServerSetup(interaction.guild);
      const lines=report.checks.map(check=>`${check.ready?'✓':'○'} **${check.name}** · ${check.ready?'Ready':`Use \`${check.command}\``}`);
      return interaction.editReply({embeds:[yEmbed('☾ YACHIYO SETUP',`${report.paused?'VC-only mode is active.\n\n':''}${lines.join('\n')}\n\nRun \`/diagnose\` to check permissions and \`/features status\` to see what is enabled.`)]});
    }
    if (name==='diagnose') {
      const report=await getServerDiagnostics(interaction.guild);
      const lines=report.checks.map(check=>`${check.ok?'✓':'⚠'} **${check.name}** · ${check.ok?'OK':check.detail}`);
      return interaction.editReply({embeds:[yEmbed('☾ YACHIYO DIAGNOSTICS',`${lines.join('\n')}\n\nFeature switches: ${Object.entries(report.features).map(([feature,on])=>`${feature} ${on?'on':'off'}`).join(' · ')}`)]});
    }
    if (name==='features') {
      if (interaction.options.getSubcommand()==='set') {
        const feature=interaction.options.getString('feature'), enabled=interaction.options.getString('state')==='on';
        await setGuildFeature(interaction.guildId,feature,enabled);
        if (feature==='activity' && !enabled) await reconcileVoiceActivity(interaction.guildId,[]);
        if (feature==='activity' && enabled && !isGuildPaused(interaction.guildId)) {
          const active=[...interaction.guild.voiceStates.cache.values()].filter(state=>state.channelId && !state.member?.user.bot).map(state=>state.id);
          await reconcileVoiceActivity(interaction.guildId,active);
        }
      }
      return interaction.editReply({embeds:[yEmbed('☾ YACHIYO FEATURES',Object.entries(guildFeatures(interaction.guildId)).map(([feature,on])=>`**${feature}** · ${on?'On':'Off'}`).join('\n')+'\n\nSaved data is kept when a feature is off. VC Join and Create VC stay available.')]});
    }
    if (interaction.options.getSubcommand()==='status') {
      const latest=(await listGuildBackups(interaction.guildId))[0];
      return interaction.editReply({embeds:[yEmbed('☾ BACKUP STATUS',latest?`Last successful backup: <t:${Math.floor(new Date(latest.exportedAt).getTime()/1000)}:F>\n**${latest.tableCount} tables** saved.\n\nUse \`/backup export\` to download a current copy.`:'No successful Firebase backup is recorded for this server. Use `/backup export` to save a current copy.')]});
    }
    const backup=await exportGuildData(interaction.guildId);
    const file=Buffer.from(JSON.stringify(backup,null,2));
    if (file.length>8_000_000) return interaction.editReply('This backup exceeds 8 MB. Download it from the Yachiyo website instead.');
    return interaction.editReply({content:`Current server data exported: **${Object.keys(backup.tables).length} tables**. Keep this file private.`,files:[new AttachmentBuilder(file,{name:`yachiyo-${interaction.guildId}-${Date.now()}.json`})]});
  }
  if (!isFeatureEnabled(interaction.guildId,'activity') && ['leaderboard','leaderboard-reward-setup'].includes(name)) return interaction.reply({content:'Leaderboards are off in this server. An admin can use `/features set` to enable them.',ephemeral:true});
  if (name==='yachiyo-mode') {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return interaction.reply({content:'Only server administrators can change Yachiyo’s mode.',ephemeral:true});
    const action=interaction.options.getString('action');
    if (action==='status') return interaction.reply({content:isGuildPaused(interaction.guildId)?'Yachiyo is paused here. VC Join and Create VC stay active; saved data is kept.':'Yachiyo is active in this server.',ephemeral:true});
    await interaction.deferReply({ephemeral:true});
    if (action==='off') {
      await query(`UPDATE guild_member_activity SET voice_seconds=voice_seconds+GREATEST(0,EXTRACT(EPOCH FROM (NOW()-voice_started_at))::BIGINT),voice_started_at=NULL,updated_at=NOW() WHERE guild_id=$1 AND voice_started_at IS NOT NULL`,[interaction.guildId]);
      await setGuildPaused(interaction.guildId,true);
      return interaction.editReply('Yachiyo is now in VC-only mode here. VC Join and Create VC remain active. Existing data is saved; leaderboard activity will not be recorded.');
    }
    await setGuildPaused(interaction.guildId,false);
    if (isFeatureEnabled(interaction.guildId,'activity')) {
      const activeIds=[...interaction.guild.voiceStates.cache.values()].filter(state=>state.channelId && !state.member?.user.bot).map(state=>state.id);
      await reconcileVoiceActivity(interaction.guildId,activeIds);
    }
    return interaction.editReply('Yachiyo is active again. Saved data is ready to use.');
  }
  await ensureGuild(interaction.guildId);
  if (name==='yachiyo') return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('🍓 Yachiyo Dashboard').setDescription('Open the cute Yachiyo website to manage your server, view backups, check setup, and explore commands.')],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('OPEN YACHIYO WEBSITE').setEmoji('🐰').setStyle(ButtonStyle.Link).setURL('https://sereiatalia.github.io/Yachiyo-Website/'))]});
  if (name==='report-bug') return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('☾ Report a bug or error').setDescription('Found something that is not working correctly? Please use the form below to send the details to Yachiyo’s developer.\n\nInclude what you were trying to do, what happened, and any useful screenshots or error messages.' ).setFooter({text:'Yachiyo • Thank you for helping improve the app.'})],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('REPORT HERE').setStyle(ButtonStyle.Link).setURL('https://docs.google.com/forms/d/e/1FAIpQLSfAF3EVdTzeAm51EjUxOf6fMvpXdJvxCAAVE9yCMf0OBNNRsg/viewform?usp=sharing&ouid=110698965186717204096'))]});
  if (name==='want-your-own-bot') return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('☾ Want your own bot?').setDescription('Would you like a custom Discord bot for your own community?\n\nMessage Yachiyo’s creator on Telegram to discuss your idea and requirements.\n\n୨୧ A small fee may apply depending on the workload, features, and time needed for your bot. We’ll discuss everything clearly before starting.').setFooter({text:'Yachiyo • Created by. Sereia'})],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('MESSAGE ON TELEGRAM').setStyle(ButtonStyle.Link).setURL('https://t.me/sereiatalia'))]});
  if (name==='quiz') {
    await seedQuizQuestions();
    const action=interaction.options.getSubcommand();
    const active=await getActiveQuiz(interaction.guildId,interaction.channelId);
    if (action==='stop') { if(!active) return interaction.reply({content:'There is no active Quiz Bee in this channel.',ephemeral:true}); if(active.host_id!==interaction.user.id) return interaction.reply({content:'Only the Quiz Bee host can stop this game.',ephemeral:true}); const players=await finishQuiz(active.id); return interaction.reply({embeds:[yEmbed('☾ Quiz Bee finished',players.length?players.map((p,i)=>`${i<3?['🥇','🥈','🥉'][i]:'✦'} <@${p.user_id}> — **${p.score} point${p.score===1?'':'s'}**`).join('\n'):'No players joined.',0xf3a6c7)]}); }
    if(active) return interaction.reply({content:'A Quiz Bee is already active in this channel. Join it from the panel below.',ephemeral:true});
    const session=await createQuiz({guildId:interaction.guildId,channelId:interaction.channelId,hostId:interaction.user.id,rounds:interaction.options.getInteger('rounds')??10,difficulty:interaction.options.getString('difficulty')??'mixed',topic:(interaction.options.getString('topic')||'random').toLowerCase()});
    return interaction.reply({embeds:[yEmbed('☾ QUIZ BEE LOBBY',`Host: <@${session.host_id}>\nRounds: **${session.rounds}**\nDifficulty: **${session.difficulty}**\nTopic: **${session.topic}**\n\nJoin the game below, then the host can begin the first round.`)],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('quiz_join:'+session.id).setLabel('Join Quiz').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('quiz_start:'+session.id).setLabel('Start Quiz').setStyle(ButtonStyle.Success),new ButtonBuilder().setCustomId('quiz_stop:'+session.id).setLabel('Stop Quiz').setStyle(ButtonStyle.Danger))]});
  }
  if (name==='games') return interaction.reply({embeds:[yEmbed('☾ YACHIYO GAMES', 'Choose a game below. Games are for fun and do not use coins, XP, or economy data.',0xf3a6c7)],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('games_quiz').setLabel('Quiz Bee').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('games_guess').setLabel('Guess Character').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('games_question').setLabel('Question').setStyle(ButtonStyle.Success),new ButtonBuilder().setCustomId('games_daily').setLabel('Daily Question').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('games_rate').setLabel('Rate User').setStyle(ButtonStyle.Secondary))]});
  if (name==='guess-character') return interaction.reply({embeds:[yEmbed('✦ GUESS THE CHARACTER','Choose a category, then use **Submit Guess** to answer. The clues are visible to everyone.',0xf3a6c7)],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('guess_new:random').setLabel('Start Random').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('guess_new:anime').setLabel('Anime').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('guess_new:games').setLabel('Games').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('guess_new:movies').setLabel('Movies').setStyle(ButtonStyle.Secondary))]});
  if (name==='daily-question') return interaction.reply({embeds:[yEmbed('☾ DAILY QUESTION','If you could instantly master one school subject, which would you choose and why?',0xf3a6c7)],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('daily_question_next').setLabel('New Question').setStyle(ButtonStyle.Secondary))]});
  if (name==='rate') { const user=interaction.options.getUser('user'); if(user.id===interaction.user.id) return interaction.reply({content:'You are already wonderful without a rating. ♡',ephemeral:true}); const categories=[['Vibe',70,99],['Kindness',75,100],['Creativity',65,100],['Energy',70,98]], lines=categories.map(([label,min,max])=>`${label}: **${Math.floor(Math.random()*(max-min+1))+min}/100**`); return interaction.reply({embeds:[yEmbed('✦ PLAYFUL MEMBER RATING',`A completely non-serious rating for ${user}.\n\n${lines.join('\n')}\n\n♡ Just for fun—no sensitive traits are rated.`,0xf3a6c7)]}); }
  const disabledEconomyCommands = new Set(['balance','daily','work','fish','economy-add','admin-abuse','pay','deposit','withdraw','level','fish-setup','fishinventory','fishalmanac','give','gamble','rob','fishprofile','fishleaderboard','server-shop','server-inventory','fishshop','fishrod','fishstatuseffects','fishdrink','fishmarket','fishaquarium','fishbattle','fishbattlepvp']);
  if (disabledEconomyCommands.has(name)) return interaction.reply({content:'This economy and fishing feature has moved to Kaguya-App.',ephemeral:true});
  if(name==='server-shop' && interaction.options.getSubcommand()==='view') { const items=await listShopItems(interaction.guildId); return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('Server Role Shop').setDescription(items.length?items.map(item=>(item.premium?'**Premium**':'**Standard**')+' · <@&'+item.role_id+'>\nPrice: **'+Number(item.price).toLocaleString()+' coins** · Unlocks at **Level '+item.required_level+'**').join('\n\n'):'The server shop is currently empty.')],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('server_shop_inventory').setLabel('View Inventory').setStyle(ButtonStyle.Primary))]}); }
  if(name==='server-shop' && interaction.options.getSubcommand()==='add') { if(!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return interaction.reply({content:'Only administrators can manage the server shop.',ephemeral:true}); const role=interaction.options.getRole('role'), price=interaction.options.getInteger('price'), level=interaction.options.getInteger('level'), premium=interaction.options.getBoolean('premium')??false; if(!role.editable) return interaction.reply({content:'Yachiyo cannot assign that role. Move her bot role above it.',ephemeral:true}); await addShopItem(interaction.guildId,role.id,role.name,price,level,premium); return interaction.reply({content:'Added '+role+' to the shop. Unlock: **Level '+level+'** · Price: **'+price.toLocaleString()+' coins** · '+(premium?'Premium role':'Standard role')+'.',ephemeral:true}); }
  if(name==='server-inventory') { const items=await listPurchases(interaction.guildId,interaction.user.id); const owned=items.filter(item=>interaction.member.roles.cache.has(item.role_id)); return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('Server Inventory').setDescription(owned.length?owned.map(item=>(item.premium?'Premium · ':'')+'<@&'+item.role_id+'>').join('\n'):'Your server shop inventory is empty.')],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('server_shop_unequip_premium').setLabel('Unequip Premium').setStyle(ButtonStyle.Secondary))],ephemeral:true}); }
  if(name==='server-shop' && interaction.options.getSubcommand()==='guide') { const settings=await getShopSettings(interaction.guildId); return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('Shop Guide').setDescription(settings.guide)],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('server_shop_inventory').setLabel('View Inventory').setStyle(ButtonStyle.Primary))]}); }
  if(name==='server-shop' && interaction.options.getSubcommand()==='settings') { if(!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return interaction.reply({content:'Only administrators can edit the shop guide.',ephemeral:true}); const current=await getShopSettings(interaction.guildId); await updateShopSettings(interaction.guildId,interaction.options.getString('guide')??current.guide,interaction.options.getBoolean('one_premium')??current.one_premium_only); return interaction.reply({content:'Shop guide and premium-role restriction updated.',ephemeral:true}); }
  if(name==='admin-abuse') {
    const allowedId=process.env.ADMIN_ABUSE_USER_ID?.trim();
    if(!allowedId || interaction.user.id!==allowedId) return interaction.reply({content:'This private admin tool is not enabled for your account.',ephemeral:true});
    const action=interaction.options.getSubcommand(), target=interaction.options.getUser('user');
    if(action==='money') { const amount=interaction.options.getInteger('amount'); const b=await addMoney(target.id,amount,'admin_abuse'); return interaction.reply({content:'Added **'+amount.toLocaleString()+'** coins to '+target+'. Wallet: **'+Number(b.wallet).toLocaleString()+'**.',ephemeral:true}); }
    if(action==='xp') { const xp=await addChatXpAmount(interaction.guildId,target.id,interaction.options.getInteger('amount')); return interaction.reply({content:'Added XP to '+target+'. Chat XP: **'+xp.toLocaleString()+'**.',ephemeral:true}); }
    const fishName=interaction.options.getString('fish'); const fish=FISH_TABLE.find(item=>item.name.toLowerCase()===fishName.toLowerCase()); if(!fish) return interaction.reply({content:'Fish not found. Use the exact name from `/fishalmanac`.',ephemeral:true}); await saveFish(target.id,fish); return interaction.reply({content:'Gave **'+fish.name+'** ('+fish.rarity+') to '+target+'.',ephemeral:true});
  }
  const adminOnly=['economy-add','logs','announcement-reward','confession-setup','introduction-setup','introduction-panel','introduction-reset','introduction-status','fish-setup','curse-setup','curse','curse-exempt-role','spam-setup','warn','warnings','kick','ban','timeout','purge','lock','unlock','unban','untimeout','vc-join','ticket-role','server-info-setup','server-info-edit','server-info-banner','server-info-staff','server-info-recount','refresh-panels','recover-server','brain-faq','role-guide','tod-setup','tod-panel','auto-react-setup','auto-react-list','auto-react-clear','temp-vc-setup','temp-vc-panel','reaction-role'];
  if(name==='help') return interaction.reply(buildHelpView());
  if(name==='reaction-role' && interaction.options.getSubcommand()==='panel') return interaction.reply({content:'୨୧ Opening the Reaction Role Manager...',components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('rr_create').setLabel('Create Panel').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('rr_edit_choose').setLabel('Edit Panel').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('rr_list').setLabel('List Panels').setStyle(ButtonStyle.Secondary))],ephemeral:true});
  if(name==='reaction-role' && interaction.options.getSubcommand()==='setup') return interaction.client.emit('reactionRoleWizardStart', interaction);
  if(name==='reaction-role' && interaction.options.getSubcommand()==='repair') return interaction.client.emit('reactionRoleRepair', interaction);
  if(name==='server-shop') {
    const action=interaction.options.getSubcommand();
    if(['add','remove'].includes(action) && !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return interaction.reply({content:'🛡️ Only server administrators can manage the server shop.',ephemeral:true});
    if(action==='add') { const role=interaction.options.getRole('role'), price=interaction.options.getInteger('price'), level=interaction.options.getInteger('level'); if(!role.editable) return interaction.reply({content:'Yachiyo cannot assign that role. Move her bot role above it.',ephemeral:true}); await addShopItem(interaction.guildId,role.id,role.name,price,level); return interaction.reply({content:'✅ '+role+' was added to the server shop for **'+price.toLocaleString()+'** coins at **Level '+level+'**.',ephemeral:true}); }
    if(action==='remove') { const role=interaction.options.getRole('role'); await removeShopItem(interaction.guildId,role.id); return interaction.reply({content:'✅ '+role+' was removed from the server shop.',ephemeral:true}); }
    const items=await listShopItems(interaction.guildId); if(action==='view') return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('✦ Server Role Shop').setDescription(items.length?items.map(item=>'<@&'+item.role_id+'> — **'+Number(item.price).toLocaleString()+'** coins · requires **Level '+item.required_level+'**').join('\n'):'The server shop is currently empty.')]});
    const item=await getShopItem(interaction.guildId,interaction.options.getRole('role').id);
    if(!item) return interaction.reply({content:'That role is not sold in the server shop.',ephemeral:true});
    const level=chatLevelFromXp(await getChatXp(interaction.guildId,interaction.user.id));
    if(level<Number(item.required_level)) return interaction.reply({content:'You need **Level '+item.required_level+'** to unlock that role. Your current level is **'+level+'**.',ephemeral:true});
    const b=await balance(interaction.user.id);
    if(Number(b.wallet)<Number(item.price)) return interaction.reply({content:'You need **'+Number(item.price).toLocaleString()+'** coins. Your wallet has **'+Number(b.wallet).toLocaleString()+'**.',ephemeral:true});
    const role=await interaction.guild.roles.fetch(item.role_id).catch(()=>null);
    if(!role?.editable) return interaction.reply({content:'Yachiyo cannot assign that role right now.',ephemeral:true});
    const alreadyHadRole=interaction.member.roles.cache.has(role.id);
    await addMoney(interaction.user.id,-Number(item.price),'server_shop');
    await interaction.member.roles.add(role,'Purchased server shop role');
    if(!alreadyHadRole) await interaction.client.announceRoleReward?.(interaction.guild,interaction.member,role,'server_shop').catch(error=>console.error('[REWARD_ANNOUNCEMENT]',error));
    return interaction.reply({content:'✅ You purchased '+role+' for **'+Number(item.price).toLocaleString()+'** coins!',ephemeral:true});
  }
  if(name==='tod-setup') { await saveTruthOrDareSettings(interaction.guildId,interaction.options.getChannel('channel').id); await interaction.reply({content:'✅ Truth or Dare panel saved and refreshed.',ephemeral:true}); return interaction.client.emit('truthOrDarePanelRefresh',interaction.guildId); }
  if(name==='tod-panel') { if(!await getTruthOrDareSettings(interaction.guildId)) return interaction.reply({content:'Run `/tod-setup` first.',ephemeral:true}); await interaction.reply({content:'✅ Refreshing the Truth or Dare panel.',ephemeral:true}); return interaction.client.emit('truthOrDarePanelRefresh',interaction.guildId); }
  if(adminOnly.includes(name) && !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return interaction.reply({content:'🛡️ Only server administrators can use this command.',ephemeral:true});
  if(name==='auto-react-setup') { const channel=interaction.options.getChannel('channel'); if(!channel?.isTextBased()) return interaction.reply({content:'Choose a text channel.',ephemeral:true}); if(!channel.permissionsFor(interaction.guild.members.me)?.has(PermissionFlagsBits.AddReactions)) return interaction.reply({content:'Yachiyo needs the **Add Reactions** permission in '+channel+' first.',ephemeral:true}); try { const emojis=parseAutoReactEmojis(interaction.options.getString('emojis')); await saveAutoReacts(interaction.guildId,channel.id,emojis); return interaction.reply({content:'✅ Auto-reactions saved for '+channel+'.\n**'+emojis.length+' emoji'+(emojis.length===1?'':'s')+'**: '+emojis.join(' '),ephemeral:true}); } catch(error) { return interaction.reply({content:'⚠️ '+error.message,ephemeral:true}); } }
  if(name==='auto-react-list') { const settings=await listAutoReacts(interaction.guildId); return interaction.reply({content:settings.length?'✦ **Auto-react channels**\n'+settings.map(item=>'<#'+item.channel_id+'> — '+(item.emojis??[]).join(' ')).join('\n'):'No auto-reactions are set up yet.',ephemeral:true}); }
  if(name==='auto-react-clear') { const channel=interaction.options.getChannel('channel'); await clearAutoReacts(interaction.guildId,channel.id); return interaction.reply({content:'✅ Auto-reactions turned off for '+channel+'.',ephemeral:true}); }
  if(name==='roblox-user') { await interaction.deferReply({ephemeral:true}); try { const profile=await resolveRobloxUser(interaction.options.getString('username')); await saveRobloxProfile(interaction.guildId,interaction.user.id,profile); return interaction.editReply({content:'✅ Your Roblox profile has been saved.',embeds:[buildRobloxProfileEmbed(interaction.user,profile,'Yachiyo • Roblox profile saved')]}); } catch(error) { return interaction.editReply({content:'⚠️ '+error.message}); } }
  if(name==='roblox-checkuser') { const user=interaction.options.getUser('user'); const saved=await getRobloxProfile(interaction.guildId,user.id); if(!saved) return interaction.reply({content:user+' has not saved a Roblox username yet.',ephemeral:true}); await interaction.deferReply(); try { return interaction.editReply({embeds:[buildRobloxProfileEmbed(user,await resolveRobloxUser(saved.username))]}); } catch(error) { return interaction.editReply({content:'⚠️ '+error.message}); } }
  if(name==='mlbb') { try { const uid=normalizeMlbbUid(interaction.options.getString('uid')); await saveMlbbProfile(interaction.guildId,interaction.user.id,uid); return interaction.reply({content:'✅ Your Mobile Legends UID has been saved.',embeds:[new EmbedBuilder().setColor(0x3d8ee8).setAuthor({name:interaction.user.globalName||interaction.user.username,iconURL:interaction.user.displayAvatarURL()}).setTitle('MOBILE LEGENDS: BANG BANG').setDescription('**Player UID**\n```\n'+uid+'\n```').setFooter({text:'Yachiyo • MLBB profile saved'})],ephemeral:true}); } catch(error) { return interaction.reply({content:'⚠️ '+error.message,ephemeral:true}); } }
  if(name==='mlbb-checkuser') { const user=interaction.options.getUser('user'); const saved=await getMlbbProfile(interaction.guildId,user.id); if(!saved) return interaction.reply({content:user+' has not saved an MLBB UID yet.',ephemeral:true}); return interaction.reply({embeds:[new EmbedBuilder().setColor(0x3d8ee8).setAuthor({name:user.globalName||user.username,iconURL:user.displayAvatarURL()}).setTitle('MOBILE LEGENDS: BANG BANG').setDescription('**Player UID**\n```\n'+saved.player_uid+'\n```').setFooter({text:'Yachiyo • saved MLBB profile'})]}); }
  if(name==='hsr') { await interaction.deferReply({ephemeral:true}); try { const uid=normalizeHsrUid(interaction.options.getString('uid')); const profile=await fetchHsrProfile(uid); await saveHsrProfile(interaction.guildId,interaction.user.id,uid); return interaction.editReply({content:'✅ Your Honkai: Star Rail profile has been saved.',embeds:[buildHsrProfileEmbed(interaction.user,profile,'Yachiyo • HSR profile saved') ]}); } catch(error) { return interaction.editReply({content:'⚠️ '+error.message}); } }
  if(name==='hsr-checkuser') { const user=interaction.options.getUser('user'); const saved=await getHsrProfile(interaction.guildId,user.id); if(!saved) return interaction.reply({content:user+' has not saved an HSR UID yet.',ephemeral:true}); await interaction.deferReply(); try { return interaction.editReply({embeds:[buildHsrProfileEmbed(user,await fetchHsrProfile(saved.player_uid),'Yachiyo • verified HSR public showcase')]}); } catch(error) { return interaction.editReply({content:'⚠️ '+error.message}); } }
  if(name==='genshin') { await interaction.deferReply({ephemeral:true}); try { const uid=normalizeGenshinUid(interaction.options.getString('uid')); const profile=await fetchGenshinProfile(uid); await saveGenshinProfile(interaction.guildId,interaction.user.id,uid); return interaction.editReply({content:'✅ Your Genshin Impact profile has been saved.',embeds:[buildGenshinProfileEmbed(interaction.user,profile,'Yachiyo • Genshin profile saved')]}); } catch(error) { return interaction.editReply({content:'⚠️ '+error.message}); } }
  if(name==='genshin-checkuser') { const user=interaction.options.getUser('user'); const saved=await getGenshinProfile(interaction.guildId,user.id); if(!saved) return interaction.reply({content:user+' has not saved a Genshin UID yet.',ephemeral:true}); await interaction.deferReply(); try { return interaction.editReply({embeds:[buildGenshinProfileEmbed(user,await fetchGenshinProfile(saved.player_uid),'Yachiyo • verified Genshin public profile')]}); } catch(error) { return interaction.editReply({content:'⚠️ '+error.message}); } }
  if(name==='spam-setup') { const action=interaction.options.getString('action'); if(action==='status') { const settings=await getSpamSettings(interaction.guildId); return interaction.reply({content:settings.enabled?'✅ Spam protection is **active**: 5 messages within 1 second = 1 warning; 3 warnings = 10-minute timeout.':'Spam protection is currently **off**.',ephemeral:true}); } if(action==='reset') { const user=interaction.options.getUser('user'); if(!user) return interaction.reply({content:'Choose a member to reset.',ephemeral:true}); await resetSpamWarnings(interaction.guildId,user.id); return interaction.reply({content:'✅ Reset spam warnings for '+user+'.',ephemeral:true}); } const enabled=action==='on'; await setSpamEnabled(interaction.guildId,enabled); return interaction.reply({content:enabled?'✅ Spam protection activated server-wide. **5 messages in 1 second** gives a warning; **3 warnings** gives a **10-minute timeout**.':'✅ Spam protection deactivated.',ephemeral:true}); }
  if(name==='temp-vc-setup') { const channel=interaction.options.getChannel('channel'), category=interaction.options.getChannel('category'); if(!channel?.isVoiceBased()) return interaction.reply({content:'Choose a voice channel for Join to Create.',ephemeral:true}); const botPermissions=channel.permissionsFor(interaction.guild.members.me); if(!botPermissions?.has([PermissionFlagsBits.ManageChannels,PermissionFlagsBits.MoveMembers])) return interaction.reply({content:'Yachiyo needs **Manage Channels** and **Move Members** in '+channel+' first.',ephemeral:true}); const old=await getTempVoiceSettings(interaction.guildId); if(old?.panel_message_id) { const oldChannel=await interaction.guild.channels.fetch(old.panel_channel_id).catch(()=>null); const oldMessage=oldChannel?.messages?.fetch?await oldChannel.messages.fetch(old.panel_message_id).catch(()=>null):null; if(oldMessage?.author?.id===interaction.client.user?.id) await oldMessage.delete().catch(()=>null); } await saveTempVoiceSettings(interaction.guildId,channel.id,category?.id); return interaction.reply({content:'✅ '+channel+' is now the **Join to Create** VC. Members join it to receive their own editable temporary room below it.',ephemeral:true}); }
  if(name==='temp-vc-panel') { const settings=await getTempVoiceSettings(interaction.guildId); return interaction.reply({content:settings?'🎙️ **Join to Create:** <#'+settings.panel_channel_id+'>\n**Created rooms:** '+(settings.category_id?'<#'+settings.category_id+'>':'directly below the Join to Create VC'):'Run `/temp-vc-setup` first.',ephemeral:true}); }
  if(name==='my-voice') return interaction.client.emit('tempVoiceControlsRequest',interaction);
  if(name==='ping') return interaction.reply({embeds:[yEmbed('☾ Yachiyo is watching over this server.','✦ The moonlit command center is online and watching this server.',YACHIYO_BLUE)]});
  if (name === 'server-info') { const info=await getServerInfo(interaction.guildId); if(!info) return interaction.reply({content:'An admin can create the panel with `/server-info-setup`.',ephemeral:true}); const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('server_info_profile').setLabel('YOUR PROFILE ♡').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('server_info_bot').setLabel('SERVER BOT ˚').setStyle(ButtonStyle.Secondary)); return interaction.reply({embeds:[await interaction.client.createServerInfoEmbed(interaction.guild,info)],components:[row],ephemeral:true}); }
  if (name === 'server-info-setup') { const banner=interaction.options.getAttachment('banner'); await setupServerInfo(interaction.guildId,interaction.options.getChannel('channel').id,banner?.url); await interaction.reply({content:'✅ Server information panel saved.',ephemeral:true}); return interaction.client.emit('serverInfoPanelRefresh',interaction.guildId,{refreshBanner:Boolean(banner)}); }
  if (name === 'server-info-banner') { const info=await getServerInfo(interaction.guildId); if(!info) return interaction.reply({content:'Run `/server-info-setup` first.',ephemeral:true}); await updateServerInfoBanner(interaction.guildId,interaction.options.getAttachment('banner').url); await interaction.reply({content:'✅ Server information banner updated.',ephemeral:true}); return interaction.client.emit('serverInfoPanelRefresh',interaction.guildId,{refreshBanner:true}); }
  if (name === 'server-info-edit') { const info=await getServerInfo(interaction.guildId); if(!info) return interaction.reply({content:'Run `/server-info-setup` first.',ephemeral:true}); const field=interaction.options.getString('field'); if(field==='banner') { const banner=interaction.options.getAttachment('banner'); if(!banner) return interaction.reply({content:'Attach a GIF or image when choosing **Header GIF or banner**.',ephemeral:true}); await updateServerInfoBanner(interaction.guildId,banner.url); await interaction.reply({content:'✅ Server information header updated.',ephemeral:true}); return interaction.client.emit('serverInfoPanelRefresh',interaction.guildId,{refreshBanner:true}); } const labels={title:'Panel title',description:'Welcome text',extra_info:'Extra information'}; const modal=new ModalBuilder().setCustomId('server_info_edit:'+field).setTitle('Edit '+labels[field]); const input=new TextInputBuilder().setCustomId(field).setLabel(labels[field]).setStyle(field==='title'?TextInputStyle.Short:TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000); if(info[field]) input.setValue(info[field]); modal.addComponents(new ActionRowBuilder().addComponents(input)); return interaction.showModal(modal); }
  if (name === 'server-info-staff') { const action=interaction.options.getString('action'); const role=interaction.options.getRole('role'); if(action==='list') { const roles=await getServerInfoStaffRoles(interaction.guildId); return interaction.reply({content:roles.length?'♡ Staff roles shown in the panel:\n'+roles.map(item=>'<@&'+item.role_id+'>').join('\n'):'No staff roles are set yet. Use `/server-info-staff action:Add staff role`.',ephemeral:true}); } if(!role) return interaction.reply({content:'Choose a role for this action.',ephemeral:true}); if(action==='add') await addServerInfoStaffRole(interaction.guildId,role.id); else await removeServerInfoStaffRole(interaction.guildId,role.id); return interaction.reply({content:action==='add'?'✅ '+role.name+' will appear under Staffs.':'✅ '+role.name+' was removed from the Staffs list.',ephemeral:true}); }
  if (name === 'server-info-recount') { if(interaction.client.profileRecounts?.has(interaction.guildId)) return interaction.reply({content:'A profile recount is already running for this server.',ephemeral:true}); await interaction.reply({content:'⏳ Yachiyo is scanning all readable message history. This may take a while for large servers.',ephemeral:true}); interaction.client.recountProfiles(interaction.guild).then(({messages,channels})=>interaction.editReply({content:'✅ Profile history recounted from **'+messages.toLocaleString()+'** messages across **'+channels+'** readable channels.'})).catch(error=>{console.error('[PROFILE_RECOUNT]',error); interaction.editReply({content:'Yachiyo could not complete the profile recount. Please try again.'}).catch(()=>null);}); return; }
  if (name === 'refresh-panels') {
    await interaction.reply({content:'⏳ Refreshing panels…',ephemeral:true});
    try {
      const report=await interaction.client.refreshServerPanels(interaction.guild);
      const lines=[];
      if(report.updated.length) lines.push('**Updated in place**',...report.updated.map(item=>'• '+item.label+' — <#'+item.channelId+'>'));
      if(report.repaired?.length) lines.push('','**Repaired**',...report.repaired.map(item=>'• '+item));
      if(report.removed?.length) lines.push('','**Removed from the server** (feature no longer exists)',...report.removed.map(item=>'• '+item.label+(item.channelId?' — was in <#'+item.channelId+'>':'')));
      if(report.verified.length) lines.push('','**Checked, left untouched**',...report.verified.map(item=>'• '+item.label+' — <#'+item.channelId+'>'));
      if(report.issues.length) lines.push('','**Needs attention**',...report.issues.map(item=>'• '+item.label+' — '+item.reason));
      if(!lines.length) lines.push('No panels are set up in this server yet.');
      lines.push('','*Server Info is rewritten in place and retired panels are deleted. Other panels can only refresh by reposting, which would change their message ID, so they are checked and left alone.*');
      return interaction.editReply({content:lines.join('\n').slice(0,1900)});
    } catch (error) {
      console.error('[REFRESH_PANELS]',error);
      return interaction.editReply({content:'Yachiyo could not refresh the panels. Please try again.'}).catch(()=>null);
    }
  }
  if (name === 'recover-server') {
    const apply=interaction.options.getBoolean('apply') ?? false;
    const messageLimit=interaction.options.getInteger('depth') ?? undefined;
    await interaction.reply({content:'⏳ Yachiyo is reading her own panels across this server to rebuild what the database lost. This may take a while.',ephemeral:true});
    try {
      const scan=await scanGuildForRecovery(interaction.guild,{messageLimit});
      if(!scan.findings.length) return interaction.editReply({content:'Yachiyo scanned **'+scan.messagesScanned.toLocaleString()+'** messages across **'+scan.channelsScanned+'** channels but found none of her panels. If her old messages were deleted, there is nothing left to read back.'});
      const lines=scan.findings.map(finding=>'• **'+finding.kind.label+'** — <#'+finding.channelId+'>');
      if(!apply) return interaction.editReply({content:['**Preview — nothing has been saved yet.**','','Found **'+scan.findings.length+'** panel(s) in **'+scan.messagesScanned.toLocaleString()+'** messages across **'+scan.channelsScanned+'** channels:','',...lines,'','Run `/recover-server apply:True` to write these back.','','**Cannot be recovered from Discord:**',...UNRECOVERABLE.map(item=>'• '+item)].join('\n').slice(0,1900)});
      const result=await applyRecovery(interaction.guild,scan);
      const restored=result.restored.map(item=>'• **'+item.label+'** — <#'+item.channelId+'> ('+item.note+')');
      const failed=result.failed.map(item=>'• **'+item.label+'** — '+item.reason);
      return interaction.editReply({content:['✅ Restored **'+result.restored.length+'** panel(s).','',...restored,...(failed.length?['','⚠️ Failed:',...failed]:[]),'','**Still missing (never stored in Discord):**',...UNRECOVERABLE.map(item=>'• '+item)].join('\n').slice(0,1900)});
    } catch (error) {
      console.error('[RECOVERY]',error);
      return interaction.editReply({content:'Yachiyo could not finish the recovery scan. Please try again.'}).catch(()=>null);
    }
  }
  if (name === 'brain-faq') { const action=interaction.options.getSubcommand(); if(action==='add') { const faq=await addBrainFaq(interaction.guildId,interaction.options.getString('question').trim(),interaction.options.getString('answer').trim()); return interaction.reply({content:'✅ Saved FAQ **#'+faq.id+'**. Yachiyo will use it when members ask a close match.',ephemeral:true}); } if(action==='remove') return interaction.reply({content:await removeBrainFaq(interaction.guildId,interaction.options.getInteger('id'))?'✅ FAQ removed.':'FAQ not found.',ephemeral:true}); const faqs=await getBrainFaqs(interaction.guildId); return interaction.reply({content:faqs.length?faqs.map(faq=>'**#'+faq.id+'** '+faq.question+'\n> '+faq.answer).join('\n\n').slice(0,1900):'No saved FAQs yet.',ephemeral:true}); }
  if (name === 'role-guide') { const action=interaction.options.getSubcommand(); if(action==='add') { const role=interaction.options.getRole('role'); await addRoleGuide(interaction.guildId,role.id,interaction.options.getString('description').trim()); return interaction.reply({content:'✅ Saved the guide for '+role+'.',ephemeral:true}); } if(action==='remove') { const role=interaction.options.getRole('role'); return interaction.reply({content:await removeRoleGuide(interaction.guildId,role.id)?'✅ Role guide removed.':'No guide was found for that role.',ephemeral:true}); } const guides=await getRoleGuides(interaction.guildId); return interaction.reply({content:guides.length?guides.map(guide=>'<@&'+guide.role_id+'>\n> '+guide.description).join('\n\n').slice(0,1900):'No role guides yet.',ephemeral:true}); }
  if (name === 'member-info') { const target=interaction.options.getUser('user')??interaction.user; const member=await interaction.guild.members.fetch(target.id).catch(()=>null); if(!member) return interaction.reply({content:'That user is not in this server.',ephemeral:true}); const stats=await (await import('./services/serverInfoService.js')).getProfileStats(interaction.guildId,target.id); const roles=[...member.roles.cache.values()].filter(role=>role.id!==interaction.guild.id); return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setAuthor({name:member.displayName,iconURL:target.displayAvatarURL()}).setTitle('₊˚⊹ᰔ Member Information').setDescription('♡ **User:** '+target.tag+'\n⭑.ᐟ **Joined:** <t:'+Math.floor(member.joinedTimestamp/1000)+':D>\n˚. ᵎᵎ **Account created:** <t:'+Math.floor(target.createdTimestamp/1000)+':D>\n⊹ ࣪ ˖ **Messages sent:** '+Number(stats.message_count).toLocaleString()+'\n⸝⸝ **Roles:** '+roles.length+'\n⋆.˚ **Highest role:** '+(member.roles.highest.id===interaction.guild.id?'None':member.roles.highest))],ephemeral:true}); }
  if (name === 'server-status') { const owner=await interaction.guild.fetchOwner().catch(()=>null); const channels=[...interaction.guild.channels.cache.values()].filter(channel=>channel.isTextBased?.()&&channel.permissionsFor(interaction.guild.roles.everyone)?.has('ViewChannel')); return interaction.reply({embeds:[new EmbedBuilder().setColor(0x8e7dff).setTitle('⭑.ᐟ Server Status').setDescription('**Name:** '+interaction.guild.name+'\n**Members:** '+interaction.guild.memberCount.toLocaleString()+'\n**Public text channels:** '+channels.length+'\n**Roles:** '+(interaction.guild.roles.cache.size-1)+'\n**Created:** <t:'+Math.floor(interaction.guild.createdTimestamp/1000)+':D>\n**Owner:** '+(owner?owner.user.tag:'Unavailable')).setFooter({text:'Yachiyo • live server information'})]}); }
  if (name === 'vc-join') {
    await interaction.deferReply({ephemeral:true});
    const channel=interaction.options.getChannel('channel');
    if (!channel.isVoiceBased() || channel.guildId !== interaction.guildId) return interaction.editReply({content:'Choose a voice channel in this server.'});
    const botMember=interaction.guild.members.me ?? await interaction.guild.members.fetchMe().catch(()=>null);
    const permissions=botMember && channel.permissionsFor(botMember);
    if (!permissions?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.Connect])) return interaction.editReply({content:'Yachiyo needs **View Channel** and **Connect** permissions in that voice channel before she can join.'});
    await setVoiceChannel(interaction.guildId, channel.id);
    const result=await new Promise(resolve=>interaction.client.emit('voiceJoinRequest',interaction.guildId,channel.id,resolve));
    if (!result?.ok) return interaction.editReply({content:'Yachiyo couldn’t join <#'+channel.id+'>: '+(result?.error || 'voice connection failed. Check her channel permissions and try again.')});
    return interaction.editReply({content:'🔊 Yachiyo is connected to <#'+channel.id+'> and will stay there while online. This server’s saved channel is independent from her settings in other servers.'});
  }
  if (name === 'ticket-setup') { await saveTicketSettings(interaction.guildId, interaction.options.getChannel('channel').id,interaction.options.getChannel('ticket_category')?.id); await interaction.client.refreshTicketPanel(interaction.guildId); return interaction.reply({content:'✅ Ticket panel configured and posted.',ephemeral:true}); }
  if (name === 'ticket-role') { const action=interaction.options.getString('action'); const role=interaction.options.getRole('role'); if(action==='list') { const roles=await getTicketAccessRoles(interaction.guildId); return interaction.reply({content:roles.length?'🎫 Ticket staff roles:\n'+roles.map(x=>'<@&'+x.role_id+'>').join('\n'):'No extra ticket staff roles configured.',ephemeral:true}); } if(!role) return interaction.reply({content:'Choose a role for this action.',ephemeral:true}); if(action==='add') await addTicketAccessRole(interaction.guildId,role.id); else await removeTicketAccessRole(interaction.guildId,role.id); return interaction.reply({content:action==='add'?'✅ '+role.name+' can now access tickets.':'✅ '+role.name+' no longer has ticket access.',ephemeral:true}); }
  if (name === 'rules-setup' || name === 'rules-panel' || name === 'rules-banner' || name === 'rules-edit') {
    if (name === 'rules-setup') { const r=await setupRules(interaction.guildId,interaction.options.getChannel('channel').id,interaction.options.getAttachment('banner')?.url); await interaction.reply({content:'✅ Rulebook saved. Refreshing the panel.',ephemeral:true}); return interaction.client.emit('rulesPanelRefresh',interaction.guildId); }
    const rules=await getRules(interaction.guildId); if(!rules) return interaction.reply({content:'Run `/rules-setup` first.',ephemeral:true});
    if (name === 'rules-panel') { await interaction.reply({content:'📖 Refreshing the rulebook panel.',ephemeral:true}); return interaction.client.emit('rulesPanelRefresh',interaction.guildId); }
    if (name === 'rules-banner') { await updateRulesBanner(interaction.guildId,interaction.options.getAttachment('banner').url); await interaction.reply({content:'✅ Rulebook banner updated.',ephemeral:true}); return interaction.client.emit('rulesPanelRefresh',interaction.guildId); }
    const section=interaction.options.getInteger('section'), current=rules.sections[section-1]; const modal=new ModalBuilder().setCustomId('rules_edit:'+section).setTitle('Edit rule '+section); modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('title').setLabel('Section title').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100).setValue(current.title)),new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('content').setLabel('Rule content').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000).setValue(current.content))); return interaction.showModal(modal);
  }
  if (name === 'giveaway') {
    if (!interaction.deferred && !interaction.replied) await interaction.deferReply({ephemeral:true});
    const action = interaction.options.getSubcommand();
    if (action === 'repick') {
      const messageId = interaction.options.getString('message_id')?.trim();
      if (messageId && !/^\d{17,20}$/.test(messageId)) return interaction.editReply({content:'Enter the 17–20 digit Discord message ID from the giveaway panel.'});
      const giveaway = messageId ? await getGiveawayByMessageId(messageId) : await getMostRecentEndedGiveaway(interaction.guildId);
      if (!giveaway) return interaction.editReply({content: messageId ? 'I couldn’t find a giveaway for that panel message ID.' : 'There are no ended giveaways to reroll yet.'});
      if (giveaway.guild_id !== interaction.guildId) return interaction.editReply({content:'That giveaway belongs to a different server.'});
      const now=Date.now(), endsAtMs=new Date(giveaway.ends_at).getTime();
      if (endsAtMs>now) return interaction.editReply({content:'You can reroll after this giveaway ends.'});
      const endTimeMs=new Date(giveaway.ended_at ?? giveaway.ends_at).getTime();
      if (now-endTimeMs>24*60*60*1000) return interaction.editReply({content:'The 24-hour reroll window for this giveaway has passed.'});
      const channel = await interaction.client.channels.fetch(giveaway.channel_id).catch(() => null);
      if (!channel?.isTextBased()) return interaction.editReply({content:'I couldn’t find the giveaway channel to announce the result.'});
      if (giveaway.status === 'active') {
        const [entries, previousWinners] = await Promise.all([getEligibleGiveawayEntrants(interaction.client,giveaway), getPreviousGiveawayWinners(giveaway.guild_id,giveaway.id)]);
        const initialWinners = selectGiveawayWinners(entries,giveaway.winner_count,previousWinners);
        await finishGiveaway(giveaway.id,initialWinners);
        giveaway.status='ended';
        giveaway.winner_user_ids=initialWinners;
        giveaway.ended_at=new Date();
        await channel.send('🎉 The giveaway for **'+giveaway.prize+'** has ended! Winner(s): ' + (initialWinners.length ? initialWinners.map(id => '<@' + id + '>').join(', ') : 'No eligible participants this time.'));
      }
      if (giveaway.status !== 'ended') return interaction.editReply({content:'This giveaway can’t be rerolled.'});
      const [entries, previousWinners] = await Promise.all([getEligibleGiveawayEntrants(interaction.client,giveaway), getPreviousGiveawayWinners(giveaway.guild_id,giveaway.id)]);
      const excludedWinners = [...new Set([...previousWinners,...(giveaway.winner_user_ids ?? []).map(String)])];
      const winners = selectGiveawayWinners(entries,giveaway.winner_count,excludedWinners);
      if (!winners.length) return interaction.editReply({content:'There are no eligible replacement winners. The current winner stays unchanged.'});
      const allGiveawayWinners = [...new Set([...(giveaway.winner_user_ids ?? []).map(String),...winners])];
      await setGiveawayWinners(giveaway.id,allGiveawayWinners);
      await channel.send('🎉 New winner(s) of **'+giveaway.prize+'**: ' + winners.map(id => '<@' + id + '>').join(', '));
      return interaction.editReply({content:'🎉 Replacement winner(s) announced in <#'+giveaway.channel_id+'>: '+winners.map(id => '<@'+id+'>').join(', ')});
    }
    const duration = interaction.options.getString('duration');
    const match = duration.match(/^(\d+)\s*(s|m|h|d)$/i);
    if (!match) return interaction.editReply({content:'Duration must look like `30m`, `1h`, or `2d`.'});
    const multipliers = {s:1000,m:60000,h:3600000,d:86400000};
    const endsAt = new Date(Date.now() + Number(match[1]) * multipliers[match[2].toLowerCase()]);
    const channel = interaction.options.getChannel('channel');
    const host = interaction.options.getUser('host') ?? interaction.user;
    const rawEmoji = interaction.options.getString('emoji').trim();
    const customEmojiMatch = rawEmoji.match(/^<a?:(\w{2,32}):(\d{17,20})>$/);
    let entryEmoji = rawEmoji;
    if (customEmojiMatch) {
      const customEmoji = await interaction.guild.emojis.fetch(customEmojiMatch[2]).catch(() => null);
      if (!customEmoji) return interaction.editReply({content:'I couldn’t find that custom emoji in this server. Choose a server emoji or a standard emoji.'});
      entryEmoji = customEmoji.toString();
    } else {
      const graphemes = [...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(rawEmoji)];
      if (graphemes.length !== 1 || !/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(rawEmoji)) return interaction.editReply({content:'Enter one standard emoji (for example 🎉) or a custom emoji from this server.'});
    }
    const giveaway = await createGiveaway({guildId:interaction.guildId,channelId:channel.id,hostUserId:host.id,prize:interaction.options.getString('prize'),endsAt,winnerCount:interaction.options.getInteger('winners'),requiredRoleId:interaction.options.getRole('required_role')?.id ?? null});
    const hostMember = await interaction.guild.members.fetch(host.id).catch(() => null);
    const hostName = hostMember?.displayName || host.globalName || host.username;
    const role = interaction.options.getRole('required_role');
    const embed = new EmbedBuilder().setColor(0xf3a6c7).setAuthor({name:'Hosted by '+hostName,iconURL:host.displayAvatarURL()}).setTitle('Ი ᰍ Giveaway Alert ⭑.ᐟ').setDescription('**PRIZE ⋮**\n# '+giveaway.prize+'\n﹏﹏﹏﹏\n**Winners:** '+giveaway.winner_count+'\n**Ends:** <t:'+Math.floor(endsAt.getTime()/1000)+':R>\n**Required Role:** '+(role ? '<@&'+role.id+'>' : 'None — everyone may enter')).setFooter({text:'✧ Click the emoji to join — Yachiyo will DM your confirmation! ♡'});
    const message = await channel.send({embeds:[embed]});
    const reaction = await message.react(entryEmoji).catch(async error => {
      await message.delete().catch(() => null);
      console.error('[GIVEAWAY_REACTION]',error);
      return null;
    });
    if (!reaction) {
      await finishGiveaway(giveaway.id,[]).catch(console.error);
      return interaction.editReply({content:'I couldn’t add that emoji. Please check that I have **Add Reactions** permission, then try again.'});
    }
    await setGiveawayMessage(giveaway.id, message.id);
    await setGiveawayEmoji(giveaway.id, reaction.emoji.toString());
    setTimeout(() => interaction.client.emit('giveawayEnd', giveaway.id), Math.max(1000, endsAt.getTime() - Date.now()));
    return interaction.editReply({content:'✅ Giveaway is live in <#'+channel.id+'>. Your chosen emoji is ready for members to click!'});
  }
  if (name === 'emoji-upload') {
    if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageEmojisAndStickers)) return interaction.reply({content:'Yachiyo needs **Manage Expressions** to create server emojis.', ephemeral:true});
    await interaction.reply({content:'📎 Send all the images you want to convert in your next message in this channel. You have 60 seconds.', ephemeral:true});
    const collected = await interaction.channel.awaitMessages({filter: message => message.author.id === interaction.user.id && message.attachments.size > 0, max: 1, time: 60000}).catch(() => null);
    const upload = collected?.first();
    if (!upload) return;
    const attachments = [...upload.attachments.values()];
    const created = [], failed = [];
    for (const attachment of attachments) {
      if (!attachment.contentType?.startsWith('image/')) { failed.push(attachment.name + ' (not an image)'); continue; }
      const base = (attachment.name?.replace(/\.[^.]+$/, '') || 'emoji').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '').slice(0, 27) || 'emoji';
      const name = (base + '_' + Date.now().toString(36).slice(-4)).slice(0, 32);
      try {
        const emoji = await interaction.guild.emojis.create({attachment: attachment.url, name, reason: 'Uploaded by ' + interaction.user.tag});
        created.push(emoji.toString() + ' `' + emoji.name + '`');
      } catch (error) { console.error('[EMOJI_UPLOAD]', error); failed.push(attachment.name || 'image'); }
    }
    await upload.delete().catch(() => null);
    return interaction.followUp({content:'✅ Created **' + created.length + '** emoji(s):\n' + (created.join('\n') || 'None') + (failed.length ? '\n\n⚠️ Failed: ' + failed.join(', ') : ''), ephemeral:true});
  }
  if(name==='help') return interaction.reply({embeds:[new EmbedBuilder().setColor(0x8e7dff).setTitle('☾ YACHIYO COMMAND CENTER').setDescription('*The moonlit server manager is ready to assist.*').addFields({name:'✦ Economy',value:'`/balance`  `/daily`  `/work`  `/fish`\n`/pay`  `/deposit`  `/withdraw`  `/leaderboard`'},{name:'✦ Fishing',value:'`/fishinventory`  `/fishalmanac`\nUse the buttons on a catch card to explore your collection.'},{name:'✦ Moderation',value:'`/warn`  `/warnings`  `/kick`  `/ban`  `/timeout`\n`/untimeout`  `/unban`  `/purge`  `/lock`  `/unlock`  `/logs`\n`/curse-setup`  `/curse`  `/curse-list`'}).setFooter({text:'Yachiyo • Cosmic server manager'})]});
  if(name==='balance') {
    const user=interaction.options.getUser('user')??interaction.user;
    const b=await balance(user.id);
    const total=Number(b.wallet||0)+Number(b.bank||0);
    return interaction.reply({embeds:[new EmbedBuilder()
      .setColor(0xf0b6d8)
      .setTitle('💰 '+user.username+' • Balance')
      .setDescription(
        '**Cash:** '+b.wallet.toLocaleString()+' coins\n'+
        '**Bank:** '+b.bank.toLocaleString()+' coins\n'+
        '**Total:** '+total.toLocaleString()+' coins'
      )
      .setFooter({text:'Global economy • shared across every server'})]});
  }
  if(['daily','work'].includes(name)) { try { const r=await claim(interaction.user.id,name); return interaction.reply({embeds:[yEmbed(name==='daily'?'🌙 Daily Cosmic Allowance':'🛠️ Work Complete',`✦ You received **${r.amount.toLocaleString()}** global coins.\n\nYour fortune has been recorded across every server.`)]}); } catch(e) { return interaction.reply({content:`Yachiyo says: ${e.message}`,ephemeral:true}); } }
  if(name==='confession') {
    const modal=new ModalBuilder().setCustomId('confession_submit').setTitle('☾ Send a private confession');
    const input=new TextInputBuilder().setCustomId('confession_content').setLabel('What would you like to confess?').setStyle(TextInputStyle.Paragraph).setPlaceholder('Write your confession here...').setRequired(true).setMaxLength(1000);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }
  if(name==='fish-setup') {
    const channel=interaction.options.getChannel('channel');
    await setFishChannel(interaction.guildId,channel.id);
    return interaction.reply({embeds:[new EmbedBuilder().setColor(0x4db8e8).setTitle('🎣 Celestial fishing grounds prepared').setDescription('Fishing is now restricted to <#'+channel.id+'>.\n\nThe Cast Again buttons will only work there too.')]});
  }
  if(name==='confession-setup') {
    const channel=interaction.options.getChannel('channel');
    if(!channel?.isTextBased()) return interaction.reply({content:'Choose a text channel.',ephemeral:true});
    const startNumber=interaction.options.getInteger('start_number');
    if(startNumber!==null) {
      // (guild_id, confession_number) is uniquely indexed, so starting at or below a number already
      // used would make the next confession fail to post. Refuse instead of breaking it later.
      const highest=await highestConfessionNumber(interaction.guildId);
      if(highest!==null && startNumber<=highest) return interaction.reply({content:'Confession **#'+highest+'** already exists in this server, so numbering cannot restart at **#'+startNumber+'** — the numbers have to stay unique. Use **'+(highest+1)+'** or higher.',ephemeral:true});
      await setConfessionStartNumber(interaction.guildId,startNumber);
    }
    await setConfessionChannel(interaction.guildId,channel.id);
    const next=await getConfessionNextNumber(interaction.guildId);
    return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('💌 Confession chamber prepared').setDescription('Confessions will now be published in <#'+channel.id+'>.\n\n₊˚⊹ᰔ The next confession will be **#'+next+'**.'+(startNumber!==null?'':'\n\n♡ Pass `start_number` if you want to continue from a different number.'))]});
  }
  if (name === 'introduction-setup') {
    const channel = interaction.options.getChannel('channel');
    const rewardRole = interaction.options.getRole('reward_role');
    const modal = new ModalBuilder().setCustomId('introduction_setup:' + channel.id + ':' + (rewardRole?.id ?? '')).setTitle('Set up introductions');
    const template = new TextInputBuilder().setCustomId('template').setLabel('Introduction template').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000).setValue(DEFAULT_INTRODUCTION_TEMPLATE);
    const title = new TextInputBuilder().setCustomId('panel_title').setLabel('Panel title').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(256).setValue('🌷 Introduction Channel');
    const message = new TextInputBuilder().setCustomId('panel_message').setLabel('Panel description / instructions').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000).setValue('Click the button below to get your introduction template.\n\nPlease fill in every field and send it in this channel.');
    modal.addComponents(new ActionRowBuilder().addComponents(template), new ActionRowBuilder().addComponents(title), new ActionRowBuilder().addComponents(message));
    return interaction.showModal(modal);
  }
  if (name === 'introduction-panel') {
    const settings = await getIntroductionStatus(interaction.guildId);
    if (!settings) return interaction.reply({content:'Introduction is not set up yet. Run `/introduction-setup` first.', ephemeral:true});
    if (interaction.options.getString('action') === 'edit') {
      const modal = new ModalBuilder().setCustomId('introduction_edit_panel').setTitle('Edit introduction panel');
      modal.addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('panel_title').setLabel('Panel title').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(256).setValue(settings.panel_title)),
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('panel_message').setLabel('Panel description / instructions').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000).setValue(settings.panel_message))
      );
      return interaction.showModal(modal);
    }
    await interaction.reply({content:'🌷 Refreshing the introduction panel…', ephemeral:true});
    return interaction.client.emit('introductionPanelRefresh', interaction.guildId, settings);
  }
  if (name === 'introduction-template') {
    if (interaction.options.getString('action') === 'edit' && !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return interaction.reply({content:'🛡️ Only server administrators can edit the introduction template.',ephemeral:true});
    const settings = await getIntroductionStatus(interaction.guildId);
    if (settings && interaction.options.getString('action') === 'edit') {
      const modal = new ModalBuilder().setCustomId('introduction_edit_template').setTitle('Edit introduction template');
      modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('template').setLabel('Introduction template').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000).setValue(settings.template)));
      return interaction.showModal(modal);
    }
    return interaction.reply({content: settings ? '```\n' + settings.template + '\n```' : 'Introduction is not set up yet.', ephemeral:true});
  }
  if (name === 'introduction-reset') {
    const user = interaction.options.getUser('user');
    await resetIntroduction(interaction.guildId, user.id);
    return interaction.reply({content:'✅ Reset the introduction limit for <@' + user.id + '>.', ephemeral:true});
  }
  if (name === 'introduction-status') {
    const settings = await getIntroductionStatus(interaction.guildId);
    if (!settings) return interaction.reply({content:'Introduction is not set up yet.', ephemeral:true});
    return interaction.reply({embeds:[yEmbed('🌷 Introduction status', 'Channel: <#' + settings.channel_id + '>\nAccepted introductions: **' + settings.accepted_count + '**\nMember limit: **1 accepted introduction**\nPanel message: ' + (settings.panel_message_id ? 'connected' : 'not posted'))], ephemeral:true});
  }
  if (name === 'introduction-reward-role') {
    const settings = await getIntroductionStatus(interaction.guildId);
    if (!settings) return interaction.reply({content:'Introduction is not set up yet. Run `/introduction-setup` first.', ephemeral:true});
    const role = interaction.options.getRole('role');
    await saveIntroductionSettings({guildId: interaction.guildId, channelId: settings.channel_id, template: settings.template, panelTitle: settings.panel_title, panelMessage: settings.panel_message, rewardRoleId: role?.id ?? null});
    if (!role) return interaction.reply({content:'✅ Introduction reward role cleared.', ephemeral:true});
    if (!role.editable || !interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) return interaction.reply({content:'⚠️ The role was saved, but Yachiyo cannot assign it. Give Yachiyo **Manage Roles** and move Yachiyo’s bot role above <@&' + role.id + '>.', ephemeral:true});
    return interaction.reply({content:'✅ Introduction reward role set to <@&' + role.id + '>. It will be granted only when a member sends a new message in the configured introduction channel.', ephemeral:true});
  }
  if (name === 'introduction-reward-cleanup') {
    const settings = await getIntroductionStatus(interaction.guildId);
    if (!settings) return interaction.reply({content:'Introduction is not set up yet.', ephemeral:true});
    let removed = 0;
    if (settings.reward_role_id) {
      const members = await interaction.guild.members.fetch();
      for (const member of members.values()) {
        if (member.user.bot) continue;
        if (member?.roles.cache.has(settings.reward_role_id) && await member.roles.remove(settings.reward_role_id, 'Legacy introduction reward cleanup').then(() => true).catch(() => false)) removed++;
      }
    }
    await clearIntroductionRecords(interaction.guildId);
    return interaction.reply({content:'✅ Cleared legacy introduction records and removed the old reward role from **' + removed + '** member(s). The reward role setting remains active for new messages.', ephemeral:true});
  }
  if(name==='curse-setup') {
    const words=parseCurseWords(interaction.options.getString('words'));
    if(!words.length) return interaction.reply({content:'Add at least one word, separated by commas or new lines.',ephemeral:true});
    const savedSettings=await addCurseWords(interaction.guildId,words);
    const savedCount=savedSettings.words?.length??words.length;
    await setCurseEnabled(interaction.guildId,true);
    return interaction.reply({embeds:[new EmbedBuilder().setColor(0xff6b9d).setTitle('🧼 Curse filter activated').setDescription('Saved **'+savedCount+'** filtered word(s) for this server.\n\nMessages containing a match are removed immediately. Warnings are tracked separately for each user and word; the third warning applies a 1-minute timeout.')]});
  }
  if(name==='curse-list') {
    const settings=await getCurseSettings(interaction.guildId);
    const words=settings.words??[];
    const description=words.length ? words.map((word,index)=>'**'+(index+1)+'.** '+word).join('\n') : '*No curse words have been saved for this server.*';
    return interaction.reply({embeds:[new EmbedBuilder().setColor(0xff6b9d).setTitle('🧼 Saved curse words').setDescription(description).setFooter({text:'Administrators manage the saved words with /curse-setup.'})],ephemeral:true});
  }
  if(name==='curse-exempt-role') {
    const action=interaction.options.getString('action');
    if(action==='list') { const roles=await getCurseExemptRoles(interaction.guildId); return interaction.reply({content:roles.length?'🛡️ Curse-filter exempt roles:\n'+roles.map(item=>'<@&'+item.role_id+'>').join('\n'):'No roles are exempt from the curse filter.',ephemeral:true}); }
    const role=interaction.options.getRole('role'); if(!role) return interaction.reply({content:'Choose a role for this action.',ephemeral:true});
    if(action==='add') await addCurseExemptRole(interaction.guildId,role.id); else await removeCurseExemptRole(interaction.guildId,role.id);
    return interaction.reply({content:action==='add'?'✅ '+role.name+' is now exempt from the curse filter.':'✅ '+role.name+' is no longer exempt from the curse filter.',ephemeral:true});
  }
  if(name==='curse') {
    const action=interaction.options.getString('action');
    const settings=await getCurseSettings(interaction.guildId);
    if(action==='status') return interaction.reply({embeds:[new EmbedBuilder().setColor(settings.enabled?0x42d392:0x8e7dff).setTitle('🧼 Curse filter status').setDescription('Status: **'+(settings.enabled?'ACTIVE':'OFF')+'**\nSaved words: **'+(settings.words?.length??0)+'**\n\nUse `/curse-setup` to replace the list or choose Activate/Deactivate here.')]});
    await setCurseEnabled(interaction.guildId,action==='on');
    return interaction.reply({embeds:[new EmbedBuilder().setColor(action==='on'?0x42d392:0x8e7dff).setTitle(action==='on'?'🧼 Curse filter activated':'🧼 Curse filter deactivated').setDescription(action==='on'?'Filtered messages will be removed and warnings will be recorded.':'The filter is off; saved words remain available for the next activation.')]});
  }

  if(name==='fish') return handleFishCommand(interaction);
  if(name==='fishinventory') { const rows=await itemInventory(interaction.user.id); const labels={luck_drink:'🍀 Luck Drink',value_drink:'💎 Value Drink',speed_drink:'⚡ Speed Drink'}; return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('👜 '+interaction.user.username+'’s Cosmic Pouch').setDescription(rows.length?rows.map(x=>'**'+(labels[x.item_id]||x.item_id)+'** • ×'+x.quantity).join('\n'):'*Your pouch is empty. Visit /fishshop to collect a drink.*').setFooter({text:'Fish are recorded in your Fish Almanac.'})]}); }
if(name==='fishalmanac') {
    const rows = await fishCollection(interaction.user.id);
    const view = buildAlmanacView(rows, 0, interaction.user.username);
    return interaction.reply({embeds:[view.embed], components:[view.controls]});
  }    if(name==='give') { try { await transfer(interaction.user.id,interaction.options.getUser('user').id,interaction.options.getInteger('amount')); return interaction.reply({embeds:[yEmbed('🎁 Cosmic Gift Delivered',`<@${interaction.options.getUser('user').id}> received **${interaction.options.getInteger('amount').toLocaleString()}** global coins.`)]}); } catch(e) { return interaction.reply({content:e.message,ephemeral:true}); } }
  if(name==='gamble') { const amount=interaction.options.getInteger('amount'); const multiplier=Number(interaction.options.getString('multiplier')||'2'); const tiers={1.5:{chance:.65,label:'SAFE'},2:{chance:.45,label:'BALANCED'},3:{chance:.25,label:'RISKY'}}; const tier=tiers[multiplier]||tiers[2]; if(amount<1) return interaction.reply({content:'Amount must be positive.',ephemeral:true}); try { const b=await balance(interaction.user.id); if(b.wallet<amount) throw new Error('Insufficient wallet funds.'); const won=Math.random()<tier.chance; const reward=Math.floor(amount*multiplier); await addMoney(interaction.user.id,won?reward:-amount,'gamble'); const after=await balance(interaction.user.id); return interaction.reply({embeds:[new EmbedBuilder().setColor(won?0x42d392:0xe05b67).setTitle('🎲 GAMBLE • x'+multiplier+' 🎲').setDescription(won?'You rolled the dice... and **WON!**':'You rolled the dice... and **LOST!**').addFields({name:'🎲 Wager',value:'**'+amount.toLocaleString()+'** coins',inline:true},{name:won?'💎 Reward':'🌊 Lost',value:'**'+(won?reward:amount).toLocaleString()+'** coins',inline:true},{name:'🍀 Luck Tier',value:'**'+tier.label+'** • '+Math.round(tier.chance*100)+'% chance',inline:true},{name:'💰 New Cash',value:'**'+after.wallet.toLocaleString()+'** coins',inline:false}).setFooter({text:'Higher multipliers bring greater rewards—and slimmer chances.'})]}); } catch(e) { return interaction.reply({content:e.message,ephemeral:true}); } }
  if(name==='rob') { const target=interaction.options.getUser('user'); if(target.id===interaction.user.id) return interaction.reply({content:'You cannot target yourself.',ephemeral:true}); try { const victim=await balance(target.id); const amount=Math.min(victim.wallet,Math.max(25,Math.floor(victim.wallet*.1))); if(amount<25) throw new Error('That user has too little wallet cash to rob.'); const success=Math.random()<.4; if(success) { await addMoney(target.id,-amount,'robbed'); await addMoney(interaction.user.id,amount,'rob'); } return interaction.reply({embeds:[new EmbedBuilder().setColor(success?0xffc857:0xe05b67).setTitle(success?'🕶️ SHADOW HEIST SUCCESS':'🚨 HEIST FOILED').setDescription(success?`You stole **${amount.toLocaleString()}** coins from <@${target.id}>.`:`The cosmic guard caught you before you could escape.`)]}); } catch(e) { return interaction.reply({content:e.message,ephemeral:true}); } }
  if(name==='fishprofile') { const user=interaction.options.getUser('user')||interaction.user; const b=await balance(user.id); const catches=await fishAlmanac(user.id); const total=catches.reduce((n,x)=>n+x.caught,0); return interaction.reply({embeds:[new EmbedBuilder().setColor(0x4db8e8).setAuthor({name:user.displayName,iconURL:user.displayAvatarURL()}).setTitle('🎣 CELESTIAL FISHER PROFILE').setDescription(`**Total Catches:** ${total}\n**Unique Discoveries:** ${catches.reduce((n,x)=>n+x.discovered,0)}\n**Global Coins:** ${b.wallet.toLocaleString()}`)]}); }
  if(name==='fishleaderboard') { const rows=await fishPointsLeaderboard(10); return interaction.reply({embeds:[new EmbedBuilder().setColor(0x4db8e8).setTitle('🏆 FISHING POINTS LEADERBOARD').setDescription('Common = 1 pt · Secret = 70 pts · Tsukuyomi = 100 pts\n\n'+rows.map((x,i)=>`${i+1}. <@${x.user_id}> — **${Number(x.points).toLocaleString()} pts** · ${Number(x.catches).toLocaleString()} catches`).join('\n')||'No fish have been caught yet.') ]}); }
  if(name==='fishrod') {
    try {
      const action = interaction.options.getString('action') || 'view';
      const makeRow = (rod, nextTier) => {
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('rod_upgrade').setLabel(rod.upgradeLevel < rod.upgradeMax ? 'Upgrade Rod' : 'Fully Upgraded').setEmoji('⬆️').setStyle(ButtonStyle.Primary).setDisabled(rod.upgradeLevel >= rod.upgradeMax)
        );
        if (nextTier) row.addComponents(new ButtonBuilder().setCustomId('rod_evolve').setLabel('Evolve Rod').setEmoji('✨').setStyle(ButtonStyle.Success).setDisabled(rod.upgradeLevel < rod.upgradeMax));
        return row;
      };
      if (action === 'upgrade') {
        const b = await balance(interaction.user.id);
        const rod = await upgradeRod(interaction.user.id, Number(b.wallet));
        const nextTier = ROD_TIERS.find(tier => tier.level === rod.level + 1) ?? null;
        return interaction.reply({
          embeds: [new EmbedBuilder().setColor(0xf3a6c7).setTitle('⬆️ Rod upgraded').setDescription('**' + rod.tier.name + '** is now stronger.\n\n🍀 Luck: **+' + rod.luck + '%**\n💎 Value: **+' + rod.value + '%**\n\nUpgrade **' + rod.upgradeLevel + '/' + rod.upgradeMax + '**' + (rod.upgradeLevel < rod.upgradeMax ? '\nNext upgrade: **' + rod.nextUpgradeCost.toLocaleString() + '** coins.' : '\n✨ Your rod is ready to evolve.'))],
          components: [makeRow(rod, nextTier)]
        });
      }
      if (action === 'evolve') {
        const b = await balance(interaction.user.id);
        const before = await getRod(interaction.user.id);
        const rod = await evolveRod(interaction.user.id, Number(b.wallet));
        return interaction.reply({
          embeds: [new EmbedBuilder().setColor(0xf3a6c7).setTitle('✨ Rod evolved').setDescription('Your **' + before.tier.name + '** has become **' + rod.tier.name + '**.\n\nThe new rod begins at **1/' + rod.upgradeMax + '**. Upgrade it to unlock stronger luck and value buffs.')],
          components: [makeRow(rod, ROD_TIERS.find(tier => tier.level === rod.level + 1) ?? null)]
        });
      }
      const rod = await getRod(interaction.user.id);
      const nextTier = ROD_TIERS.find(tier => tier.level === rod.level + 1) ?? null;
      return interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xf3a6c7).setTitle((rod.tier.icon || '🎣') + ' ' + rod.tier.name).setDescription(rod.tier.lore || 'Your fishing rod grows with every cosmic catch.').addFields(
          {name:'✦ Upgrade level', value:'**' + rod.upgradeLevel + ' / ' + rod.upgradeMax + '**', inline:true},
          {name:'🍀 Luck', value:'+' + rod.luck + '%', inline:true},
          {name:'💎 Value', value:'+' + rod.value + '%', inline:true},
          {name:'Next upgrade', value:rod.nextUpgradeCost ? '**' + rod.nextUpgradeCost.toLocaleString() + '** coins' : 'Ready to evolve'},
          {name:'Next rod', value:nextTier ? nextTier.icon + ' **' + nextTier.name + '** • ' + nextTier.cost.toLocaleString() + ' coins' : '**Maximum tier**'}
        ).setFooter({text: rod.upgradeLevel < rod.upgradeMax ? 'Upgrade your rod to strengthen its buffs.' : 'Your rod is ready to evolve.'})],
        components: [makeRow(rod, nextTier)]
      });
    } catch(e) {
      return interaction.reply({content:e.message,ephemeral:true});
    }
  }
  if(name==='fishstatuseffects') {
    const effects=await getActiveEffects(interaction.user.id);
    return interaction.reply({embeds:[new EmbedBuilder().setColor(0x8e7dff).setTitle('🧪 Active Tide Effects').setDescription(effects.length?effects.map(x=>'**'+x.item_id+'** • '+Math.max(0,x.seconds_left)+'s remaining').join('\n'):'*No active effects. The tide is calm.*')]});
  }
  if(name==='fishdrink') {
    try { const effects=await drinkItem(interaction.user.id,interaction.options.getString('item')); return interaction.reply({embeds:[yEmbed('🧪 Buff activated', 'Your fishing drink is now flowing through the cosmic reel.\n\n'+effects.map(x=>'**'+x.item_id+'** • '+x.seconds_left+'s remaining').join('\n'),0xf3a6c7)]}); }
    catch(e) { return interaction.reply({content:e.message,ephemeral:true}); }
  }
  if(name==='fishshop') {
    const shopRow=new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('fish_buy:luck_drink').setLabel('Buy Luck Drink • 1,000').setEmoji('🍀').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('fish_buy:value_drink').setLabel('Buy Value Drink • 1,000').setEmoji('💎').setStyle(ButtonStyle.Success)
    );
    return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('🧪 Yachiyo’s Tide Boutique').setDescription('Temporary drinks turn an ordinary cast into a little bit of magic.\n\n🍀 **Luck Drink** — improves rare-pull odds for 5 minutes.\n💎 **Value Drink** — marks your next fishing session with a value boost.\n\n*Your global wallet pays for every purchase.*')],components:[shopRow]});
  }
  if(name==='fishmarket') {
    const rows = await getMarketSnapshot();
    const hot = rows[0] ? '\n\n🔥 **Hot tide:** '+rows[0].fish_name+' · '+rows[0].price.toLocaleString()+' coins' : '';
    return interaction.reply({embeds:[yEmbed('🌊 Celestial Fish Exchange', 'The global tide market shifts with catches from every server.\n\n'+formatMarketLines(rows)+hot)]});
  }
  if(name==='fishaquarium') {
    const rows = await fishCollection(interaction.user.id);
    const owned = rows.filter(row => Number(row.quantity)>0);
    const total = rows.reduce((sum,row)=>sum+Number(row.quantity||0),0);
    const lines = owned.length ? owned.slice(0,20).map(row=>'🐟 **'+row.name+'** · ×'+row.quantity+' · '+row.rarity).join('\n') : '*Your aquarium is waiting for its first catch.*';
    return interaction.reply({embeds:[yEmbed('🫧 '+interaction.user.username+'’s Aquarium', '**'+owned.length+'** species discovered · **'+total+'** total catches\n\n'+lines+'\n\n*Every discovery is preserved in Yachiyo’s celestial archive.*')]});
  }
  if(['fishbattle','fishbattlepvp'].includes(name)) return interaction.reply({embeds:[yEmbed('⚔️ Cosmic Tide Arena', 'Battle interfaces are being prepared. Your catches, rods, and global profile are already connected.') ]});
  if(name==='economy-add') { const b=await addMoney(interaction.options.getUser('user').id,interaction.options.getInteger('amount'),'admin'); return interaction.reply(`Added coins. New wallet: **${b.wallet.toLocaleString()}**.`); }
  if(name==='logs') { const channel=interaction.options.getChannel('channel'); await setLogChannel(interaction.guildId,channel.id); return interaction.reply({embeds:[yEmbed('🛡️ Audit Watch Activated',`Yachiyo will now send structured audit records to <#${channel.id}>.`)]}); }
  if(name==='logs-category') { const category=interaction.options.getString('category'); const channel=interaction.options.getChannel('channel'); await setAuditCategoryChannel(interaction.guildId,category,channel.id); return interaction.reply({embeds:[yEmbed('🛡️ Audit category routed',`**${category}** events will now be sent to <#${channel.id}>.`)]}); }
  if(name==='welcome-setup') { const channel=interaction.options.getChannel('channel'); if(!channel?.isTextBased()) return interaction.reply({content:'Choose a text channel for welcome messages.',ephemeral:true}); await setAuditCategoryChannel(interaction.guildId,'welcome',channel.id); return interaction.reply({embeds:[yEmbed('🌷 Welcome messages ready',`Yachiyo will welcome new members in <#${channel.id}> and mention them when they join.`)],ephemeral:true}); }
  if(['warn','kick','ban','timeout'].includes(name)) { const user=interaction.options.getUser('user'); const reason=interaction.options.getString('reason')||'No reason provided'; const member=await interaction.guild.members.fetch(user.id).catch(()=>null); if(!member) return interaction.reply({content:'That member is not in this server.',ephemeral:true}); try { let duration=null; if(name==='warn') await warn(interaction.guildId,user.id,interaction.user.id,reason); if(name==='kick') { await member.kick(reason); await createCase({guildId:interaction.guildId,targetId:user.id,moderatorId:interaction.user.id,action:'kick',reason}); } if(name==='ban') { await member.ban({reason}); await createCase({guildId:interaction.guildId,targetId:user.id,moderatorId:interaction.user.id,action:'ban',reason}); } if(name==='timeout') { const minutes=interaction.options.getInteger('minutes'); if(minutes<1||minutes>40320) return interaction.reply({content:'Minutes must be between 1 and 40,320.',ephemeral:true}); duration=minutes*60; await member.timeout(minutes*60000,reason); await createCase({guildId:interaction.guildId,targetId:user.id,moderatorId:interaction.user.id,action:'timeout',reason,durationSeconds:duration}); } await user.send({embeds:[yEmbed('☾ A moderation action was taken',`A **${name}** action was issued in **${interaction.guild.name}**.\n\n**Reason:** ${reason}\n**Moderator:** ${interaction.user.tag}\n\nIf you believe this was a mistake, please contact the server staff.`)]}).catch(()=>null); await sendAuditLog(interaction.client,interaction.guild,{eventType:'moderation.action',actorId:interaction.user.id,targetId:user.id,data:{summary:'Yachiyo completed a '+name+' action.',reason}}); return interaction.reply({embeds:[yEmbed('🛡️ Moderation Action Complete',`Action: **${name}**\nMember: <@${user.id}>\nReason: ${reason}\n\n✦ This action has been recorded in the moderation case log.`)]}); } catch(e) { return interaction.reply({content:`I could not complete that action: ${e.message}`,ephemeral:true}); } }
  if(name==='warnings') { const rows=await recentCases(interaction.guildId,interaction.options.getUser('user').id); return interaction.reply({embeds:[new EmbedBuilder().setColor(0xffc857).setTitle('Moderation Cases').setDescription(rows.length?rows.map(x=>`#${x.id} • **${x.action}** • ${x.reason}`).join('\n'):'No cases found.')]}); }
  if(name==='purge') { const amount=interaction.options.getInteger('amount'); if(amount<1||amount>100) return interaction.reply({content:'Amount must be 1–100.',ephemeral:true}); const deleted=await interaction.channel.bulkDelete(amount,true); await createCase({guildId:interaction.guildId,targetId:interaction.user.id,moderatorId:interaction.user.id,action:'purge',reason:`Deleted ${deleted.size} messages`}); return interaction.reply({embeds:[yEmbed('🧹 Channel Cleared',`Yachiyo removed **${deleted.size}** messages from this channel.`,0xe67e22)],ephemeral:true}); }
  if(name==='pay') { try { await transfer(interaction.user.id,interaction.options.getUser('user').id,interaction.options.getInteger('amount')); return interaction.reply({embeds:[yEmbed('💫 Transfer Complete','Your global coin transfer crossed the cosmic tide safely.')]}); } catch(e) { return interaction.reply({content:e.message,ephemeral:true}); } }
  if(['deposit','withdraw'].includes(name)) { try { const b=await bankMove(interaction.user.id,interaction.options.getInteger('amount'),name); return interaction.reply({embeds:[yEmbed(name==='deposit'?'🏦 Deposit Complete':'💳 Withdrawal Complete',`Wallet: **${b.wallet.toLocaleString()}** coins\nBank: **${b.bank.toLocaleString()}** coins`)]}); } catch(e) { return interaction.reply({content:e.message,ephemeral:true}); } }
  if(name==='leaderboard') {
    const type=interaction.options.getString('type')==='voice'?'voice':'chat';
    return interaction.reply({embeds:[await buildActivityLeaderboardEmbed(interaction.guildId,type,interaction.user.id)],components:activityLeaderboardButtons(type)});
  }
  if(name==='leaderboard-reward-setup') {
    const chatRole=interaction.options.getRole('chat_role');
    const voiceRole=interaction.options.getRole('voice_role');
    const botMember=interaction.guild.members.me ?? await interaction.guild.members.fetch(interaction.client.user.id).catch(()=>null);
    if(!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) return interaction.reply({content:'Yachiyo needs **Manage Roles** before she can award leaderboard rewards.',ephemeral:true});
    if(!chatRole.editable || !voiceRole.editable) return interaction.reply({content:'Move Yachiyo’s bot role above both reward roles, then run setup again.',ephemeral:true});
    if(chatRole.id===interaction.guild.id || voiceRole.id===interaction.guild.id) return interaction.reply({content:'Choose regular server roles for both rewards.',ephemeral:true});
    await interaction.deferReply({ephemeral:true});
    await saveActivityLeaderboardSettings(interaction.guildId,{chatRoleId:chatRole.id,voiceRoleId:voiceRole.id});
    await interaction.client.checkActivityRewards?.(interaction.guild).catch(error=>console.error('[ACTIVITY_REWARDS]',error));
    return interaction.editReply({content:`🎀 Leaderboard rewards are set!\n🍓 Chat: <@&${chatRole.id}> at **5,000 XP**\n🎙️ Voice: <@&${voiceRole.id}> at **100 hours**\n\nCounts include chat messages and voice time from across this server. Existing profile message counts were carried forward as starting chat XP. ♡`});
  }
  if(name==='announcement-reward') {
    const action=interaction.options.getSubcommand();
    if(action==='add') {
      const category=interaction.options.getString('category');
      const defaultReward=interaction.options.getString('default_reward');
      const isDefault=category==='default';
      if(isDefault && !defaultReward) return interaction.reply({content:'Choose which default announcement to use: Chat or Voice. ♡',ephemeral:true});
      if(!isDefault && category!=='custom') return interaction.reply({content:'Choose **Use default** or **Make one**. ♡',ephemeral:true});
      const customTitle=interaction.options.getString('title')?.trim();
      const selectedRole=interaction.options.getRole('role');
      const conditionKey=isDefault ? defaultReward : interaction.options.getString('condition');
      if(!isDefault && !conditionKey) return interaction.reply({content:'For **Make one**, choose the reward condition. ♡',ephemeral:true});
      if(!isDefault && !customTitle) return interaction.reply({content:'For **Make one**, add an announcement title. ♡',ephemeral:true});
      if(!isDefault && !selectedRole) return interaction.reply({content:'For **Make one**, choose the role being awarded. ♡',ephemeral:true});
      const channel=interaction.options.getChannel('channel');
      const settings=await getActivityLeaderboardSettings(interaction.guildId);
      const introSettings=conditionKey==='introduction' ? await getIntroductionSettings(interaction.guildId) : null;
      const shopItem=conditionKey==='server_shop' && selectedRole ? await getShopItem(interaction.guildId,selectedRole.id) : null;
      const expectedRole=conditionKey==='leaderboard_chat' ? settings?.chat_reward_role_id
        : conditionKey==='leaderboard_voice' ? settings?.voice_reward_role_id
        : conditionKey==='introduction' ? introSettings?.reward_role_id
        : shopItem?.role_id;
      if(!expectedRole) {
        const setupHint=conditionKey==='leaderboard_chat' || conditionKey==='leaderboard_voice' ? 'Set up `/leaderboard-reward-setup` first.' : conditionKey==='introduction' ? 'Set the introduction reward with `/introduction-reward-role` first.' : 'Add that role to the server shop first.';
        return interaction.reply({content:`Yachiyo couldn’t find a configured role for this condition. ${setupHint}`,ephemeral:true});
      }
      const role=selectedRole ?? await interaction.guild.roles.fetch(expectedRole).catch(()=>null);
      if(!role) return interaction.reply({content:'The configured reward role could not be found. Please check the reward setup and try again.',ephemeral:true});
      if(role.id!==expectedRole) return interaction.reply({content:`That role does not match the role configured for this reward condition. The configured role is <@&${expectedRole}>.`,ephemeral:true});
      if(role.id===interaction.guild.id || !role.editable) return interaction.reply({content:'Choose a regular reward role that Yachiyo can assign. Her bot role must be above it.',ephemeral:true});
      const botMember=interaction.guild.members.me ?? await interaction.guild.members.fetch(interaction.client.user.id).catch(()=>null);
      const permissions=channel?.permissionsFor(botMember);
      if(!channel?.isTextBased() || !permissions?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.EmbedLinks])) return interaction.reply({content:'Yachiyo needs View Channel, Send Messages, and Embed Links in the announcement channel.',ephemeral:true});
      const defaults={
        leaderboard_chat:{title:'🍓 Chat Garden Reward!',message:'🍓 {user} reached **5,000 Chat XP** and earned the **{role}** role! Their messages have filled the garden with cheer. ♡'},
        leaderboard_voice:{title:'🎙️ Voice Lounge Reward!',message:'🎙️ {user} reached **100 voice hours** and earned the **{role}** role! Thanks for sharing so many cozy conversations. ♡'},
        introduction:{title:'🌷 Introduction Reward!',message:'🌷 {user} shared their introduction and earned the **{role}** role! Give them a warm welcome. ♡'},
        server_shop:{title:'🛍️ Server Shop Reward!',message:'🛍️ {user} earned the **{role}** role from the server shop. Enjoy your new little treasure! ♡'},
      };
      const title=isDefault ? defaults[conditionKey].title : customTitle;
      const messageTemplate=isDefault ? defaults[conditionKey].message : interaction.options.getString('message')?.trim() || defaults[conditionKey].message;
      const saved=await createRewardAnnouncement({guildId:interaction.guildId,title,roleId:role.id,conditionKey,channelId:channel.id,messageTemplate});
      return interaction.reply({content:`🎀 Saved ${isDefault?'default':'custom'} announcement **#${saved.id} · ${title}** for <@&${role.id}> in <#${channel.id}>. ♡`,ephemeral:true});
    }
    if(action==='list') {
      const rows=await listRewardAnnouncements(interaction.guildId);
      const conditionName={leaderboard_chat:'Chat • 5,000 XP',leaderboard_voice:'Voice • 100 hours',introduction:'Introduction reward',server_shop:'Server shop purchase'};
      if(!rows.length) return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('🎀 Saved Reward Announcements').setDescription('No saved announcements yet. Use `/announcement-reward add` to create one. ♡')],ephemeral:true});
      const embeds=[];
      for(let index=0;index<rows.length && embeds.length<10;index+=15) {
        const page=rows.slice(index,index+15);
        const description=page.map(row=>`**#${row.id} · ${row.title}**\n${conditionName[row.condition_key] ?? row.condition_key} · <@&${row.role_id}> · <#${row.channel_id}>`).join('\n\n');
        embeds.push(new EmbedBuilder().setColor(0xf3a6c7).setTitle(`🎀 Saved Reward Announcements (${index+1}–${index+page.length})`).setDescription(description));
      }
      if(rows.length>150) embeds[embeds.length-1].setFooter({text:`Showing the first 150 of ${rows.length}; remove old entries to see later ones.`});
      return interaction.reply({embeds,ephemeral:true});
    }
    const id=interaction.options.getInteger('id');
    const removed=await removeRewardAnnouncement(interaction.guildId,id);
    return interaction.reply({content:removed?`Removed saved reward announcement **#${id}**. ♡`:`I couldn’t find announcement **#${id}** in this server.`,ephemeral:true});
  }
  if(name==='level') { const xp=await getChatXp(interaction.guildId,interaction.user.id), level=chatLevelFromXp(xp), next=chatXpForNextLevel(level); return interaction.reply({embeds:[new EmbedBuilder().setColor(0xf3a6c7).setTitle('✦ Your Chat Level').setDescription('**Level '+level+'**\n**'+xp.toLocaleString()+'** chat XP\n\n'+(level>=3?'Next level at **'+next.toLocaleString()+'** XP.':'Next level at **'+next.toLocaleString()+'** XP.')+'\n\nEvery message gives **1 chat XP** and **1 coin**.')],ephemeral:true}); }
  if(name==='lock'||name==='unlock') { await interaction.channel.permissionOverwrites.edit(interaction.guild.roles.everyone,{SendMessages:name==='unlock'}); await createCase({guildId:interaction.guildId,targetId:interaction.channelId,moderatorId:interaction.user.id,action:name,reason:`Channel ${name}ed`}); return interaction.reply({embeds:[yEmbed(name==='lock'?'🔒 Channel Sealed':'🔓 Channel Opened',`This channel has been ${name}ed by Yachiyo.`,0xe67e22)]}); }
  if(name==='unban') { const id=interaction.options.getString('user_id'); await interaction.guild.members.unban(id,interaction.options.getString('reason')||'No reason provided'); await createCase({guildId:interaction.guildId,targetId:id,moderatorId:interaction.user.id,action:'unban',reason:interaction.options.getString('reason')}); return interaction.reply({embeds:[yEmbed('🌙 Ban Lifted',`<@${id}> may now return to the server.`)]}); }
  if(name==='untimeout') { const user=interaction.options.getUser('user'); const member=await interaction.guild.members.fetch(user.id); await member.timeout(null,'Timeout removed'); await createCase({guildId:interaction.guildId,targetId:user.id,moderatorId:interaction.user.id,action:'untimeout',reason:'Timeout removed'}); return interaction.reply({embeds:[yEmbed('⏱️ Timeout Removed',`<@${user.id}> is no longer timed out.`)]}); }
}

