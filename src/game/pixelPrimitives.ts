/**
 * Pure Crisp Pixel-Art Rasterization Primitives
 * Snaps every shape, line, circle, ellipse, arc, beam, and sprite matrix
 * onto an integer/discrete pixel grid so zero smooth vector strokes or curves appear.
 */

export function snap(v: number, p: number = 1): number {
  return Math.round(v / p) * p;
}

export function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  p: number = 2
) {
  ctx.fillStyle = color;
  const rx = Math.round(x / p) * p;
  const ry = Math.round(y / p) * p;
  const rw = Math.max(p, Math.round(w / p) * p);
  const rh = Math.max(p, Math.round(h / p) * p);
  ctx.fillRect(rx, ry, rw, rh);
}

/**
 * Render a pixel-art sprite matrix with horizontal run-length merging for speed.
 * Origin (ox, oy) is top-left unless centered=true (where matrix center aligns to ox, oy).
 */
export function pxSprite(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  p: number,
  rows: string[],
  palette: Record<string, string>,
  options?: { centered?: boolean; flashWhite?: boolean; flipX?: boolean }
) {
  const h = rows.length;
  const w = h > 0 ? rows[0].length : 0;
  const startX = options?.centered ? ox - (w * p) / 2 : ox;
  const startY = options?.centered ? oy - (h * p) / 2 : oy;
  const sx = Math.round(startX / p) * p;
  const sy = Math.round(startY / p) * p;
  const flash = Boolean(options?.flashWhite);
  const flipX = Boolean(options?.flipX);

  for (let r = 0; r < h; r++) {
    const row = rows[r];
    let c = 0;
    while (c < row.length) {
      const ch = row[flipX ? row.length - 1 - c : c];
      if (ch === '.' || ch === ' ') {
        c++;
        continue;
      }
      const color = flash ? '#ffffff' : palette[ch];
      if (!color) {
        c++;
        continue;
      }
      let run = 1;
      while (c + run < row.length) {
        const nextCh = row[flipX ? row.length - 1 - (c + run) : c + run];
        const nextCol = flash ? (nextCh !== '.' && nextCh !== ' ' ? '#ffffff' : undefined) : palette[nextCh];
        if (nextCol !== color || nextCh === '.' || nextCh === ' ') break;
        run++;
      }
      ctx.fillStyle = color;
      ctx.fillRect(sx + c * p, sy + r * p, run * p, p);
      c += run;
    }
  }
}

/**
 * Scanline-filled stepped pixel circle (zero ctx.arc smoothing)
 */
export function pxCircleFill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  p: number,
  color: string
) {
  const gx = Math.round(cx / p) * p;
  const gy = Math.round(cy / p) * p;
  const rCells = Math.max(1, Math.round(radius / p));
  ctx.fillStyle = color;
  for (let dy = -rCells; dy <= rCells; dy++) {
    const span = Math.floor(Math.sqrt(rCells * rCells - dy * dy + 0.25));
    ctx.fillRect(gx - span * p, gy + dy * p, (span * 2 + 1) * p, p);
  }
}

/**
 * Stepped pixel circle outline / ring (zero ctx.stroke)
 */
export function pxCircleOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  p: number,
  color: string,
  thicknessCells: number = 1,
  dashPeriod: number = 0
) {
  const gx = Math.round(cx / p) * p;
  const gy = Math.round(cy / p) * p;
  const rOuter = Math.max(1, Math.round(radius / p));
  const rInner = Math.max(0, rOuter - Math.max(1, Math.round(thicknessCells)));
  const rOutSq = (rOuter + 0.45) * (rOuter + 0.45);
  const rInSq = rInner > 0 ? (rInner - 0.35) * (rInner - 0.35) : -1;

  ctx.fillStyle = color;
  for (let dy = -rOuter; dy <= rOuter; dy++) {
    for (let dx = -rOuter; dx <= rOuter; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= rOutSq && d2 >= rInSq) {
        if (dashPeriod > 0) {
          const ang = Math.atan2(dy, dx) + Math.PI;
          const idx = Math.floor((ang / (Math.PI * 2)) * dashPeriod * 2);
          if (idx % 2 === 1) continue;
        }
        ctx.fillRect(gx + dx * p, gy + dy * p, p, p);
      }
    }
  }
}

/**
 * Scanline-filled stepped pixel ellipse (perfect for ground shadows, puddles, halos)
 */
