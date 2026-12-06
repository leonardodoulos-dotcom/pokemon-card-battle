// Motor local de regras para o protótipo TCG.
// Em partidas online, o servidor deverá executar e validar estas ações.
export const GAME_RULES = Object.freeze({
  deckSize: 60,
  openingHand: 7,
  benchLimit: 5,
  prizeCards: 6,
  energyAttachmentPerTurn: 1,
  firstPlayerMayAttack: false,
});

const shuffle = (cards) => {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

function createSide(deck) {
  const cards = [...deck];
  return {
    deck: cards,
    hand: cards.splice(0, GAME_RULES.openingHand),
    active: null,
    bench: [],
    prizes: cards.splice(0, GAME_RULES.prizeCards),
    discard: [],
    energyAttachedThisTurn: false,
    supporterPlayedThisTurn: false,
  };
}

function preparePokemon(card, turn = 1) {
  return { ...card, currentHp: card.hp, attachedEnergy: [], damageCounters: 0, playedTurn: turn, evolvedThisTurn: false, evolutionStack: [] };
}

export function createBattleState({ playerDeck, opponentDeck, firstPlayer = 'player' }) {
  if (!Array.isArray(playerDeck) || !Array.isArray(opponentDeck) ||
      playerDeck.length !== GAME_RULES.deckSize || opponentDeck.length !== GAME_RULES.deckSize) {
    throw new Error(`Cada baralho precisa ter exatamente ${GAME_RULES.deckSize} cartas.`);
  }
  if (!['player', 'opponent'].includes(firstPlayer)) throw new Error('Jogador inicial inválido.');
  return {
    turn: 1,
    activeSide: firstPlayer,
    firstPlayer,
    phase: 'setup',
    player: createSide(shuffle(playerDeck)),
    opponent: createSide(shuffle(opponentDeck)),
    winner: null,
    log: ['Baralhos embaralhados. Escolha um Pokémon Básico para ser o ativo.'],
  };
}

export function setActivePokemon(state, sideName, cardIndex) {
  assertSide(state, sideName);
  if (state.phase !== 'setup') throw new Error('A escolha inicial já foi concluída.');
  const side = state[sideName];
  if (side.active) throw new Error('Este jogador já escolheu o Pokémon ativo.');
  const card = side.hand[cardIndex];
  if (!card || card.category !== 'pokemon' || card.stage !== 'basic') {
    throw new Error('Escolha um Pokémon Básico da mão.');
  }
  side.hand.splice(cardIndex, 1);
  side.active = preparePokemon(card, state.turn);
  state.log.push(`${sideName === 'player' ? 'Você escolheu' : 'O adversário escolheu'} ${card.name} como Pokémon ativo.`);
  return state;
}

export function placeOnBench(state, sideName, cardIndex) {
  assertSide(state, sideName);
  if (state.phase !== 'main' && state.phase !== 'setup') throw new Error('Não é possível preparar o banco nesta fase.');
  const side = state[sideName];
  if (side.bench.length >= GAME_RULES.benchLimit) throw new Error('O banco já está cheio.');
  const card = side.hand[cardIndex];
  if (!card || card.category !== 'pokemon' || card.stage !== 'basic') throw new Error('Só é possível colocar Pokémon Básicos no banco.');
  side.hand.splice(cardIndex, 1);
  side.bench.push(preparePokemon(card, state.turn));
  state.log.push(`${card.name} foi colocado no banco.`);
  return state;
}

export function finishSetup(state) {
  if (state.phase !== 'setup') throw new Error('A preparação já foi concluída.');
  for (const sideName of ['player', 'opponent']) {
    const side = state[sideName];
    if (!side.active) throw new Error('Os dois jogadores precisam escolher um Pokémon ativo.');
  }
  state.phase = 'main';
  state.log.push('Preparação concluída. A partida começou.');
  return state;
}

export function drawCard(state, sideName) {
  assertTurn(state, sideName);
  const side = state[sideName];
  if (side.deck.length === 0) {
    state.winner = sideName === 'player' ? 'opponent' : 'player';
    state.log.push(`${sideName === 'player' ? 'Você' : 'O adversário'} não pode comprar carta e perdeu a partida.`);
    return state;
  }
  side.hand.push(side.deck.shift());
  state.log.push(`${sideName === 'player' ? 'Você comprou' : 'O adversário comprou'} uma carta.`);
  return state;
}

export function attachEnergy(state, sideName, energyCardIndex, target = 'active', benchIndex = 0) {
  assertTurn(state, sideName);
  const side = state[sideName];
  if (state.phase !== 'main') throw new Error('Só é possível anexar Energia na fase principal.');
  if (side.energyAttachedThisTurn) throw new Error('Você já anexou uma Energia neste turno.');
  const pokemon = target === 'active' ? side.active : side.bench[benchIndex];
  if (!pokemon) throw new Error('Escolha um Pokémon válido para receber a Energia.');
  const energy = side.hand[energyCardIndex];
  if (!energy || energy.category !== 'energy') throw new Error('Carta de Energia inválida.');
  side.hand.splice(energyCardIndex, 1);
  pokemon.attachedEnergy.push(energy.energyType);
  side.energyAttachedThisTurn = true;
  state.log.push(`Energia ${energy.energyType} anexada a ${pokemon.name}.`);
  return state;
}

export function evolvePokemon(state, sideName, cardIndex, target = 'active', benchIndex = 0) {
  assertTurn(state, sideName);
  if (state.phase !== 'main') throw new Error('Só é possível evoluir na fase principal.');
  const side = state[sideName];
  const evolution = side.hand[cardIndex];
  if (!evolution || evolution.category !== 'pokemon' || !evolution.evolvesFrom) {
    throw new Error('Escolha uma carta de Evolução válida.');
  }
  const pokemon = target === 'active' ? side.active : side.bench[benchIndex];
  if (!pokemon) throw new Error('Escolha um Pokémon em jogo.');
  if (pokemon.name !== evolution.evolvesFrom) throw new Error(`${evolution.name} só pode evoluir de ${evolution.evolvesFrom}.`);
  if (state.turn <= pokemon.playedTurn) throw new Error('Um Pokémon não pode evoluir no mesmo turno em que entrou em jogo.');
  if (pokemon.evolvedThisTurn) throw new Error('Este Pokémon já evoluiu neste turno.');
  const damage = pokemon.damageCounters || 0;
  const previous = { ...pokemon };
  side.hand.splice(cardIndex, 1);
  const evolved = {
    ...evolution,
    currentHp: Math.max(0, evolution.hp - damage),
    damageCounters: damage,
    attachedEnergy: [...(pokemon.attachedEnergy || [])],
    playedTurn: pokemon.playedTurn,
    evolvedThisTurn: true,
    evolutionStack: [...(pokemon.evolutionStack || []), { id: previous.id, name: previous.name }],
  };
  if (target === 'active') side.active = evolved;
  else side.bench[benchIndex] = evolved;
  state.log.push(`${previous.name} evoluiu para ${evolution.name}!`);
  return state;
}

export function playTrainer(state, sideName, cardIndex, target = 'active', benchIndex = 0) {
  assertTurn(state, sideName);
  if (state.phase !== 'main') throw new Error('Só é possível usar Treinadores na fase principal.');
  const side = state[sideName];
  const card = side.hand[cardIndex];
  if (!card || card.category !== 'trainer' || !card.effect) throw new Error('Escolha uma carta de Treinador válida.');
  const pokemon = target === 'active' ? side.active : side.bench[benchIndex];
  if (card.effect.kind === 'heal') {
    if (!pokemon) throw new Error('Não há Pokémon válido para receber a cura.');
    const amount = Math.max(0, Number(card.effect.amount) || 0);
    const healed = Math.min(amount, pokemon.hp - pokemon.currentHp);
    if (healed <= 0) throw new Error('Esse Pokémon não tem dano para curar.');
    pokemon.currentHp += healed;
    pokemon.damageCounters = Math.max(0, (pokemon.damageCounters || 0) - healed);
    side.hand.splice(cardIndex, 1);
    side.discard.push(card);
    state.log.push(`${card.name} curou ${healed} pontos de dano de ${pokemon.name}.`);
    return state;
  }
  if (card.effect.kind === 'switch') {
    if (!side.active || side.bench.length === 0) throw new Error('Você precisa ter um Pokémon no banco para fazer a troca.');
    if (!Number.isInteger(benchIndex) || benchIndex < 0 || benchIndex >= side.bench.length) throw new Error('Escolha um Pokémon válido do banco.');
    const outgoing = side.active;
    side.active = side.bench[benchIndex];
    side.bench[benchIndex] = outgoing;
    side.hand.splice(cardIndex, 1);
    side.discard.push(card);
    state.log.push(`${card.name}: ${outgoing.name} foi trocado por ${side.active.name}.`);
    return state;
  }
  throw new Error('Efeito dessa carta de Treinador ainda não foi implementado.');
}

export function canPayAttack(pokemon, attack) {
  if (!pokemon || !attack || !Array.isArray(attack.cost)) return false;
  const attached = [...(pokemon.attachedEnergy || [])];
  const specific = attack.cost.filter(type => type !== 'Incolor');
  const generic = attack.cost.filter(type => type === 'Incolor').length;
  const needed = new Map();
  specific.forEach(type => needed.set(type, (needed.get(type) || 0) + 1));
  for (const [type, amount] of needed) {
    const available = attached.filter(energy => energy === type).length;
    if (available < amount) return false;
  }
  return attached.length >= specific.length + generic;
}

export function resolveAttack(state, sideName, attackIndex = 0) {
  assertTurn(state, sideName);
  if (state.phase !== 'main') throw new Error('A batalha não está na fase principal.');
  if (state.turn === 1 && sideName === state.firstPlayer && !GAME_RULES.firstPlayerMayAttack) {
    throw new Error('O primeiro jogador não pode atacar no primeiro turno.');
  }
  const attackerSide = state[sideName];
  const defenderName = sideName === 'player' ? 'opponent' : 'player';
  const defenderSide = state[defenderName];
  const attacker = attackerSide.active;
  const defender = defenderSide.active;
  if (!attacker || !defender) throw new Error('É necessário ter um Pokémon ativo dos dois lados.');
  const attack = attacker.attacks?.[attackIndex];
  if (!attack || !canPayAttack(attacker, attack)) throw new Error('Energia insuficiente para esse ataque.');

  defender.currentHp = Math.max(0, defender.currentHp - attack.damage);
  defender.damageCounters = (defender.damageCounters || 0) + attack.damage;
  state.log.push(`${attacker.name} usou ${attack.name} e causou ${attack.damage} de dano.`);

  if (defender.currentHp === 0) {
    defenderSide.discard.push(defender);
    defenderSide.active = defenderSide.bench.shift() || null;
    const prize = attackerSide.prizes.shift();
    if (prize) attackerSide.hand.push(prize);
    state.log.push(`${defender.name} foi derrotado. ${prize ? 'Você recebeu uma carta de Prêmio.' : 'Não restam cartas de Prêmio.'}`);
    if (attackerSide.prizes.length === 0 || (!defenderSide.active && defenderSide.bench.length === 0)) {
      state.winner = sideName;
      state.log.push(`${sideName === 'player' ? 'Você venceu' : 'O adversário venceu'} a partida!`);
    }
  }
  state.phase = 'between-turns';
  return state;
}

export function endTurn(state, sideName) {
  assertTurn(state, sideName);
  if (state.phase !== 'between-turns' && state.phase !== 'main') throw new Error('Não é possível encerrar o turno nesta fase.');
  if (state.winner) throw new Error('A partida já terminou.');
  const nextName = sideName === 'player' ? 'opponent' : 'player';
  state.activeSide = nextName;
  state.turn += 1;
  state[nextName].energyAttachedThisTurn = false;
  state[nextName].supporterPlayedThisTurn = false;
  state.phase = 'main';
  state.log.push(`Turno de ${nextName === 'player' ? 'você' : 'seu adversário'}.`);
  return drawCard(state, nextName);
}

function assertSide(state, sideName) {
  if (!state || !['player', 'opponent'].includes(sideName)) throw new Error('Jogador inválido.');
  if (state.winner) throw new Error('A partida já terminou.');
}

function assertTurn(state, sideName) {
  assertSide(state, sideName);
  if (state.activeSide !== sideName) throw new Error('Não é o turno desse jogador.');
}
