# Evolução visual do ProFind

A solicitação ganhou quatro etapas com rascunho local e revisão editável. A identidade verde, as rotas existentes e as regras de atendimento orientam o refinamento das áreas do cliente, do profissional e da administração. A verificação foi local, com cenários controlados para as telas que dependem de autenticação ou dados.

## Melhorias por área

| Área | Mudanças |
| --- | --- |
| Estrutura compartilhada | Superfícies neutras, verde reservado às ações e seleções, estados semânticos, títulos com Manrope, campos de 16 px e alvos maiores para diálogos, menu de conta e troca de modo. |
| Home e acesso | A home explica o percurso do pedido e oferece acesso direto ao catálogo. A saudação do cliente ocupa menos espaço, com busca, catálogo e pedidos ativos mais próximos. O Swiper mantém navegação e posição e apresenta a contagem em linguagem natural. Entrar e criar conta usam espaçamento e textos consistentes. |
| Solicitação | Serviço, endereço, data e período e revisão funcionam como etapas. A interface valida a etapa atual, foca o primeiro campo inválido e mantém os dados ao voltar. A edição pela revisão retorna diretamente a ela. O resumo lateral aparece quando há espaço. A consulta de CEP, a chave de operação e o rascunho são preservados nas novas tentativas. |
| Acompanhamento | Estado e ação disponível vêm antes de resumo, profissional confirmado e histórico. O progresso deriva dos estados existentes. Prazo encerrado, cancelamento e dados de cache têm tratamento próprio. |
| Profissional | Oportunidades e atendimentos priorizam data e período. O aceite continua exigindo confirmação. A agenda combina faixa semanal e calendário com os três períodos, incluindo o estado reservado. |
| Perfil e portfólio | O progresso usa a validação de publicação. O checklist leva à seção que precisa de ajuste. O portfólio tem prévias ampliáveis, miniaturas, zoom e controles de upload e nova tentativa mais legíveis. A ação de salvar fica no fluxo para liberar espaço durante a edição pelo celular. |
| Administração | As filas de pedidos, profissionais e relatos usam tabela em telas largas e linhas em cartões em telas estreitas. Pedidos oferecem controle de colunas opcionais. Os filtros e a paginação por cursor continuam ligados às consultas existentes. Os detalhes seguem em páginas com URL direta, adequadas às decisões e à leitura de informações privadas. |

## Dependências e build

| Dependência | Aplicação |
| --- | --- |
| Motion 14 | Transições de etapa, atualização de estado no acompanhamento e abertura de seções do perfil. As animações de interface respeitam movimento reduzido. |
| React DayPicker 10 | Calendários em português brasileiro, carregados ao abrir. A seleção usa datas civis no fuso de São Paulo e o agendamento reaproveita a validação de antecedência e horizonte. |
| React Hook Form 7 e Zod 4 | Estado do rascunho e erros da solicitação. Os esquemas por etapa usam Zod Mini e reaproveitam as regras de descrição e agendamento. |
| TanStack Table 8 | Modelo de linhas e visibilidade de colunas nas filas administrativas. As consultas determinam a ordem, o conjunto filtrado e os cursores. |
| Yet Another React Lightbox 3 | Visualizador compartilhado carregado sob demanda, com zoom, gestos, miniaturas, tela cheia e retorno de foco. As imagens continuam usando as transformações de exibição do ImageKit. |
| Storybook 10 e React Vite | Revisão local de componentes centrais, calendário, confirmação e estados de carregamento, vazio, erro e sucesso. Abra com `npm run storybook`. |

Os painéis curtos mantêm as primitivas Radix. O Drawer da Base UI foi avaliado e os filtros existentes cabem em controles na página. A documentação de shadcn/ui serviu de referência para o acabamento dos estados vazios e a hierarquia dos componentes locais.

Cada valor abaixo mede o arquivo indicado em kB gzip. O calendário e o visualizador são baixados ao abrir seus controles. O Vite ainda reporta o aviso de tamanho para o chunk Firebase, presente no build inicial.

| Arquivo | Antes | Depois |
| --- | ---: | ---: |
| JavaScript da entrada | 99,62 | 99,39 |
| CSS global da entrada | 13,69 | 13,03 |
| JavaScript da rota de solicitação | 8,52 | 27,89 |
| JavaScript do calendário | — | 22,12 |
| JavaScript do visualizador | — | 18,98 |

