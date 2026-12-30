module.exports = {
  color: 0x5865f2,
  sendMinutes: 5,
  voteMinutes: 3,
  lobbyMinutes: 30,   // annulation si la partie n'est pas lancée
  minPlayers: 2,
  maxPlayers: 20,
  minVoters: 3,       // joueurs + votants
  maxVoters: 50,
  maxFileSize: 8 * 1024 * 1024,
  types: { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' },
};
