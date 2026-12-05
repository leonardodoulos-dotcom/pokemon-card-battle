import { useMemo, useState } from 'react';
import { Swords, Shield, Zap, RotateCcw, Play, Trophy } from 'lucide-react';
import { CARD_CATALOG, createStarterDeck, validateDeck } from '../game/cardCatalog';
import { createBattleState, setActivePokemon, placeOnBench, finishSetup, attachEnergy, evolvePokemon, canPayAttack, resolveAttack, endTurn } from '../game/rules';

const DECK_STORAGE_KEY = 'pcb-saved-deck-v1';

function buildPlayerDeck(inventoryCounts) {
  let saved = [];
  try {
    const raw = JSON.parse(localStorage.getItem(DECK_STORAGE_KEY) || 'null');
    if (Array.isArray(raw)) saved = raw.map((item) => CARD_CATALOG.find((card) => card.id === item?.id)).filter(Boolean);
  } catch { /* usa a coleção como alternativa */ }
  const isOwnedAndValid = (deck) => {
    const counts = deck.reduce((map, card) => map.set(card.id, (map.get(card.id) || 0) + 1), new Map());
    return deck.length === 60 && validateDeck(deck).valid && [...counts].every(([id, amount]) => amount <= (inventoryCounts[id] || 0));
  };
  if (isOwnedAndValid(saved)) return saved.map((card) => ({ ...card }));
  const deck = [];
  const add = (card, limit) => {
    const amount = Math.min(inventoryCounts[card.id] || 0, limit);
    for (let i = 0; i < amount && deck.length < 60; i += 1) deck.push({ ...card });
  };
  CARD_CATALOG.filter((card) => card.category === 'pokemon' && card.stage === 'basic').forEach((card) => add(card, 4));
  CARD_CATALOG.filter((card) => card.category === 'pokemon' && card.stage !== 'basic').forEach((card) => add(card, 4));
  CARD_CATALOG.filter((card) => card.category === 'energy').forEach((card) => add(card, 60));
  CARD_CATALOG.filter((card) => card.category === 'trainer').forEach((card) => add(card, 4));
  if (deck.length !== 60 || !validateDeck(deck).valid) return null;
  return deck;
}
const clone = (value) => JSON.parse(JSON.stringify(value));

function makeBattle(playerDeck) {
  let state;
  let attempts = 0;
  do {
    state = createBattleState({ playerDeck, opponentDeck: createStarterDeck(), firstPlayer: 'player' });
    attempts += 1;
  } while (attempts < 20 && (['player', 'opponent'].some((side) => !state[side].hand.some((card) => card.category === 'pokemon' && card.stage === 'basic'))));
  const opponentBasic = state.opponent.hand.findIndex((card) => card.category === 'pokemon' && card.stage === 'basic');
  setActivePokemon(state, 'opponent', opponentBasic);
  for (let i = state.opponent.hand.length - 1; i >= 0 && state.opponent.bench.length < 2; i -= 1) {
    const card = state.opponent.hand[i];
    if (card.category === 'pokemon' && card.stage === 'basic') placeOnBench(state, 'opponent', i);
  }
  return state;
}

function HpBar({ pokemon }) {
  const percent = pokemon ? Math.max(0, pokemon.currentHp / pokemon.hp * 100) : 0;
  return <div className="tcg-hp"><i style={{ width: percent + '%' }}/></div>;
}

function PokemonSpot({ pokemon, label, empty }) {
  return <div className={'tcg-pokemon-spot' + (empty ? ' empty' : '')}>
    <small>{label}</small>
    {pokemon ? <>
      {pokemon.image && <img src={pokemon.image} alt={pokemon.name}/>}
      <b>{pokemon.name}</b>
      <HpBar pokemon={pokemon}/>
      <span>{pokemon.currentHp} / {pokemon.hp} HP</span>
      <em><Zap size={12}/> {(pokemon.attachedEnergy || []).join(' · ') || 'Sem Energia'}</em>
    </> : <span>Escolha um Pokémon Básico</span>}
  </div>;
}

