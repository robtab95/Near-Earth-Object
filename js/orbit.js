// ── NEO WATCH — Orbit Diagram ──
// Top-down 2D solar system view with asteroid approach paths

const OrbitDiagram = (() => {
  const AU_TO_KM = 1.496e8;

  // Rough semi-major axes in AU for inner planets (visual only)
  const PLANETS = [
    { name: 'Mercury', au: 0.387, color: '#a8a8a8', r: 3 },
    { name: 'Venus',   au: 0.723, color: '#e8c87a', r: 5 },
    { name: 'Earth',   au: 1.000, color: '#4a90d9', r: 5.5 },
    { name: 'Mars',    au: 1.524, color: '#c0533a', r: 4 },
  ];

  // Scale: AU → canvas px. Max orbit shown = 1.7 AU
  const MAX_AU = 1.72;

  let canvas, ctx, W, H, cx, cy, scale;
  let animFrame = null;
  let neos = [];
  let hoveredNeo = null;
  let selectedNeo = null;
  let angle = 0; // slow rotation of the whole system
  let tooltip = null;

  function auToPx(au) {
    return au * scale;
  }

  function init(canvasEl, tooltipEl) {
    canvas = canvasEl;
    tooltip = tooltipEl;
    resize();
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseleave', onMouseLeave);
    canvas.addEventListener('click', onCanvasClick);
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    W = rect.width || 600;
    H = Math.min(W * 0.72, 460);
    canvas.width = W * window.devicePixelRatio;
    canvas.height = H * window.devicePixelRatio;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx = canvas.getContext('2d');
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    cx = W / 2;
    cy = H / 2 + 10;
    // Scale so max orbit fits with margin
    scale = (Math.min(W, H) * 0.44) / MAX_AU;
  }

  function setNeos(neoList) {
    // Convert miss_distance AU to a visual orbit radius
    // We model each NEO as a simple ellipse passing through Earth's orbit
    neos = neoList.slice(0, 30).map((neo, i) => {
      const missAu = neo.missAu || (neo.missKm / AU_TO_KM);
      // NEO orbit: semi-major somewhere between 0.8–1.6 AU, perihelion near Earth
      const sma = 0.8 + Math.random() * 0.8;
      const ecc = 0.1 + Math.random() * 0.55;
      // Spread approach angles evenly with some randomness
      const approachAngle = (i / neoList.slice(0, 30).length) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      return {
        ...neo,
        sma,
        ecc,
        approachAngle,
        approachDist: 1.0 + missAu, // where it crosses roughly Earth's orbit
        color: neo.isHazardous ? '#ff1744' : (neo.missKm < 1000000 ? '#ff6b35' : '#00d4ff'),
        dotAngle: approachAngle,
      };
    });
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);

    // Background: subtle radial fade
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.6);
    bg.addColorStop(0, 'rgba(5,15,35,1)');
    bg.addColorStop(1, 'rgba(1,2,8,1)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Grid rings (faint, every 0.25 AU)
    for (let au = 0.25; au <= MAX_AU; au += 0.25) {
      ctx.beginPath();
      ctx.arc(cx, cy, auToPx(au), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,212,255,0.05)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

    // AU labels
    ctx.font = '10px "Share Tech Mono", monospace';
    ctx.fillStyle = 'rgba(74,122,155,0.6)';
    ctx.textAlign = 'left';
    [0.5, 1.0, 1.5].forEach(au => {
      const x = cx + auToPx(au) + 3;
      ctx.fillText(au.toFixed(1) + ' AU', x, cy - 3);
    });

    // Planet orbits
    PLANETS.forEach(p => {
      ctx.beginPath();
      ctx.arc(cx, cy, auToPx(p.au), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });

    // NEO approach paths — dashed arcs suggesting hyperbolic/parabolic flyby
    neos.forEach(neo => {
      const isHovered = hoveredNeo && hoveredNeo.id === neo.id;
      const isSelected = selectedNeo && selectedNeo.id === neo.id;
      const alpha = (isHovered || isSelected) ? 0.9 : 0.35;

      // Draw approach arc as a curved path from outer edge toward Earth's orbit
      const periDist = auToPx(1.0 + neo.missAu * 0.5);
      const outerDist = auToPx(MAX_AU * 0.9);
      const a = neo.approachAngle + angle * 0.02;

      // Parametric approach path: curved arc sweeping inward
      const steps = 40;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const dist = outerDist - (outerDist - periDist) * (1 - Math.pow(1 - t, 2));
        const sweep = a - 0.6 * t + 0.15 * Math.sin(t * Math.PI);
        const x = cx + Math.cos(sweep) * dist;
        const y = cy + Math.sin(sweep) * dist;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }

      ctx.strokeStyle = neo.color + (isHovered || isSelected ? 'ff' : '88');
      ctx.lineWidth = isHovered || isSelected ? 1.5 : 0.8;
      ctx.setLineDash(isHovered || isSelected ? [] : [4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Closest-approach dot
      const dotDist = periDist + auToPx(neo.missAu * 0.3);
      const dotA = a - 0.6;
      const dx = cx + Math.cos(dotA) * dotDist;
      const dy = cy + Math.sin(dotA) * dotDist;

      ctx.beginPath();
      ctx.arc(dx, dy, isHovered || isSelected ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = neo.color;
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;

      if (isHovered || isSelected) {
        // Glow ring
        ctx.beginPath();
        ctx.arc(dx, dy, 9, 0, Math.PI * 2);
        ctx.strokeStyle = neo.color + '66';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Store screen coords for hover detection
      neo._dotX = dx;
      neo._dotY = dy;
    });

    // Planet dots (drawn on top of orbits)
    PLANETS.forEach((p, i) => {
      const pAngle = angle * (0.015 / Math.sqrt(p.au)) + (i * Math.PI * 0.5);
      const px = cx + Math.cos(pAngle) * auToPx(p.au);
      const py = cy + Math.sin(pAngle) * auToPx(p.au);

      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();

      ctx.font = '10px "Share Tech Mono", monospace';
      ctx.fillStyle = 'rgba(200,230,255,0.55)';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, px, py - p.r - 4);
    });

    // Sun at center
    const sunGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 18);
    sunGlow.addColorStop(0, '#fff7d0');
    sunGlow.addColorStop(0.4, '#ffcc44');
    sunGlow.addColorStop(1, 'rgba(255,180,0,0)');
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fillStyle = sunGlow;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#fff5b0';
    ctx.fill();

    // Legend
    drawLegend();

    angle++;
  }

  function drawLegend() {
    const items = [
      { color: '#ff1744', label: 'Hazardous' },
      { color: '#ff6b35', label: 'Close watch' },
      { color: '#00d4ff', label: 'Nominal' },
    ];
    const lx = 14, ly = H - 14 - (items.length * 18);
    ctx.font = '10px "Share Tech Mono", monospace';
    items.forEach((item, i) => {
      const y = ly + i * 18;
      ctx.beginPath();
      ctx.arc(lx + 5, y + 5, 4, 0, Math.PI * 2);
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.fillStyle = 'rgba(200,230,255,0.55)';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, lx + 14, y + 9);
    });
  }

  function loop() {
    draw();
    animFrame = requestAnimationFrame(loop);
  }

  function start() {
    if (animFrame) cancelAnimationFrame(animFrame);
    loop();
  }

  function stop() {
    if (animFrame) {
      cancelAnimationFrame(animFrame);
      animFrame = null;
    }
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let found = null;
    for (const neo of neos) {
      if (!neo._dotX) continue;
      const dx = mx - neo._dotX, dy = my - neo._dotY;
      if (Math.sqrt(dx * dx + dy * dy) < 12) { found = neo; break; }
    }
    hoveredNeo = found;
    canvas.style.cursor = found ? 'pointer' : 'default';

    if (found && tooltip) {
      tooltip.style.display = 'block';
      tooltip.style.left = (e.clientX - rect.left + 12) + 'px';
      tooltip.style.top = (e.clientY - rect.top - 36) + 'px';
      tooltip.innerHTML = `
        <span style="color:${found.color};font-weight:700;">${found.isHazardous ? '⚠ ' : ''}${found.name}</span><br>
        Miss: <span style="color:${found.color}">${fmtKmLocal(found.missKm)}</span><br>
        ${found.approachTime}
      `;
    } else if (tooltip) {
      tooltip.style.display = 'none';
    }
  }

  function onMouseLeave() {
    hoveredNeo = null;
    if (tooltip) tooltip.style.display = 'none';
    canvas.style.cursor = 'default';
  }

  function onCanvasClick(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    for (const neo of neos) {
      if (!neo._dotX) continue;
      const dx = mx - neo._dotX, dy = my - neo._dotY;
      if (Math.sqrt(dx * dx + dy * dy) < 12) {
        selectedNeo = selectedNeo && selectedNeo.id === neo.id ? null : neo;
        if (selectedNeo && typeof openModal === 'function') openModal(neo.id);
        return;
      }
    }
    selectedNeo = null;
  }

  function fmtKmLocal(km) {
    return km >= 1e6
      ? (km / 1e6).toFixed(2) + ' M km'
      : Math.round(km).toLocaleString() + ' km';
  }

  function destroy() {
    stop();
    if (canvas) {
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseleave', onMouseLeave);
      canvas.removeEventListener('click', onCanvasClick);
    }
    window.removeEventListener('resize', resize);
  }

  return { init, start, stop, setNeos, resize, destroy };
})();
