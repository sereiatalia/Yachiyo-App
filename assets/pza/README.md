# Pixel Zombie Arena class icons

These 17 PNGs contain the actual game icons cropped from the user's screenshots, with surrounding dark UI removed and nearest-neighbor sizing to 128×128. No generated replacement artwork is used. `preview.png` is a contact sheet, not an application emoji.

Run `/pzarolesetup channel:#channel` to prepare the class roles, then **Publish panel**. Run `/pzarolesetup` without a channel to edit a saved panel. **Add / update class** accepts a role mention/ID and a custom emoji; **Remove class** removes a choice. Publish applies edits to the same message. Class roles must have zero permissions and sit below Yachiyo. Members select their classes privately and can clear all selections. Up to 25 classes fit in the current selector.

The bot uploads missing `pza_*` application emojis on startup. These appear under Yachiyo's Emojis page in the Discord Developer Portal.

`/pzarolescreate` creates any missing default class roles and updates existing default roles to the game's rarity colors. Repeated runs reuse the roles. Survivor is gray, Marksman green, Technician/Medic blue, Demolitionist/Cryo/Plague Doctor/Brawler purple, and the remaining nine legendary classes gold. The panel setup uses the same role creator. Both commands are administrator-only.
