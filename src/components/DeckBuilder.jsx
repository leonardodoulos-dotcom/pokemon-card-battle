import { useEffect, useMemo, useState } from 'react';
import { CARD_CATALOG, createStarterDeck, validateDeck } from '../game/cardCatalog';
import { Plus, Minus, RotateCcw, CheckCircle2, AlertCircle, Search, Save } from 'lucide-react';

const groups = [
  { id: 'pokemon', label: 'Pokémon' },
  { id: 'energy', label: 'Energias' },
  { id: 'trainer', label: 'Treinadores' },
];
const DECK_STORAGE_KEY = 'pcb-saved-deck-v1';

function loadDeck() {
  try {
    const saved = JSON.parse(localStorage.getItem(DECK_STORAGE_KEY) || 'null');
    if (Array.isArray(saved) && saved.every(card => card && typeof card.id === 'string' && CARD_CATALOG.some(item => item.id === card.id))) return saved;
  } catch (error) {
    console.warn('Não foi possível carregar o baralho salvo.', error);
  }
  return createStarterDeck();
}

export default function DeckBuilder({ inventoryCounts = {} }) {
  const [deck, setDeck] = useState(loadDeck);
  const [filter, setFilter] = useState('pokemon');
  const [query, setQuery] = useState('');
  const counts = useMemo(() => deck.reduce((map, card) => map.set(card.id, (map.get(card.id) || 0) + 1), new Map()), [deck]);
  const validation = validateDeck(deck);
  const cards = CARD_CATALOG.filter(card => card.category === filter && card.name.toLowerCase().includes(query.toLowerCase()));
  const inventoryReady = Object.keys(inventoryCounts).length > 0;
  const inventoryErrors = inventoryReady ? CARD_CATALOG.filter(card => (counts.get(card.id) || 0) > (inventoryCounts[card.id] || 0)).map(card => `Você não possui cópias suficientes de ${card.name}.`) : [];
  const errors = [...validation.errors, ...inventoryErrors];
  const isValid = validation.valid && inventoryErrors.length === 0;

  useEffect(() => {
    try { localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify(deck)); } catch (error) {
      console.warn('Não foi possível salvar o baralho neste aparelho.', error);
    }
  }, [deck]);

  function addCard(card) {
    const amount = counts.get(card.id) || 0;
    const owned = inventoryCounts[card.id] || 0;
    if (amount >= owned || (card.category !== 'energy' && amount >= 4) || deck.length >= 60) return;
    setDeck(current => [...current, { ...card }]);
  }
  function removeCard(card) {
    const index = deck.findIndex(item => item.id === card.id);
    if (index < 0) return;
    setDeck(current => {
      const next = [...current];
      next.splice(index, 1);
      return next;
    });
  }
  function resetDeck() {
    const fresh = createStarterDeck();
    const canReset = fresh.every(card => {
      const needed = fresh.filter(item => item.id === card.id).length;
      return (inventoryCounts[card.id] || 0) >= needed;
    });
    if (canReset) setDeck(fresh);
  }

  return <section className="page deck-page">
    <div className="section-heading"><div><span className="eyebrow">PREPARE SUA ESTRATÉGIA</span><h2>Montar baralho</h2></div><button className="secondary reset-deck" onClick={resetDeck}><RotateCcw size={15}/> Padrão</button></div>
    <div className="deck-meter"><div><strong>{deck.length}<small> / 60 cartas</small></strong><span>{60 - deck.length === 0 ? 'Baralho completo' : `Faltam ${60 - deck.length} cartas`}</span></div><div className="deck-progress"><i style={{width: `${Math.min(deck.length / 60 * 100, 100)}%`}}/></div></div>
    <div className={isValid ? 'deck-status valid' : 'deck-status'}>{isValid ? <CheckCircle2 size={17}/> : <AlertCircle size={17}/>}<div><b>{isValid ? 'Baralho válido com suas cartas' : 'Ajustes necessários'}</b>{errors.map(error => <small key={error}>{error}</small>)}</div></div>
    <div className="deck-tabs">{groups.map(group => <button key={group.id} className={filter === group.id ? 'active' : ''} onClick={() => setFilter(group.id)}>{group.label}</button>)}</div>
    <label className="deck-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar carta..."/></label>
    <div className="deck-card-list">{cards.map(card => {
      const amount = counts.get(card.id) || 0;
      const owned = inventoryCounts[card.id] || 0;
      const limitReached = amount >= owned || (card.category !== 'energy' && amount >= 4);
      return <article className="deck-card-row" key={card.id}><div className="deck-card-symbol">{card.image ? <img src={card.image} alt="" loading="lazy"/> : card.category === 'energy' ? '⚡' : '▤'}</div><div className="deck-card-info"><b>{card.name}</b><small>{card.category === 'pokemon' ? `${card.stage === 'basic' ? 'Básico' : card.stage === 'stage1' ? 'Estágio 1' : 'Estágio 2'} · ${card.hp} HP · ${card.type}` : card.category === 'energy' ? `Energia ${card.energyType}` : card.description}</small><small>Possui: {owned} · No baralho: {amount}</small></div><div className="deck-card-controls"><button aria-label={`Remover ${card.name}`} onClick={() => removeCard(card)} disabled={!amount}><Minus size={15}/></button><b>{amount}</b><button aria-label={`Adicionar ${card.name}`} onClick={() => addCard(card)} disabled={deck.length >= 60 || limitReached}><Plus size={15}/></button></div></article>;
    })}{cards.length === 0 && <p className="hint">Nenhuma carta encontrada nesta categoria.</p>}</div>
    <div className="deck-summary"><b><Save size={14} style={{display:'inline',verticalAlign:'middle',marginRight:6}}/>Baralho salvo automaticamente</b><div>{groups.map(group => <span key={group.id}>{group.label}: {deck.filter(card => card.category === group.id).length}</span>)}</div><small>O montador respeita as quantidades da sua coleção. Remover uma carta do baralho não remove a carta do inventário.</small></div>
  </section>;
}
