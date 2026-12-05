// Catálogo inicial de cartas para prototipagem.
// Valores e nomes são dados demonstrativos; balanceamento e licenciamento
// devem ser resolvidos antes de qualquer lançamento público.
export const CARD_CATALOG = [
  { id: 'mon-pika-001', name: 'Pikachu', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png', category: 'pokemon', stage: 'basic', type: 'Eletrico', hp: 70, attacks: [{ name: 'Choque Rápido', cost: ['Eletrico'], damage: 20 }, { name: 'Investida Trovejante', cost: ['Eletrico', 'Incolor'], damage: 40 }] },
  { id: 'mon-char-001', name: 'Charmander', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/4.png', category: 'pokemon', stage: 'basic', type: 'Fogo', hp: 70, evolvesTo: 'Charmeleon', attacks: [{ name: 'Brasa', cost: ['Fogo'], damage: 20 }] },
  { id: 'mon-char-002', name: 'Charmeleon', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/5.png', category: 'pokemon', stage: 'stage1', type: 'Fogo', hp: 100, evolvesFrom: 'Charmander', evolvesTo: 'Charizard', attacks: [{ name: 'Garra Flamejante', cost: ['Fogo', 'Incolor'], damage: 50 }] },
  { id: 'mon-char-003', name: 'Charizard', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/6.png', category: 'pokemon', stage: 'stage2', type: 'Fogo', hp: 170, evolvesFrom: 'Charmeleon', attacks: [{ name: 'Chama Explosiva', cost: ['Fogo', 'Fogo', 'Incolor'], damage: 100 }] },
  { id: 'mon-squirt-001', name: 'Squirtle', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/7.png', category: 'pokemon', stage: 'basic', type: 'Agua', hp: 70, evolvesTo: 'Wartortle', attacks: [{ name: 'Jato d’Água', cost: ['Agua'], damage: 20 }] },
  { id: 'mon-bulba-001', name: 'Bulbasaur', image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/1.png', category: 'pokemon', stage: 'basic', type: 'Planta', hp: 80, evolvesTo: 'Ivysaur', attacks: [{ name: 'Chicote de Vinha', cost: ['Planta'], damage: 20 }] },
  { id: 'energy-fire-001', name: 'Energia de Fogo', category: 'energy', energyType: 'Fogo' },
  { id: 'energy-water-001', name: 'Energia de Água', category: 'energy', energyType: 'Agua' },
  { id: 'energy-grass-001', name: 'Energia de Planta', category: 'energy', energyType: 'Planta' },
  { id: 'energy-electric-001', name: 'Energia Elétrica', category: 'energy', energyType: 'Eletrico' },
  { id: 'energy-colorless-001', name: 'Energia Incolor', category: 'energy', energyType: 'Incolor' },
  { id: 'trainer-potion-001', name: 'Poção', category: 'trainer', effect: { kind: 'heal', amount: 20 }, description: 'Cura 20 pontos de dano do seu Pokémon ativo.' },
  { id: 'trainer-switch-001', name: 'Troca', category: 'trainer', effect: { kind: 'switch' }, description: 'Troque seu Pokémon ativo por um Pokémon do banco.' },
];

export function validateDeck(deck) {
  const errors = [];
  if (!Array.isArray(deck) || deck.length !== 60) {
    errors.push('O baralho precisa conter exatamente 60 cartas.');
    return { valid: false, errors };
  }

  const basics = deck.filter((card) => card.category === 'pokemon' && card.stage === 'basic');
  if (basics.length === 0) errors.push('Inclua pelo menos um Pokémon Básico.');

  const counts = new Map();
  for (const card of deck) counts.set(card.id, (counts.get(card.id) || 0) + 1);
  for (const [id, count] of counts) {
    const card = deck.find((item) => item.id === id);
    if (card?.category !== 'energy' && count > 4) {
      errors.push(`Você pode usar no máximo 4 cópias de ${card?.name || id}.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function createStarterDeck() {
  const byId = (id) => CARD_CATALOG.find((card) => card.id === id);
  const deck = [];
  const add = (id, amount) => {
    for (let i = 0; i < amount; i += 1) deck.push({ ...byId(id) });
  };

  add('mon-pika-001', 3);
  add('mon-char-001', 4);
  add('mon-char-002', 2);
  add('mon-char-003', 1);
  add('mon-squirt-001', 2);
  add('mon-bulba-001', 2);
  add('energy-fire-001', 18);
  add('energy-electric-001', 10);
  add('energy-colorless-001', 10);
  add('trainer-potion-001', 4);
  add('trainer-switch-001', 4);
  return deck;
}