export default function BattleArena({ inventoryCounts = {} }) {
  const playerDeck = useMemo(() => buildPlayerDeck(inventoryCounts), [inventoryCounts]);
  const [battle, setBattle] = useState(() => playerDeck ? makeBattle(playerDeck) : null);
  const [message, setMessage] = useState('Escolha um Pokémon Básico da sua mão para começar.');
  const [selectedTarget, setSelectedTarget] = useState('active');
  const [busy, setBusy] = useState(false);
  if (!battle) return <section className={'page tcg-page'}><div className={'tcg-heading'}><div><span className={'eyebrow'}>PREPARE SEU BARALHO</span><h2>Arena de batalha</h2></div></div><div className={'tcg-status'}>Seu inventário ainda não forma um baralho válido de 60 cartas.<p>Monte um baralho válido na aba Baralho. A arena só usa cartas que você possui.</p></div></section>;
  const player = battle.player;
  const opponent = battle.opponent;
  const basicCards = player.hand.map((card, index) => ({ card, index })).filter(({ card }) => card.category === 'pokemon' && card.stage === 'basic');
  const evolutionCards = player.hand.map((card, index) => ({ card, index })).filter(({ card }) => card.category === 'pokemon' && !!card.evolvesFrom);
  const energyCards = player.hand.map((card, index) => ({ card, index })).filter(({ card }) => card.category === 'energy');
  const isSetup = battle.phase === 'setup';
  const canAttack = battle.phase === 'main' && battle.activeSide === 'player' && player.active?.attacks?.some((attack) => canPayAttack(player.active, attack)) && !(battle.turn === 1 && battle.firstPlayer === 'player');

  function mutate(action) {
    const next = clone(battle);
    try {
      action(next);
      setBattle(next);
      setMessage(next.log[next.log.length - 1] || 'Ação realizada.');
    } catch (error) { setMessage(error.message); }
  }

  function chooseActive(index) {
    mutate((next) => {
      setActivePokemon(next, 'player', index);
      if (next.player.active && next.opponent.active) next.log.push('Pokémon ativo escolhido. Você pode colocar Básicos no banco ou iniciar.');
    });
  }

  function benchPokemon(index) {
    mutate((next) => placeOnBench(next, 'player', index));
  }

  function beginGame() {
    mutate((next) => finishSetup(next));
  }

  function attach(index) {
    mutate((next) => attachEnergy(next, 'player', index, selectedTarget, 0));
  }

  function evolve(index, target = 'active', benchIndex = 0) {
    mutate((next) => evolvePokemon(next, 'player', index, target, benchIndex));
  }

  function performAttack(index) {
    mutate((next) => resolveAttack(next, 'player', index));
  }

  function runOpponentTurn(next) {
    if (next.winner) return;
    const opponentEnergyIndex = next.opponent.hand.findIndex((card) => card.category === 'energy');
    if (opponentEnergyIndex >= 0 && !next.opponent.energyAttachedThisTurn) {
      const target = next.opponent.active || next.opponent.bench[0];
      if (target) attachEnergy(next, 'opponent', opponentEnergyIndex, target === next.opponent.active ? 'active' : 'bench', 0);
    }
    const opponentEvolutionIndex = next.opponent.hand.findIndex((card) => card.category === 'pokemon' && card.evolvesFrom && card.evolvesFrom === next.opponent.active?.name && next.turn > next.opponent.active.playedTurn && !next.opponent.active.evolvedThisTurn);
    if (opponentEvolutionIndex >= 0) evolvePokemon(next, 'opponent', opponentEvolutionIndex, 'active');
    const active = next.opponent.active;
    const attackIndex = active?.attacks?.findIndex((attack) => canPayAttack(active, attack)) ?? -1;
    if (attackIndex >= 0 && !(next.turn === 1 && next.firstPlayer === 'opponent')) resolveAttack(next, 'opponent', attackIndex);
    if (!next.winner) endTurn(next, 'opponent');
  }

  function finishTurn() {
    if (busy || battle.winner || battle.phase === 'setup' || battle.activeSide !== 'player') return;
    setBusy(true);
    const next = clone(battle);
    try {
      if (next.phase === 'main') {
        endTurn(next, 'player');
      } else {
        endTurn(next, 'player');
      }
      if (!next.winner && next.activeSide === 'opponent') runOpponentTurn(next);
      setBattle(next);
      setMessage(next.log.slice(-3).join(' '));
    } catch (error) { setMessage(error.message); }
    setBusy(false);
  }

  function restart() {
    setBattle(makeBattle(playerDeck || createStarterDeck()));
    setMessage('Nova partida. Escolha um Pokémon Básico da sua mão.');
  }

  return <section className="page tcg-page">
    <div className="tcg-heading"><div><span className="eyebrow">MODO DE TREINO · ADVERSÁRIO AUTOMÁTICO</span><h2>Arena de batalha</h2></div><button className="secondary" onClick={restart}><RotateCcw size={15}/> Nova partida</button></div>
    <div className="tcg-score">
      <span><Shield size={15}/> Prêmios do rival: <b>{opponent.prizes.length}</b></span>
      <span>Turno <b>{battle.turn}</b></span>
      <span>Seus prêmios: <b>{player.prizes.length}</b> <Trophy size={15}/></span>
    </div>
    <div className="tcg-board">
      <div className="tcg-side-label">ADVERSÁRIO</div>
      <PokemonSpot pokemon={opponent.active} label="POKÉMON ATIVO"/>
      <div className="tcg-bench"><small>BANCO DO RIVAL</small>{opponent.bench.map((pokemon, i) => <div key={pokemon.id + i}><img src={pokemon.image} alt=""/><b>{pokemon.name}</b><span>{pokemon.currentHp}/{pokemon.hp} HP</span></div>)}{!opponent.bench.length && <span className="tcg-muted">Banco vazio</span>}</div>
      <div className="tcg-divider"><span>VS</span></div>
      <div className="tcg-side-label">VOCÊ</div>
      <PokemonSpot pokemon={player.active} label="SEU POKÉMON ATIVO" empty={!player.active}/>
      <div className="tcg-bench"><small>SEU BANCO</small>{player.bench.map((pokemon, i) => <div key={pokemon.id + i}><img src={pokemon.image} alt=""/><b>{pokemon.name}</b><span>{pokemon.currentHp}/{pokemon.hp} HP</span></div>)}{!player.bench.length && <span className="tcg-muted">Banco vazio</span>}</div>
    </div>
    <div className="tcg-status">{battle.winner ? <><Trophy size={17}/> {battle.winner === 'player' ? 'Você venceu a partida!' : 'O rival venceu desta vez.'}</> : <>{battle.activeSide === 'player' ? 'Sua vez' : 'Turno do adversário'} · {isSetup ? 'Preparação' : battle.phase === 'between-turns' ? 'Ataque realizado — encerre seu turno' : 'Fase principal'}</>}<p>{message}</p></div>
    {isSetup && <div className="tcg-controls">
      <h3>Escolha seu Pokémon ativo</h3>
      <div className="tcg-hand">{basicCards.map(({ card, index }) => <button key={card.id + index} onClick={() => chooseActive(index)} disabled={!!player.active}><img src={card.image} alt=""/><b>{card.name}</b><small>{card.hp} HP</small></button>)}</div>
      {player.active && <><h3>Coloque Básicos no banco (opcional)</h3><div className="tcg-hand">{basicCards.map(({ card, index }) => <button key={card.id + index} onClick={() => benchPokemon(index)} disabled={player.bench.length >= 5}><img src={card.image} alt=""/><b>{card.name}</b><small>Colocar no banco</small></button>)}</div><button className="primary" onClick={beginGame}><Play size={16}/> Iniciar partida</button></>}
    </div>}
    {!isSetup && !battle.winner && <div className="tcg-controls">
      <h3>Sua mão ({player.hand.length} cartas)</h3>
      <div className="tcg-hand">{player.hand.map((card, index) => <div className="tcg-hand-card" key={card.id + '-' + index}>{card.image ? <img src={card.image} alt=""/> : <span>{card.category === 'energy' ? '⚡' : '▤'}</span>}<b>{card.name}</b>{card.category === 'energy' && <button onClick={() => attach(index)} disabled={battle.activeSide !== 'player' || player.energyAttachedThisTurn}>Anexar Energia</button>}</div>)}</div>
      <h3>Evoluções disponíveis</h3>
      <div className="tcg-hand">{evolutionCards.map(({ card, index }) => <div className="tcg-hand-card" key={card.id + "-" + index}><img src={card.image} alt=""/><b>{card.name}</b><small>Evolui de {card.evolvesFrom}</small><button onClick={() => evolve(index, "active")} disabled={battle.activeSide !== "player" || !player.active || player.active.name !== card.evolvesFrom || battle.turn <= player.active.playedTurn || player.active.evolvedThisTurn}>Evoluir ativo</button>{player.bench.map((pokemon, benchIndex) => pokemon.name === card.evolvesFrom && <button key={pokemon.id + benchIndex} onClick={() => evolve(index, "bench", benchIndex)} disabled={battle.activeSide !== "player" || battle.turn <= pokemon.playedTurn || pokemon.evolvedThisTurn}>Evoluir {pokemon.name} no banco</button>)}</div>)}</div>
      <div className="tcg-actions">
        <label>Destino da Energia <select value={selectedTarget} onChange={(event) => setSelectedTarget(event.target.value)}><option value="active">Pokémon ativo</option><option value="bench" disabled={!player.bench.length}>Banco (primeiro)</option></select></label>
        <div className="tcg-attacks">{(player.active?.attacks || []).map((attack, index) => <button className="secondary" key={attack.name} onClick={() => performAttack(index)} disabled={!canAttack || !canPayAttack(player.active, attack)}><Swords size={14}/>{attack.name} · {attack.damage} dano <small>{attack.cost.join(' + ')}</small></button>)}</div>
        <button className="primary" onClick={finishTurn} disabled={battle.activeSide !== 'player' || busy}><Play size={16}/> Encerrar turno</button>
      </div>
    </div>}
    <div className="tcg-log"><b>Histórico da partida</b>{battle.log.slice(-7).reverse().map((line, index) => <p key={index}>{line}</p>)}</div>
    <p className="hint">Protótipo local: o rival é controlado automaticamente. Evoluções básicas já estão disponíveis. Efeitos completos de Treinador, fraqueza/resistência e partidas online ainda serão adicionados.</p>
  </section>;
}
