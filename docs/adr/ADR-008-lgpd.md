# ADR-008 — LGPD e tratamento de dados pessoais

- **Status:** Aceita
- **Data:** 2026-11-26
- **Decisores:** arquiteto
- **Relacionados:** ADR-003, ADR-004

## Contexto

O sistema armazena dados pessoais de alunos e instrutores: nome, CPF, CNH, data de nascimento,
telefone, e-mail e endereço completo. A disciplina exige justificar as decisões de segurança; a
LGPD (Lei 13.709/2018) se aplica a qualquer tratamento de dados pessoais, ainda que o software seja
usado internamente por uma autoescola.

A aplicação é desktop e local, mas isso **não** elimina obrigações: a máquina pode ser compartilhada,
o banco pode ser copiado e logs podem ser enviados a terceiros.

## Decisão

1. **Base legal:** execução de contrato e cumprimento de obrigação legal/regulatória (processo de
   habilitação). Registrada no README e na tela "Sobre".
2. **Minimização:** só se coleta o necessário ao processo de habilitação. Campos opcionais
   (ex.: observações) são explicitamente marcados.
3. **Finalidade:** dados usados apenas para operação da autoescola; nenhuma telemetria, nenhum
   envio a terceiros além das APIs estritamente necessárias.
4. **Controle de acesso:** RBAC no main (ADR-003). Aluno vê apenas os próprios dados; instrutor vê
   apenas alunos das próprias aulas.
5. **Exibição mascarada por padrão:** CPF exibido como `***.***.***-**` em listagens; revelação
   completa apenas na tela de detalhe, por ação explícita do administrador.
6. **Logs:** CPF, CNH, telefone e endereço **nunca** em texto puro. Logger aplica mascaramento
   central (ex.: `123.***.***-45`, telefone `(11) 9****-1234`). IDs internos são usados em vez de
   dados pessoais.
7. **Retenção:** dados mantidos enquanto o vínculo existir; exclusão é **lógica** (soft delete) por
   exigência de histórico, com rotina de **anonimização** disponível ao administrador.
8. **Direitos do titular:** tela de "dados do titular" permite exportar (JSON) e solicitar
   anonimização, com registro em log de auditoria.
9. **Segurança técnica:** Argon2id para senha, queries parametrizadas, CSP, `sandbox`,
   `contextIsolation`, sem dados pessoais em mensagens de erro.
10. **Transparência:** aviso de privacidade curto, em pt-BR, acessível no menu Ajuda.

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| Ignorar LGPD por ser app local | menos trabalho | risco jurídico e requisito de segurança mal justificado | rejeitada |
| Criptografar o banco inteiro | proteção em repouso | complexidade alta, chave no mesmo host traz pouco ganho real | adiada (registrada como evolução) |
| Guardar CPF só como hash | privacidade forte | impede exibição e conferência exigidas pelo processo | rejeitada |
| Excluir fisicamente ao remover | simples | perde histórico exigido para relatórios e auditoria | rejeitada |

## Consequências

**Positivas**

- Decisões de segurança justificadas e rastreáveis na apresentação.
- Menor exposição em caso de acesso indevido à máquina.
- Atende ao requisito "cuidado com dados sensíveis" da disciplina.

**Negativas / custos**

- Mascaramento e anonimização são código extra a testar.
- Soft delete exige filtro consistente nas consultas.
- Exportação/anonimização exigem tela adicional.

## Critérios de verificação

- Log de execução de fluxo completo não contém CPF, CNH ou telefone em texto puro.
- Usuário com perfil aluno recebe `FORBIDDEN` ao tentar ler aluno de outro id.
- Exportação gera JSON apenas com dados do titular solicitado e registra auditoria.
