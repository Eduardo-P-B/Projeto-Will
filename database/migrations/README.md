# Migrations

Pasta de migrations SQL versionadas (ADR-002).

- Nome: `NNN_descricao.sql`, ordem lexicográfica.
- Checksum SHA-256 registrado em `schema_migrations`.
- Não editar migration já aplicada; criar nova migration corretiva.
- Etapa 2: estrutura criada; migrations de negócio entram na Etapa 3.
