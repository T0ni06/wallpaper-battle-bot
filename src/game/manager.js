const battles = new Map(); // channelId -> Battle
const players = new Map(); // userId -> Battle

module.exports = {
  get: channelId => battles.get(channelId),
  ofPlayer: userId => players.get(userId),
  add: (channelId, battle) => battles.set(channelId, battle),
  join(userId, battle) {
    battle.joined.add(userId);
    players.set(userId, battle);
  },
  leave: userId => players.delete(userId),
  remove(channelId, battle) {
    if (battles.get(channelId) === battle) battles.delete(channelId);
    for (const id of battle.joined) if (players.get(id) === battle) players.delete(id);
  },
};
