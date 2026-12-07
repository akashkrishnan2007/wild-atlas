import type { ShareCardModel } from './card';

/**
 * Canvas renderer for the 1080×1350 share card. Kept independent of React so
 * the composition can be unit-tested at the model level and reused by any
 * future surface (download, Web Share, story export).
 */

type DrawImage = CanvasImageSource & { width?: number; height?: number };

const TITLE_FONT =
  '"Noto Sans", "Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
const TAMIL_FONT =
  '"Noto Sans Tamil", "Latha", "Nirmala UI", "Tamil Sangam MN", sans-serif';

const roundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void => {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

const wrapText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number => {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;
  let line = '';
  let cursorY = y;
  let lines = 0;

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width <= maxWidth || !line) {
      line = trial;
      continue;
    }

    lines += 1;
    if (lines >= maxLines) {
      // Trim to fit an ellipsis on the final allowed line.
      let finalLine = line;
      while (finalLine.length > 0 && ctx.measureText(`${finalLine}…`).width > maxWidth) {
        finalLine = finalLine.slice(0, -1);
      }
      ctx.fillText(`${finalLine}…`, x, cursorY);
      return cursorY;
    }

    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
    line = word;
  }

  if (line) {
    let finalLine = line;
    if (ctx.measureText(finalLine).width > maxWidth) {
      while (finalLine.length > 0 && ctx.measureText(`${finalLine}…`).width > maxWidth) {
        finalLine = finalLine.slice(0, -1);
      }
      finalLine = `${finalLine}…`;
    }
    ctx.fillText(finalLine, x, cursorY);
  }

  return cursorY;
};

const drawCoverImage = (
  ctx: CanvasRenderingContext2D,
  image: DrawImage,
  x: number,
  y: number,
  width: number,
  height: number,
): void => {
  const imageWidth = image.width ?? width;
  const imageHeight = image.height ?? height;
  if (imageWidth <= 0 || imageHeight <= 0) return;
  const scale = Math.max(width / imageWidth, height / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;
  const offsetX = x + (width - drawWidth) / 2;
  const offsetY = y + (height - drawHeight) / 2;
  ctx.save();
  roundedRect(ctx, x, y, width, height, 26);
  ctx.clip();
  ctx.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
  const gradient = ctx.createLinearGradient(0, y + height * 0.45, 0, y + height);
  gradient.addColorStop(0, 'rgba(21,62,49,0)');
  gradient.addColorStop(1, 'rgba(21,62,49,0.78)');
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, width, height);
  ctx.restore();
};

const drawContours = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  ink: string,
): void => {
  ctx.save();
  roundedRect(ctx, x, y, width, height, 26);
  ctx.clip();
  ctx.fillStyle = ink;
  ctx.fillRect(x, y, width, height);

  ctx.strokeStyle = 'rgba(243,239,230,0.20)';
  ctx.lineWidth = 2;
  for (let line = 0; line < 12; line += 1) {
    ctx.beginPath();
    const base = y + 40 + line * 42;
    for (let step = 0; step <= 24; step += 1) {
      const px = x + (step / 24) * width;
      const py = base + Math.sin(step * 0.7 + line) * 16;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(243,239,230,0.10)';
  ctx.beginPath();
  ctx.arc(x + width * 0.78, y + height * 0.28, 110, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(243,239,230,0.72)';
  ctx.font = `600 22px ${TITLE_FONT}`;
  ctx.fillText('ACCESS POINT', x + 34, y + height - 58);
  ctx.restore();
};

export const drawShareCard = (
  ctx: CanvasRenderingContext2D,
  model: ShareCardModel,
  image?: DrawImage | null,
): void => {
  const { width, height, palette } = model;
  const tamil = model.lang === 'ta';
  const titleFont = tamil ? TAMIL_FONT : TITLE_FONT;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, width, height);

  // Forest-green spine.
  ctx.fillStyle = palette.forest;
  ctx.fillRect(0, 0, 22, height);

  // Paper grain: a few translucent dots, deterministic and cheap.
  ctx.fillStyle = 'rgba(21,62,49,0.035)';
  for (let row = 0; row < 18; row += 1) {
    for (let column = 0; column < 12; column += 1) {
      ctx.beginPath();
      ctx.arc(60 + column * 86, 70 + row * 74, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const margin = 72;

  // Eyebrow.
  ctx.fillStyle = palette.forest;
  ctx.font = `700 22px ${TITLE_FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(model.eyebrow, margin, 94);

  // Title.
  ctx.fillStyle = palette.ink;
  ctx.font = `700 78px ${titleFont}`;
  const titleEnd = wrapText(ctx, model.title, margin, 196, width - margin * 2, 88, 2);

  // Alternate language title.
  ctx.fillStyle = palette.muted;
  ctx.font = `500 40px ${tamil ? TITLE_FONT : TAMIL_FONT}`;
  ctx.fillText(model.titleAlt, margin, Math.max(titleEnd + 58, 300));

  // Media block.
  const mediaY = 382;
  const mediaHeight = 486;
  if (image) {
    drawCoverImage(ctx, image, margin, mediaY, width - margin * 2, mediaHeight);
  } else {
    drawContours(ctx, margin, mediaY, width - margin * 2, mediaHeight, palette.forest);
  }

  // Summary.
  ctx.fillStyle = palette.ink;
  ctx.font = `500 30px ${titleFont}`;
  wrapText(ctx, model.summary, margin, mediaY + mediaHeight + 62, width - margin * 2, 42, 2);

  // Access band.
  const bandY = 1018;
  ctx.fillStyle = palette.accentSoft;
  roundedRect(ctx, margin, bandY, width - margin * 2, 152, 18);
  ctx.fill();
  ctx.fillStyle = palette.accent;
  roundedRect(ctx, margin, bandY, 10, 152, 6);
  ctx.fill();

  ctx.fillStyle = palette.accent;
  ctx.font = `700 20px ${TITLE_FONT}`;
  ctx.fillText(tamil ? 'அணுகல் நிலை' : 'ACCESS REALITY', margin + 34, bandY + 42);

  ctx.fillStyle = palette.ink;
  ctx.font = `600 28px ${titleFont}`;
  wrapText(ctx, model.accessLine, margin + 34, bandY + 84, width - margin * 2 - 68, 36, 2);

  // Footer.
  ctx.fillStyle = palette.forest;
  ctx.font = `700 24px ${TITLE_FONT}`;
  ctx.fillText(model.statusLine, margin, 1216);

  ctx.fillStyle = palette.muted;
  ctx.font = `500 22px ${TITLE_FONT}`;
  ctx.fillText(model.metaLine, margin, 1256);
  ctx.fillText(model.footerLine, margin, 1290);

  // Hashtags.
  ctx.fillStyle = palette.accent;
  ctx.font = `600 19px ${TITLE_FONT}`;
  ctx.fillText(model.hashtags.join(' '), margin, 1326);
};