export function pxEllipseFill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  p: number,
  color: string,
  dither?: boolean
) {
  const gx = Math.round(cx / p) * p;
  const gy = Math.round(cy / p) * p;
  const rxCells = Math.max(1, Math.round(rx / p));
  const ryCells = Math.max(1, Math.round(ry / p));
  ctx.fillStyle = color;
  for (let dy = -ryCells; dy <= ryCells; dy++) {
    const ny = dy / ryCells;
    const span = Math.floor(rxCells * Math.sqrt(Math.max(0, 1 - ny * ny)) + 0.25);
    if (!dither) {
      ctx.fillRect(gx - span * p, gy + dy * p, (span * 2 + 1) * p, p);
    } else {
      for (let dx = -span; dx <= span; dx++) {
        if ((dx + dy) % 2 === 0) {
          ctx.fillRect(gx + dx * p, gy + dy * p, p, p);
        }
      }
    }
  }
}

/**
 * Stepped pixel ellipse outline
 */
export function pxEllipseOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  p: number,
  color: string,
  dashPeriod: number = 0
) {
  const gx = Math.round(cx / p) * p;
  const gy = Math.round(cy / p) * p;
  const steps = Math.max(18, Math.round(((rx + ry) * 3.2) / p));
  ctx.fillStyle = color;
  let lastX = 999999;
  let lastY = 999999;
  for (let i = 0; i < steps; i++) {
    if (dashPeriod > 0 && Math.floor((i / steps) * dashPeriod * 2) % 2 === 1) continue;
    const a = (Math.PI * 2 * i) / steps;
    const px = gx + Math.round((Math.cos(a) * rx) / p) * p;
    const py = gy + Math.round((Math.sin(a) * ry) / p) * p;
    if (px !== lastX || py !== lastY) {
      ctx.fillRect(px, py, p, p);
      lastX = px;
      lastY = py;
    }
  }
}

/**
 * Stepped pixel arc (for slash trails, crescent waves, countdown rings, telegraph cones)
 */
export function pxRingArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  p: number,
  color: string,
  thicknessCells: number = 1,
  dashEvery: number = 0
) {
  const gx = Math.round(cx / p) * p;
  const gy = Math.round(cy / p) * p;
  const spanAngle = endAngle - startAngle;
  const arcLen = Math.abs(spanAngle) * Math.max(4, radius);
  const steps = Math.max(6, Math.ceil(arcLen / (p * 0.8)));
  const thick = Math.max(1, Math.round(thicknessCells));
  ctx.fillStyle = color;
  for (let i = 0; i <= steps; i++) {
    if (dashEvery > 0 && Math.floor(i / dashEvery) % 2 === 1) continue;
    const t = i / steps;
    const a = startAngle + spanAngle * t;
    for (let k = 0; k < thick; k++) {
      const r = radius + (k - (thick - 1) / 2) * p;
      const px = gx + Math.round((Math.cos(a) * r) / p) * p;
      const py = gy + Math.round((Math.sin(a) * r) / p) * p;
      ctx.fillRect(px - Math.floor(p / 2), py - Math.floor(p / 2), p, p);
    }
  }
}

/**
 * Bresenham-style stepped pixel line (zero ctx.stroke)
 */
export function pxLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  p: number,
  color: string,
  thicknessCells: number = 1,
  dashStep: number = 0,
  dashPhase: number = 0
) {
  let gx0 = Math.round(x0 / p);
  let gy0 = Math.round(y0 / p);
  const gx1 = Math.round(x1 / p);
  const gy1 = Math.round(y1 / p);

  const dx = Math.abs(gx1 - gx0);
  const dy = Math.abs(gy1 - gy0);
  const sx = gx0 < gx1 ? 1 : -1;
  const sy = gy0 < gy1 ? 1 : -1;
  let err = dx - dy;

  const size = Math.max(1, Math.round(thicknessCells)) * p;
  const halfOffset = Math.floor((size - p) / 2);
  ctx.fillStyle = color;

  let stepIdx = 0;
  let safety = 0;
  while (safety++ < 2500) {
    if (dashStep <= 0 || Math.floor((stepIdx + dashPhase) / dashStep) % 2 === 0) {
      ctx.fillRect(gx0 * p - halfOffset, gy0 * p - halfOffset, size, size);
    }
    if (gx0 === gx1 && gy0 === gy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      gx0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      gy0 += sy;
    }
    stepIdx++;
  }
}

/**
 * Pixel-art triangle / polygon fill snapped to pixel grid (no anti-aliased canvas paths)
 */
