export function interactionFeature(i) {
  const name=i.commandName??'', id=i.customId??'';
  if(['games','quiz','guess-character','daily-question','rate'].includes(name)||/^(games_|guess_|quiz_|daily_question_|tod_)/.test(id)) return 'games';
  if(name==='confession'||id.startsWith('confession_')) return 'confessions';
  if(id.startsWith('pza_party:')||/^pza:(choose|save):/.test(id)) return 'pza';
  if(name==='pza'&&['party','classes'].includes(i.options.getSubcommand())) return 'pza';
  return null;
}
