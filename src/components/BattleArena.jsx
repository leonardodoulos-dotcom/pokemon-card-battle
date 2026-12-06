import { useMemo, useState } from 'react';
import { Swords, Shield, Zap, RotateCcw, Play, Trophy, Layers, Sparkles } from 'lucide-react';
import { CARD_CATALOG, createStarterDeck, validateDeck } from '../game/cardCatalog';
import { createBattleState, setActivePokemon, placeOnBench, finishSetup, attachEnergy, evolvePokemon, playTrainer, canPayAttack, resolveAttack, endTurn } from '../game/rules';

const DECK_STORAGE_KEY = 'pcb-saved-deck-v1';
function buildPlayerDeck(inventoryCounts) {
  let saved = [];
  try {
    const raw = JSON.parse(localStorage.getItem(DECK_STORAGE_KEY) || 'null');
    if (Array.isArray(raw)) saved = raw.map((item) => CARD_CATALOG.find((card) => card.id === item?.id)).filter(Boolean);
  } catch { /* usa a coleção como alternativa */ }
  const valid = (deck) => {
    const counts = deck.reduce((map, card) => map.set(card.id, (map.get(card.id) || 0) + 1), new Map());
    return deck.length === 60 && validateDeck(deck).valid && [...counts].every(([id, amount]) => amount <= (inventoryCounts[id] || 0));
  };
  if (valid(saved)) return saved.map((card) => ({ ...card }));
  const deck = [];
  const add = (card, limit) => { for (let i = 0; i < Math.min(inventoryCounts[card.id] || 0, limit) && deck.length < 60; i++) deck.push({ ...card }); };
  CARD_CATALOG.filter((c) => c.category === 'pokemon' && c.stage === 'basic').forEach((c) => add(c, 4));
  CARD_CATALOG.filter((c) => c.category === 'pokemon' && c.stage !== 'basic').forEach((c) => add(c, 4));
  CARD_CATALOG.filter((c) => c.category === 'energy').forEach((c) => add(c, 60));
  CARD_CATALOG.filter((c) => c.category === 'trainer').forEach((c) => add(c, 4));
  return deck.length === 60 && validateDeck(deck).valid ? deck : null;
}
const clone = (value) => JSON.parse(JSON.stringify(value));
function makeBattle(playerDeck) {
  let state, attempts = 0;
  do {
    state = createBattleState({ playerDeck, opponentDeck: createStarterDeck(), firstPlayer: 'player' });
    attempts++;
  } while (attempts < 20 && ['player', 'opponent'].some((side) => !state[side].hand.some((c) => c.category === 'pokemon' && c.stage === 'basic')));
  const index = state.opponent.hand.findIndex((c) => c.category === 'pokemon' && c.stage === 'basic');
  setActivePokemon(state, 'opponent', index);
  for (let i = state.opponent.hand.length - 1; i >= 0 && state.opponent.bench.length < 2; i--) {
    const card = state.opponent.hand[i];
    if (card.category === 'pokemon' && card.stage === 'basic') placeOnBench(state, 'opponent', i);
  }
  return state;
}
function HpBar({ pokemon }) {
  const pct = pokemon ? Math.max(0, pokemon.currentHp / pokemon.hp * 100) : 0;
  return <div className="tcg-hp"><i style={{ width: pct + '%' }}/></div>;
}
function PokemonSpot({ pokemon, label, empty, opponent = false }) {
  return <div className={'tcg-pokemon-spot tcg-featured-pokemon' + (empty ? ' empty' : '') + (opponent ? ' opponent' : '')}>
    <div className="tcg-spot-label">{label}</div>
    {pokemon ? <>
      {pokemon.image ? <img src={pokemon.image} alt={pokemon.name}/> : <div className="tcg-no-art">✦</div>}
      <b className="tcg-pokemon-name">{pokemon.name}</b>
      <div className="tcg-hp-line"><HpBar pokemon={pokemon}/><strong>{pokemon.currentHp}<small> / {pokemon.hp} HP</small></strong></div>
      <div className="tcg-energy-line"><Zap size={13}/> {(pokemon.attachedEnergy || []).length ? pokemon.attachedEnergy.join(' · ') : 'Sem energia anexada'}</div>
    </> : <div className="tcg-empty-copy">Escolha um Pokémon Básico</div>}
  </div>;
}
export default function BattleArena({ inventoryCounts = {} }) {
  const playerDeck = useMemo(() => buildPlayerDeck(inventoryCounts), [inventoryCounts]);
  const [battle, setBattle] = useState(() => playerDeck ? makeBattle(playerDeck) : null);
  const [message, setMessage] = useState('Escolha um Pokémon Básico da sua mão para começar.');
  const [selectedTarget, setSelectedTarget] = useState('active');
  const [busy, setBusy] = useState(false);
  if (!battle) return <section className="page tcg-page"><div className="tcg-heading"><div><span className="eyebrow">PREPARE SEU BARALHO</span><h2>Arena de batalha</h2></div></div><div className="tcg-status">Seu inventário ainda não forma um baralho válido de 60 cartas.<p>Monte um baralho válido na aba Baralho. A arena só usa cartas que você possui.</p></div></section>;
  const player = battle.player, opponent = battle.opponent;
  const basicCards = player.hand.map((card, index) => ({ card, index })).filter(({ card }) => card.category === 'pokemon' && card.stage === 'basic');
  const evolutionCards = player.hand.map((card, index) => ({ card, index })).filter(({ card }) => card.category === 'pokemon' && !!card.evolvesFrom);
  const isSetup = battle.phase === 'setup';
  const playerTurn = battle.activeSide === 'player' && !battle.winner;
  const canAttack = battle.phase === 'main' && playerTurn && player.active?.attacks?.some((a) => canPayAttack(player.active, a)) && !(battle.turn === 1 && battle.firstPlayer === 'player');
  function mutate(action) {
    const next = clone(battle);
    try { action(next); setBattle(next); setMessage(next.log[next.log.length - 1] || 'Ação realizada.'); }
    catch (error) { setMessage(error.message); }
  }
  function chooseActive(index) { mutate((next) => setActivePokemon(next, 'player', index)); }
  function benchPokemon(index) { mutate((next) => placeOnBench(next, 'player', index)); }
  function beginGame() { mutate((next) => finishSetup(next)); }
  function attach(index) { mutate((next) => attachEnergy(next, 'player', index, selectedTarget, 0)); }
  function evolve(index, target = 'active', benchIndex = 0) { mutate((next) => evolvePokemon(next, 'player', index, target, benchIndex)); }
  function useTrainer(index) { mutate((next) => playTrainer(next, 'player', index, selectedTarget, 0)); }
  function performAttack(index) { mutate((next) => resolveAttack(next, 'player', index)); }
  function runOpponentTurn(next) {
    if (next.winner) return;
    const energyIndex = next.opponent.hand.findIndex((c) => c.category === 'energy');
    if (energyIndex >= 0 && !next.opponent.energyAttachedThisTurn) {
      const target = next.opponent.active || next.opponent.bench[0];
      if (target) attachEnergy(next, 'opponent', energyIndex, target === next.opponent.active ? 'active' : 'bench', 0);
    }
    const evoIndex = next.opponent.hand.findIndex((c) => c.category === 'pokemon' && c.evolvesFrom && c.evolvesFrom === next.opponent.active?.name && next.turn > next.opponent.active.playedTurn && !next.opponent.active.evolvedThisTurn);
    if (evoIndex >= 0) evolvePokemon(next, 'opponent', evoIndex, 'active');
    const attackIndex = next.opponent.active?.attacks?.findIndex((a) => canPayAttack(next.opponent.active, a)) ?? -1;
    if (attackIndex >= 0 && !(next.turn === 1 && next.firstPlayer === 'opponent')) resolveAttack(next, 'opponent', attackIndex);
    if (!next.winner) endTurn(next, 'opponent');
  }
  function finishTurn() {
    if (busy || battle.winner || isSetup || !playerTurn) return;
    setBusy(true);
    const next = clone(battle);
    try {
      endTurn(next, 'player');
      if (!next.winner && next.activeSide === 'opponent') runOpponentTurn(next);
      setBattle(next); setMessage(next.log.slice(-3).join(' '));
    } catch (error) { setMessage(error.message); }
    setBusy(false);
  }
  function restart() { setBattle(makeBattle(playerDeck || createStarterDeck())); setMessage('Nova partida. Escolha um Pokémon Básico.'); }
  return <section className="page tcg-page tcg-redesign">
    <div className="tcg-heading"><div><span className="eyebrow"><Swords size={13}/> DUELO DE TREINADORES</span><h2>Arena de batalha</h2></div><button className="secondary" onClick={restart}><RotateCcw size={15}/> Reiniciar</button></div>
    <div className="tcg-matchbar">
      <div className="tcg-match-player"><span className="tcg-player-avatar rival">R</span><span><b>Adversário</b><small>{opponent.hand.length} cartas na mão</small></span></div>
      <div className="tcg-match-center"><span>TURNO {battle.turn}</span><b>{battle.winner ? 'PARTIDA ENCERRADA' : playerTurn ? 'SUA VEZ' : 'VEZ DO RIVAL'}</b></div>
      <div className="tcg-match-player yours"><span><b>Você</b><small>{player.hand.length} cartas na mão</small></span><span className="tcg-player-avatar">V</span></div>
    </div>
    <div className="tcg-duel-field">
      <div className="tcg-field-side opponent-side">
        <div className="tcg-field-heading"><span>CAMPO DO ADVERSÁRIO</span><b><Shield size={13}/> {opponent.prizes.length} prêmios</b></div>
        <div className="tcg-active-row"><PokemonSpot pokemon={opponent.active} label="ATIVO DO RIVAL" opponent/></div>
        <div className="tcg-bench-row"><span className="tcg-bench-title">BANCO</span>{opponent.bench.map((p, i) => <div className="tcg-bench-chip" key={p.id + i}><img src={p.image} alt=""/><span><b>{p.name}</b><small>{p.currentHp}/{p.hp} HP</small></span></div>)}{!opponent.bench.length && <small className="tcg-bench-empty">Sem Pokémon no banco</small>}</div>
      </div>
      <div className="tcg-field-mid"><span>VS</span><i/></div>
      <div className="tcg-field-side player-side">
        <div className="tcg-field-heading"><span>SEU CAMPO</span><b><Trophy size={13}/> {player.prizes.length} prêmios</b></div>
        <div className="tcg-active-row"><PokemonSpot pokemon={player.active} label="SEU POKÉMON ATIVO" empty={!player.active}/></div>
        <div className="tcg-bench-row"><span className="tcg-bench-title">SEU BANCO</span>{player.bench.map((p, i) => <div className="tcg-bench-chip" key={p.id + i}><img src={p.image} alt=""/><span><b>{p.name}</b><small>{p.currentHp}/{p.hp} HP</small></span></div>)}{!player.bench.length && <small className="tcg-bench-empty">Banco vazio</small>}</div>
      </div>
    </div>
    <div className={'tcg-feedback' + (battle.winner ? ' finished' : '')}><span className="tcg-feedback-icon">{battle.winner ? <Trophy size={18}/> : <Sparkles size={17}/>}</span><div><b>{battle.winner ? (battle.winner === 'player' ? 'Você venceu!' : 'O rival venceu') : isSetup ? 'Prepare seu Pokémon' : playerTurn ? 'Sua vez de jogar' : 'O adversário está jogando'}</b><p>{message}</p></div></div>
    {isSetup ? <div className="tcg-command-panel"><div className="tcg-panel-title"><div><span>ETAPA 1</span><h3>Escolha seu Pokémon ativo</h3></div><small>Toque em uma carta Básica</small></div><div className="tcg-hand">{basicCards.map(({ card, index }) => <button className="tcg-hand-card setup-card" key={card.id + index} onClick={() => chooseActive(index)} disabled={!!player.active}><img src={card.image} alt=""/><b>{card.name}</b><small>{card.hp} HP · BÁSICO</small></button>)}</div>{player.active && <><div className="tcg-panel-title"><div><span>ETAPA 2</span><h3>Monte seu banco</h3></div><small>{player.bench.length}/5 Pokémon</small></div><div className="tcg-hand">{basicCards.map(({ card, index }) => <button className="tcg-hand-card setup-card" key={card.id + 'b' + index} onClick={() => benchPokemon(index)} disabled={player.bench.length >= 5}><img src={card.image} alt=""/><b>{card.name}</b><small>Adicionar ao banco</small></button>)}</div><button className="primary tcg-main-action" onClick={beginGame}><Play size={16}/> Começar batalha</button></>}</div>
    : !battle.winner && <div className="tcg-command-panel">
      <div className="tcg-panel-title"><div><span>SUAS CARTAS</span><h3>Mão de cartas</h3></div><small>{player.hand.length} cartas</small></div>
      <div className="tcg-hand tcg-player-hand">{player.hand.map((card, index) => {
        const isEnergy = card.category === 'energy';
        const isTrainer = card.category === 'trainer';
        const evolution = card.category === 'pokemon' && !!card.evolvesFrom;
        const canEvolveActive = evolution && player.active?.name === card.evolvesFrom && battle.turn > player.active.playedTurn && !player.active.evolvedThisTurn;
        return <div className={'tcg-hand-card' + (isEnergy ? ' energy-card' : isTrainer ? ' trainer-card' : '')} key={card.id + '-' + index}>
          {card.image ? <img src={card.image} alt=""/> : <span className="tcg-card-symbol">{isEnergy ? '✦' : '▤'}</span>}
          <b>{card.name}</b><small>{isEnergy ? 'ENERGIA' : isTrainer ? 'TREINADOR' : evolution ? 'EVOLUÇÃO' : 'POKÉMON'}</small>
          {isEnergy && <button onClick={() => attach(index)} disabled={!playerTurn || player.energyAttachedThisTurn}>Anexar</button>}
          {isTrainer && <button onClick={() => useTrainer(index)} disabled={!playerTurn || (card.effect?.kind === 'switch' && !player.bench.length) || (card.effect?.kind === 'heal' && !((selectedTarget === 'active' ? player.active : player.bench[0]) && (selectedTarget === 'active' ? player.active : player.bench[0]).currentHp < (selectedTarget === 'active' ? player.active : player.bench[0]).hp))}>{card.effect?.kind === 'heal' ? 'Usar cura' : card.effect?.kind === 'switch' ? 'Usar troca' : 'Usar carta'}</button>}
          {canEvolveActive && <button onClick={() => evolve(index)} disabled={!playerTurn}>Evoluir ativo</button>}
          {evolution && player.bench.map((p, benchIndex) => p.name === card.evolvesFrom && battle.turn > p.playedTurn && !p.evolvedThisTurn && <button key={p.id + benchIndex} onClick={() => evolve(index, 'bench', benchIndex)} disabled={!playerTurn}>Evoluir banco</button>)}
        </div>;
      })}</div>
      <div className="tcg-play-controls">
        <div className="tcg-attack-block"><div className="tcg-panel-title compact-title"><div><span>ATAQUES</span><h3>{player.active?.name || 'Pokémon ativo'}</h3></div></div><div className="tcg-attacks">{(player.active?.attacks || []).map((attack, index) => <button className="tcg-attack-button" key={attack.name} onClick={() => performAttack(index)} disabled={!canAttack || !canPayAttack(player.active, attack)}><Swords size={15}/><span><b>{attack.name}</b><small>{attack.cost.join(' + ') || 'Sem custo'}</small></span><strong>{attack.damage}</strong></button>)}{player.active && !canAttack && <small className="tcg-action-hint">{battle.turn === 1 && battle.firstPlayer === 'player' ? 'O primeiro jogador não ataca no primeiro turno.' : 'Prepare as Energias necessárias para atacar.'}</small>}</div></div>
        <div className="tcg-turn-block"><label>ANEXAR ENERGIA EM<select value={selectedTarget} onChange={(e) => setSelectedTarget(e.target.value)}><option value="active">Pokémon ativo</option><option value="bench" disabled={!player.bench.length}>Primeiro do banco</option></select></label><button className="primary tcg-main-action" onClick={finishTurn} disabled={!playerTurn || busy}><Play size={16}/> Encerrar turno</button></div>
      </div>
    </div>}
    <details className="tcg-history"><summary><Layers size={14}/> Histórico da partida <span>{battle.log.length} eventos</span></summary><div>{battle.log.slice(-8).reverse().map((line, i) => <p key={i}>{line}</p>)}</div></details>
    <p className="hint tcg-prototype-note">Modo de treino contra adversário automático. O progresso desta partida ainda é local neste aparelho.</p>
  </section>;
}
