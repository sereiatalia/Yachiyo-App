# Yachiyo server update

Existing reaction-role message IDs, emoji-to-role mappings, roles and saved records are retained. No production cleanup or role reset is part of this release. All new feature switches default to enabled; existing switches remain unchanged.

## Commands

- `/pza classes`: view the class guide using the real game emoji assets. `/pza edit-class` lets administrators add or edit guide descriptions and optional display emojis. This does not change reaction mappings; use the existing `/pzarolesetup` manager to add a selectable role.
- `/pza panel refresh`: update existing PZA panel artwork and text without replacing messages or reaction IDs. Missing/unreadable messages are reported, not replaced by this command.
- `/pza party activity slots [classes]`: create a public party panel. Host occupies one slot. Members can join/leave; host or staff can close recruitment. Three open parties per host, up to 20 players; recruitment expires after 24 hours. Party membership is stored for restart recovery.
- `/profile unlink game`: preview and confirm removal of only your own selected game profile in this server. Other profiles and roles remain. Confirmations expire after ten minutes or a restart.
- `/storage status`: private administrator report of database disk size, largest tables, and per-server record counts. It does not report hosting RAM or perform cleanup. Counts time out rather than run indefinitely on very large tables.
- `/giveaway list`, `/giveaway end message_id`, `/giveaway cancel message_id`: manage giveaways. End/cancel require confirmation, retain the original panel and entries, and persist outcomes before displaying them so failed edits can be retried without redrawing winners.
- `/features set`: adds `games`, `confessions`, `auto_react`, `moderation_filters`, and `pza`. Configuration commands remain available. Disabling PZA pauses role assignment/removal, retaining existing member roles and reactions.
- `/diagnose`: also checks published panels, reaction-role mappings, emoji availability, role hierarchy, and recent auto-reaction failures. It does not automatically repair or remove anything.

## Existing tools

- Panel refreshes edit messages in place. Retired feature panels are reported and retained. Temporary Discord/API errors do not cause replacement panels.
- `/help` derives its categorized member/staff pages from enabled commands, including all existing PZA commands.
- Moderation commands defer early, check actor/bot hierarchy, and report DM delivery and case-log failures separately from the action.
- `/lock` saves the prior @everyone Send Messages setting. `/unlock` restores allow/deny/inherit exactly. Channels locked before this release have no snapshot; those require manual permission review.
- `/introduction-reward-cleanup` is preview-only by default. An optional user selection and separate confirmation can remove one unverified reward role. It never clears introduction records or removes verified rewards.
- Public game-profile lookup is described as a saved profile, not proof of account ownership.
- Auto-reactions use bounded per-channel queues. Failed emojis retry after a brief cooldown; `/auto-react-list` shows recent process-local failures. Busy queues may skip reactions instead of growing without bound.
- Daily questions rotate from 30 prompts with a persisted per-server cursor. New Question advances it; the date rolls over in UTC. The character-guessing pool now contains 20 characters.

## Deployment and checks

Run `node --test test/*.test.js`, syntax-check changed JavaScript, and publish the command definitions with the existing deployment flow. New tables are created lazily with `CREATE TABLE IF NOT EXISTS`; there are no destructive schema migrations.

Do not invoke cleanup confirmations, profile unlink, moderation actions, or giveaway end/cancel just to smoke-test a real server. Check `/help`, `/diagnose`, `/features status`, and existing panel/reaction IDs instead.
