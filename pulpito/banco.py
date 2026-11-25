"""Persistência SQLite para notas pessoais sincronizadas, sessões de projeção ao vivo e packs/plano."""

from __future__ import annotations

import os
import random
import sqlite3
import string
import time
from pathlib import Path
from typing import Any


class BancoPulpito:
    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=10)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS notas_pessoais (
                    sermao_id TEXT NOT NULL,
                    dia_idx INTEGER NOT NULL DEFAULT 0,
                    texto TEXT NOT NULL DEFAULT '',
                    atualizado_em REAL NOT NULL,
                    PRIMARY KEY (sermao_id, dia_idx)
                );

                CREATE TABLE IF NOT EXISTS preferencias (
                    chave TEXT PRIMARY KEY,
                    valor TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS packs_ativos (
                    pack_id TEXT PRIMARY KEY,
                    ativado_em REAL NOT NULL
                );

                CREATE TABLE IF NOT EXISTS sessoes_telao (
                    codigo TEXT PRIMARY KEY,
                    sermao_id TEXT NOT NULL,
                    dia_idx INTEGER NOT NULL DEFAULT 0,
                    slide_idx INTEGER NOT NULL DEFAULT 0,
                    atualizado_em REAL NOT NULL
                );
                """
            )
            conn.execute(
                "INSERT OR IGNORE INTO preferencias (chave, valor) VALUES ('plano', 'pro')"
            )

    def obter_plano(self) -> str:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT valor FROM preferencias WHERE chave = 'plano'"
            ).fetchone()
            return str(row["valor"]) if row else "gratuito"

    def definir_plano(self, plano: str) -> str:
        plano_norm = "pro" if plano == "pro" else "gratuito"
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO preferencias (chave, valor) VALUES ('plano', ?) "
                "ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor",
                (plano_norm,),
            )
        return plano_norm

    def listar_packs_ativos(self) -> list[str]:
        with self._connect() as conn:
            rows = conn.execute("SELECT pack_id FROM packs_ativos").fetchall()
            return [str(r["pack_id"]) for r in rows]

    def ativar_pack(self, pack_id: str) -> list[str]:
        with self._connect() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO packs_ativos (pack_id, ativado_em) VALUES (?, ?)",
                (pack_id, time.time()),
            )
        return self.listar_packs_ativos()

    def listar_notas(self) -> dict[str, str]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT sermao_id, dia_idx, texto FROM notas_pessoais"
            ).fetchall()
            return {f"{r['sermao_id']}::{r['dia_idx']}": str(r["texto"]) for r in rows}

    def obter_nota(self, sermao_id: str, dia_idx: int = 0) -> str:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT texto FROM notas_pessoais WHERE sermao_id = ? AND dia_idx = ?",
                (sermao_id, dia_idx),
            ).fetchone()
            return str(row["texto"]) if row else ""

    def salvar_nota(self, sermao_id: str, dia_idx: int, texto: str) -> dict[str, Any]:
        agora = time.time()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO notas_pessoais (sermao_id, dia_idx, texto, atualizado_em)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(sermao_id, dia_idx)
                DO UPDATE SET texto = excluded.texto, atualizado_em = excluded.atualizado_em
                """,
                (sermao_id, dia_idx, texto, agora),
            )
        return {
            "sermao_id": sermao_id,
            "dia_idx": dia_idx,
            "texto": texto,
            "atualizado_em": agora,
        }

    def criar_ou_atualizar_sessao(
        self,
        sermao_id: str,
        dia_idx: int = 0,
        slide_idx: int = 0,
        codigo: str | None = None,
    ) -> dict[str, Any]:
        cod = (codigo or "").strip().upper()
        if not cod:
            digitos = "".join(random.choices(string.digits, k=4))
            cod = f"IASD-{digitos}"
        agora = time.time()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO sessoes_telao (codigo, sermao_id, dia_idx, slide_idx, atualizado_em)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(codigo) DO UPDATE SET
                    sermao_id = excluded.sermao_id,
                    dia_idx = excluded.dia_idx,
                    slide_idx = excluded.slide_idx,
                    atualizado_em = excluded.atualizado_em
                """,
                (cod, sermao_id, int(dia_idx), int(slide_idx), agora),
            )
        return {
            "codigo": cod,
            "sermao_id": sermao_id,
            "dia_idx": int(dia_idx),
            "slide_idx": int(slide_idx),
            "atualizado_em": agora,
        }

    def obter_sessao(self, codigo: str) -> dict[str, Any] | None:
        cod = codigo.strip().upper()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT codigo, sermao_id, dia_idx, slide_idx, atualizado_em "
                "FROM sessoes_telao WHERE codigo = ?",
                (cod,),
            ).fetchone()
            if not row:
                return None
            return dict(row)


def caminho_banco_padrao() -> Path:
    env_path = os.environ.get("PULPITO_DB_PATH")
    if env_path:
        return Path(env_path)
    return Path(__file__).resolve().parent.parent / "dados" / "pulpito.db"
