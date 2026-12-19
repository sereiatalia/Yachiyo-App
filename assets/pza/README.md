# Pixel Zombie Arena class icons

These 17 PNGs contain the actual game icons cropped from the user's screenshots. The revised cuts preserve the sprite's dark outlines, remove the UI texture and use integer-sized game pixels with centered transparent padding at 128×128. Cryo, Brawler and Mechanist use corrected source bounds. No generated replacement artwork is used. `preview.png` is a contact sheet, not an application emoji.

Run `/pzarolesetup channel:#channel` to prepare the class roles, then **Publish panel**. Run `/pzarolesetup` without a channel to edit a saved panel. **Add / update class** accepts a role mention/ID and a custom emoji; **Remove class** removes a choice. Publish applies edits to the same message. Class roles must have zero permissions and sit below Yachiyo. Members react to receive roles and remove reactions to remove roles. Up to 20 classes fit in one reaction panel.

The bot uploads missing `pza_v2_*` application emojis on startup. These appear under Yachiyo's Emojis page in the Discord Developer Portal. Existing published panels keep their message IDs, reaction emoji IDs and member reactions while their embed displays the corrected artwork. New panels use corrected emojis for both display and reactions. Custom class artwork is preserved. Published reaction emoji changes are blocked, and the old replacement script is disabled. Never delete or clear reactions during a panel refresh. Old application emojis are retained.

`/pzarolescreate` creates missing default class roles and updates existing ones with an individual color from each game icon. Repeated runs reuse the roles. The panel setup uses the same role creator. Both commands are administrator-only.

