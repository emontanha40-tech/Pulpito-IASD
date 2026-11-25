-- Schema relacional PostgreSQL / Supabase — App Púlpito (IASD + Studio Visual Pro)
-- Contempla 6 Eixos, 28 Crenças Fundamentais, 8 Departamentos, Séries (1, 3 e 7 dias),
-- Sermões, Metadados de Slides Cinematográficos, Packs Trimestrais e Notas Pessoais.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS eixos_doutrinarios (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  faixa TEXT NOT NULL,
  cor_hex TEXT NOT NULL DEFAULT '#f59e0b',
  ordem SMALLINT NOT NULL
);

CREATE TABLE IF NOT EXISTS crencas_fundamentais (
  numero SMALLINT PRIMARY KEY CHECK (numero BETWEEN 1 AND 28),
  eixo_id TEXT NOT NULL REFERENCES eixos_doutrinarios(id),
  titulo TEXT NOT NULL,
  texto_biblico TEXT NOT NULL,
  resumo_oficial TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS departamentos (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  sigla TEXT NOT NULL,
  foco TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS packs_trimestrais (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  subtitulo TEXT NOT NULL,
  trimestre TEXT NOT NULL,
  preco_centavos INTEGER NOT NULL,
  revenuecat_product_id TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS series_sermoes (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  subtitulo TEXT NOT NULL,
  dia_liturgico TEXT NOT NULL CHECK (dia_liturgico IN ('quarta', 'sabado', 'domingo')),
  formato_homiletico TEXT NOT NULL CHECK (formato_homiletico IN ('Expositivo', 'Temático', 'Textual')),
  duracao_tipo TEXT NOT NULL CHECK (duracao_tipo IN ('1 dia', 'Mini-série 3 dias', 'Série 7 dias')),
  duracao_min SMALLINT NOT NULL DEFAULT 35,
  crenca_numero SMALLINT REFERENCES crencas_fundamentais(numero),
  departamento_id TEXT REFERENCES departamentos(id),
  cena_capa TEXT NOT NULL DEFAULT 'sabbath_gold',
  plano_minimo TEXT NOT NULL CHECK (plano_minimo IN ('gratuito', 'pro')) DEFAULT 'gratuito',
  pack_id TEXT REFERENCES packs_trimestrais(id),
  tags TEXT[] NOT NULL DEFAULT '{}',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sermoes_dias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  serie_id TEXT NOT NULL REFERENCES series_sermoes(id) ON DELETE CASCADE,
  ordem SMALLINT NOT NULL,
  dia_label TEXT NOT NULL,
  titulo TEXT NOT NULL,
  texto_base TEXT NOT NULL,
  objetivo TEXT NOT NULL,
  introducao TEXT NOT NULL,
  topicos_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ilustracao TEXT NOT NULL,
  conclusao TEXT NOT NULL,
  apelo TEXT NOT NULL,
  UNIQUE (serie_id, ordem)
);

CREATE TABLE IF NOT EXISTS slides_cinematograficos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sermao_dia_id UUID NOT NULL REFERENCES sermoes_dias(id) ON DELETE CASCADE,
  ordem SMALLINT NOT NULL,
  marcador TEXT NOT NULL,
  cena_studio_visual TEXT NOT NULL,
  eyebrow TEXT NOT NULL,
  titulo TEXT NOT NULL,
  subtitulo TEXT NOT NULL,
  imagem_16x9_url TEXT,
  transicao TEXT NOT NULL DEFAULT 'ken-burns-cross-dissolve',
  nota_pregador TEXT,
  UNIQUE (sermao_dia_id, ordem)
);

CREATE TABLE IF NOT EXISTS notas_pessoais_usuario (
  usuario_id UUID NOT NULL,
  sermao_dia_id UUID NOT NULL REFERENCES sermoes_dias(id) ON DELETE CASCADE,
  texto TEXT NOT NULL DEFAULT '',
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (usuario_id, sermao_dia_id)
);

CREATE TABLE IF NOT EXISTS sessoes_telao_ao_vivo (
  codigo TEXT PRIMARY KEY,
  serie_id TEXT NOT NULL REFERENCES series_sermoes(id),
  dia_ordem SMALLINT NOT NULL DEFAULT 0,
  slide_ordem SMALLINT NOT NULL DEFAULT 0,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_series_filtros
  ON series_sermoes (dia_liturgico, formato_homiletico, duracao_tipo, departamento_id, crenca_numero);
CREATE INDEX IF NOT EXISTS idx_series_tags ON series_sermoes USING GIN (tags);
