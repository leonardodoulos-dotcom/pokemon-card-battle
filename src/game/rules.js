// Regras-base do Pokémon Card Battle (inspiradas no formato clássico de TCG).
// Este módulo é uma primeira implementação local; partidas online deverão ser
// executadas e validadas pelo servidor para impedir trapaças.
export const GAME_RULES = Object.freeze({
  deckSize: 60,
  openingHand: 7,
  benchLimit: 5,
  prizeCards: 6,
  energyAttachmentPerTurn: 1,
  firstPlayerMayAttack: false,
});

export function createBattleState({ playerDeck, opponentDeck }) {
  if (playerDeck.length !== GAME_RULES.deckSize || opponentDeck.length !== GAME_RULES.deckSize) {
    throw new Error(`Cada baralho precisa ter exatamente ${GAME_RULES.deckSize} cartas.`);
  }

  const shuffle = (cards) => [...cards].sort(() => Math.random() - 0.5);
  const player = createSide(shuffle(playerDeck));
  const opponent = createSide(shuffle(opponentDeck));

  return {
    turn: 1,
    activeSide: 'player',
    firstPlayer: 'player',
    phase: 'setup',
    player,
    opponent,
    winner: null,
    log: ['Baralhos embaralhados. Prepare os Pokémon ativos e o banco.'],
  };
}

function createSide(deck) {
  return {
    deck,
    hand: deck.splice(0, GAME_RULES.openingHand),
    active: null,
    bench: [],
    prizes: deck.splice(0, GAME_RULES.prizeCards),
    discard: [],
    energyAttachedThisTurn: false,
  };
}

export function attachEnergy(state, sideName, energyCard) {
  assertTurn(state, sideName);
  const side = state[sideName];
  if (side.energyAttachedThisTurn) throw new Error('Você já anexou uma Energia neste turno.');
  if (!side.active) throw new Error('Escolha um Pokémon ativo antes de anexar Energia.');
  const index = side.hand.findIndex((card) => card.id === energyCard.id);
  if (index < 0 || energyCard.category !== 'energy') throw new Error('Carta de Energia inválida.');
  const [energy] = side.hand.splice(index, 1);
  side.active.attachedEnergy = [...(side.active.attachedEnergy || []), energy.energyType];
  side.energyAttachedThisTurn = true;
  state.log.push(`Energia ${energy.energyType} anexada a ${side.active.name}.`);
  return state;
}

export function canPayAttack(pokemon, attack) {
  const attached = pokemon?.attachedEnergy || [];
  return attack.cost.every((type, index) => {
    const available = attached.filter((energy) => energy === type || energy === 'Incolor').length;
    const required = attack.cost.slice(0, index + 1).filter((cost) => cost === type).length;
    return available >= required;
  });
}

export function resolveAttack(state, sideName, attackIndex = 0) {
  assertTurn(state, sideName);
  if (state.phase !== 'main') throw new Error('A batalha ainda não está na fase de ataque.');
  if (state.turn === 1 && sideName === state.firstPlayer && !GAME_RULES.firstPlayerMayAttack) {
    throw new Error('O primeiro jogador não pode atacar no primeiro turno.');
  }

  const attacker = state[sideName].active;
  const defenderName = sideName === 'player' ? 'opponent' : 'player';
  const defender = state[defenderName];
  if (!attacker || !defender.active) throw new Error('É necessário ter um Pokémon ativo dos dois lados.');
  const attack = attacker.attacks[attackIndex];
  if (!attack || !canPayAttack(attacker, attack)) throw new Error('Energia insuficiente para esse ataque.');

  defender.active.currentHp = Math.max(0, defender.active.currentHp - attack.damage);
  state.log.push(`${attacker.name} usou ${attack.name} e causou ${attack.damage} de dano.`);

  if (defender.active.currentHp === 0) {
    defender.discard.push(defender.active);
    defender.active = defender.bench.shift() || null;
    const prize = state[sideName].prizes.shift();
    if (prize) state[sideName].hand.push(prize);
    state.log.push(`${defenderName === 'player' ? 'Seu' : 'O'} Pokémon foi derrotado. Uma carta de Prêmio foi comprada.`);
    if (!prize || state[sideName].prizes.length === 0) state.winner = sideName;
    if (!defender.active && defender.bench.length === 0) state.winner = sideName;
  }

  state.phase = 'between-turns';
  return state;
}

export function endTurn(state, sideName) {
  assertTurn(state, sideName);
  const nextName = sideName === 'player' ? 'opponent' : 'player';
  state.activeSide = nextName;
  state.turn += 1;
  state[nextName].energyAttachedThisTurn = false;
  if (state[nextName].deck.length) state[nextName].hand.push(state[nextName].deck.shift());
  state.phase = 'main';
  state.log.push(`Turno de ${nextName === 'player' ? 'você' : 'seu adversário'}.`);
  return state;
}

function assertTurn(state, sideName) {
  if (state.winner) throw new Error('A partida já terminou.');
  if (state.activeSide !== sideName) throw new Error('Não é o turno desse jogador.');
}
