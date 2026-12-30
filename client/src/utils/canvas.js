// Helper functions for drawing the protected hero photo neatly onto HTML Canvas

export function drawHeroCircle(ctx, img, cx, cy, radius, options = {}) {
  const {
    borderColor = '#FFFFFF',
    borderWidth = 4,
    fallbackColor = '#FFE66D',
    fallbackLabel = '😀',
  } = options;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();

  if (img && img.complete && img.naturalWidth > 0) {
    ctx.clip();
    const size = radius * 2;
    const aspect = img.naturalWidth / img.naturalHeight;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (aspect > 1) {
      sw = sh;
      sx = (img.naturalWidth - sw) / 2;
    } else if (aspect < 1) {
      sh = sw;
      sy = (img.naturalHeight - sh) * 0.2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, cx - radius, cy - radius, size, size);
  } else {
    ctx.fillStyle = fallbackColor;
    ctx.fill();
    ctx.fillStyle = '#333';
    ctx.font = `${Math.round(radius)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackLabel, cx, cy + 2);
  }
  ctx.restore();

  if (borderWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = borderWidth;
    ctx.strokeStyle = borderColor;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawStar(ctx, cx, cy, outerR, innerR = outerR * 0.48, color = '#FFD166', stroke = '#E09F00') {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  ctx.restore();
}