export function pxPolygonFill(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
  p: number,
  color: string
) {
  if (points.length < 3) return;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of points) {
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  const yStart = Math.floor(minY / p) * p;
  const yEnd = Math.ceil(maxY / p) * p;
  ctx.fillStyle = color;

  for (let y = yStart; y <= yEnd; y += p) {
    const sy = y + p * 0.5;
    const nodes: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      if ((a.y <= sy && b.y > sy) || (b.y <= sy && a.y > sy)) {
        const ix = a.x + ((sy - a.y) / (b.y - a.y)) * (b.x - a.x);
        nodes.push(ix);
      }
    }
    nodes.sort((u, v) => u - v);
    for (let k = 0; k + 1 < nodes.length; k += 2) {
      const x1 = Math.round(nodes[k] / p) * p;
      const x2 = Math.round(nodes[k + 1] / p) * p;
      if (x2 >= x1) {
        ctx.fillRect(x1, Math.round(y / p) * p, Math.max(p, x2 - x1 + p), p);
      }
    }
  }
}

/**
 * Stepped pixel-art polygon outline
 */
export function pxPolygonOutline(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
  p: number,
  color: string,
  thicknessCells: number = 1
) {
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    pxLine(ctx, a.x, a.y, b.x, b.y, p, color, thicknessCells);
  }
}

/**
 * Stepped pixel rectangle frame (no smooth strokeRect)
 */
export function pxRectOutline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  p: number,
  color: string,
  thicknessCells: number = 1
) {
  const rx = Math.round(x / p) * p;
  const ry = Math.round(y / p) * p;
  const rw = Math.max(p * 2, Math.round(w / p) * p);
  const rh = Math.max(p * 2, Math.round(h / p) * p);
  const t = Math.max(1, Math.round(thicknessCells)) * p;
  ctx.fillStyle = color;
  ctx.fillRect(rx, ry, rw, t);
  ctx.fillRect(rx, ry + rh - t, rw, t);
  ctx.fillRect(rx, ry, t, rh);
  ctx.fillRect(rx + rw - t, ry, t, rh);
}

/**
 * Multi-layered pixel-art laser beam with dithered outer aura, mid plasma & hot pixel core
 */
export function pxBeam(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  p: number,
  outerCells: number,
  midCells: number,
  coreCells: number,
  outerColor: string,
  midColor: string,
  coreColor: string,
  flickerTick: number
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const step = Math.max(p, 3);
  const count = Math.ceil(len / step);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  // 1. Dithered pixel outer aura
  ctx.fillStyle = outerColor;
  const outerHalf = outerCells * p;
  for (let i = 0; i <= count; i++) {
    const cx = x0 + ux * (i * step);
    const cy = y0 + uy * (i * step);
    const jiggle = ((i + flickerTick) % 3 === 0 ? 1 : 0) * p;
    const rx = Math.round((cx - outerHalf) / p) * p;
    const ry = Math.round((cy - outerHalf) / p) * p;
    ctx.fillRect(rx + Math.round((nx * jiggle) / p) * p, ry + Math.round((ny * jiggle) / p) * p, outerHalf * 2, outerHalf * 2);
  }

  // 2. Mid plasma beam
  ctx.fillStyle = midColor;
  const midHalf = midCells * p;
  for (let i = 0; i <= count; i++) {
    const cx = x0 + ux * (i * step);
    const cy = y0 + uy * (i * step);
    const rx = Math.round((cx - midHalf) / p) * p;
    const ry = Math.round((cy - midHalf) / p) * p;
    ctx.fillRect(rx, ry, midHalf * 2, midHalf * 2);
  }

  // 3. White-hot pixel core
  ctx.fillStyle = coreColor;
  const coreHalf = Math.max(p, coreCells * p);
  for (let i = 0; i <= count; i++) {
    const cx = x0 + ux * (i * step);
    const cy = y0 + uy * (i * step);
    const rx = Math.round((cx - coreHalf * 0.5) / p) * p;
    const ry = Math.round((cy - coreHalf * 0.5) / p) * p;
    ctx.fillRect(rx, ry, coreHalf, coreHalf);
  }
}

/**
 * Stepped concentric pixel-art radial light halo (replaces smooth createRadialGradient)
 */
export function pxLightHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  maxRadius: number,
  p: number,
  color: string,
  rings: number = 3,
  baseAlpha: number = 0.16
) {
  ctx.save();
  for (let i = rings; i >= 1; i--) {
    const r = (maxRadius * i) / rings;
    ctx.globalAlpha = baseAlpha * (1 - (i - 1) / rings) * 0.85;
    pxCircleFill(ctx, cx, cy, r, p, color);
  }
  ctx.restore();
}

/**
 * Pixel-art melee weapon/scythe slash arc smear across an angular sweep
 */
export function pxSlashArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  p: number,
  outerColor: string,
  coreColor: string
) {
  pxRingArc(ctx, cx, cy, radius + p, startAng, endAng, p, outerColor, 2);
  pxRingArc(ctx, cx, cy, radius, startAng + (endAng - startAng) * 0.15, endAng, p, coreColor, 1);
}
