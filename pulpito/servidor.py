"""Servidor HTTP PWA + API REST + SSE ao vivo para o Púlpito Pro IASD."""

from __future__ import annotations

import json
import mimetypes
import os
import socket
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

from pulpito import __version__
from pulpito.banco import BancoPulpito, caminho_banco_padrao
from pulpito.dados_iasd import (
    CRENCAS_FUNDAMENTAIS,
    DEPARTAMENTOS,
    DINAMICA_SEMANAL,
    EIXOS_CRENCAS,
    PACKS_TRIMESTRAIS,
    PLANOS,
    SERMOES,
)
from pulpito.pptx_gen import gerar_pptx_bytes

WEB_DIR = Path(__file__).resolve().parent.parent / "web"
SERMOES_POR_ID = {s["id"]: s for s in SERMOES}


class PulpitoHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True

    def __init__(self, server_address: tuple[str, int], banco: BancoPulpito) -> None:
        super().__init__(server_address, PulpitoHandler)
        self.banco = banco


class PulpitoHandler(BaseHTTPRequestHandler):
    server: PulpitoHTTPServer

    def log_message(self, format: str, *args: Any) -> None:
        if os.environ.get("PULPITO_QUIET") == "1":
            return
        super().log_message(format, *args)

    def _send_json(self, payload: Any, status: int = 200) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0:
            return {}
        raw = self.rfile.read(min(length, 256_000))
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return {}

    def _serve_file(self, path: Path, cache: str = "no-cache") -> None:
        if not path.is_file():
            self._send_json({"erro": "Arquivo não encontrado"}, 404)
            return
        ctype, _ = mimetypes.guess_type(str(path))
        if path.suffix == ".webmanifest":
            ctype = "application/manifest+json"
        elif path.suffix == ".js":
            ctype = "application/javascript; charset=utf-8"
        elif path.suffix == ".css":
            ctype = "text/css; charset=utf-8"
        elif path.suffix == ".html":
            ctype = "text/html; charset=utf-8"
        elif path.suffix == ".svg":
            ctype = "image/svg+xml"
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(data)

    def _montar_estado_sessao(self, sessao: dict[str, Any]) -> dict[str, Any]:
        sermao = SERMOES_POR_ID.get(sessao["sermao_id"]) or SERMOES[0]
        dias = sermao["dias"]
        dia_idx = min(max(int(sessao.get("dia_idx", 0)), 0), len(dias) - 1)
        dia = dias[dia_idx]
        slides = dia["slides"]
        slide_idx = min(max(int(sessao.get("slide_idx", 0)), 0), len(slides) - 1)
        return {
            **sessao,
            "dia_idx": dia_idx,
            "slide_idx": slide_idx,
            "total_slides": len(slides),
            "sermao_titulo": sermao["titulo"],
            "dia_titulo": dia["titulo"],
            "dia_label": dia["dia_label"],
            "slide": slides[slide_idx],
        }

    def _norm_path(self, raw_path: str) -> str:
        if raw_path == "/pulpito":
            return "/"
        if raw_path.startswith("/pulpito/"):
            return raw_path[len("/pulpito"):]
        return raw_path

    def do_HEAD(self) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/pulpito":
            self.send_response(301)
            self.send_header("Location", "/pulpito/")
            self.end_headers()
            return
        path = self._norm_path(parsed.path)
        qs = parse_qs(parsed.query)

        if path == "/api/rede":
            ip = os.environ.get("PULPITO_IP_PUBLICO") or "127.0.0.1"
            if ip == "127.0.0.1":
                # Prefere o IP Tailscale (100.64.0.0/10); senão, IP da rota padrão
                for alvo in ("100.100.100.100", "10.255.255.255"):
                    try:
                        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sk:
                            sk.connect((alvo, 1))
                            ip = sk.getsockname()[0]
                        if ip.startswith("100."):
                            break
                    except OSError:
                        pass
            self._send_json({"ip": ip, "porta": self.server.server_address[1]})
            return

        if path == "/api/saude":
            self._send_json(
                {
                    "ok": True,
                    "app": "Púlpito Pro IASD",
                    "versao": __version__,
                    "crencas": len(CRENCAS_FUNDAMENTAIS),
                    "departamentos": len(DEPARTAMENTOS),
                    "sermoes": len(SERMOES),
                }
            )
            return

        if path == "/api/catalogo":
            self._send_json(
                {
                    "eixos": EIXOS_CRENCAS,
                    "crencas": CRENCAS_FUNDAMENTAIS,
                    "departamentos": DEPARTAMENTOS,
                    "dinamica_semanal": DINAMICA_SEMANAL,
                    "sermoes": SERMOES,
                    "packs": PACKS_TRIMESTRAIS,
                    "planos": PLANOS,
                    "usuario": {
                        "plano": self.server.banco.obter_plano(),
                        "packs_ativos": self.server.banco.listar_packs_ativos(),
                        "notas": self.server.banco.listar_notas(),
                    },
                }
            )
            return

        if path.startswith("/api/sermoes/"):
            sermao_id = path.removeprefix("/api/sermoes/").strip("/")
            sermao = SERMOES_POR_ID.get(sermao_id)
            if not sermao:
                self._send_json({"erro": "Sermão não encontrado"}, 404)
                return
            self._send_json(sermao)
            return

        if path.startswith("/api/notas/"):
            sermao_id = path.removeprefix("/api/notas/").strip("/")
            dia_idx = int((qs.get("dia") or ["0"])[0])
            self._send_json(
                {
                    "sermao_id": sermao_id,
                    "dia_idx": dia_idx,
                    "texto": self.server.banco.obter_nota(sermao_id, dia_idx),
                }
            )
            return

        if path.startswith("/api/export/pptx/"):
            sermao_id = path.removeprefix("/api/export/pptx/").strip("/")
            sermao = SERMOES_POR_ID.get(sermao_id)
            if not sermao:
                self._send_json({"erro": "Sermão não encontrado"}, 404)
                return
            dia_idx = int((qs.get("dia") or ["0"])[0])
            pptx_bytes = gerar_pptx_bytes(sermao, dia_idx)
            nome_arquivo = f"pulpito-iasd-{sermao_id}-dia{dia_idx + 1}.pptx"
            self.send_response(200)
            self.send_header(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            )
            self.send_header(
                "Content-Disposition", f'attachment; filename="{nome_arquivo}"'
            )
            self.send_header("Content-Length", str(len(pptx_bytes)))
            self.end_headers()
            self.wfile.write(pptx_bytes)
            return

        if path.startswith("/api/sessao/") and path.endswith("/stream"):
            codigo = path.removeprefix("/api/sessao/").removesuffix("/stream").strip("/")
            sessao = self.server.banco.obter_sessao(codigo)
            if not sessao:
                self._send_json({"erro": "Sala de projeção não encontrada"}, 404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            ultimo_ts = 0.0
            try:
                for _ in range(120):
                    atual = self.server.banco.obter_sessao(codigo)
                    if atual and atual["atualizado_em"] != ultimo_ts:
                        ultimo_ts = atual["atualizado_em"]
                        payload = json.dumps(
                            self._montar_estado_sessao(atual), ensure_ascii=False
                        )
                        self.wfile.write(f"data: {payload}\n\n".encode("utf-8"))
                        self.wfile.flush()
                    else:
                        self.wfile.write(b": ping\n\n")
                        self.wfile.flush()
                    time.sleep(0.5)
            except (BrokenPipeError, ConnectionResetError):
                return
            return

        if path.startswith("/api/sessao/"):
            codigo = path.removeprefix("/api/sessao/").strip("/")
            sessao = self.server.banco.obter_sessao(codigo)
            if not sessao:
                self._send_json({"erro": "Sala de projeção não encontrada"}, 404)
                return
            self._send_json(self._montar_estado_sessao(sessao))
            return

        # Rotas web / PWA
        if path in ("/", "/index.html"):
            self._serve_file(WEB_DIR / "index.html")
            return
        if path in ("/telao", "/telao.html"):
            self._serve_file(WEB_DIR / "telao.html")
            return
        if path == "/manifest.webmanifest":
            self._serve_file(WEB_DIR / "manifest.webmanifest")
            return
        if path == "/sw.js":
            self._serve_file(WEB_DIR / "sw.js", cache="no-store")
            return

        # Arquivos estáticos em web/
        rel = path.lstrip("/")
        target = (WEB_DIR / rel).resolve()
        if str(target).startswith(str(WEB_DIR.resolve())) and target.is_file():
            self._serve_file(target)
            return

        self._send_json({"erro": "Rota não encontrada"}, HTTPStatus.NOT_FOUND)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = self._norm_path(parsed.path)
        body = self._read_json()

        if path == "/api/sessao":
            sermao_id = str(body.get("sermao_id") or SERMOES[0]["id"])
            if sermao_id not in SERMOES_POR_ID:
                self._send_json({"erro": "Sermão inválido"}, 400)
                return
            dia_idx = int(body.get("dia_idx", 0))
            slide_idx = int(body.get("slide_idx", 0))
            codigo = body.get("codigo")
            sessao = self.server.banco.criar_ou_atualizar_sessao(
                sermao_id=sermao_id, dia_idx=dia_idx, slide_idx=slide_idx, codigo=codigo
            )
            self._send_json(self._montar_estado_sessao(sessao))
            return

        if path == "/api/plano":
            plano = self.server.banco.definir_plano(str(body.get("plano", "gratuito")))
            self._send_json({"ok": True, "plano": plano})
            return

        if path.startswith("/api/packs/") and path.endswith("/ativar"):
            pack_id = path.removeprefix("/api/packs/").removesuffix("/ativar").strip("/")
            ativos = self.server.banco.ativar_pack(pack_id)
            self._send_json({"ok": True, "packs_ativos": ativos})
            return

        self._send_json({"erro": "Rota não encontrada"}, 404)

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        path = self._norm_path(parsed.path)
        body = self._read_json()

        if path.startswith("/api/notas/"):
            sermao_id = path.removeprefix("/api/notas/").strip("/")
            dia_idx = int(body.get("dia_idx", 0))
            texto = str(body.get("texto", ""))
            salva = self.server.banco.salvar_nota(sermao_id, dia_idx, texto)
            self._send_json({"ok": True, "nota": salva})
            return

        self._send_json({"erro": "Rota não encontrada"}, 404)


def criar_servidor(
    host: str = "127.0.0.1", port: int = 4185, db_path: str | Path | None = None
) -> PulpitoHTTPServer:
    banco = BancoPulpito(db_path or caminho_banco_padrao())
    return PulpitoHTTPServer((host, port), banco)


def main() -> None:
    host = os.environ.get("PULPITO_HOST", "0.0.0.0")
    port = int(os.environ.get("PULPITO_PORT", "4185"))
    srv = criar_servidor(host=host, port=port)
    print(f"Púlpito Pro IASD ativo em http://{host}:{port}", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()
