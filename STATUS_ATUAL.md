# STATUS_ATUAL — Púlpito Pro IASD (Studio Visual Pro)

Atualizado em: 2026-11-25

## 1. O que foi concluído
- Criado o aplicativo PWA completo **Púlpito Pro IASD** com backend Python + SQLite e interface dark-editorial mobile-first integrada à estética do **Studio Visual Pro**.
- Mapeadas as **28 Crenças Fundamentais** (6 eixos oficiais), os **8 Departamentos da Igreja** e a dinâmica litúrgica (Quarta, Sábado e Domingo), com sermões completos de 1 dia, Mini-série 3 dias (Sex–Dom) e Série 7 dias (Semana Santa).
- Implementados Modo Apresentação Cinematográfica 16:9 (Ken Burns + cross-dissolve), Modo Telão sincronizado ao vivo via SSE (`/telao`), Modo Púlpito OLED (teleprompter + cronômetro + controle remoto), exportação real de `.pptx` 16:9 offline, PDF de fonte grande, cópia limpa para Bloco de Notas, gerador de Kit de Divulgação PNG (Stories 9:16 e Feed 1:1), Notas Pessoais sincronizadas, Modo Offline PWA e Loja de Packs Trimestrais.

## 2. O que falta fazer
- Validar o fluxo no celular + projeção (Telão) e definir eventuais integrações futuras com o Pastor One ou geração de imagens reais via IA do Studio Visual Pro.

## 3. Arquivos principais envolvidos
- `Pulpito-IASD/pulpito/dados_iasd.py`, `Pulpito-IASD/pulpito/banco.py`, `Pulpito-IASD/pulpito/pptx_gen.py`, `Pulpito-IASD/pulpito/servidor.py`
- `Pulpito-IASD/web/index.html`, `Pulpito-IASD/web/telao.html`, `Pulpito-IASD/web/estilo.css`, `Pulpito-IASD/web/cenas.js`, `Pulpito-IASD/web/app.js`, `Pulpito-IASD/web/sw.js`
- `Pulpito-IASD/tests/test_pulpito.py`

- 2026-11-30: regras de engenharia sênior do Assessor de Programação aplicadas (`docs/REGRAS_ENGENHEIRO*.md` + bloco `regras-engenheiro-senior-v1` em CLAUDE.md/GEMINI.md/AGENTS.md). Fonte única: repositório Assessor-Programacao.
