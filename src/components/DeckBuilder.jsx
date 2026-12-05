import { useMemo, useState } from 'react';
import { CARD_CATALOG, createStarterDeck, validateDeck } from '../game/cardCatalog';
import { Plus, Minus, RotateCcw, CheckCircle2, AlertCircle, Search } from 'lucide-react';

const groups = [
  { id: 'pokemon', label: 'Pokémon' },
  { id: 'energy', label: 'Energias' },
  { id: 'trainer', label: 'Treinadores' },
];

export default function DeckBuilder() {
  const [deck, setDeck] = useState(() => createStarterDeck());
  const [filter, setFilter] = useState('pokemon');
  const [query, setQuery] = useState('');
  const counts = useMemo(() => deck.reduce((map, card) => map.set(card.id, (map.get(card.id) || 0) + 1), new Map()), [deck]);
  const validation = validateDeck(deck);
  const cards = CARD_CATALOG.filter(card => card.category === filter && card.name.toLowerCase().includes(query.toLowerCase()));

  function addCard(card) {
    const amount = counts.get(card.id) || 0;
    if (card.category !== 'energy' && amount >= 4) return;
    if (deck.length >= 60) return;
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

  return <section className="page deck-page">
    <div className="section-heading"><div><span className="eyebrow">PREPARE SUA ESTRATÉGIA</span><h2>Montar baralho</h2></div><button className="secondary reset-deck" onClick={() => setDeck(createStarterDeck())}><RotateCcw size={15}/> Padrão</button></div>
    <div className="deck-meter"><div><strong>{deck.length}<small> / 60 cartas</small></strong><span>{60 - deck.length === 0 ? 'Baralho completo' : `Faltam ${60 - deck.length} cartas`}</span></div><div className="deck-progress"><i style={{width: `${Math.min(deck.length / 60 * 100, 100)}%`}}/></div></div>
    <div className={validation.valid ? 'deck-status valid' : 'deck-status'}>{validation.valid ? <CheckCircle2 size={17}/> : <AlertCircle size={17}/>}<div><b>{validation.valid ? 'Baralho válido para o protótipo' : 'Ajustes necessários'}</b>{validation.errors.map(error => <small key={error}>{error}</small>)}</div></div>
    <div className="deck-tabs">{groups.map(group => <button key={group.id} className={filter === group.id ? 'active' : ''} onClick={() => setFilter(group.id)}>{group.label}</button>)}</div>
    <label className="deck-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar carta..."/></label>
    <div className="deck-card-list">{cards.map(card => {
      const amount = counts.get(card.id) || 0;
      const limitReached = card.category !== 'energy' && amount >= 4;
      return <article className="deck-card-row" key={card.id}><div className="deck-card-symbol">{card.image ? <img src={card.image} alt="" loading="lazy"/> : card.category === 'energy' ? '⚡' : '▤'}</div><div className="deck-card-info"><b>{card.name}</b><small>{card.category === 'pokemon' ? `${card.stage === 'basic' ? 'Básico' : card.stage === 'stage1' ? 'Estágio 1' : 'Estágio 2'} · ${card.hp} HP · ${card.type}` : card.category === 'energy' ? `Energia ${card.energyType}` : card.description}</small></div><div className="deck-card-controls"><button aria-label={`Remover ${card.name}`} onClick={() => removeCard(card)} disabled={!amount}><Minus size={15}/></button><b>{amount}</b><button aria-label={`Adicionar ${card.name}`} onClick={() => addCard(card)} disabled={deck.length >= 60 || limitReached}><Plus size={15}/></button></div></article>;
    })}{cards.length === 0 && <p className="hint">Nenhuma carta encontrada nesta categoria.</p>}</div>
    <div className="deck-summary"><b>Resumo do baralho</b><div>{groups.map(group => <span key={group.id}>{group.label}: {deck.filter(card => card.category === group.id).length}</span>)}</div><small>Este baralho fica salvo apenas nesta sessão do navegador. Salvamento em conta será implementado com o sistema de jogadores.</small></div>
  </section>;
}
