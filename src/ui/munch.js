import {PermissionFlagsBits as P, UserFlags, GuildMemberFlags as F, escapeMarkdown} from 'discord.js';
export const MUNCH_ID='1586355701154971710', memberId='1588090630783901859';
export const MUNCH_ART='https://i.pinimg.com/736x/60/16/90/60169089b8126a92d82aa354e96a3fb5.jpg';
export const names={
 home:'୨୧　　ᙏ̤̫　　♡',you:'౨ৎ　　⁰¹　　♡',together:'୨୧　　⁰²　　♡',play:'౨ৎ　　⁰³　　♡',rooms:'୨୧　　⁰⁴　　♡',helpdesk:'౨ৎ　　⁰⁵　　♡',staff:'୨୧　　⁰⁶　　♡',
 welcome:'hello・𝜗𝜚',rules:'୨୧・rules',verify:'enter・♡',announcements:'mail・✉️',info:'𐙚・info',
 roles:'roles・𝜗𝜚',colors:'୨୧・colors',intros:'intro・ᝰ',boost:'boost・🎀',
 chat:'chat・❞',media:'𐙚・media',littlemoments:'dump・♡',diary:'ᝰ・diary',mood:'mood・☁️',confessions:'anon・୨୧',
 hangouts:'games・☆',lookingtoplay:'୨୧・invites',polls:'polls・⸝⸝',bots:'𐙚・bots',qotd:'qotd・🍓',ranks:'ranks・✧',
 lounge:'lounge・ᙏ̤̫',sleepy:'sleepy・ᶻz',games:'games・☆',study:'study・ᝰ',createroom:'୨୧・create',afk:'afk・☾',
 help:'help・♡',suggestions:'𐙚・ideas',tickets:'tickets・',staffchat:'staff・❞',reports:'reports・ᝰ',modlogs:'mod・logs',botlogs:'bot・logs',anonlogs:'anon・logs',joinlogs:'join・logs',alerts:'alerts・',staffvc:'staff・♡'
};
export const levels={1:'baby bun',5:'sleepy bun',10:'sugar bun',20:'fluffy bun',30:'berry bun',50:'angel bun',75:'royal bun',100:'moon bunny'};
export const shades={'Strawberry Milk':'ff9fbe','Cotton Candy':'ffc4da','Pink Lemonade':'ffb1ca','Cherry Cream':'e9799f',Rosewater:'d98ca4','Bunny Blush':'f5a6b8','Whipped Cream':'fff1f5',Marshmallow:'e9dde5','Lavender Milk':'d8bfe9','Blueberry Cream':'bec9f3','Peach Milk':'ffc5b9','Cocoa Cream':'bb9297','Dusty Ribbon':'b888a0',Moonlight:'aaa3c2'};
export const palettes={
 pink:{'Sugar Pink':'ffbad7','Petal Pink':'ff91c1','Candy Floss':'ff72af','Rose Jam':'dc508a','Berry Kiss':'ba386e'},
 blue:{'Cloud Blue':'c7e6ff','Sky Blue':'80cfff','Baby Blue':'9abcff','Bluebell':'678ee7','Midnight Blue':'4156a7'},
 purple:{'Lilac Puff':'e6ceff','Wisteria':'cca3ff','Purple':'a273f0','Iris':'8754c9','Plum':'733995'},
 red:{'Rose Sorbet':'ffa4a4','Watermelon':'ff787e','Candy Apple':'f44960','Velvet Red':'ce2b49','Cranberry':'9c2445'},
 mix:{'Snow White':'ffffff','Silver Grey':'a7a7b2','Milk Tea':'d6b393','Cocoa Brown':'976347','Soft Charcoal':'696373'}
};
export const allShades=Object.assign({},shades,...Object.values(palettes));
export const colorGroup=k=>k==='colors'||Object.hasOwn(palettes,k);
export const groups={
 watch:['Movie Marathon','Series Marathon','Anime Nights','Kdrama Nights','Watch Together'],
 social:['Voice Hangouts','Karaoke','Study Buddies','Cozy Games','Art Club','Music Share'],
 pings:['Server Updates','Events','Chat Revive','Game Pings','Hangout Pings','QOTD'],
 pronouns:['she / her','he / him','they / them','any pronouns','ask me'],
 boundaries:['DMs open','Ask before DM','DMs closed','Friend requests okay','No friend requests'],
 interests:['Gaming','Movie Nights','Anime','Music','Kpop','Art','Study Sessions','Late Night Talks'],
 hours:['Early Bird','Night Owl','Always Sleepy','Random Hours'],
 colors:Object.keys(shades),...Object.fromEntries(Object.entries(palettes).map(([k,v])=>[k,Object.keys(v)]))
};
export const pink=0xffafcc;
export const find=(guild,k)=>guild.channels.cache.find(x=>x.name===names[k] && (k==='games'?x.type===2:x.type!==2||!['hangouts'].includes(k)));
export const row=(...components)=>({type:1,components});
export const button=(label,id,style=2)=>({type:2,custom_id:id,label,style});
export const card=(title,description)=>({color:pink,description:'> **୨୧　﹒　'+title+'　. ᐟ**\n\n'+description});
export const safe={parse:[]};
export function munchWelcome(m,bye=false){
 const n=escapeMarkdown(m.displayName||m.user.username),dest=k=>find(m.guild,k)?.toString()||names[k];
 const body=bye?'ᙏ̤̫　┊　gbye　！　︵︵\n\n𐙚　﹒　munch lost a little bun . . .\n\n　　　come back soon ！\n\n˚　︶︶　♡　˚':
 'ʚ 🎀 ɞ　__***welcome to ᙏ̤̫unch !!***__\n\n・start here, little bun ！\n𐙚　﹒　'+dest('rules')+'\nᝰ　﹒　'+dest('verify')+'\n୨୧　﹒　'+dest('tickets')+'\n\n˚₊‧　***thanks for joining <3***　‧₊˚';
 return {content:'♡　﹒　'+(bye?n:'<@'+m.id+'>')+'　　𐙚　　'+(bye?'gbye':'welc')+' ！',allowedMentions:{parse:[],users:bye?[]:[m.id]},
 embeds:[{color:pink,author:{name:m.displayName||m.user.username,icon_url:m.user.displayAvatarURL()},description:body,thumbnail:{url:MUNCH_ART},footer:{text:m.guild.memberCount+' members　♡'},timestamp:new Date().toISOString()}]};
}
export function knownInviter(members, user, source){
 const name=source.trim().replace(/^@/,'').toLowerCase();
 if(!name)return false;
 const eligible=members.filter(m=>m.id!==user&&!m.user.bot&&m.roles.cache.has(memberId));
 if(eligible.some(m=>m.user.username.toLowerCase()===name))return true;
 return eligible.filter(m=>
   [m.user.username,m.user.globalName,m.displayName].some(n=>n?.toLowerCase()===name)).size===1;
}
export function concerns(m,raid=false){
 const reasons=[];
 if(m.user.bot||m.pending||m.communicationDisabledUntilTimestamp>Date.now())reasons.push('membership pending or restricted');
 if(Date.now()-m.user.createdTimestamp<7*86400000)reasons.push('account under seven days old');
 if(m.user.flags?.has(UserFlags.Spammer))reasons.push('Discord spam flag');
 if(m.flags?.any(F.AutomodQuarantinedUsernameOrGuildNickname|F.AutomodQuarantinedBio|F.AutoModQuarantinedGuildTag))reasons.push('Discord profile quarantine');
 if(raid)reasons.push('several recent joins');
 return reasons;
}
export const staff=m=>m.permissions.has(P.ModerateMembers)||m.permissions.has(P.ManageGuild);
export const admitted=m=>m.roles.cache.has(memberId)||staff(m);
export function roleFor(g,name){
 const rs=g.roles.cache.filter(r=>r.name===name);
 const r=rs.first();
 if(rs.size!==1||!r.editable||r.permissions.bitfield!==0n)throw Error('Check cosmetic role '+name);
 return r;
}
export function alternatives(key,name){
 const list=groups[key],i=list.indexOf(name);
 return colorGroup(key)?Object.keys(allShades):key==='hours'?list:key==='boundaries'?(i<3?list.slice(0,3):list.slice(3)):[];
}
export const book=[
 ['nick','Nickname','What should we call you?'],
 ['identity','Gender, age and birthday','Optional · an age range and month/day are enough'],
 ['home','Height and hometown','Optional · keep location general'],
 ['work','Course / school or job / workplace','Optional · a field of study or type of work is enough'],
 ['words','Languages spoken and motto in life','Optional · languages and a quote you live by']
];
export const extraBook=[
 ['about','My vibe and hobbies','Three words about me, hobbies, little talents'],
 ['faves','My favorites','Song, movie, game, comfort food, color'],
 ['day','My perfect day','Dream trip, ideal weekend, a tiny joy'],
 ['friends','Friendship page','Love language, pet peeves, DM preference']
];
export const bookTemplate='୨୧　my little slambook ♡\nShare only what you want members to see. Skip any private details.\n\n'+
 ['Nickname','Gender','Age','Birthday','Height','Hometown','Course/School (students) or Job/Workplace (adults)','Languages Spoken','Motto in Life','Pronouns','Hobbies','Favorites','My perfect day','Friendship page'].map(title=>'♡　'+title+':').join('\n')+'\n\n꒰ᐢ. .ᐢ꒱';
export const ticketMenu=row({type:3,custom_id:'ticket_category_select',placeholder:'୨୧　how can we help?',options:['Verification','Reports','DM spam','Appeal','Feedback','Other'].map(label=>({label,value:label.toLowerCase().replace(' ','_')}))});
