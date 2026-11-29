# Agenda profissional e cobertura municipal

A agenda organiza os períodos `MORNING`, `AFTERNOON` e `EVENING` por data civil em `America/Sao_Paulo`. O profissional escolhe os dias e períodos da rotina e pode pausar ou editar a configuração a qualquer momento. As regras de antecedência e o horizonte de 90 dias das exceções continuam definidos pela política de períodos.

## Persistência e prioridade

| Documento | Responsabilidade |
| --- | --- |
| `professionalAvailability/{professionalId}` | Rotina semanal com `paused` e sete listas de períodos no mapa `days`, de `mon` a `sun`. |
| `professionalAvailability/{professionalId}/slots/{YYYY-MM-DD_PERIOD}` | Exceção por data e período. `available: false` é bloqueio explícito. Ausência do documento segue a rotina. |
| `professionalReservations/{professionalId}/slots/{YYYY-MM-DD_PERIOD}` | Trava exclusiva do período. A existência da reserva impede um novo aceite. |

A reserva tem prioridade sobre a exceção. Na ausência de reserva, a exceção define o resultado quando existe. Sem exceção, vale a rotina do mesmo dia da semana. Sem rotina ativa com aquele período, o resultado é indisponível. Pausar a rotina preserva exceções explícitas.

O cálculo ocorre sob demanda nas Rules e no aplicativo. As Rules derivam o dia da semana da data civil do próprio pedido, usando a API de datas do Firestore. O aceite lê o documento semanal, a exceção e a reserva dentro da transação e revalida a elegibilidade antes do commit. Feed, detalhe, calendário e diagnóstico administrativo usam a mesma ordem de prioridade. A recorrência dispensa materialização, jobs, índices novos e renovação de horizonte. [API de datas nas Firebase Rules](https://firebase.google.com/docs/reference/rules/rules.timestamp)

## Registros existentes

Todo slot já salvo continua no mesmo caminho e vale como exceção, inclusive slots indisponíveis. A primeira configuração explica a precedência e permite consultar a data, liberar ou bloquear períodos, ou voltar a seguir a rotina. A configuração semanal começa vazia. O calendário permite bloquear os períodos editáveis do dia e mantém exceções de períodos reservados protegidas enquanto a reserva existir. Salvar a agenda atua em documentos próprios de disponibilidade e preserva as reservas, os atendimentos e a versão de aprovação.

## Cobertura e aprovação

A cidade-base identifica a localização do profissional e integra a cobertura. No modo de várias cidades, o profissional acrescenta municípios específicos por nome e UF com código oficial do IBGE. O contrato aprovado contém o conjunto exato de códigos, e as consultas restringem a leitura à interseção entre esse contrato e a configuração do perfil. Cadastros legados com raio operam na cidade-base. As opções de edição da área usam cobertura municipal explícita.

Salvar mudança relevante de cobertura segue o versionamento de análise existente. Durante a pendência, a interface mostra a área configurada e informa a ausência de cobertura ativa para novos pedidos. O perfil precisa ter análise aprovada, versão atual e ativação. A edição da rotina semanal segue autorização própria do profissional e preserva as versões da análise.

## Operação

Em uma publicação futura, aplique as Rules atualizadas antes de disponibilizar o aplicativo na mesma janela de publicação. A aplicação calcula disponibilidade também quando o documento semanal ainda não existe e os registros legados continuam válidos. O emulador usa projeto fictício e agenda de teste.
