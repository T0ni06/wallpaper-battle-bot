const { ButtonStyle, ButtonBuilder } = require('discord.js');
const { embed, button, secret } = require('../ui');

const TITLE = '⏳ Temps restant';
const pick = list => list[Math.floor(Math.random() * list.length)];
const noPing = { parse: [] };

const ARRIVALS = [
  'Une image vient d’arriver… quelqu’un a l’air très sûr de lui 👀',
  'Hop, une image de plus. La concurrence peut commencer à transpirer.',
  'Colis reçu 📦 Il y a du niveau… ou pas.',
  'Quelqu’un a envoyé si vite que c’est suspect.',
  'Encore une ! Le niveau monte, ou il descend, on verra.',
  'Image reçue. Franchement… courageux d’envoyer ça 😶',
  'Quelqu’un vient de sortir l’artillerie lourde 🔥',
  'Une image de plus. J’ai promis de ne rien dire. J’ai du mal.',
  'Ah, celle-là sent le Pinterest à plein nez 👃',
  'Reçu ! L’auteur se voit déjà champion.',
  'Quelqu’un a attendu le dernier moment… ou presque.',
  'Nouvelle image. Mes yeux vont bien, merci de demander.',
  'Ça, c’est du lourd. Ou juste un fichier lourd.',
  'Un joueur vient d’envoyer son « meilleur » fond. Entre guillemets.',
];
const QUESTIONS = [
  'Débat : un fond noir uni, génie minimaliste ou flemme totale ?',
  'Qui ici a encore le fond d’écran par défaut ? Avouez.',
  'Paysage, anime ou voiture : vous êtes de quelle team ?',
  'Décrivez le pire fond d’écran que vous ayez vu. Sans citer de noms… ou si.',
  '200 icônes sur le bureau : crime ou style de vie ?',
  'Débat : mode sombre ou mode clair ? Les team clair, expliquez-vous.',
  'Photo de son crush en fond d’écran : mignon ou dangereux ?',
  'Sa propre tête en fond d’écran : confiance ou problème ?',
  'Qui a la galerie la plus bordélique ici ? Dénoncez.',
  'Fond d’écran animé : stylé ou juste bon à vider la batterie ?',
  'Si ton fond d’écran parlait de toi, il dirait quoi ?',
  'Le même fond depuis 3 ans : fidélité ou abandon ?',
  'Citation motivante en fond d’écran : ça motive quelqu’un, sérieux ?',
  '12 000 notifications non lues : qui vit comme ça ?',
  'Qui ici va voter pour son ami même si son image est nulle ?',
];
const ROASTS = [
  u => `${u} cherche encore son image dans les Téléchargements de 2019.`,
  u => `On me dit que ${u} hésite entre deux images moches.`,
  u => `${u} va sûrement envoyer une capture d’écran floue. Comme d’habitude.`,
  u => `${u} prépare un chef-d’œuvre. Enfin, c’est ce que ${u} croit.`,
  u => `${u} a tapé « fond d’écran stylé » sur Google il y a 30 secondes.`,
  u => `${u} va perdre et dire que les votes sont truqués.`,
  u => `${u} est en train de demander à sa famille laquelle est la plus belle.`,
  u => `La connexion de ${u} charge encore l’image. Courage.`,
  u => `${u} a 4 000 photos et rien de présentable.`,
  u => `${u} joue la confiance, mais ça transpire derrière l’écran.`,
  u => `${u}, si c’est encore une voiture, on va se fâcher.`,
  u => `${u} prépare déjà son discours de victoire. Détends-toi, champion.`,
  u => `${u} a clairement volé son image sur le statut de quelqu’un.`,
  u => `Le dernier fond de ${u} a fait pleurer un pixel.`,
];

function startPanel(battle, { phase, minutes, link }) {
  const end = Math.floor(Date.now() / 1000 + minutes * 60);
  let message, dirty = false, stopped = false, queue = Promise.resolve();
  const say = content => battle.channel.send({ content, allowedMentions: noPing }).catch(() => {});

  const content = () => {
    const status = phase === 'envoi'
      ? `📥 ${battle.entries.size}/${battle.alive.size} images reçues`
      : `🗳️ ${battle.votes.size}/${battle.eligible.size} votes\n[Aller au vote](${link})`;
    const components = phase === 'envoi' ? [button(`roast:${battle.id}`, '🍅 Chambrer', ButtonStyle.Secondary)] : [];
    if (phase === 'envoi' && battle.round === 1) {
      components[0].addComponents(new ButtonBuilder()
        .setCustomId(`bet:${battle.id}`).setLabel('🔮 Pronostic').setStyle(ButtonStyle.Primary));
    }
    return {
      embeds: [embed(TITLE, `Fin <t:${end}:R>\n${status}`)],
      components,
    };
  };
  // Les mises à jour passent une par une pour éviter les panneaux en double
  const refresh = () => (queue = queue.then(async () => {
    if (stopped) return;
    if (message && !dirty) return message.edit(content());
    dirty = false;
    await message?.delete().catch(() => {});
    message = await battle.channel.send(content());
  }).catch(console.error));

  refresh();
  const timers = [setInterval(refresh, 20_000)];
  if (phase === 'envoi') timers.push(setInterval(() => say(pick(QUESTIONS)), 60_000));

  return {
    received: () => say(pick(ARRIVALS)),
    // Un message est passé sous le panneau : on le redescendra
    touch: m => { if (!(m.author.id === m.client.user.id && m.embeds[0]?.title === TITLE)) dirty = true; },
    async stop() {
      stopped = true;
      timers.forEach(clearInterval);
      await queue;
      await message?.delete().catch(() => {});
    },
  };
}

function roast(i, battle) {
  if (battle.phase !== 'envoi') return i.reply(secret('Trop tard pour chambrer.'));
  if (!battle.voters.has(i.user.id)) return i.reply(secret('Réservé aux inscrits de la battle.'));
  if (Date.now() - (battle.lastRoast ?? 0) < 30_000) return i.reply(secret('Doucement, une pique toutes les 30 s 🍅'));
  battle.lastRoast = Date.now();
  return i.reply({ content: pick(ROASTS)(`<@${pick([...battle.alive])}>`), allowedMentions: noPing });
}

module.exports = { startPanel, roast };
