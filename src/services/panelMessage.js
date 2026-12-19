const pending = new Map();

// Never turn a permissions/network error into a duplicate or a deleted panel.
export async function fetchOwnedPanel(channel, messageId) {
  if (messageId) {
    let message;
    try { message = await channel.messages.fetch(messageId); }
    catch (error) { if (Number(error.code) !== 10008) throw error; }
    if (message) {
      if (message.author.id !== channel.client.user.id) throw new Error('The saved panel is not owned by Yachiyo.');
      return message;
    }
  }
  return null;
}

export async function editOrCreatePanel(channel, messageId, payload) {
  const message=await fetchOwnedPanel(channel,messageId);
  return message ? message.edit(payload) : channel.send(payload);
}

export async function withPanelLock(key, task) {
  const previous = pending.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(task);
  pending.set(key, next);
  try { return await next; }
  finally { if (pending.get(key) === next) pending.delete(key); }
}
