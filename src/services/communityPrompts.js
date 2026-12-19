import { query } from '../database/db.js';
export const QUESTIONS=[
  'What small achievement are you proud of this week?', 'Which game would you recommend to a new friend, and why?',
  'If you could instantly master one skill, what would you choose?', 'What makes a teammate enjoyable to play with?',
  'What is your favorite way to unwind after a busy day?', 'Which fictional world would you visit for one day?',
  'What song have you had on repeat lately?', 'What is a useful tip you learned recently?',
  'Which game class best matches your play style?', 'What is your favorite comfort food?',
  'What is something you are looking forward to?', 'What was your funniest gaming moment?',
  'Would you rather explore the ocean or outer space? Why?', 'What hobby would you like to try?',
  'Which game soundtrack is your favorite?', 'What is one kind thing someone did for you recently?',
  'What would your ideal weekend look like?', 'Which fictional character would make the best teammate?',
  'What is your favorite memory from this community?', 'What helps you stay motivated when something is difficult?',
  'What is your favorite rainy-day activity?', 'If you designed a game class, what would its main ability be?',
  'What is a movie you would happily watch again?', 'What was the first game you remember playing?',
  'What is a place you would like to visit?', 'What would you name a pet dragon?',
  'What is your favorite co-op strategy?', 'Which everyday invention do you appreciate most?',
  'What is a goal you want to work toward this month?', 'What would you put in a community time capsule?'
];
let ready;
export async function dailyQuestion(guildId,{next=false,now=Date.now()}={}) {
  await (ready??=query(`CREATE TABLE IF NOT EXISTS community_question_state (guild_id TEXT PRIMARY KEY,day TEXT NOT NULL,position INTEGER NOT NULL DEFAULT 0)`).catch(e=>{ready=null;throw e;}));
  const day=new Date(now).toISOString().slice(0,10);
  const {rows}=await query(`INSERT INTO community_question_state(guild_id,day,position) VALUES($1,$2,0)
    ON CONFLICT(guild_id) DO UPDATE SET position=CASE WHEN community_question_state.day<>EXCLUDED.day OR $3 THEN community_question_state.position+1 ELSE community_question_state.position END,day=EXCLUDED.day RETURNING position`,[guildId,day,next]);
  return QUESTIONS[Number(rows[0].position)%QUESTIONS.length];
}
export const EXTRA_CHARACTERS=[
  ['anime','Naruto Uzumaki','This ninja dreams of becoming Hokage.','He loves ramen and wears orange.'],
  ['anime','Monkey D. Luffy','This pirate searches for the One Piece.','He wears a straw hat.'],
  ['anime','Pikachu','This electric Pokémon travels with Ash.','Its cheeks spark and its tail resembles lightning.'],
  ['games','Link','This hero adventures through Hyrule.','He often wields the Master Sword.'],
  ['games','Kirby','This round hero can copy abilities.','He is pink and lives in Dream Land.'],
  ['games','Sonic the Hedgehog','This blue hero runs incredibly fast.','He collects rings and battles Dr. Eggman.'],
  ['cartoons','Aang','This hero controls all four elements.','He has an arrow tattoo and rides a flying bison.'],
  ['cartoons','Bugs Bunny','This rabbit often outsmarts a hunter.','He asks: What’s up, doc?'],
  ['cartoons','Scooby-Doo','This dog solves mysteries with a group of friends.','He loves snacks and travels in the Mystery Machine.'],
  ['movies','Shrek','This ogre wants his swamp back.','His traveling companion is a talking donkey.'],
  ['movies','Woody','This toy is a cowboy.','His friend Buzz believes he is a space ranger.'],
  ['movies','Darth Vader','This masked villain serves the Galactic Empire.','He wields a red lightsaber and has distinctive breathing.'],
  ['general','Robin Hood','This archer is associated with Sherwood Forest.','He takes from the rich to help the poor.'],
  ['general','Alice','This character follows a white rabbit.','She encounters a tea party in Wonderland.'],
  ['general','Peter Pan','This character refuses to grow up.','He flies to Neverland.']
].map(([category,name,...clues])=>({category,name,clues}));
