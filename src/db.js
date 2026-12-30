const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const dir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(path.join(dir, 'scores.db'));
db.exec(`CREATE TABLE IF NOT EXISTS scores (
  guild TEXT, user TEXT, wins INTEGER DEFAULT 0, votes INTEGER DEFAULT 0, played INTEGER DEFAULT 0,
  PRIMARY KEY (guild, user))`);

const upsert = db.prepare(`INSERT INTO scores (guild, user, wins, votes, played) VALUES (?, ?, ?, ?, 1)
  ON CONFLICT (guild, user) DO UPDATE SET
  wins = wins + excluded.wins, votes = votes + excluded.votes, played = played + 1`);
const top = db.prepare('SELECT * FROM scores WHERE guild = ? ORDER BY wins DESC, votes DESC LIMIT 10');

module.exports = {
  record: (guild, user, won, votes) => upsert.run(guild, user, won ? 1 : 0, votes),
  leaderboard: guild => top.all(guild),
};
