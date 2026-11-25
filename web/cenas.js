/* Motor Studio Visual Pro — Cenas Cinematográficas 16:9 Offline + Gerador de Kit de Divulgação PNG */

window.StudioVisualPro = (function () {
  const CENAS = {
    sabbath_gold: {
      nome: "Luz do Sábado",
      bg: ["#070b14", "#1b1409", "#0c1220"],
      glow1: "rgba(245, 158, 11, 0.42)",
      glow2: "rgba(251, 191, 36, 0.22)",
      accent: "#f59e0b",
      rayColor: "rgba(254, 243, 199, 0.14)",
      motif: "horizon",
    },
    creation_dawn: {
      nome: "Alvorada da Criação",
      bg: ["#04101d", "#0b2740", "#07131f"],
      glow1: "rgba(56, 189, 248, 0.36)",
      glow2: "rgba(245, 158, 11, 0.24)",
      accent: "#38bdf8",
      rayColor: "rgba(224, 242, 254, 0.13)",
      motif: "mountains",
    },
    grace_cross: {
      nome: "Luz do Calvário",
      bg: ["#12070d", "#29101c", "#0e0810"],
      glow1: "rgba(244, 63, 94, 0.34)",
      glow2: "rgba(245, 158, 11, 0.28)",
      accent: "#fb7185",
      rayColor: "rgba(255, 228, 230, 0.14)",
      motif: "cross",
    },
    prayer_ember: {
      nome: "Chama de Oração",
      bg: ["#110b07", "#2b190d", "#0c0a09"],
      glow1: "rgba(245, 158, 11, 0.40)",
      glow2: "rgba(234, 88, 12, 0.26)",
      accent: "#fbbf24",
      rayColor: "rgba(254, 243, 199, 0.13)",
      motif: "embers",
    },
    second_coming: {
      nome: "Glória nas Nuvens",
      bg: ["#070b1d", "#1b275c", "#090e21"],
      glow1: "rgba(251, 191, 36, 0.46)",
      glow2: "rgba(96, 165, 250, 0.28)",
      accent: "#fbbf24",
      rayColor: "rgba(254, 249, 195, 0.18)",
      motif: "beams",
    },
    new_earth: {
      nome: "Nova Terra",
      bg: ["#051513", "#0e312c", "#071316"],
      glow1: "rgba(52, 211, 153, 0.36)",
      glow2: "rgba(251, 191, 36, 0.22)",
      accent: "#34d399",
      rayColor: "rgba(209, 250, 229, 0.14)",
      motif: "mountains",
    },
    sanctuary_rays: {
      nome: "Santuário Celestial",
      bg: ["#0d091c", "#211842", "#0b0a18"],
      glow1: "rgba(192, 132, 252, 0.35)",
      glow2: "rgba(251, 191, 36, 0.26)",
      accent: "#c084fc",
      rayColor: "rgba(243, 232, 255, 0.16)",
      motif: "beams",
    },
    family_hearth: {
      nome: "Altar do Lar",
      bg: ["#140c08", "#2d1a11", "#0f0b0a"],
      glow1: "rgba(251, 146, 60, 0.38)",
      glow2: "rgba(251, 191, 36, 0.24)",
      accent: "#fb923c",
      rayColor: "rgba(255, 237, 213, 0.14)",
      motif: "horizon",
    },
    stewardship_gold: {
      nome: "Ouro da Fidelidade",
      bg: ["#08130e", "#142c21", "#09100e"],
      glow1: "rgba(245, 158, 11, 0.36)",
      glow2: "rgba(52, 211, 153, 0.25)",
      accent: "#fbbf24",
      rayColor: "rgba(254, 243, 199, 0.14)",
      motif: "horizon",
    },
    youth_summit: {
      nome: "Cume da Juventude",
      bg: ["#060e1f", "#102752", "#08101e"],
      glow1: "rgba(56, 189, 248, 0.42)",
      glow2: "rgba(245, 158, 11, 0.22)",
      accent: "#38bdf8",
      rayColor: "rgba(224, 242, 254, 0.15)",
      motif: "mountains",
    },
    health_nature: {
      nome: "Templo Vivo",
      bg: ["#05140e", "#0f2e22", "#07120f"],
      glow1: "rgba(52, 211, 153, 0.38)",
      glow2: "rgba(163, 230, 53, 0.20)",
      accent: "#34d399",
      rayColor: "rgba(209, 250, 229, 0.14)",
      motif: "horizon",
    },
    prophecy_horizon: {
      nome: "Horizonte Profético",
      bg: ["#0b0d1c", "#1d2247", "#0a0c17"],
      glow1: "rgba(245, 158, 11, 0.38)",
      glow2: "rgba(129, 140, 248, 0.26)",
      accent: "#f59e0b",
      rayColor: "rgba(254, 243, 199, 0.15)",
      motif: "beams",
    },
    scripture_light: {
      nome: "Luz da Palavra",
      bg: ["#110e08", "#272013", "#0b0b0d"],
      glow1: "rgba(251, 191, 36, 0.40)",
      glow2: "rgba(245, 158, 11, 0.22)",
      accent: "#fbbf24",
      rayColor: "rgba(254, 243, 199, 0.16)",
      motif: "embers",
    },
  };

  function getCena(id) {
    return CENAS[id] || CENAS.sabbath_gold;
  }

  function svgDataUrl(cenaId) {
    const c = getCena(cenaId);
    let motifSvg = "";
    if (c.motif === "cross") {
      motifSvg = `
        <g opacity="0.24">
          <rect x="786" y="130" width="28" height="470" rx="6" fill="#fef3c7"/>
          <rect x="665" y="255" width="270" height="26" rx="6" fill="#fef3c7"/>
        </g>
        <path d="M0 780 Q400 660 800 710 T1600 740 L1600 900 L0 900 Z" fill="rgba(0,0,0,0.45)"/>`;
    } else if (c.motif === "mountains") {
      motifSvg = `
        <path d="M0 760 L280 540 L520 680 L840 460 L1180 690 L1410 560 L1600 700 L1600 900 L0 900 Z" fill="rgba(2,6,23,0.46)"/>
        <path d="M0 820 L380 650 L720 770 L1080 600 L1600 790 L1600 900 L0 900 Z" fill="rgba(2,6,23,0.68)"/>`;
    } else if (c.motif === "beams") {
      motifSvg = `
        <polygon points="800,-40 360,900 580,900" fill="${c.rayColor}"/>
        <polygon points="800,-40 700,900 940,900" fill="${c.rayColor}"/>
        <polygon points="800,-40 1040,900 1280,900" fill="${c.rayColor}"/>`;
    } else if (c.motif === "embers") {
      motifSvg = `
        <circle cx="320" cy="640" r="4" fill="#fde68a" opacity="0.7"/>
        <circle cx="510" cy="520" r="3" fill="#fbbf24" opacity="0.6"/>
        <circle cx="880" cy="480" r="5" fill="#fef3c7" opacity="0.5"/>
        <circle cx="1160" cy="610" r="3.5" fill="#f59e0b" opacity="0.7"/>
        <circle cx="1310" cy="430" r="2.5" fill="#fde68a" opacity="0.55"/>
        <circle cx="670" cy="310" r="2.5" fill="#fde68a" opacity="0.5"/>`;
    } else {
      motifSvg = `
        <ellipse cx="800" cy="760" rx="900" ry="180" fill="rgba(2,6,23,0.52)"/>
        <rect x="0" y="695" width="1600" height="2" fill="${c.accent}" opacity="0.22"/>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c.bg[0]}"/>
          <stop offset="52%" stop-color="${c.bg[1]}"/>
          <stop offset="100%" stop-color="${c.bg[2]}"/>
        </linearGradient>
        <radialGradient id="g1" cx="72%" cy="28%" r="55%">
          <stop offset="0%" stop-color="${c.glow1}"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
        <radialGradient id="g2" cx="22%" cy="76%" r="50%">
          <stop offset="0%" stop-color="${c.glow2}"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#bg)"/>
      <rect width="1600" height="900" fill="url(#g1)"/>
      <rect width="1600" height="900" fill="url(#g2)"/>
      ${motifSvg}
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function renderKitCanvas(canvas, opts) {
    const isStory = opts.formato === "story";
    const W = 1080;
    const H = isStory ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const c = getCena(opts.cena);

    // Fundo gradiente editorial
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, c.bg[0]);
    grad.addColorStop(0.55, c.bg[1]);
    grad.addColorStop(1, c.bg[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Luz volumétrica
    const rg1 = ctx.createRadialGradient(W * 0.72, H * 0.25, 20, W * 0.72, H * 0.25, W * 0.75);
    rg1.addColorStop(0, c.glow1);
    rg1.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg1;
    ctx.fillRect(0, 0, W, H);

    const rg2 = ctx.createRadialGradient(W * 0.2, H * 0.82, 20, W * 0.2, H * 0.82, W * 0.65);
    rg2.addColorStop(0, c.glow2);
    rg2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg2;
    ctx.fillRect(0, 0, W, H);

    // Moldura editorial fina
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Selo superior
    ctx.fillStyle = c.accent;
    ctx.fillRect(96, isStory ? 180 : 112, 110, 8);

    ctx.fillStyle = c.accent;
    ctx.font = "700 30px system-ui, -apple-system, sans-serif";
    ctx.fillText((opts.eyebrow || "CONVITE ESPECIAL • IASD").toUpperCase(), 96, isStory ? 248 : 168);

    // Título com quebra de linha automática
    ctx.fillStyle = "#ffffff";
    const titleSize = isStory ? 92 : 76;
    ctx.font = `700 ${titleSize}px Georgia, serif`;
    const lines = wrapText(ctx, opts.titulo || "Sermão Especial", W - 192);
    let y = isStory ? 460 : 310;
    for (const line of lines.slice(0, 4)) {
      ctx.fillText(line, 96, y);
      y += titleSize * 1.18;
    }

    // Subtítulo
    ctx.fillStyle = "rgba(241,245,249,0.86)";
    ctx.font = "400 36px system-ui, -apple-system, sans-serif";
    const subLines = wrapText(ctx, opts.subtitulo || "", W - 192);
    y += 28;
    for (const line of subLines.slice(0, 3)) {
      ctx.fillText(line, 96, y);
      y += 48;
    }

    // Cartão de informações (Local / Data / Pregador)
    const boxY = isStory ? H - 560 : H - 340;
    const boxH = isStory ? 350 : 210;
    ctx.fillStyle = "rgba(2, 6, 23, 0.62)";
    roundRect(ctx, 96, boxY, W - 192, boxH, 28);
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = c.accent;
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    ctx.fillText("QUANDO & ONDE", 140, boxY + 62);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 40px system-ui, -apple-system, sans-serif";
    ctx.fillText(opts.dataHora || "Sábado • 09h00", 140, boxY + 124);

    ctx.fillStyle = "rgba(226,232,240,0.92)";
    ctx.font = "500 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(opts.igreja || "Igreja Adventista do Sétimo Dia", 140, boxY + 174);

    if (opts.pregador) {
      ctx.fillStyle = "rgba(253,230,138,0.95)";
      ctx.font = "600 30px system-ui, -apple-system, sans-serif";
      ctx.fillText(`Orador: ${opts.pregador}`, 140, boxY + (isStory ? 260 : 174 + 44));
    }

    // Rodapé Studio Visual Pro
    ctx.fillStyle = "rgba(148,163,184,0.85)";
    ctx.font = "600 24px system-ui, -apple-system, sans-serif";
    ctx.fillText("PÚLPITO PRO IASD  •  STUDIO VISUAL PRO", 96, H - 84);
  }

  function wrapText(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return { CENAS, getCena, svgDataUrl, renderKitCanvas };
})();
