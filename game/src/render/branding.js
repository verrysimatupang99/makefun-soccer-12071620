export function drawClubCrest(ctx, club, x, y, radius) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = club.colors.secondary;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI / 2 + (i / 6) * Math.PI * 2;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = club.colors.trim;
  ctx.lineWidth = Math.max(1.5, radius * 0.08);
  ctx.stroke();

  ctx.fillStyle = club.colors.primary;
  if (club.pattern === 'sash') {
    ctx.rotate(-0.55);
    ctx.fillRect(-radius, -radius * 0.16, radius * 2, radius * 0.32);
  } else if (club.pattern === 'stripes') {
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * radius * 0.38 - radius * 0.1, -radius * 0.72, radius * 0.2, radius * 1.44);
  } else if (club.pattern === 'hoops') {
    for (let i = -1; i <= 1; i++) ctx.fillRect(-radius * 0.72, i * radius * 0.34 - radius * 0.08, radius * 1.44, radius * 0.16);
  } else {
    ctx.fillRect(0, -radius * 0.72, radius * 0.72, radius * 1.44);
  }
  ctx.restore();

  ctx.save();
  ctx.font = `900 ${Math.max(9, Math.round(radius * 0.5))}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = club.colors.trim;
  ctx.fillText(club.short.slice(0, 1), x, y + radius * 0.04);
  ctx.restore();
}

export function panel(ctx, x, y, w, h, alpha = 0.86) {
  ctx.save();
  ctx.fillStyle = `rgba(5,18,14,${alpha})`;
  ctx.strokeStyle = 'rgba(111,174,151,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  const sheen = ctx.createLinearGradient(x, y, x, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.07)');
  sheen.addColorStop(0.25, 'rgba(255,255,255,0.01)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.restore();
}
