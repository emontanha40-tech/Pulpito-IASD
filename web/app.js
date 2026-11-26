/* Púlpito Pro IASD — Aplicação PWA Interativa Completa */
(function () {
  const BASE = location.pathname.startsWith("/pulpito") ? "/pulpito" : "";
  let ORIGEM = location.origin;
  if (["localhost", "127.0.0.1"].includes(location.hostname)) {
    fetch(`${BASE}/api/rede`).then((r) => r.json()).then((d) => {
      if (d.ip && d.ip !== "127.0.0.1") ORIGEM = `http://${d.ip}:${d.porta}`;
    }).catch(() => {});
  }
  const apiUrl = (p) => `${BASE}${p}`;

  const state = {
    catalogo: null,
    tab: "descobrir",
    sermaoAtualId: null,
    diaAtualIdx: 0,
    filtros: {
      busca: "",
      dia: "todos",
      formato: "todos",
      duracao: "todos",
      departamento: "todos",
      crenca: "todas",
      tag: "",
    },
    crencaBusca: "",
    crencaSelecionada: null,
    cinema: { aberto: false, sermaoId: null, diaIdx: 0, slideIdx: 0 },
    pulpito: {
      aberto: false,
      fontSize: 22,
      segundosRestantes: 2100,
      rodando: false,
      timerHandle: null,
      autoScroll: false,
      scrollHandle: null,
      slideIdx: 0,
    },
    sessaoCodigo: null,
    kitFormato: "story",
    offlineIds: new Set(JSON.parse(localStorage.getItem("pulpito_offline_ids") || "[]")),
    notasLocais: JSON.parse(localStorage.getItem("pulpito_notas_locais") || "{}"),
  };

  const $ = (sel) => document.querySelector(sel);
  const contentEl = $("#app-content");

  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function carregarCatalogo() {
    try {
      const res = await fetch(apiUrl("/api/catalogo"), { cache: "no-store" });
      const data = await res.json();
      state.catalogo = data;
      localStorage.setItem("pulpito_catalogo_cache", JSON.stringify(data));
      Object.assign(state.notasLocais, data.usuario?.notas || {});
      localStorage.setItem("pulpito_notas_locais", JSON.stringify(state.notasLocais));
    } catch {
      const cached = localStorage.getItem("pulpito_catalogo_cache");
      if (cached) {
        state.catalogo = JSON.parse(cached);
        toast("Modo Offline ativo — catálogo carregado do aparelho.");
      }
    }
    atualizarBadgePlano();
    render();
  }

  function atualizarBadgePlano() {
    const plano = state.catalogo?.usuario?.plano || "gratuito";
    const badge = $("#plano-badge");
    badge.textContent = plano === "pro" ? "PRO ATIVO" : "BASE";
    badge.classList.toggle("is-pro", plano === "pro");
  }

  function getSermao(id) {
    return (state.catalogo?.sermoes || []).find((s) => s.id === id) || null;
  }

  function getCrenca(num) {
    return (state.catalogo?.crencas || []).find((c) => c.numero === num) || null;
  }

  function getDepto(id) {
    return (state.catalogo?.departamentos || []).find((d) => d.id === id) || null;
  }

  function notaKey(sermaoId, diaIdx) {
    return `${sermaoId}::${diaIdx}`;
  }

  function sermaoLiberado(sermao) {
    const plano = state.catalogo?.usuario?.plano || "gratuito";
    const packs = state.catalogo?.usuario?.packs_ativos || [];
    if (sermao.plano === "gratuito") return true;
    if (plano === "pro") return true;
    if (sermao.pack_id && packs.includes(sermao.pack_id)) return true;
    return false;
  }

  function filtrarSermoes() {
    const list = state.catalogo?.sermoes || [];
    const f = state.filtros;
    const q = f.busca.trim().toLowerCase();
    return list.filter((s) => {
      if (f.dia !== "todos" && s.dia !== f.dia) return false;
      if (f.formato !== "todos" && s.formato !== f.formato) return false;
      if (f.duracao !== "todos" && s.duracao_tipo !== f.duracao) return false;
      if (f.departamento !== "todos" && s.departamento !== f.departamento) return false;
      if (f.crenca !== "todas" && String(s.crenca_num) !== String(f.crenca)) return false;
      if (f.tag && !(s.tags || []).some((t) => t.toLowerCase() === f.tag.toLowerCase())) return false;
      if (q) {
        const crenca = getCrenca(s.crenca_num);
        const depto = getDepto(s.departamento);
        const blob = [
          s.titulo,
          s.subtitulo,
          s.formato,
          s.duracao_tipo,
          ...(s.tags || []),
          crenca?.titulo || "",
          depto?.nome || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }

  function render() {
    if (!state.catalogo) {
      contentEl.innerHTML = `<div class="section-card"><p>Carregando biblioteca IASD...</p></div>`;
      return;
    }
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === state.tab);
    });

    if (state.sermaoAtualId) {
      renderDetalheSermao(getSermao(state.sermaoAtualId));
      return;
    }

    if (state.tab === "descobrir") renderDescobrir();
    else if (state.tab === "crencas") renderCrencas();
    else if (state.tab === "pulpito") renderAbaPulpito();
    else if (state.tab === "loja") renderLoja();
  }

  const ICO = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h6"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    tv: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  };

  function renderDescobrir() {
    const f = state.filtros;
    const filtrados = filtrarSermoes();
    const dinamica = state.catalogo.dinamica_semanal || [];
    const deptos = state.catalogo.departamentos || [];

    contentEl.innerHTML = `
      <section class="hero">
        <h2 class="hero-hello">Olá, Pastor</h2>
        <p class="hero-sub">Prepare e projete sua mensagem</p>
      </section>
      <div class="stat-grid">
        <div class="stat-card stat-dark"><span class="stat-label">Sermões</span><strong>${(state.catalogo.sermoes || []).length}</strong></div>
        <div class="stat-card"><span class="stat-label">Crenças</span><strong class="c-blue">${(state.catalogo.crencas || []).length || 28}</strong></div>
        <div class="stat-card"><span class="stat-label">Departamentos</span><strong>${deptos.length}</strong></div>
        <div class="stat-card"><span class="stat-label">Offline</span><strong class="c-green">${state.offlineIds.size}</strong></div>
      </div>
      <h3 class="section-title">Favoritos</h3>
      <div class="fav-grid">
        <button class="fav" data-go="crencas" type="button"><span class="fav-ico">${ICO.book}</span>Crenças</button>
        <button class="fav" data-go="pulpito" type="button"><span class="fav-ico">${ICO.mic}</span>Púlpito</button>
        <button class="fav" data-go="loja" type="button"><span class="fav-ico">${ICO.star}</span>Packs</button>
        <button class="fav" id="fav-telao" type="button"><span class="fav-ico">${ICO.tv}</span>Telão</button>
      </div>
      <h3 class="section-title">Catálogo</h3>
      <div class="search-box">
        <span class="search-ico">${ICO.search}</span>
        <input id="input-busca" type="search" value="${esc(f.busca)}" placeholder="Buscar tema, verso, crença ou #tag..." />
        ${f.busca || f.tag ? `<button id="btn-clear-search" class="chip" type="button">Limpar</button>` : ""}
      </div>

      <div class="filter-group">
        <span class="filter-label">Alinhamento Litúrgico (Manual da Igreja)</span>
        <div class="liturgy-strip">
          ${dinamica
            .map(
              (d) => `
            <button class="liturgy-card ${f.dia === d.id ? "active" : ""}" data-dia="${d.id}" type="button">
              <strong>${esc(d.dia.split(" ")[0])}</strong>
              <span>${esc(d.foco.split(" ")[2] || d.foco)}</span>
              <em>${esc(d.duracao)}</em>
            </button>`
            )
            .join("")}
        </div>
      </div>

      <div class="filter-group">
        <span class="filter-label">Formato Homilético &amp; Duração</span>
        <div class="chip-row">
          ${["todos", "Expositivo", "Temático", "Textual"]
            .map(
              (fmt) => `<button class="chip ${f.formato === fmt ? "active" : ""}" data-formato="${fmt}" type="button">${fmt === "todos" ? "Todos formatos" : fmt}</button>`
            )
            .join("")}
        </div>
        <div class="chip-row">
          ${["todos", "1 dia", "Mini-série 3 dias", "Série 7 dias"]
            .map(
              (dur) => `<button class="chip ${f.duracao === dur ? "active" : ""}" data-duracao="${dur}" type="button">${dur === "todos" ? "Qualquer duração" : dur}</button>`
            )
            .join("")}
        </div>
      </div>

      <div class="filter-group">
        <span class="filter-label">Departamento da Igreja</span>
        <select id="select-depto" class="select-clean">
          <option value="todos">Todos os 8 Departamentos</option>
          ${deptos
            .map(
              (d) => `<option value="${d.id}" ${f.departamento === d.id ? "selected" : ""}>${esc(d.nome)}</option>`
            )
            .join("")}
        </select>
      </div>

      ${
        f.tag || f.crenca !== "todas"
          ? `<div class="chip-row">
              ${f.tag ? `<button class="chip active" id="clear-tag" type="button">${esc(f.tag)} ✕</button>` : ""}
              ${f.crenca !== "todas" ? `<button class="chip active" id="clear-crenca" type="button">Crença ${esc(f.crenca)} ✕</button>` : ""}
            </div>`
          : ""
      }

      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span class="filter-label">Catálogo Inteligente (${filtrados.length})</span>
        <button id="btn-reset-filtros" class="chip" type="button">Limpar filtros</button>
      </div>

      ${
        filtrados.length === 0
          ? `<div class="section-card"><p>Nenhum sermão encontrado com essa combinação. Toque em <strong>Limpar filtros</strong> para ver todo o catálogo.</p></div>`
          : filtrados.map(cardSermaoHtml).join("")
      }
    `;

    $("#input-busca").addEventListener("input", (e) => {
      state.filtros.busca = e.target.value;
      renderDescobrir();
      const inp = $("#input-busca");
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
    $("#btn-clear-search")?.addEventListener("click", () => {
      state.filtros.busca = "";
      state.filtros.tag = "";
      render();
    });
    $("#clear-tag")?.addEventListener("click", () => {
      state.filtros.tag = "";
      render();
    });
    $("#clear-crenca")?.addEventListener("click", () => {
      state.filtros.crenca = "todas";
      render();
    });
    $("#btn-reset-filtros").addEventListener("click", () => {
      state.filtros = { busca: "", dia: "todos", formato: "todos", duracao: "todos", departamento: "todos", crenca: "todas", tag: "" };
      render();
    });
    contentEl.querySelectorAll("[data-dia]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.filtros.dia = state.filtros.dia === btn.dataset.dia ? "todos" : btn.dataset.dia;
        render();
      })
    );
    contentEl.querySelectorAll("[data-formato]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.filtros.formato = btn.dataset.formato;
        render();
      })
    );
    contentEl.querySelectorAll("[data-duracao]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.filtros.duracao = btn.dataset.duracao;
        render();
      })
    );
    $("#select-depto").addEventListener("change", (e) => {
      state.filtros.departamento = e.target.value;
      render();
    });
    document.querySelectorAll("[data-go]").forEach((b) =>
      b.addEventListener("click", () => { state.tab = b.dataset.go; state.sermaoAtualId = null; render(); window.scrollTo(0, 0); })
    );
    $("#fav-telao")?.addEventListener("click", () => { state.tab = "pulpito"; state.sermaoAtualId = null; render(); window.scrollTo(0, 0); });
    bindCardEvents();
  }

  function cardSermaoHtml(s) {
    const crenca = getCrenca(s.crenca_num);
    const liberado = sermaoLiberado(s);
    const offline = state.offlineIds.has(s.id);
    const bgUrl = window.StudioVisualPro.svgDataUrl(s.cena);
    return `
      <article class="sermon-card">
        <div class="sermon-cover" data-open-sermao="${s.id}">
          <img src="${bgUrl}" class="ken-burns" alt="${esc(s.titulo)}" />
          <div class="sermon-cover-overlay">
            <div class="badge-row">
              <span class="badge">${esc(s.dia_label)} • ${esc(s.duracao_tipo)}</span>
              <div style="display:flex;gap:5px;">
                ${offline ? `<span class="badge badge-offline">Offline ✓</span>` : ""}
                <span class="badge ${s.plano === "pro" ? "badge-pro" : "badge-free"}">
                  ${s.plano === "pro" ? (liberado ? "PRO ✓" : "PRO") : "GRÁTIS"}
                </span>
              </div>
            </div>
            <div>
              <h2 class="sermon-cover-title">${esc(s.titulo)}</h2>
              <p class="sermon-cover-sub">${esc(s.subtitulo)}</p>
            </div>
          </div>
        </div>
        <div class="sermon-body">
          <div class="sermon-meta">
            <span>Crença ${s.crenca_num}: ${esc(crenca?.titulo || "")}</span>
            <span>${esc(s.formato)} • ${s.duracao_min} min</span>
          </div>
          <div class="tag-list">
            ${(s.tags || []).map((t) => `<button class="tag-btn" data-tag="${esc(t)}" type="button">${esc(t)}</button>`).join("")}
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-primary" style="flex:1;" data-open-sermao="${s.id}" type="button">
              ${s.dias.length > 1 ? `Abrir Série (${s.dias.length} dias)` : "Abrir Sermão & Slides"}
            </button>
            <button class="btn-secondary" data-preview-cinema="${s.id}" type="button">▶ Slides</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindCardEvents() {
    contentEl.querySelectorAll("[data-open-sermao]").forEach((el) =>
      el.addEventListener("click", () => {
        state.sermaoAtualId = el.dataset.openSermao;
        state.diaAtualIdx = 0;
        window.scrollTo({ top: 0, behavior: "smooth" });
        render();
      })
    );
    contentEl.querySelectorAll("[data-preview-cinema]").forEach((el) =>
      el.addEventListener("click", () => {
        abrirCinema(el.dataset.previewCinema, 0, 0);
      })
    );
    contentEl.querySelectorAll("[data-tag]").forEach((el) =>
      el.addEventListener("click", () => {
        state.filtros.tag = el.dataset.tag;
        state.tab = "descobrir";
        state.sermaoAtualId = null;
        render();
      })
    );
  }

  function formatarMarcadoresSlide(texto) {
    return esc(texto).replace(/\[SLIDE\s+(\d+)\]/g, (_, n) => {
      const idx = Math.max(0, parseInt(n, 10) - 1);
      return `<button class="slide-chip" data-jump-slide="${idx}" type="button">🎬 SLIDE ${n}</button>`;
    });
  }

  function renderDetalheSermao(s) {
    if (!s) {
      state.sermaoAtualId = null;
      render();
      return;
    }
    const dia = s.dias[state.diaAtualIdx] || s.dias[0];
    const crenca = getCrenca(s.crenca_num);
    const depto = getDepto(s.departamento);
    const offline = state.offlineIds.has(s.id);
    const notaAtual = state.notasLocais[notaKey(s.id, state.diaAtualIdx)] || "";
    const bgUrl = window.StudioVisualPro.svgDataUrl(dia.slides?.[0]?.cena || s.cena);

    contentEl.innerHTML = `
      <button id="btn-voltar" class="back-btn" type="button">← Voltar ao Catálogo</button>

      <div class="sermon-card">
        <div class="sermon-cover" id="cover-launch-cinema">
          <img src="${bgUrl}" class="ken-burns" alt="${esc(dia.titulo)}" />
          <div class="sermon-cover-overlay">
            <div class="badge-row">
              <span class="badge">${esc(s.formato)} • ${s.duracao_min} min</span>
              <span class="badge badge-pro">${dia.slides.length} Slides 16:9</span>
            </div>
            <div>
              <h2 class="sermon-cover-title">${esc(dia.titulo)}</h2>
              <p class="sermon-cover-sub">${esc(dia.texto_base)} • Crença ${s.crenca_num} (${esc(crenca?.titulo || "")})</p>
            </div>
          </div>
        </div>
      </div>

      ${
        s.dias.length > 1
          ? `<div class="filter-group">
              <span class="filter-label">Dias da Série (${s.dias.length} encontros)</span>
              <div class="chip-row">
                ${s.dias
                  .map(
                    (d, idx) => `<button class="chip ${idx === state.diaAtualIdx ? "active" : ""}" data-select-dia="${idx}" type="button">${esc(d.dia_label.split(":")[0])}</button>`
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }

      <div class="action-grid">
        <button id="act-cinema" class="btn-primary" type="button">▶ Projetar (Ken Burns)</button>
        <button id="act-pulpito" class="btn-primary" style="background:var(--ink);color:#fff;" type="button">🎙 Modo Púlpito OLED</button>
        <button id="act-copiar" class="btn-secondary" type="button">📋 Bloco de Notas</button>
        <button id="act-pdf" class="btn-secondary" type="button">🖨 Exportar PDF Grande</button>
        <a id="act-pptx" class="btn-secondary" href="${apiUrl(`/api/export/pptx/${encodeURIComponent(s.id)}?dia=${state.diaAtualIdx}`)}" download>📊 Baixar PPTX Offline</a>
        <button id="act-kit" class="btn-secondary" type="button">🎨 Kit Divulgação PNG</button>
      </div>

      <button id="act-offline" class="btn-secondary" style="width:100%;border-color:${offline ? "var(--blue)" : "var(--border)"};" type="button">
        ${offline ? "✓ Pacote salvo no aparelho (Modo Offline pronto)" : "📥 Salvar Pacote Offline (Igrejas sem internet)"}
      </button>

      <div class="section-card">
        <h3>Objetivo &amp; Contexto</h3>
        <p><strong>Texto Base:</strong> ${esc(dia.texto_base)}</p>
        <p><strong>Departamento:</strong> ${esc(depto?.nome || "")}</p>
        <p><strong>Objetivo:</strong> ${esc(dia.objetivo)}</p>
      </div>

      <div class="section-card">
        <h3>Introdução</h3>
        <p>${formatarMarcadoresSlide(dia.introducao)}</p>
      </div>

      <div class="section-card">
        <h3>Tópicos Desenvolvidos</h3>
        ${dia.topicos
          .map(
            (t) => `<p><strong>${esc(t.titulo)}</strong><br/>${formatarMarcadoresSlide(t.conteudo)}</p>`
          )
          .join("")}
      </div>

      <div class="section-card">
        <h3>Ilustração</h3>
        <p>${esc(dia.ilustracao)}</p>
      </div>

      <div class="section-card">
        <h3>Conclusão &amp; Apelo</h3>
        <p><strong>Conclusão:</strong> ${esc(dia.conclusao)}</p>
        <p><strong>Apelo:</strong> ${formatarMarcadoresSlide(dia.apelo)}</p>
      </div>

      <div class="section-card">
        <h3>Roteiro de Slides Cinematográficos (Studio Visual Pro)</h3>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${dia.slides
            .map(
              (sl, idx) => `
              <button class="belief-item" style="text-align:left;color:var(--text);" data-jump-slide="${idx}" type="button">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="color:var(--accent-ink);font-size:12px;">${esc(sl.marcador)} • ${esc(sl.eyebrow)}</strong>
                  <span style="font-size:11px;color:var(--muted);">Projetar ▶</span>
                </div>
                <div style="font-weight:700;margin-top:4px;">${esc(sl.titulo)}</div>
                <div style="font-size:12px;color:var(--text-2);margin-top:2px;">${esc(sl.subtitulo)}</div>
              </button>`
            )
            .join("")}
        </div>
      </div>

      <div class="section-card">
        <h3>Notas Pessoais Sincronizadas</h3>
        <p style="font-size:12px;color:var(--muted);margin-bottom:8px;">Adicione ilustrações locais, nomes da igreja ou avisos. Elas entram automaticamente na cópia, no PDF e no Modo Púlpito.</p>
        <textarea id="textarea-notas" class="notes-textarea" placeholder="Ex.: Lembrar de agradecer à equipe do Ministério da Família e citar o testemunho do irmão Carlos...">${esc(notaAtual)}</textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <span id="nota-status" style="font-size:12px;color:var(--muted);">Sincronização ativa</span>
          <button id="btn-salvar-nota" class="btn-primary" type="button">Salvar Nota</button>
        </div>
      </div>
    `;

    $("#btn-voltar").addEventListener("click", () => {
      state.sermaoAtualId = null;
      render();
    });
    $("#cover-launch-cinema").addEventListener("click", () => abrirCinema(s.id, state.diaAtualIdx, 0));
    $("#act-cinema").addEventListener("click", () => abrirCinema(s.id, state.diaAtualIdx, 0));
    $("#act-pulpito").addEventListener("click", () => abrirModoPulpito(s, state.diaAtualIdx));
    $("#act-copiar").addEventListener("click", () => copiarBlocoNotas(s, state.diaAtualIdx));
    $("#act-pdf").addEventListener("click", () => exportarPdfPulpito(s, state.diaAtualIdx));
    $("#act-kit").addEventListener("click", () => abrirKitDivulgacao(s, state.diaAtualIdx));
    $("#act-offline").addEventListener("click", () => salvarOffline(s));

    contentEl.querySelectorAll("[data-select-dia]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.diaAtualIdx = parseInt(btn.dataset.selectDia, 10);
        render();
      })
    );
    contentEl.querySelectorAll("[data-jump-slide]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.jumpSlide, 10);
        abrirCinema(s.id, state.diaAtualIdx, idx);
      })
    );
    $("#btn-salvar-nota").addEventListener("click", async () => {
      const texto = $("#textarea-notas").value;
      const key = notaKey(s.id, state.diaAtualIdx);
      state.notasLocais[key] = texto;
      localStorage.setItem("pulpito_notas_locais", JSON.stringify(state.notasLocais));
      $("#nota-status").textContent = "Salvando...";
      try {
        await fetch(apiUrl(`/api/notas/${encodeURIComponent(s.id)}`), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dia_idx: state.diaAtualIdx, texto }),
        });
        $("#nota-status").textContent = "Salvo e sincronizado ✓";
        toast("Nota pessoal salva e sincronizada!");
      } catch {
        $("#nota-status").textContent = "Salvo offline neste aparelho ✓";
        toast("Nota salva localmente (modo offline).");
      }
    });
  }

  function renderCrencas() {
    const eixos = state.catalogo.eixos || [];
    const crencas = state.catalogo.crencas || [];
    const deptos = state.catalogo.departamentos || [];
    const q = state.crencaBusca.trim().toLowerCase();

    contentEl.innerHTML = `
      <div class="search-box">
        <span>📖</span>
        <input id="busca-crenca" type="search" value="${esc(state.crencaBusca)}" placeholder="Filtrar nas 28 Crenças Fundamentais..." />
      </div>

      <div class="section-card">
        <h3>Base Oficial — Nisto Cremos &amp; Manual da Igreja</h3>
        <p style="font-size:13px;color:var(--text-2);">Toque em qualquer uma das 28 Crenças Fundamentais agrupadas nos 6 eixos oficiais para consultar o resumo doutrinário e filtrar sermões ligados a ela.</p>
      </div>

      ${eixos
        .map((eixo) => {
          const itens = crencas.filter(
            (c) =>
              c.eixo === eixo.id &&
              (!q ||
                c.titulo.toLowerCase().includes(q) ||
                c.resumo.toLowerCase().includes(q) ||
                String(c.numero) === q)
          );
          if (!itens.length) return "";
          return `
            <div class="axis-block">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:15px;color:${eixo.cor};">${esc(eixo.titulo)}</strong>
                <span class="badge">${esc(eixo.faixa)}</span>
              </div>
              ${itens
                .map((c) => {
                  const temSermao = (state.catalogo.sermoes || []).some((s) => s.crenca_num === c.numero);
                  const aberto = state.crencaSelecionada === c.numero;
                  return `
                    <div class="belief-item" data-crenca-num="${c.numero}">
                      <div class="belief-head">
                        <div style="display:flex;align-items:center;gap:10px;">
                          <span class="belief-num">${c.numero}</span>
                          <div>
                            <strong style="font-size:14px;">${esc(c.titulo)}</strong>
                            <div style="font-size:11px;color:var(--muted);">${esc(c.texto)}</div>
                          </div>
                        </div>
                        <span style="font-size:11px;color:${temSermao ? "var(--green)" : "var(--muted)"};">${temSermao ? "Com sermão ✓" : aberto ? "▲" : "▼"}</span>
                      </div>
                      ${
                        aberto
                          ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">
                              <p style="margin:0 0 10px;font-size:13px;color:var(--text-2);line-height:1.55;">${esc(c.resumo)}</p>
                              ${
                                temSermao
                                  ? `<button class="btn-primary" style="width:100%;" data-filtrar-crenca="${c.numero}" type="button">Ver Sermão da Crença ${c.numero}</button>`
                                  : `<span style="font-size:12px;color:var(--accent-ink);">Disponível no acervo trimestral Pro • Pronto para novo esboço</span>`
                              }
                            </div>`
                          : ""
                      }
                    </div>`;
                })
                .join("")}
            </div>`;
        })
        .join("")}

      <div class="axis-block">
        <strong style="font-size:15px;color:var(--accent-ink);">8 Departamentos da Igreja</strong>
        ${deptos
          .map(
            (d) => `
            <button class="belief-item" style="text-align:left;color:var(--text);" data-filtrar-depto="${d.id}" type="button">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:14px;">${esc(d.nome)}</strong>
                <span class="badge">${esc(d.sigla)}</span>
              </div>
              <div style="font-size:12px;color:var(--muted);margin-top:4px;">${esc(d.foco)}</div>
            </button>`
          )
          .join("")}
      </div>
    `;

    $("#busca-crenca").addEventListener("input", (e) => {
      state.crencaBusca = e.target.value;
      renderCrencas();
      const inp = $("#busca-crenca");
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
    contentEl.querySelectorAll("[data-crenca-num]").forEach((el) =>
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-filtrar-crenca]")) return;
        const num = parseInt(el.dataset.crencaNum, 10);
        state.crencaSelecionada = state.crencaSelecionada === num ? null : num;
        renderCrencas();
      })
    );
    contentEl.querySelectorAll("[data-filtrar-crenca]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.filtros.crenca = btn.dataset.filtrarCrenca;
        state.tab = "descobrir";
        render();
      })
    );
    contentEl.querySelectorAll("[data-filtrar-depto]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.filtros.departamento = btn.dataset.filtrarDepto;
        state.tab = "descobrir";
        render();
      })
    );
  }

  function renderAbaPulpito() {
    const sermoes = state.catalogo.sermoes || [];
    const salvos = sermoes.filter((s) => state.offlineIds.has(s.id));
    const telaoUrl = state.sessaoCodigo
      ? `${ORIGEM}${BASE}/telao?sala=${encodeURIComponent(state.sessaoCodigo)}`
      : `${ORIGEM}${BASE}/telao`;

    contentEl.innerHTML = `
      <div class="section-card">
        <h3>Central do Pregador — Modo Púlpito &amp; Telão</h3>
        <p style="font-size:13px;color:var(--text-2);">Use a tela preta OLED com cronômetro regressivo e controle os slides da projeção da igreja em tempo real direto do celular.</p>
        <div class="action-grid" style="margin-top:10px;">
          <button id="quick-pulpito" class="btn-primary" type="button">🎙 Abrir Teleprompter</button>
          <a class="btn-secondary" href="${esc(telaoUrl)}" target="_blank" rel="noopener">📺 Abrir Tela do Telão</a>
        </div>
        ${
          state.sessaoCodigo
            ? `<p style="margin-top:10px;font-size:12px;color:var(--green);">Sala ativa do Telão: <strong>${esc(state.sessaoCodigo)}</strong></p>`
            : ""
        }
      </div>

      <div class="section-card">
        <h3>Pacotes Salvos Offline (${salvos.length})</h3>
        ${
          salvos.length === 0
            ? `<p style="font-size:13px;color:var(--muted);">Nenhum pacote salvo ainda. Abra qualquer sermão e toque em <strong>Salvar Pacote Offline</strong> para pregar em igrejas sem sinal de internet.</p>`
            : salvos
                .map(
                  (s) => `
                  <div class="belief-item" style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
                    <div>
                      <strong>${esc(s.titulo)}</strong>
                      <div style="font-size:12px;color:var(--muted);">${esc(s.dia_label)} • ${s.dias.length} dia(s)</div>
                    </div>
                    <button class="btn-primary" data-open-sermao="${s.id}" type="button">Abrir</button>
                  </div>`
                )
                .join("")
        }
      </div>

      <div class="section-card">
        <h3>Acesso Rápido aos Sermões</h3>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${sermoes
            .slice(0, 4)
            .map(
              (s) => `
              <button class="belief-item" style="text-align:left;color:var(--text);display:flex;justify-content:space-between;align-items:center;" data-open-sermao="${s.id}" type="button">
                <div>
                  <strong>${esc(s.titulo)}</strong>
                  <div style="font-size:12px;color:var(--muted);">${esc(s.dia_label)} • ${esc(s.formato)}</div>
                </div>
                <span style="color:var(--accent-ink);font-weight:700;">Abrir →</span>
              </button>`
            )
            .join("")}
        </div>
      </div>
    `;

    $("#quick-pulpito").addEventListener("click", () => {
      if (sermoes[0]) abrirModoPulpito(sermoes[0], 0);
    });
    bindCardEvents();
  }

  function renderLoja() {
    const planoAtual = state.catalogo.usuario?.plano || "gratuito";
    const packsAtivos = state.catalogo.usuario?.packs_ativos || [];
    const planos = state.catalogo.planos || [];
    const packs = state.catalogo.packs || [];

    contentEl.innerHTML = `
      <div class="section-card">
        <h3>Planos de Assinatura</h3>
        <p style="font-size:13px;color:var(--text-2);">Alterne abaixo para testar a experiência do Plano Base (Gratuito) ou da Assinatura Pro completa.</p>
      </div>

      ${planos
        .map(
          (p) => `
          <div class="pack-card ${p.destaque ? "highlight" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:16px;">${esc(p.nome)}</strong>
              <span class="badge ${p.id === planoAtual ? "badge-free" : "badge-pro"}">${p.id === planoAtual ? "Ativo agora" : p.destaque ? "Recomendado" : "Gratuito"}</span>
            </div>
            <div>
              <span style="font-size:26px;font-weight:800;color:var(--accent-ink);">${esc(p.preco)}</span>
              <span style="font-size:12px;color:var(--muted);"> ${esc(p.periodo)}</span>
            </div>
            <ul class="check-list">
              ${p.recursos.map((r) => `<li>${esc(r)}</li>`).join("")}
            </ul>
            <button class="${p.id === planoAtual ? "btn-secondary" : "btn-primary"}" data-set-plano="${p.id}" type="button">
              ${p.id === planoAtual ? "Plano selecionado ✓" : `Ativar ${esc(p.nome)} (Demo)`}
            </button>
          </div>`
        )
        .join("")}

      <div class="section-card">
        <h3>Loja de Packs Trimestrais (In-App)</h3>
        <p style="font-size:13px;color:var(--text-2);">Campanhas prontas com séries completas, artes de WhatsApp/Instagram e slides cinematográficos Studio Visual Pro.</p>
      </div>

      ${packs
        .map((pk) => {
          const ativo = packsAtivos.includes(pk.id);
          return `
            <div class="pack-card" style="border-left:4px solid ${pk.cor};">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span class="badge badge-pro">${esc(pk.badge)}</span>
                <strong style="color:var(--accent-ink);font-size:17px;">${esc(pk.preco)}</strong>
              </div>
              <h4 style="margin:0;font-size:17px;">${esc(pk.titulo)}</h4>
              <p style="margin:0;font-size:13px;color:var(--muted);">${esc(pk.subtitulo)}</p>
              <ul class="check-list">
                ${pk.itens.map((i) => `<li>${esc(i)}</li>`).join("")}
              </ul>
              <div style="display:flex;gap:8px;">
                <button class="${ativo ? "btn-secondary" : "btn-primary"}" style="flex:1;" data-ativar-pack="${pk.id}" type="button">
                  ${ativo ? "Pack Liberado ✓" : "Desbloquear Pack (Demo)"}
                </button>
                ${
                  pk.sermao_ids?.[0]
                    ? `<button class="btn-secondary" data-open-sermao="${pk.sermao_ids[0]}" type="button">Ver Série</button>`
                    : ""
                }
              </div>
            </div>`;
        })
        .join("")}
    `;

    contentEl.querySelectorAll("[data-set-plano]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const plano = btn.dataset.setPlano;
        try {
          await fetch(apiUrl("/api/plano"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ plano }),
          });
        } catch {}
        state.catalogo.usuario.plano = plano;
        atualizarBadgePlano();
        toast(plano === "pro" ? "Assinatura Pro ativada para teste!" : "Modo Base Gratuito ativo.");
        renderLoja();
      })
    );

    contentEl.querySelectorAll("[data-ativar-pack]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const packId = btn.dataset.ativarPack;
        try {
          const res = await fetch(apiUrl(`/api/packs/${encodeURIComponent(packId)}/ativar`), { method: "POST" });
          const data = await res.json();
          state.catalogo.usuario.packs_ativos = data.packs_ativos || [];
        } catch {
          if (!state.catalogo.usuario.packs_ativos.includes(packId)) {
            state.catalogo.usuario.packs_ativos.push(packId);
          }
        }
        toast("Pack trimestral desbloqueado na biblioteca!");
        renderLoja();
      })
    );
    bindCardEvents();
  }

  /* ====== Ações de Estudo e Púlpito ====== */

  function montarTextoLimpo(s, diaIdx) {
    const dia = s.dias[diaIdx] || s.dias[0];
    const nota = state.notasLocais[notaKey(s.id, diaIdx)] || "";
    const limpar = (t) => String(t || "").replace(/\[SLIDE\s+\d+\]\s*/g, "").trim();
    const linhas = [
      `${dia.titulo.toUpperCase()}`,
      `Série / Dia: ${dia.dia_label}`,
      `Texto Base: ${dia.texto_base}`,
      `Objetivo: ${dia.objetivo}`,
      "",
      "INTRODUÇÃO",
      limpar(dia.introducao),
      "",
      "DESENVOLVIMENTO",
      ...dia.topicos.flatMap((t) => [t.titulo, limpar(t.conteudo), ""]),
      "ILUSTRAÇÃO",
      limpar(dia.ilustracao),
      "",
      "CONCLUSÃO",
      limpar(dia.conclusao),
      "",
      "APELO",
      limpar(dia.apelo),
    ];
    if (nota.trim()) {
      linhas.push("", "MINHAS NOTAS PESSOAIS", nota.trim());
    }
    return linhas.join("\n");
  }

  async function copiarBlocoNotas(s, diaIdx) {
    const texto = montarTextoLimpo(s, diaIdx);
    try {
      await navigator.clipboard.writeText(texto);
      toast("Copiado limpo para o Bloco de Notas!");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = texto;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast("Copiado para a área de transferência!");
    }
  }

  function exportarPdfPulpito(s, diaIdx) {
    const dia = s.dias[diaIdx] || s.dias[0];
    const nota = state.notasLocais[notaKey(s.id, diaIdx)] || "";
    const sheet = $("#print-sheet");
    sheet.innerHTML = `
      <h1>${esc(dia.titulo)}</h1>
      <div class="meta">
        <strong>${esc(dia.dia_label)}</strong> • Texto Base: ${esc(dia.texto_base)} • ${esc(s.formato)} (${s.duracao_min} min)
      </div>
      <p><strong>Objetivo:</strong> ${esc(dia.objetivo)}</p>
      <h2>Introdução</h2>
      <p>${esc(dia.introducao)}</p>
      <h2>Tópicos Desenvolvidos</h2>
      ${dia.topicos.map((t) => `<p><strong>${esc(t.titulo)}</strong><br/>${esc(t.conteudo)}</p>`).join("")}
      <h2>Ilustração</h2>
      <p>${esc(dia.ilustracao)}</p>
      <h2>Conclusão e Apelo</h2>
      <p>${esc(dia.conclusao)}</p>
      <p><strong>Apelo:</strong> ${esc(dia.apelo)}</p>
      ${nota.trim() ? `<h2>Notas Pessoais do Pregador</h2><p>${esc(nota).replace(/\n/g, "<br/>")}</p>` : ""}
    `;
    window.print();
  }

  async function salvarOffline(s) {
    state.offlineIds.add(s.id);
    localStorage.setItem("pulpito_offline_ids", JSON.stringify([...state.offlineIds]));
    localStorage.setItem(`pulpito_sermao_${s.id}`, JSON.stringify(s));
    if ("caches" in window) {
      try {
        const cache = await caches.open("pulpito-iasd-v1");
        await cache.addAll([
          `${BASE}/`,
          `${BASE}/estilo.css?v=20261125b`,
          `${BASE}/cenas.js?v=20261125b`,
          `${BASE}/app.js?v=20261125b`,
          apiUrl("/api/catalogo"),
          apiUrl(`/api/sermoes/${encodeURIComponent(s.id)}`),
        ]);
      } catch {}
    }
    toast("Pacote salvo para uso 100% offline!");
    render();
  }

  /* ====== Sincronização ao Vivo com Telão ====== */

  async function sincronizarTelao(sermaoId, diaIdx, slideIdx, criarSeNaoExistir = false) {
    if (!state.sessaoCodigo && !criarSeNaoExistir) return null;
    try {
      const res = await fetch(apiUrl("/api/sessao"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: state.sessaoCodigo,
          sermao_id: sermaoId,
          dia_idx: diaIdx,
          slide_idx: slideIdx,
        }),
      });
      const data = await res.json();
      state.sessaoCodigo = data.codigo;
      atualizarStatusTelaoPulpito();
      return data;
    } catch {
      return null;
    }
  }

  function atualizarStatusTelaoPulpito() {
    const el = $("#pulpit-room-info");
    if (!el) return;
    if (state.sessaoCodigo) {
      el.innerHTML = `Telão ao vivo: <strong style="color:#6ee7b7;">${esc(state.sessaoCodigo)}</strong>`;
    } else {
      el.textContent = "Telão desconectado";
    }
  }

  /* ====== Apresentação Cinematográfica 16:9 ====== */

  function abrirCinema(sermaoId, diaIdx, slideIdx) {
    state.cinema = { aberto: true, sermaoId, diaIdx, slideIdx };
    const ov = $("#overlay-cinema");
    ov.classList.add("open");
    ov.setAttribute("aria-hidden", "false");
    renderSlideCinema();
  }

  function renderSlideCinema() {
    const s = getSermao(state.cinema.sermaoId);
    if (!s) return;
    const dia = s.dias[state.cinema.diaIdx] || s.dias[0];
    const slides = dia.slides || [];
    const idx = Math.max(0, Math.min(state.cinema.slideIdx, slides.length - 1));
    state.cinema.slideIdx = idx;
    const sl = slides[idx];

    const bgEl = $("#cinema-bg");
    const contentBox = $("#cinema-content");
    contentBox.style.opacity = "0";
    setTimeout(() => {
      bgEl.src = window.StudioVisualPro.svgDataUrl(sl.cena || s.cena);
      $("#cinema-eyebrow").textContent = sl.eyebrow || "";
      $("#cinema-title").textContent = sl.titulo || "";
      $("#cinema-sub").textContent = sl.subtitulo || "";
      $("#cinema-counter").textContent = `${idx + 1} / ${slides.length}`;
      contentBox.style.opacity = "1";
    }, 140);

    sincronizarTelao(s.id, state.cinema.diaIdx, idx, false);
  }

  function fecharCinema() {
    state.cinema.aberto = false;
    const ov = $("#overlay-cinema");
    ov.classList.remove("open");
    ov.setAttribute("aria-hidden", "true");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  /* ====== Modo Púlpito OLED (Teleprompter & Cronômetro) ====== */

  function abrirModoPulpito(s, diaIdx) {
    const dia = s.dias[diaIdx] || s.dias[0];
    state.sermaoAtualId = s.id;
    state.diaAtualIdx = diaIdx;
    state.pulpito.aberto = true;
    state.pulpito.slideIdx = 0;
    state.pulpito.segundosRestantes = (s.duracao_min || 35) * 60;
    state.pulpito.rodando = false;
    clearInterval(state.pulpito.timerHandle);
    clearInterval(state.pulpito.scrollHandle);
    state.pulpito.autoScroll = false;

    const nota = state.notasLocais[notaKey(s.id, diaIdx)] || "";
    const body = $("#pulpit-body");
    body.style.fontSize = `${state.pulpito.fontSize}px`;
    body.innerHTML = `
      <div style="color:#fbbf24;font-size:14px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;">${esc(dia.dia_label)} • ${esc(dia.texto_base)}</div>
      <h2 style="margin:8px 0 18px;font-family:Georgia,serif;color:#fff;">${esc(dia.titulo)}</h2>
      <p>${formatarMarcadoresSlide(dia.introducao)}</p>
      ${dia.topicos
        .map(
          (t) => `<h3 style="color:#fde68a;margin-top:26px;">${esc(t.titulo)}</h3><p>${formatarMarcadoresSlide(t.conteudo)}</p>`
        )
        .join("")}
      <h3 style="color:#38bdf8;margin-top:26px;">Ilustração</h3>
      <p>${esc(dia.ilustracao)}</p>
      <h3 style="color:#34d399;margin-top:26px;">Conclusão &amp; Apelo</h3>
      <p>${esc(dia.conclusao)}</p>
      <p>${formatarMarcadoresSlide(dia.apelo)}</p>
      ${nota.trim() ? `<h3 style="color:#fb7185;margin-top:26px;">Minhas Notas</h3><p>${esc(nota).replace(/\n/g, "<br/>")}</p>` : ""}
    `;
    body.querySelectorAll("[data-jump-slide]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.pulpito.slideIdx = parseInt(btn.dataset.jumpSlide, 10);
        atualizarSlidePulpito();
      })
    );

    atualizarCronometroUI();
    atualizarSlidePulpito();
    atualizarStatusTelaoPulpito();
    const ov = $("#overlay-pulpito");
    ov.classList.add("open");
    ov.setAttribute("aria-hidden", "false");
  }

  function atualizarCronometroUI() {
    const seg = Math.max(0, state.pulpito.segundosRestantes);
    const mm = String(Math.floor(seg / 60)).padStart(2, "0");
    const ss = String(seg % 60).padStart(2, "0");
    const el = $("#pulpit-timer");
    el.textContent = `${mm}:${ss}`;
    el.classList.toggle("warn", seg <= 300);
    $("#pulpit-timer-toggle").textContent = state.pulpito.rodando ? "⏸" : "▶";
  }

  function atualizarSlidePulpito() {
    const s = getSermao(state.sermaoAtualId);
    if (!s) return;
    const dia = s.dias[state.diaAtualIdx] || s.dias[0];
    const total = dia.slides.length;
    state.pulpito.slideIdx = Math.max(0, Math.min(state.pulpito.slideIdx, total - 1));
    $("#pulpit-slide-label").textContent = `SLIDE ${String(state.pulpito.slideIdx + 1).padStart(2, "0")}/${String(total).padStart(2, "0")}`;
    sincronizarTelao(s.id, state.diaAtualIdx, state.pulpito.slideIdx, false);
  }

  function fecharModoPulpito() {
    state.pulpito.aberto = false;
    clearInterval(state.pulpito.timerHandle);
    clearInterval(state.pulpito.scrollHandle);
    const ov = $("#overlay-pulpito");
    ov.classList.remove("open");
    ov.setAttribute("aria-hidden", "true");
  }

  /* ====== Kit de Divulgação Automático ====== */

  function abrirKitDivulgacao(s, diaIdx) {
    const dia = s.dias[diaIdx] || s.dias[0];
    $("#kit-titulo").value = s.dias.length > 1 ? s.titulo : dia.titulo;
    $("#kit-subtitulo").value = dia.texto_base;
    $("#kit-data").value =
      s.dia === "quarta"
        ? "Quarta-feira • 19h30"
        : s.dia === "domingo"
        ? "Domingo • 19h30"
        : "Sábado • 09h00";
    $("#kit-igreja").value = "Igreja Adventista do Sétimo Dia";
    $("#kit-pregador").value = "";
    state._kitCena = dia.slides?.[0]?.cena || s.cena;
    state._kitEyebrow = `${s.dia_label} • ${s.duracao_tipo}`;

    const ov = $("#overlay-kit");
    ov.classList.add("open");
    ov.setAttribute("aria-hidden", "false");
    desenharKit();
  }

  function desenharKit() {
    window.StudioVisualPro.renderKitCanvas($("#kit-canvas"), {
      formato: state.kitFormato,
      cena: state._kitCena || "sabbath_gold",
      eyebrow: state._kitEyebrow || "CONVITE ESPECIAL • IASD",
      titulo: $("#kit-titulo").value,
      subtitulo: $("#kit-subtitulo").value,
      dataHora: $("#kit-data").value,
      igreja: $("#kit-igreja").value,
      pregador: $("#kit-pregador").value,
    });
  }

  /* ====== Listeners Globais ====== */

  document.querySelectorAll(".nav-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.tab = btn.dataset.tab;
      state.sermaoAtualId = null;
      render();
    })
  );

  $("#btn-top-store").addEventListener("click", () => {
    state.tab = "loja";
    state.sermaoAtualId = null;
    render();
  });

  // Cinema controls
  $("#cinema-prev").addEventListener("click", () => {
    state.cinema.slideIdx -= 1;
    renderSlideCinema();
  });
  $("#cinema-next").addEventListener("click", () => {
    state.cinema.slideIdx += 1;
    renderSlideCinema();
  });
  $("#cinema-close").addEventListener("click", fecharCinema);
  $("#cinema-full").addEventListener("click", () => {
    const el = $("#overlay-cinema");
    if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  $("#cinema-sync-btn").addEventListener("click", async () => {
    const data = await sincronizarTelao(
      state.cinema.sermaoId,
      state.cinema.diaIdx,
      state.cinema.slideIdx,
      true
    );
    if (data?.codigo) {
      const link = `${ORIGEM}${BASE}/telao?sala=${encodeURIComponent(data.codigo)}`;
      try {
        await navigator.clipboard.writeText(link);
      } catch {}
      toast(`Sala ${data.codigo} ativa! Link do Telão copiado.`);
    }
  });

  // Pulpit OLED controls
  $("#pulpit-close").addEventListener("click", fecharModoPulpito);
  $("#pulpit-font-inc").addEventListener("click", () => {
    state.pulpito.fontSize = Math.min(38, state.pulpito.fontSize + 2);
    $("#pulpit-body").style.fontSize = `${state.pulpito.fontSize}px`;
  });
  $("#pulpit-font-dec").addEventListener("click", () => {
    state.pulpito.fontSize = Math.max(15, state.pulpito.fontSize - 2);
    $("#pulpit-body").style.fontSize = `${state.pulpito.fontSize}px`;
  });
  $("#pulpit-timer-toggle").addEventListener("click", () => {
    state.pulpito.rodando = !state.pulpito.rodando;
    clearInterval(state.pulpito.timerHandle);
    if (state.pulpito.rodando) {
      state.pulpito.timerHandle = setInterval(() => {
        state.pulpito.segundosRestantes = Math.max(0, state.pulpito.segundosRestantes - 1);
        atualizarCronometroUI();
      }, 1000);
    }
    atualizarCronometroUI();
  });
  $("#pulpit-timer-reset").addEventListener("click", () => {
    const s = getSermao(state.sermaoAtualId);
    state.pulpito.segundosRestantes = (s?.duracao_min || 35) * 60;
    atualizarCronometroUI();
  });
  $("#pulpit-scroll-btn").addEventListener("click", () => {
    state.pulpito.autoScroll = !state.pulpito.autoScroll;
    clearInterval(state.pulpito.scrollHandle);
    $("#pulpit-scroll-btn").textContent = state.pulpito.autoScroll ? "⏸ Auto" : "⬇ Auto";
    if (state.pulpito.autoScroll) {
      state.pulpito.scrollHandle = setInterval(() => {
        $("#pulpit-body").scrollBy({ top: 1.4 });
      }, 50);
    }
  });
  $("#pulpit-slide-prev").addEventListener("click", () => {
    state.pulpito.slideIdx -= 1;
    atualizarSlidePulpito();
  });
  $("#pulpit-slide-next").addEventListener("click", () => {
    state.pulpito.slideIdx += 1;
    atualizarSlidePulpito();
  });
  $("#pulpit-open-telao").addEventListener("click", async () => {
    const data = await sincronizarTelao(
      state.sermaoAtualId,
      state.diaAtualIdx,
      state.pulpito.slideIdx,
      true
    );
    if (data?.codigo) {
      const link = `${ORIGEM}${BASE}/telao?sala=${encodeURIComponent(data.codigo)}`;
      try {
        await navigator.clipboard.writeText(link);
      } catch {}
      toast(`Sala ${data.codigo} criada! Link do Telão copiado.`);
    }
  });

  // Kit Divulgação controls
  $("#kit-close").addEventListener("click", () => {
    $("#overlay-kit").classList.remove("open");
    $("#overlay-kit").setAttribute("aria-hidden", "true");
  });
  $("#kit-fmt-story").addEventListener("click", () => {
    state.kitFormato = "story";
    $("#kit-fmt-story").classList.add("active");
    $("#kit-fmt-feed").classList.remove("active");
    desenharKit();
  });
  $("#kit-fmt-feed").addEventListener("click", () => {
    state.kitFormato = "feed";
    $("#kit-fmt-feed").classList.add("active");
    $("#kit-fmt-story").classList.remove("active");
    desenharKit();
  });
  ["#kit-titulo", "#kit-subtitulo", "#kit-data", "#kit-igreja", "#kit-pregador"].forEach((id) =>
    $(id).addEventListener("input", desenharKit)
  );
  $("#kit-download").addEventListener("click", () => {
    const url = $("#kit-canvas").toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `pulpito-iasd-kit-${state.kitFormato}.png`;
    a.click();
    toast("Arte PNG baixada pronta para WhatsApp e Instagram!");
  });

  // Keyboard shortcuts for cinema mode
  window.addEventListener("keydown", (e) => {
    if (!state.cinema.aberto) return;
    if (e.key === "ArrowRight" || e.key === " ") {
      e.preventDefault();
      state.cinema.slideIdx += 1;
      renderSlideCinema();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      state.cinema.slideIdx -= 1;
      renderSlideCinema();
    } else if (e.key === "Escape") {
      fecharCinema();
    }
  });

  // Register Service Worker for Offline PWA
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register(`${BASE}/sw.js`).catch(() => {});
  }

  carregarCatalogo();
})();
