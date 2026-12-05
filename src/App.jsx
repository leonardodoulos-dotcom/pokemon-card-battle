import { useMemo, useState } from 'react';
import { Swords, Layers, Store, UserRound, Sparkles, Zap } from 'lucide-react';
import DeckBuilder from './components/DeckBuilder';

const starterCards = [
  { id: 1, name: 'Charizard', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/6.png', type: 'Fogo', hp: 180, power: 'Chama Explosiva', damage: 90, rarity: 'Lendária', color: 'fire', emoji: '🔥' },
  { id: 2, name: 'Pikachu', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png', type: 'Elétrico', hp: 70, power: 'Investida Trovejante', damage: 40, rarity: 'Comum', color: 'electric', emoji: '⚡' },
  { id: 3, name: 'Blastoise', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/9.png', type: 'Água', hp: 160, power: 'Hidro Canhão', damage: 80, rarity: 'Épica', color: 'water', emoji: '💧' },
  { id: 4, name: 'Venusaur', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/3.png', type: 'Planta', hp: 150, power: 'Raio Solar', damage: 70, rarity: 'Épica', color: 'grass', emoji: '🌿' },
  { id: 5, name: 'Gengar', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/94.png', type: 'Fantasma', hp: 120, power: 'Sombra Noturna', damage: 60, rarity: 'Rara', color: 'ghost', emoji: '🌙' },
  { id: 6, name: 'Dragonite', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/149.png', type: 'Dragão', hp: 170, power: 'Impacto Draco', damage: 85, rarity: 'Lendária', color: 'dragon', emoji: '🐉' },
];

function Card({ card, compact = false }) {
  return <article className={`pokemon-card ${card.color} ${compact ? 'compact' : ''}`}>
    <div className="card-top"><span>{card.type}</span><b>HP {card.hp}</b></div>
    <div className="card-art">{card.image ? <img src={card.image} alt={card.name} loading="lazy"/> : <span>{card.emoji}</span>}<i>{card.name.slice(0, 1)}</i></div>
    <div className="card-name">{card.name}</div>
    <div className="card-power"><Zap size={14} /> <span>{card.power}</span><b>{card.damage}</b></div>
    <div className="card-bottom"><span>{card.rarity}</span><span>PCB · Nº {String(card.id).padStart(3, '0')}</span></div>
  </article>;
}

export default function App() {
  const [tab, setTab] = useState('inicio');
  const [pack, setPack] = useState(null);
  const [selected, setSelected] = useState(starterCards[0]);
  const [coins, setCoins] = useState(500);
  const [battleLog, setBattleLog] = useState('Escolha uma carta para iniciar uma batalha de demonstração.');
  const [enemyHp, setEnemyHp] = useState(180);
  const [myHp, setMyHp] = useState(180);
  const collection = useMemo(() => starterCards.slice(0, 4), []);

  function openPack() {
    if (coins < 100) return;
    setCoins(value => value - 100);
    const found = starterCards[Math.floor(Math.random() * starterCards.length)];
    setPack(found);
  }
  function attack() {
    if (enemyHp <= 0 || myHp <= 0) return;
    const damage = selected.damage;
    const nextEnemy = Math.max(0, enemyHp - damage);
    const retaliation = nextEnemy > 0 ? 25 : 0;
    setEnemyHp(nextEnemy);
    setMyHp(value => Math.max(0, value - retaliation));
    setBattleLog(nextEnemy === 0 ? `${selected.name} venceu a batalha!` : `${selected.name} causou ${damage} de dano. O adversário respondeu com ${retaliation} de dano.`);
  }
  function resetBattle() { setEnemyHp(180); setMyHp(180); setBattleLog('A batalha foi reiniciada. Sua vez!'); }

  return <div className="app-shell">
    <header className="topbar"><div className="brand-mark">P<span>✦</span></div><div className="brand-copy"><strong>POKÉMON <em>CARD BATTLE</em></strong><small>COLECIONE · DESAFIE · VENÇA</small></div><div className="wallet">✧ {coins.toLocaleString('pt-BR')} <small>PC</small></div></header>
    <main>
      {tab === 'inicio' && <section className="hero">
        <div className="eyebrow"><Sparkles size={14}/> SUA JORNADA COMEÇA AQUI</div>
        <h1>Monte sua coleção.<br/><span>Domine a batalha.</span></h1>
        <p>Abra pacotes, descubra cartas especiais e prepare seu melhor time para duelos por turnos.</p>
        <div className="hero-actions"><button className="primary" onClick={() => setTab('pacotes')}> <Sparkles size={17}/> Abrir pacote</button><button className="secondary" onClick={() => setTab('batalha')}><Swords size={17}/> Batalhar</button></div>
        <div className="featured-cards"><Card card={starterCards[0]} compact/><Card card={starterCards[2]} compact/><Card card={starterCards[1]} compact/></div>
      </section>}
      {tab === 'baralho' && <DeckBuilder/>}
      {tab === 'colecao' && <section className="page"><div className="section-heading"><div><span className="eyebrow">SEU INVENTÁRIO</span><h2>Minha coleção</h2></div><span className="count">{collection.length} cartas</span></div><div className="card-grid">{collection.map(card => <button className="card-button" key={card.id} onClick={() => setSelected(card)}><Card card={card}/></button>)}</div><p className="hint">Toque em uma carta para selecioná-la para a batalha.</p></section>}
      {tab === 'pacotes' && <section className="page pack-page"><span className="eyebrow">DESCUBRA NOVAS CARTAS</span><h2>Pacotes de cartas</h2><p>Uma surpresa espera por você em cada pacote.</p><div className="booster"><div className="booster-shine">✦</div><div className="booster-title">POKÉMON<br/><b>BOOSTER</b></div><div className="booster-sub">CARD COLLECTION</div></div><button className="primary" onClick={openPack}>Abrir pacote · 100 PC</button>{pack && <div className="reveal"><span className="eyebrow">VOCÊ ENCONTROU</span><Card card={pack}/><button className="secondary" onClick={() => setPack(null)}>Continuar</button></div>}</section>}
      {tab === 'batalha' && <section className="page"><span className="eyebrow">MODO DE TREINO</span><h2>Arena de batalha</h2><p className="hint">Partida demonstrativa local — ainda não é multiplayer online.</p><div className="battle-arena"><div className="fighter"><span>ADVERSÁRIO</span><div className="avatar enemy">👾</div><strong>Rival</strong><div className="hp"><i style={{width: enemyHp / 180 * 100 + '%'}}/></div><small>{enemyHp} / 180 HP</small></div><div className="vs">VS</div><div className="fighter"><span>SUA CARTA</span><div className="avatar">{selected.emoji}</div><strong>{selected.name}</strong><div className="hp"><i style={{width: myHp / 180 * 100 + '%'}}/></div><small>{myHp} / 180 HP</small></div></div><div className="selected-card"><Card card={selected} compact/></div><div className="battle-log">{battleLog}</div><div className="hero-actions"><button className="primary" onClick={attack} disabled={enemyHp === 0 || myHp === 0}><Swords size={16}/> Atacar</button><button className="secondary" onClick={resetBattle}>Reiniciar</button></div></section>}
      {tab === 'mercado' && <section className="page"><span className="eyebrow">TROCAS ENTRE JOGADORES</span><h2>Mercado</h2><div className="empty-state"><Store size={34}/><h3>Mercado em construção</h3><p>Estamos preparando um mercado seguro para compra, venda e troca de cartas únicas entre jogadores.</p></div></section>}
      {tab === 'perfil' && <section className="page"><span className="eyebrow">SEU TREINADOR</span><h2>Perfil</h2><div className="profile-card"><div className="profile-avatar"><UserRound/></div><div><strong>Treinador iniciante</strong><small>Conta de demonstração</small></div></div><div className="stats"><div><b>{collection.length}</b><small>Cartas</small></div><div><b>{coins}</b><small>Poké Coins</small></div><div><b>0</b><small>Vitórias</small></div></div></section>}
    </main>
    <nav className="bottom-nav">{[['inicio','Início',Sparkles],['colecao','Coleção',Layers],['baralho','Baralho',Layers],['pacotes','Pacotes',Sparkles],['batalha','Batalha',Swords],['mercado','Mercado',Store],['perfil','Perfil',UserRound]].map(([id,label,Icon]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}><Icon size={19}/><span>{label}</span></button>)}</nav>
    <footer>PROJETO EM DESENVOLVIMENTO · CARTAS E BATALHAS DEMONSTRATIVAS</footer>
  </div>;
}