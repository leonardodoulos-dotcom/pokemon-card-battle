# Pokémon Card Battle

Projeto de jogo de cartas colecionáveis com batalhas por turnos, coleção digital e mercado entre jogadores.

## Stack inicial
- React + Vite
- Interface responsiva para celular
- Capacitor na etapa de empacotamento Android/iOS
- Supabase para autenticação e banco de dados, em etapa posterior

## Estado atual do protótipo
- Coleção, pacotes e montador de baralho compartilham o mesmo catálogo local.
- O montador limita as cartas às quantidades existentes no inventário.
- O baralho e o progresso são salvos no armazenamento local do navegador.
- O motor de regras local já oferece preparação de Pokémon ativo/banco, compra, anexação de Energia, verificação de custo de ataque, nocaute e cartas de Prêmio.
- A interface de batalha ainda é demonstrativa e não está conectada ao motor completo.

## Próximas etapas
1. Conectar a interface ao motor de batalha e implementar todas as fases do turno.
2. Criar autenticação e perfis persistentes.
3. Migrar coleção, baralhos e moedas para banco de dados online.
4. Implementar partidas multiplayer com validação no servidor.
5. Criar mercado e transferências seguras de cartas únicas.
6. Empacotar e testar os aplicativos Android e iOS.

As primeiras cartas e partidas serão demonstrativas. Propriedade, partidas e transações reais deverão ser validadas no servidor.

Pokémon e seus elementos associados pertencem aos respectivos titulares. Distribuição pública ou comercial exige autorização/licença.