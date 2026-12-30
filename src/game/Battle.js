const { AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const db = require('../db');
const { startPanel } = require('./ambiance');
const { embed, inMinutes } = require('../ui');

const shuffle = list => {
  for (let n = list.length - 1; n > 0; n--) {
    const k = Math.floor(Math.random() * (n + 1));
    [list[n], list[k]] = [list[k], list[n]];
  }
  return list;
};
const mentions = ids => [...ids].map(id => `<@${id}>`).join(', ') || '*personne*';

class Battle {
  constructor(options) {
    Object.assign(this, options); // id, guildId, hostId, channel, theme, sendMinutes, voteMinutes
    this.phase = 'lobby';
    this.joined = new Set(); // joueurs inscrits
    this.voters = new Set(); // joueurs + votants, figé au lancement
    this.alive = new Set();
    this.entries = new Map();
    this.votes = new Map();
    this.received = new Map(); // total des votes reçus
    this.round = 0;
    this.names = new Map(); // userId -> pseudo, pour le menu
    this.bets = new Map();  // parieur -> joueur pronostiqué
    this.missed = new Map(); // manches ratées d'affilée
    this.stalled = 0;        // manches d'affilée sans élimination
    this.cancelled = false;
  }

  wait(minutes) {
    return new Promise(resolve => {
      const timer = setTimeout(resolve, minutes * 60_000);
      this.wake = () => { clearTimeout(timer); resolve(); };
    });
  }

  cancel() {
    this.cancelled = true;
    this.phase = 'fini';
    this.wake?.();
  }

  start() {
    this.phase = 'envoi';
    this.alive = new Set(this.joined);
    this.wake?.();
  }

  lobby() {
    const spectators = [...this.voters].filter(id => !this.joined.has(id));
    const b = (action, label, style) =>
      new ButtonBuilder().setCustomId(`${action}:${this.id}`).setLabel(label).setStyle(style);
    return {
      embeds: [embed('⚔️ Inscriptions ouvertes',
        `**Thème :** ${this.theme}\n**Organisateur :** <@${this.hostId}>\n**Par manche :** ${this.sendMinutes} min d’envoi, ${this.voteMinutes} min de vote\n\n` +
        `**Joueurs (${this.joined.size}/${config.maxPlayers}) :** ${mentions(this.joined)}\n**Votants seuls (${spectators.length}) :** ${mentions(spectators)}`)],
      components: [new ActionRowBuilder().addComponents(
        b('play', 'Jouer', ButtonStyle.Primary),
        b('watch', 'Voter seulement', ButtonStyle.Secondary),
        b('leave', 'Quitter', ButtonStyle.Secondary),
        b('start', 'Démarrer', ButtonStyle.Success),
      )],
    };
  }

  async run(lobbyMessage) {
    await this.wait(config.lobbyMinutes);
    await lobbyMessage.edit({ components: [] }).catch(() => {});
    if (this.cancelled) return;
    if (this.phase === 'lobby') {
      this.phase = 'fini';
      await this.channel.send('Inscriptions expirées, battle annulée.');
      return;
    }

    while (!this.cancelled && this.alive.size > 1 && this.stalled < 3) {
      const before = this.alive.size;
      await this.playRound();
      this.stalled = this.alive.size < before ? 0 : this.stalled + 1;
    }
    if (this.cancelled) return;
    this.phase = 'fini';
    if (!this.alive.size) {
      await this.channel.send('Plus aucun joueur actif, battle annulée.');
      return;
    }
    const solo = this.alive.size === 1;
    for (const id of this.joined) db.record(this.guildId, id, solo && this.alive.has(id), this.received.get(id) ?? 0);
    await this.channel.send({ embeds: [embed(solo ? '🏆 Victoire !' : '🤝 Égalité',
      solo ? `${mentions(this.alive)} remporte la battle « ${this.theme} » !`
        : `3 manches sans élimination : ${mentions(this.alive)} terminent ex æquo (aucune victoire comptée).`)] });

    if (this.bets.size) {
      const seers = [...this.bets].filter(([, target]) => this.alive.has(target)).map(([user]) => user);
      await this.channel.send({ embeds: [embed('🔮 Pronostics',
        seers.length ? `Ils avaient vu juste : ${mentions(seers)}` : 'Personne n’avait vu venir ça 😂')] });
    }
  }

  async playRound() {
    this.round++;
    this.phase = 'envoi';
    this.entries.clear();
    this.votes.clear();
    const sent = this.wait(this.sendMinutes); // créé avant les envois pour pouvoir finir plus tôt
    await this.channel.send({
      content: mentions(this.alive),
      embeds: [embed(`Manche ${this.round}`, `Envoyez votre image au bot en privé. Fin ${inMinutes(this.sendMinutes)}.`)],
    });
    for (const id of this.alive) {
      this.channel.client?.users.send(id, `Manche ${this.round} : envoie ton image (thème : ${this.theme}).`).catch(() => {});
    }
    this.panel = startPanel(this, { phase: 'envoi', minutes: this.sendMinutes });
    await sent;
    await this.panel.stop();
    if (this.cancelled) return;
    this.phase = 'publication';

    const out = [];
    for (const id of this.alive) {
      const misses = this.entries.has(id) ? 0 : (this.missed.get(id) ?? 0) + 1;
      this.missed.set(id, misses);
      if (misses >= 2) out.push(id);
    }
    for (const id of out) this.alive.delete(id);
    if (out.length) await this.channel.send(`⏱️ Éliminé(s), 2 manches sans image : ${mentions(out)}`);
    if (this.alive.size < 2) return;
    if (this.entries.size < 2) {
      await this.channel.send('Pas assez d’images pour voter, manche suivante.');
      return;
    }

    const list = shuffle([...this.entries].map(([userId, img]) => ({ userId, ...img })));
    for (const [n, e] of list.entries()) {
      if (this.cancelled) return;
      const name = `image_${n + 1}.${e.ext}`;
      await this.channel.send({
        embeds: [embed(`Image ${n + 1}`).setImage(`attachment://${name}`)],
        files: [new AttachmentBuilder(e.data, { name })],
      });
    }
    this.list = list;

    // En finale, les deux finalistes ne votent pas
    const all = [...this.voters];
    const others = all.filter(id => !this.alive.has(id));
    this.eligible = new Set(this.alive.size === 2 && others.length ? others : all);
    this.phase = 'vote';
    const voted = this.wait(this.voteMinutes);
    const rows = [];
    list.forEach((_, n) => {
      if (n % 5 === 0) rows.push(new ActionRowBuilder());
      rows.at(-1).addComponents(new ButtonBuilder()
        .setCustomId(`vote:${this.id}:${this.round}:${n}`).setLabel(`Image ${n + 1}`).setStyle(ButtonStyle.Secondary));
    });
    const poll = await this.channel.send({
      embeds: [embed('🗳️ Votez pour votre préférée', `Fin ${inMinutes(this.voteMinutes)}. La moins votée est éliminée.`)],
      components: rows,
    });
    this.panel = startPanel(this, { phase: 'vote', minutes: this.voteMinutes, link: poll.url });
    await voted;
    await this.panel.stop();
    this.phase = 'publication';
    await poll.edit({ components: [] }).catch(() => {});
    if (this.cancelled) return;

    const scores = list.map((_, n) => [...this.votes.values()].filter(v => v === n).length);
    list.forEach((e, n) => this.received.set(e.userId, (this.received.get(e.userId) ?? 0) + scores[n]));
    const lowest = Math.min(...scores);
    const tied = list.filter((_, n) => scores[n] === lowest);
    const loser = tied.length === 1 ? tied[0] : null;
    if (loser) this.alive.delete(loser.userId);
    const lines = list.map((_, n) => `Image ${n + 1} : **${scores[n]}** vote(s)`).join('\n');
    const verdict = loser
      ? `❌ Éliminé : <@${loser.userId}> (Image ${list.indexOf(loser) + 1})`
      : '🤝 Égalité pour la dernière place : personne n’est éliminé.';
    await this.channel.send({ embeds: [embed(`Résultats manche ${this.round}`, `${lines}\n\n${verdict}`)] });
  }
}

module.exports = Battle;
