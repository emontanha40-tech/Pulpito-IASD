"""Suíte de testes automatizados do Púlpito Pro IASD."""

from __future__ import annotations

import io
import json
import os
import tempfile
import threading
import unittest
import urllib.request
import zipfile
from pathlib import Path

os.environ["PULPITO_QUIET"] = "1"

from pulpito.dados_iasd import (
    CRENCAS_FUNDAMENTAIS,
    DEPARTAMENTOS,
    DINAMICA_SEMANAL,
    EIXOS_CRENCAS,
    PACKS_TRIMESTRAIS,
    SERMOES,
)
from pulpito.servidor import criar_servidor


class TestPulpitoIASD(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = tempfile.TemporaryDirectory()
        cls.db_path = Path(cls.tmp.name) / "test.db"
        cls.server = criar_servidor("127.0.0.1", 0, db_path=cls.db_path)
        cls.port = cls.server.server_address[1]
        cls.base = f"http://127.0.0.1:{cls.port}"
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.tmp.cleanup()

    def _get_json(self, path: str) -> dict:
        with urllib.request.urlopen(f"{self.base}{path}", timeout=5) as r:
            self.assertEqual(r.status, 200)
            return json.loads(r.read().decode("utf-8"))

    def _req_json(self, method: str, path: str, body: dict) -> dict:
        data = json.dumps(body).encode("utf-8")
        req = urllib.request.Request(
            f"{self.base}{path}",
            data=data,
            method=method,
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=5) as r:
            self.assertEqual(r.status, 200)
            return json.loads(r.read().decode("utf-8"))

    def test_taxonomia_oficial_iasd_completa(self) -> None:
        self.assertEqual(len(EIXOS_CRENCAS), 6)
        self.assertEqual(len(CRENCAS_FUNDAMENTAIS), 28)
        self.assertEqual([c["numero"] for c in CRENCAS_FUNDAMENTAIS], list(range(1, 29)))
        self.assertEqual(len(DEPARTAMENTOS), 8)
        self.assertEqual(len(DINAMICA_SEMANAL), 3)
        self.assertGreaterEqual(len(PACKS_TRIMESTRAIS), 3)
        duracoes = {s["duracao_tipo"] for s in SERMOES}
        self.assertIn("1 dia", duracoes)
        self.assertIn("Mini-série 3 dias", duracoes)
        self.assertIn("Série 7 dias", duracoes)
        serie7 = next(s for s in SERMOES if s["duracao_tipo"] == "Série 7 dias")
        self.assertEqual(len(serie7["dias"]), 7)

    def test_saude_e_catalogo_api(self) -> None:
        saude = self._get_json("/api/saude")
        self.assertTrue(saude["ok"])
        self.assertEqual(saude["crencas"], 28)
        self.assertEqual(saude["departamentos"], 8)

        cat = self._get_json("/api/catalogo")
        self.assertEqual(len(cat["crencas"]), 28)
        self.assertEqual(len(cat["departamentos"]), 8)
        self.assertGreaterEqual(len(cat["sermoes"]), 6)

    def test_export_pptx_real_valido(self) -> None:
        with urllib.request.urlopen(
            f"{self.base}/api/export/pptx/sabado-refugio-no-tempo?dia=0", timeout=5
        ) as r:
            self.assertEqual(r.status, 200)
            self.assertIn("presentationml", r.headers.get("Content-Type", ""))
            raw = r.read()

        with zipfile.ZipFile(io.BytesIO(raw), "r") as zf:
            nomes = set(zf.namelist())
            self.assertIn("[Content_Types].xml", nomes)
            self.assertIn("ppt/presentation.xml", nomes)
            self.assertIn("ppt/slides/slide1.xml", nomes)
            self.assertIn("ppt/slides/slide5.xml", nomes)
            s1 = zf.read("ppt/slides/slide1.xml").decode("utf-8")
            self.assertIn("Um Refúgio no Tempo", s1)

    def test_notas_pessoais_sincronizadas(self) -> None:
        resp = self._req_json(
            "PUT",
            "/api/notas/sabado-refugio-no-tempo",
            {"dia_idx": 0, "texto": "Citar o testemunho da família Silva."},
        )
        self.assertTrue(resp["ok"])
        lida = self._get_json("/api/notas/sabado-refugio-no-tempo?dia=0")
        self.assertEqual(lida["texto"], "Citar o testemunho da família Silva.")

    def test_sincronizacao_telao_ao_vivo(self) -> None:
        criada = self._req_json(
            "POST",
            "/api/sessao",
            {"sermao_id": "serie-7dias-semana-santa", "dia_idx": 2, "slide_idx": 1},
        )
        codigo = criada["codigo"]
        self.assertTrue(codigo.startswith("IASD-"))
        self.assertEqual(criada["dia_idx"], 2)
        self.assertEqual(criada["slide_idx"], 1)

        atualizada = self._req_json(
            "POST",
            "/api/sessao",
            {
                "codigo": codigo,
                "sermao_id": "serie-7dias-semana-santa",
                "dia_idx": 2,
                "slide_idx": 3,
            },
        )
        self.assertEqual(atualizada["slide_idx"], 3)
        lida = self._get_json(f"/api/sessao/{codigo}")
        self.assertEqual(lida["slide_idx"], 3)
        self.assertEqual(lida["slide"]["marcador"], "SLIDE 04")

    def test_planos_packs_e_paginas_web(self) -> None:
        p = self._req_json("POST", "/api/plano", {"plano": "gratuito"})
        self.assertEqual(p["plano"], "gratuito")
        pk = self._req_json("POST", "/api/packs/pack-semana-santa/ativar", {})
        self.assertIn("pack-semana-santa", pk["packs_ativos"])

        for rota in ("/", "/telao", "/manifest.webmanifest", "/sw.js", "/cenas.js", "/app.js"):
            with urllib.request.urlopen(f"{self.base}{rota}", timeout=5) as r:
                self.assertEqual(r.status, 200)


if __name__ == "__main__":
    unittest.main()
