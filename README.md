# Controle de estoque com painel (demonstração)

> **Projeto demonstrativo de portfólio.** O "Empório Serra Azul", os produtos, as pessoas e todos os números são **fictícios**,
> gerados por código (`src/lib/demo.ts`). Não é um trabalho feito para cliente.

**Demonstração online:** https://gestao-estoque-dusky.vercel.app (contas de teste na própria tela de login)

Sistema web para uma loja pequena controlar o estoque e acompanhar as vendas:

- **Login** com dois perfis: gestora (tudo) e operador (registra movimentações, não altera cadastro).
- **Produtos**: cadastro, edição, busca, filtro por categoria e situação, arquivamento.
- **Movimentações**: entrada, saída e ajuste de inventário, com histórico de quem fez e quando.
  O estoque **nunca fica negativo**: a saída maior que o saldo é recusada e nada é gravado.
- **Painel**: faturamento, margem bruta, valor em estoque, itens para repor, faturamento por dia e por categoria,
  mais vendidos e lista de estoque crítico com "dura cerca de N dias" (média de saídas dos últimos 30 dias).
  Filtros de período (7/30/90 dias) e categoria ficam na URL (dá para mandar o link).
- Funciona no celular (390 px sem rolagem lateral).

![Painel](docs/capturas/01-painel-30-dias.jpg)

| | |
|---|---|
| ![90 dias, Cafés](docs/capturas/02-painel-90-dias-cafes.jpg) | ![Produtos para repor](docs/capturas/03-produtos-repor.jpg) |
| ![Estoque insuficiente](docs/capturas/04-produto-estoque-insuficiente.jpg) | ![Movimentações](docs/capturas/05-movimentacoes.jpg) |

Celular: [docs/capturas/06-celular-painel.jpg](docs/capturas/06-celular-painel.jpg) · Login: [docs/capturas/00-login.jpg](docs/capturas/00-login.jpg)

## Como rodar

Requisitos: Node 24 ou mais novo (usa o SQLite embutido do Node, `node:sqlite`; nada de banco para instalar).

```bash
npm install
npm run seed      # cria dados/estoque.db com os dados fictícios (apaga o anterior)
npm run dev       # http://localhost:3100
```

Contas de demonstração (só existem neste banco local):

| Perfil | E-mail | Senha |
|---|---|---|
| Gestora | `admin@demo.local` | `Demo@2026` |
| Operador | `operador@demo.local` | `Demo@2026` |

Produção local: `npm run build && npm start`.

## Publicar na Vercel

O banco é um arquivo SQLite. Na Vercel (ou com `DEMO_EFEMERO=1`), o sistema entra em **modo de demonstração online**:
cria o banco na pasta temporária e o preenche com os dados fictícios sempre que o servidor inicia, em menos de 1 s.
O visitante pode testar tudo (cadastrar, movimentar, arquivar), e os dados voltam ao estado inicial sozinhos.
A tela de login avisa isso.

Como a Vercel pode atender cada página com uma instância diferente (cada uma com o próprio banco temporário), nesse
modo a sessão fica num cookie assinado (HMAC) em vez da tabela `sessoes`. Pelo mesmo motivo, algo cadastrado por um
visitante pode não aparecer numa página servida por outra instância: é uma limitação da demonstração, não do sistema.

1. Importe o repositório em [vercel.com/new](https://vercel.com/new) (framework detectado: Next.js).
2. Node.js 24 ou mais novo (já declarado em `package.json`, `engines`): necessário para o `node:sqlite`.
3. Opcional: defina `SESSAO_SEGREDO` (texto aleatório longo) para assinar o cookie. Sem ela vale um segredo fixo,
   aceitável só porque as contas da demonstração são públicas.
4. Publique.

Para testar o modo online na sua máquina: `npm run build && DEMO_EFEMERO=1 COOKIE_INSEGURO=1 npm start`.
Para um cliente real, o modo efêmero não serve: troca-se o SQLite por PostgreSQL (Neon, Supabase) ou hospeda-se num
servidor com disco persistente e backup.

## Testes

```bash
npm run teste       # 8 testes de regra de negócio e login, em banco temporário
npm run teste:e2e   # 17 cenários no Chrome (app rodando na porta 3100)
node scripts/capturas.mjs   # refaz as capturas de tela
```

O teste de ponta a ponta cobre: rota protegida, senha errada, filtros do painel, dica do gráfico e visão em tabela,
validação por campo, SKU duplicado, estoque insuficiente, ajuste sem motivo, edição, arquivamento, saída da sessão,
permissões do operador (inclusive **envio forçado pelo navegador, recusado no servidor**), celular e console sem erros.
Ele cria produtos `E2E-…` e os arquiva; rode `npm run seed` depois para voltar ao estado de demonstração.

## Decisões técnicas

| Tema | Escolha |
|---|---|
| Stack | Next.js 16 (App Router, Server Actions), React 19, TypeScript, Tailwind 4 |
| Banco | SQLite via `node:sqlite` (WAL), transações `BEGIN IMMEDIATE`; dinheiro em centavos (inteiro) |
| Senhas | scrypt com sal aleatório; comparação em tempo constante |
| Sessão | token aleatório em cookie `httpOnly` + `sameSite=lax`; o banco guarda só o SHA-256 do token; 12 h |
| Força bruta | 5 falhas em 15 min bloqueiam o e-mail (em memória) |
| Permissões | checadas no servidor em cada ação, não só escondidas na tela |
| Histórico | produto com movimentações é arquivado, nunca apagado, para não distorcer relatórios |
| Gráficos | SVG próprio, sem biblioteca: barras com dica ao passar o mouse e alternância para tabela (acessibilidade) |
| Comparação de período | só aparece quando há histórico completo do período anterior (evita "+247%" falso) |

## Limites conhecidos (o que um projeto real ainda pediria)

- Banco persistente com backup automático (a versão online é efêmera de propósito).
- Várias lojas/empresas no mesmo sistema, cadastro de usuários pela tela, troca de senha e recuperação por e-mail.
- Exportar para Excel/PDF, importação de planilha, leitor de código de barras.
- Para muitos usuários simultâneos: PostgreSQL no lugar do SQLite e limite de tentativas fora da memória.
