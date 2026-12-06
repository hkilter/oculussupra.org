                (function () {
                  const container = document.getElementById('abstract-figure-widget');
                  if (!container) return;

                  const canvas = container.querySelector('.afw-canvas');
                  const ctx = canvas.getContext('2d');
                  const modeBtn = container.querySelector('.afw-mode-btn');
                  const modeLabel = container.querySelector('.afw-mode-label');

                  const MODES = ['RIBBON', 'CONSTELLATION'];
                  let currentModeIndex = 0;
                  let modeBlend = 0;

                  let width = 0;
                  let height = 0;
                  let dpr = 1;
                  let baseRadius = 84;

                  // Resolved theme tokens read from Oculus Supra CSS variables
                  let palette = {
                    isDark: false,
                    terracotta: [194, 89, 52],
                    crimson: [158, 42, 43],
                    ink: [26, 24, 22],
                    muted: [120, 113, 102],
                    highlight: [248, 244, 236]
                  };

                  function parseColorToRgb(colorStr, fallback) {
                    if (!colorStr) return fallback;
                    const str = colorStr.trim();
                    if (str.startsWith('#')) {
                      let hex = str.slice(1);
                      if (hex.length === 3) {
                        hex = hex.split('').map(c => c + c).join('');
                      }
                      if (hex.length === 6) {
                        const num = parseInt(hex, 16);
                        return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
                      }
                    }
                    const rgbMatch = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
                    if (rgbMatch) {
                      return [parseInt(rgbMatch[1], 10), parseInt(rgbMatch[2], 10), parseInt(rgbMatch[3], 10)];
                    }
                    return fallback;
                  }

                  function syncThemeTokens() {
                    const styles = getComputedStyle(container);
                    const inkRgb = parseColorToRgb(styles.getPropertyValue('--os-ink-primary'), [26, 24, 22]);
                    const terraRgb = parseColorToRgb(styles.getPropertyValue('--os-accent-terracotta'), [194, 89, 52]);
                    const crimRgb = parseColorToRgb(styles.getPropertyValue('--os-accent-crimson'), [158, 42, 43]);
                    const mutedRgb = parseColorToRgb(styles.getPropertyValue('--os-ink-muted'), [120, 113, 102]);

                    // Determine light vs dark mode from ink luminance
                    const inkLuminance = (0.299 * inkRgb[0] + 0.587 * inkRgb[1] + 0.114 * inkRgb[2]) / 255;
                    palette = {
                      isDark: inkLuminance > 0.55,
                      terracotta: terraRgb,
                      crimson: crimRgb,
                      ink: inkRgb,
                      muted: mutedRgb,
                      highlight: [248, 244, 236]
                    };
                  }

                  function rgba(rgb, alpha) {
                    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
                  }

                  // Observe theme toggles on <html> or <body> (e.g. Oculus Supra ALABASTER / dark switch)
                  const themeObserver = new MutationObserver(() => syncThemeTokens());
                  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
                  themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class'] });
                  syncThemeTokens();

                  // Container-relative pointer state
                  const pointer = {
                    x: 0,
                    y: 0,
                    targetX: 0,
                    targetY: 0,
                    normX: 0,
                    normY: 0,
                    active: false,
                    strength: 0
                  };

                  const pulses = [];
                  const NODE_COUNT = 72;
                  const nodes = [];

                  function initNodes() {
                    nodes.length = 0;
                    for (let i = 0; i < NODE_COUNT; i++) {
                      const t = i / NODE_COUNT;
                      nodes.push({
                        index: i,
                        t: t,
                        baseAngle: t * Math.PI * 2,
                        size: 1.15 + (i % 4) * 0.42,
                        x: 0,
                        y: 0,
                        z: 0,
                        vx: 0,
                        vy: 0,
                        dispX: 0,
                        dispY: 0
                      });
                    }
                  }

                  function updateBounds(rect) {
                    if (!rect || rect.width === 0 || rect.height === 0) return;
                    width = rect.width;
                    height = rect.height;
                    dpr = Math.min(window.devicePixelRatio || 1, 2);

                    canvas.width = Math.floor(width * dpr);
                    canvas.height = Math.floor(height * dpr);
                    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

                    baseRadius = Math.min(width, height) * 0.36;
                    if (!pointer.active) {
                      pointer.x = pointer.targetX = width * 0.5;
                      pointer.y = pointer.targetY = height * 0.46;
                    }
                  }

                  const resizeObserver = new ResizeObserver((entries) => {
                    for (const entry of entries) {
                      updateBounds(entry.contentRect);
                    }
                  });
                  resizeObserver.observe(container);
                  updateBounds(container.getBoundingClientRect());

                  function spawnPulse(x, y) {
                    pulses.push({
                      x: x,
                      y: y,
                      radius: 5,
                      maxRadius: Math.max(width, height) * 0.62,
                      alpha: 0.72,
                      speed: 4.8
                    });
                  }

                  function updatePointerFromClient(clientX, clientY) {
                    const rect = container.getBoundingClientRect();
                    pointer.targetX = clientX - rect.left;
                    pointer.targetY = clientY - rect.top;
                    pointer.active = true;
                  }

                  container.addEventListener('mousemove', (e) => {
                    updatePointerFromClient(e.clientX, e.clientY);
                  }, { passive: true });

                  container.addEventListener('mouseleave', () => {
                    pointer.active = false;
                  });

                  container.addEventListener('mousedown', (e) => {
                    if (e.target.closest('.afw-mode-btn')) return;
                    updatePointerFromClient(e.clientX, e.clientY);
                    spawnPulse(pointer.targetX, pointer.targetY);
                  });

                  container.addEventListener('touchstart', (e) => {
                    if (e.target.closest('.afw-mode-btn')) return;
                    if (e.touches.length > 0) {
                      const t = e.touches[0];
                      updatePointerFromClient(t.clientX, t.clientY);
                      spawnPulse(pointer.targetX, pointer.targetY);
                    }
                  }, { passive: true });

                  container.addEventListener('touchmove', (e) => {
                    if (e.touches.length > 0) {
                      const t = e.touches[0];
                      updatePointerFromClient(t.clientX, t.clientY);
                    }
                  }, { passive: true });

                  container.addEventListener('touchend', () => {
                    pointer.active = false;
                  });

                  modeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    currentModeIndex = (currentModeIndex + 1) % MODES.length;
                    modeLabel.textContent = MODES[currentModeIndex];
                    spawnPulse(width * 0.5, height * 0.46);
                  });

                  let startTime = performance.now();

                  function drawObserverReticle(cx, cy, r, offsetX, offsetY) {
                    // Outer precision ring & cardinal ticks echoing Oculus Supra emblem
                    ctx.save();
                    ctx.strokeStyle = rgba(palette.ink, 0.22);
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(cx, cy, r * 1.16, 0, Math.PI * 2);
                    ctx.stroke();

                    // Cardinal tick marks
                    const outerR = r * 1.16;
                    const tickLen = 6;
                    ctx.beginPath();
                    ctx.moveTo(cx, cy - outerR); ctx.lineTo(cx, cy - outerR + tickLen);
                    ctx.moveTo(cx, cy + outerR); ctx.lineTo(cx, cy + outerR - tickLen);
                    ctx.moveTo(cx - outerR, cy); ctx.lineTo(cx - outerR + tickLen, cy);
                    ctx.moveTo(cx + outerR, cy); ctx.lineTo(cx + outerR - tickLen, cy);
                    ctx.stroke();

                    // Dashed inner orbital ring
                    ctx.setLineDash([2.5, 2.5]);
                    ctx.strokeStyle = rgba(palette.ink, 0.16);
                    ctx.beginPath();
                    ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.setLineDash([]);

                    // Terracotta iris ring & crimson pupil tracking pointer subtly
                    const irisX = cx + offsetX * 8;
                    const irisY = cy + offsetY * 8;
                    ctx.strokeStyle = rgba(palette.terracotta, 0.55);
                    ctx.lineWidth = 1.15;
                    ctx.beginPath();
                    ctx.arc(irisX, irisY, r * 0.34, 0, Math.PI * 2);
                    ctx.stroke();

                    const pupilX = cx + offsetX * 13;
                    const pupilY = cy + offsetY * 13;
                    ctx.fillStyle = rgba(palette.crimson, 0.88);
                    ctx.beginPath();
                    ctx.arc(pupilX, pupilY, Math.max(5.5, r * 0.13), 0, Math.PI * 2);
                    ctx.fill();

                    // Specular catchlight
                    ctx.fillStyle = rgba(palette.highlight, 0.9);
                    ctx.beginPath();
                    ctx.arc(pupilX - 2.2, pupilY - 2.2, 1.4, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                  }

                  function render(now) {
                    if (width === 0 || height === 0) {
                      requestAnimationFrame(render);
                      return;
                    }

                    const time = (now - startTime) * 0.001;
                    const targetBlend = currentModeIndex === 1 ? 1 : 0;
                    modeBlend += (targetBlend - modeBlend) * 0.06;

                    const centerX = width * 0.5;
                    const centerY = height * 0.46;

                    const idleX = centerX + Math.cos(time * 0.5) * (width * 0.09);
                    const idleY = centerY + Math.sin(time * 0.38) * (height * 0.09);
                    const destX = pointer.active ? pointer.targetX : idleX;
                    const destY = pointer.active ? pointer.targetY : idleY;

                    pointer.x += (destX - pointer.x) * 0.09;
                    pointer.y += (destY - pointer.y) * 0.09;
                    pointer.strength += ((pointer.active ? 1 : 0.22) - pointer.strength) * 0.06;

                    pointer.normX = (pointer.x - centerX) / Math.max(centerX, 1);
                    pointer.normY = (pointer.y - centerY) / Math.max(centerY, 1);

                    // Clear transparently so .os-card surface texture shows cleanly through
                    ctx.clearRect(0, 0, width, height);

                    // Subtle radial aura behind the Observer reticle
                    const auraGrad = ctx.createRadialGradient(
                      centerX + pointer.normX * 14,
                      centerY + pointer.normY * 14,
                      baseRadius * 0.1,
                      centerX,
                      centerY,
                      baseRadius * 1.45
                    );
                    auraGrad.addColorStop(0, rgba(palette.terracotta, palette.isDark ? 0.14 : 0.09));
                    auraGrad.addColorStop(0.55, rgba(palette.crimson, palette.isDark ? 0.06 : 0.04));
                    auraGrad.addColorStop(1, 'transparent');
                    ctx.fillStyle = auraGrad;
                    ctx.fillRect(0, 0, width, height);

                    // Draw underlying Observer reticle & iris
                    drawObserverReticle(centerX, centerY, baseRadius, pointer.normX, pointer.normY);

                    const tiltX = pointer.normY * 0.48 + Math.sin(time * 0.32) * 0.14;
                    const tiltY = pointer.normX * 0.58 + Math.cos(time * 0.28) * 0.16;
                    const cosX = Math.cos(tiltX);
                    const sinX = Math.sin(tiltX);
                    const cosY = Math.cos(tiltY);
                    const sinY = Math.sin(tiltY);

                    const freqA = 3 + Math.sin(time * 0.2) * 0.35;
                    const freqB = 2 + Math.cos(time * 0.24) * 0.35;
                    const phaseShift = time * 0.55;
                    const interactRadius = Math.min(width, height) * 0.42;

                    for (let i = 0; i < NODE_COUNT; i++) {
                      const node = nodes[i];
                      const u = node.baseAngle;

                      // Topology A: 3D Harmonic Lissajous Torus Ribbon
                      const ribbonR = baseRadius * (0.86 + 0.22 * Math.sin(freqA * u + phaseShift));
                      const rx = Math.cos(u) * ribbonR;
                      const ry = Math.sin(u) * ribbonR * 0.8 + Math.sin(freqB * u - phaseShift) * (baseRadius * 0.26);
                      const rz = Math.sin(freqA * u + time * 0.72) * (baseRadius * 0.44);

                      // Topology B: Orbital Constellation Shell
                      const shellAngle = u + time * (0.14 + (i % 3) * 0.04);
                      const shellRadius = baseRadius * (0.58 + (i % 5) * 0.13 + Math.sin(time * 0.85 + i) * 0.05);
                      const cx = Math.cos(shellAngle) * shellRadius;
                      const cy = Math.sin(shellAngle) * shellRadius;
                      const cz = Math.cos(u * 3 + time * 0.62) * (baseRadius * 0.5);

                      const rawX = rx * (1 - modeBlend) + cx * modeBlend;
                      const rawY = ry * (1 - modeBlend) + cy * modeBlend;
                      const rawZ = rz * (1 - modeBlend) + cz * modeBlend;

                      const rotX1 = rawX * cosY - rawZ * sinY;
                      const rotZ1 = rawZ * cosY + rawX * sinY;
                      const rotY2 = rawY * cosX - rotZ1 * sinX;
                      const rotZ2 = rotZ1 * cosX + rawY * sinX;

                      const fov = 520;
                      const scale = fov / (fov + rotZ2);
                      const targetScreenX = centerX + rotX1 * scale;
                      const targetScreenY = centerY + rotY2 * scale;

                      const dx = pointer.x - (targetScreenX + node.dispX);
                      const dy = pointer.y - (targetScreenY + node.dispY);
                      const dist = Math.hypot(dx, dy);

                      if (dist < interactRadius && dist > 0.01) {
                        const falloff = Math.pow(1 - dist / interactRadius, 2) * pointer.strength;
                        const pull = falloff * 1.4;
                        const swirl = falloff * 1.05;
                        node.vx += (dx / dist) * pull - (dy / dist) * swirl;
                        node.vy += (dy / dist) * pull + (dx / dist) * swirl;
                      }

                      for (let p = 0; p < pulses.length; p++) {
                        const pulse = pulses[p];
                        const pdx = (targetScreenX + node.dispX) - pulse.x;
                        const pdy = (targetScreenY + node.dispY) - pulse.y;
                        const pDist = Math.hypot(pdx, pdy);
                        const band = Math.abs(pDist - pulse.radius);
                        if (band < 28 && pDist > 0.01) {
                          const push = (1 - band / 28) * pulse.alpha * 3.0;
                          node.vx += (pdx / pDist) * push;
                          node.vy += (pdy / pDist) * push;
                        }
                      }

                      node.vx += -node.dispX * 0.07;
                      node.vy += -node.dispY * 0.07;
                      node.vx *= 0.84;
                      node.vy *= 0.84;

                      node.dispX += node.vx;
                      node.dispY += node.vy;

                      node.x = targetScreenX + node.dispX;
                      node.y = targetScreenY + node.dispY;
                      node.z = rotZ2;
                    }

                    // Draw Harmonic Ribbon Strands
                    const ribbonAlpha = 1 - modeBlend * 0.55;
                    for (let s = 0; s < 3; s++) {
                      ctx.beginPath();
                      for (let i = 0; i <= NODE_COUNT; i++) {
                        const idx = (i + s * 9) % NODE_COUNT;
                        const nextIdx = (idx + 1) % NODE_COUNT;
                        const curr = nodes[idx];
                        const next = nodes[nextIdx];

                        const waveOffset = Math.sin(curr.t * Math.PI * 6 + time * 1.45 + s * 2.1) * (5 + s * 3);
                        const px = curr.x + Math.cos(curr.baseAngle) * waveOffset;
                        const py = curr.y + Math.sin(curr.baseAngle) * waveOffset;

                        const nx = next.x + Math.cos(next.baseAngle) * waveOffset;
                        const ny = next.y + Math.sin(next.baseAngle) * waveOffset;

                        const midX = (px + nx) * 0.5;
                        const midY = (py + ny) * 0.5;

                        if (i === 0) {
                          ctx.moveTo(midX, midY);
                        } else {
                          ctx.quadraticCurveTo(px, py, midX, midY);
                        }
                      }
                      ctx.closePath();

                      const strandGrad = ctx.createLinearGradient(
                        centerX - baseRadius,
                        centerY - baseRadius,
                        centerX + baseRadius,
                        centerY + baseRadius
                      );
                      const alpha = (0.52 - s * 0.12) * ribbonAlpha;
                      strandGrad.addColorStop(0, rgba(palette.terracotta, alpha));
                      strandGrad.addColorStop(0.5, rgba(palette.ink, alpha * 0.85));
                      strandGrad.addColorStop(1, rgba(palette.crimson, alpha));

                      ctx.strokeStyle = strandGrad;
                      ctx.lineWidth = 1.35 - s * 0.25;
                      ctx.stroke();
                    }

                    // Draw Constellation Mesh Connections
                    const maxLinkDist = baseRadius * (0.36 + modeBlend * 0.24);
                    ctx.lineWidth = 0.75;
                    for (let i = 0; i < NODE_COUNT; i++) {
                      const a = nodes[i];
                      for (let j = i + 1; j < NODE_COUNT; j += 2) {
                        const b = nodes[j];
                        const dx = a.x - b.x;
                        const dy = a.y - b.y;
                        const distSq = dx * dx + dy * dy;
                        if (distSq < maxLinkDist * maxLinkDist) {
                          const dist = Math.sqrt(distSq);
                          const opacity = (1 - dist / maxLinkDist) * (0.18 + modeBlend * 0.24);
                          ctx.strokeStyle = rgba(palette.ink, opacity);
                          ctx.beginPath();
                          ctx.moveTo(a.x, a.y);
                          ctx.lineTo(b.x, b.y);
                          ctx.stroke();
                        }
                      }
                    }

                    // Draw Harmonic Nodes
                    for (let i = 0; i < NODE_COUNT; i++) {
                      const node = nodes[i];
                      const depthNorm = Math.max(0.28, Math.min(1.28, 1 - node.z / (baseRadius * 1.6)));
                      const radius = node.size * depthNorm;

                      if (i % 5 === 0) {
                        const accent = i % 10 === 0 ? palette.terracotta : palette.crimson;
                        ctx.beginPath();
                        ctx.arc(node.x, node.y, radius * 2.7, 0, Math.PI * 2);
                        ctx.fillStyle = rgba(accent, 0.2 * depthNorm);
                        ctx.fill();
                      }

                      ctx.beginPath();
                      ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
                      ctx.fillStyle = i % 7 === 0 ? rgba(palette.terracotta, 0.92) : rgba(palette.ink, 0.78);
                      ctx.globalAlpha = Math.min(1, 0.35 + depthNorm * 0.6);
                      ctx.fill();
                      ctx.globalAlpha = 1;
                    }

                    // Draw Expanding Click/Tap Shockwaves
                    for (let p = pulses.length - 1; p >= 0; p--) {
                      const pulse = pulses[p];
                      pulse.radius += pulse.speed;
                      pulse.alpha *= 0.95;

                      ctx.beginPath();
                      ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
                      ctx.strokeStyle = rgba(palette.terracotta, pulse.alpha);
                      ctx.lineWidth = 1.25;
                      ctx.stroke();

                      if (pulse.alpha < 0.015 || pulse.radius > pulse.maxRadius) {
                        pulses.splice(p, 1);
                      }
                    }

                    requestAnimationFrame(render);
                  }

                  initNodes();
                  requestAnimationFrame(render);
                })();