Referências oficiais de implementação. [Motion](https://motion.dev/docs/react-installation), [DayPicker e fuso horário](https://daypicker.dev/localization/setting-time-zone), [React Hook Form](https://react-hook-form.com/docs/useform), [Zod Mini](https://zod.dev/packages/mini), [TanStack Table v8](https://tanstack.com/table/v8/docs/framework/react/react-table), [Lightbox](https://yet-another-react-lightbox.com/documentation), [Drawer da Base UI](https://base-ui.com/react/components/drawer), [shadcn/ui](https://ui.shadcn.com/docs/components/radix/empty) e [Storybook com React e Vite](https://storybook.js.org/docs/get-started/frameworks/react-vite).

## Verificação automatizada

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Aprovado |
| `npm run lint` | Aprovado |
| `npm run build` | Aprovado |
| `npm run build:storybook` | Aprovado |
| `npm run test -- --maxWorkers=4` | 401 testes aprovados em 70 arquivos |
| `npm run test:ui:regression -- --maxWorkers=4` | 250 testes aprovados em 42 arquivos |
| Suíte da solicitação após o ajuste da navegação | 22 testes aprovados |

A cobertura inclui avanço, foco do primeiro erro, preservação de campos, reaproveitamento da chave na nova tentativa, recuperação de URL direta, abertura de um formulário novo após confirmar um pedido, limites de data e períodos, navegação e fechamento de calendário e visualizador e visibilidade de colunas.

## Verificação no Chrome

Foram verificadas 13 telas em cada combinação de largura e tema, totalizando 130 renderizações. A medição conferiu a largura da página e dos principais controles. O Chrome executou os cenários com preferência por movimento reduzido e fuso do navegador em Auckland. O calendário manteve a data civil escolhida para São Paulo.

| Telas | 320 px | 375 px | 768 px | 1024 px | 1440 px |
| --- | --- | --- | --- | --- | --- |
| Home, acesso e cadastro | OK | OK | OK | OK | OK |
| Início, solicitação e acompanhamento do cliente | OK | OK | OK | OK | OK |
| Disponibilidade, oportunidade, perfil e portfólio | OK | OK | OK | OK | OK |
| Pedidos, profissionais e relatos administrativos | OK | OK | OK | OK | OK |

O fluxo de solicitação abriu o calendário, selecionou uma data, simulou uma falha no envio e concluiu a tentativa seguinte. A inspeção também conferiu a troca de imagem por teclado, os controles de zoom e miniaturas, o fechamento por Escape e o retorno de foco no calendário, no visualizador e na confirmação de aceite. A tabela de pedidos foi verificada com uma coluna ocultada e com largura de layout equivalente a 200% de zoom em uma janela de 1440 px.

Para os pares amostrados dos tokens, o contraste de texto comum sobre fundo foi de 14,26:1 no claro e 16,14:1 no escuro. O texto secundário sobre fundo obteve 6,32:1 e 8,79:1. A borda dos campos sobre o fundo dos campos obteve 3,49:1 e 3,73:1.

### Capturas

- [Home clara em 1440 px](home-clara-1440.png) e [início do cliente escuro em 375 px](cliente-escuro-375.png).
- [Calendário escuro em 320 px](calendario-escuro-320.png), [falha no envio](solicitacao-erro-escuro-320.png) e [sucesso após nova tentativa](solicitacao-sucesso-escuro-320.png).
- [Acompanhamento claro em 1024 px](acompanhamento-claro-1024.png), [oportunidade clara em 375 px](oportunidade-clara-375.png) e [agenda escura em 768 px](agenda-escura-768.png).
- [Pedidos administrativos em 1440 px](admin-claro-1440.png), [visualizador com zoom e miniaturas](portfolio-zoom-claro-1440.png) e [estados de feedback do Storybook em 375 px](storybook-estados-375.png).

### Limites

As operações autenticadas no Chrome usaram dados fictícios em memória. As telas de acesso e cadastro foram verificadas até a apresentação dos formulários. Permissões e transações reais de Firebase, upload real no ImageKit, gestos em dispositivo físico, teclado virtual físico e leitores de tela ficaram fora da inspeção de navegador. O refluxo equivalente a 200% foi medido na tabela administrativa.
