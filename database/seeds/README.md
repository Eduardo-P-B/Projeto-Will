# Seeds

Pasta de seeds SQL idempotentes (ADR-002).

- Nome: `NNN_descricao.sql`, ordem lexicográfica.
- Usar `INSERT ... ON DUPLICATE KEY UPDATE` quando aplicável.
- Etapa 2: estrutura criada; seeds de negócio entram nas etapas seguintes.
