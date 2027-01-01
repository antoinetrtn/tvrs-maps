/** Section order (icons are keyed by id in ConquestRulesSheet). */
const SECTION_IDS = ["match", "capture", "shield", "steal", "failedSteal", "bonus", "end", "elo"];

/** Video beats of the rules clip, in playback order (see RulesIllustration). */
const BEAT_KEYS = ["capture", "opponent", "steal", "end"];

const illustration = (alt, [you, opponent], beats) => ({
  alt,
  you,
  opponent,
  captions: Object.fromEntries(BEAT_KEYS.map((key, i) => [key, beats[i]])),
});

const RULES = {
  fr: {
    title: "Règles de Conquête",
    subtitle: "2 à 10 joueurs",
    close: "Fermer les règles",
    open: "Règles",
    illustration: illustration(
      "Extrait d'une partie de Conquête 1v1 sur le globe : tu nommes le Brésil et le captures, l'adversaire prend le Canada, tu le lui voles en trouvant son drapeau.",
      ["Toi", "Adversaire"],
      [
        "Nomme un pays libre · +10",
        "Tour adverse",
        "Vole-le : trouve le drapeau · +15",
        "Le plus de points à la fin gagne",
      ]
    ),
    sections: [
      [
        "Match",
        "Salon privé par code. Dès que tout le monde est prêt, l’hôte lance le compte à rebours de 3 s. La partie dure 10 minutes.",
      ],
      [
        "Capture",
        "Tape le nom d'un pays LIBRE → il est à toi, +10 pts. Le premier à valider l'emporte. 3 noms inconnus d'affilée → bloqué 2 s.",
      ],
      [
        "Protection",
        "Capture = 20 s de bouclier (pays involable). Re-clique ton pays : réussis le défi du moment = +30 s, puis un 2e = +1 min (2 renforts max, perdus si le pays est volé). Chaque renfort fait aussi monter l'échelle du pays.",
      ],
      [
        "Vol",
        "Clique ou touche un pays adverse non protégé → défi de 20 s. Chaque pays a son échelle : capitale, drapeau, tech, faune & flore, musique, puis d'autres questions, dans un ordre secret tiré au hasard pour la partie. Seul le défi du moment est dévoilé. Chaque vol réussi fait monter l'échelle pour tout le monde : pour reprendre le pays, il faudra répondre à une nouvelle question, jamais la même. Succès : +15 pts (+20 si l'adversaire mène), le pays est à toi avec un nouveau bouclier. Après ta réponse, le lien Wikipédia de la question s'affiche. Quand un pays n'a plus de question inédite, il est verrouillé : il reste à son propriétaire jusqu'à la fin (historique au clic).",
      ],
      [
        "Vol raté",
        "Vol raté (erreur, temps écoulé ou annulation) : toute action bloquée 3 s, doublé à chaque échec consécutif (3, 6, 12, 24 s max) ; un vol réussi réinitialise. Ce pays devient gris pour toi pendant 20 s (impossible de retenter). Après un vol réussi, tu ne peux plus voler ce même pays pendant 60 s.",
      ],
      [
        "Bonus continent",
        "Contrôle au moins la moitié des pays d'une région à la fin → +50 pts par région.",
      ],
      [
        "Fin de match",
        "Au chrono, les points départagent les joueurs, puis les pays et les vols. En cas d’abandon, les pays redeviennent libres si au moins deux joueurs restent. Le dernier en jeu gagne.",
      ],
      [
        "Classement Elo",
        "Classé uniquement entre deux comptes inscrits (invités = non classé). Départ à 1000, K=32 (16 après 30 parties classées), nul compte demi. Quitter pendant le compte à rebours = non classé.",
      ],
    ],
  },
  en: {
    title: "Conquest Rules",
    subtitle: "2–10 players",
    close: "Close rules",
    open: "Rules",
    illustration: illustration(
      "Clip of a 1v1 Conquest match on the globe: you name Brazil and capture it, your opponent takes Canada, you steal it by finding its flag.",
      ["You", "Opponent"],
      [
        "Name a free country · +10",
        "Opponent's turn",
        "Steal it: find the flag · +15",
        "Most points at the end wins",
      ]
    ),
    sections: [
      [
        "Match",
        "Join a private room by code. Once everyone is ready, the host starts a 3-second countdown. Play for 10 minutes.",
      ],
      [
        "Capture",
        "Type the name of a FREE country → it's yours, +10 pts. First to submit wins it. Typing 3 unknown names in a row → blocked 2 s.",
      ],
      [
        "Protection",
        "Capture = 20 s shield (country cannot be stolen). Click your country again: beat the current challenge = +30 s, then a 2nd one = +1 min (2 reinforcements max, lost if the country is stolen). Each reinforcement also climbs the country's ladder.",
      ],
      [
        "Steal",
        "Click/tap an opponent's country that is not shielded → 20-second challenge. Each country has its own ladder: capital, flag, tech, wildlife & flora, music, then more questions, in a secret order drawn at random for the match. Only the current challenge is revealed. Every successful steal climbs the ladder for everyone: to take the country back you'll face a new question, never the same one. Success: +15 pts (+20 if your opponent is leading), country becomes yours with a new shield. Once you answer, the question's Wikipedia link is shown. When a country has no unseen question left, it is locked: it stays with its owner until the end (click it for its history).",
      ],
      [
        "Failed steal",
        "Failed steal (wrong answer, time out or cancel): you are blocked from all actions for 3 s, doubling with each consecutive failure (3, 6, 12, 24 s max); a successful steal resets it. That country is greyed for you for 20 s (you can't retry it). After a successful steal you can't steal that same country again for 60 s.",
      ],
      [
        "Continent bonus",
        "Hold at least half the countries of a region at the end → +50 pts per region.",
      ],
      [
        "End",
        "At time up, points decide, then countries and steals. If someone forfeits, their countries become available again if at least two players remain. The last player left wins.",
      ],
      [
        "Elo",
        "Ranked only for two registered accounts (guests = unranked match). Start at 1000, K=32 (16 after 30 ranked games), draw counts half. Leaving during the countdown = unranked.",
      ],
    ],
  },
};

export function getConquestRulesText(lang) {
  const rules = RULES[lang] || RULES.fr;
  return {
    ...rules,
    sections: rules.sections.map(([title, text], i) => ({ id: SECTION_IDS[i], title, text })),
  };
}
