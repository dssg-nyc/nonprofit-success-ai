/**
 * Draws the certificate of volunteering onto a canvas (#108). The signature image is never
 * part of this repo or the site bundle: it is read from a private storage bucket whose policy
 * only lets people with a finished mission (and staff) download it.
 */

import { supabase } from './supabase';
import { certificateDate, certificateImpact, certificateName, certificateStatement, type CertificateData } from './mission';

export const CERT_WIDTH = 2200;
export const CERT_HEIGHT = 1700;
const BUCKET = 'certificate-assets';
const SIGNATURE = 'signature.png';

export async function loadSignature(): Promise<HTMLImageElement | null> {
  try {
    const { data, error } = await supabase.storage.from(BUCKET).download(SIGNATURE);
    if (error || !data) return null;
    const url = URL.createObjectURL(data);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

/** The line art inside the Vitruvian Sun, the same file the sign-in panel uses. */
export async function loadSunArt(): Promise<HTMLImageElement | null> {
  try {
    const image = new Image();
    image.src = '/images/vitruvian-etch.svg';
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

/** Matrix rain, faded into the white. Seeded, so every download of a certificate looks the same. */
function rain(ctx: CanvasRenderingContext2D) {
  const glyphs = '01アイウエオカキクケコサシスセソタチツテトナニヌネノ';
  let seed = 48;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.save();
  ctx.font = '400 30px "VT323", monospace';
  ctx.textAlign = 'center';
  for (let x = 130; x < CERT_WIDTH - 110; x += 46) {
    for (let drop = 0; drop < 2; drop++) {
      const length = 8 + Math.floor(random() * 16);
      const top = 110 + random() * (CERT_HEIGHT - 220);
      for (let i = 0; i < length; i++) {
        const y = top + i * 32;
        if (y > CERT_HEIGHT - 110) break;
        ctx.fillStyle = `rgba(20, 84, 160, ${(0.02 + (0.1 * (i + 1)) / length).toFixed(3)})`;
        ctx.fillText(glyphs[Math.floor(random() * glyphs.length)], x, y);
      }
    }
  }
  ctx.restore();
}

/** The Vitruvian Sun: a slatted sunset disc with the figure etched over it, as a faint watermark. */
function sun(ctx: CanvasRenderingContext2D, art: HTMLImageElement | null) {
  const size = 1180;
  const layer = document.createElement('canvas');
  layer.width = layer.height = size;
  const disc = layer.getContext('2d');
  if (!disc) return;
  const glow = disc.createLinearGradient(0, 0, 0, size);
  glow.addColorStop(0, '#ffc267');
  glow.addColorStop(0.42, '#ff9c4a');
  glow.addColorStop(0.74, '#f47236');
  glow.addColorStop(1, '#e8552e');
  disc.fillStyle = glow;
  disc.beginPath();
  disc.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  disc.fill();
  disc.globalCompositeOperation = 'destination-out';
  for (let y = 52; y < size; y += 78) disc.fillRect(0, y, size, 22);
  disc.globalCompositeOperation = 'source-over';
  if (art) {
    const etch = document.createElement('canvas');
    etch.width = etch.height = size;
    const ink = etch.getContext('2d');
    if (ink) {
      ink.drawImage(art, size * 0.045, size * 0.045, size * 0.91, size * 0.91);
      ink.globalCompositeOperation = 'source-in';
      ink.fillStyle = '#351421';
      ink.fillRect(0, 0, size, size);
      disc.drawImage(etch, 0, 0);
    }
  }
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.drawImage(layer, (CERT_WIDTH - size) / 2, (CERT_HEIGHT - size) / 2);
  ctx.restore();
}

/** Shrinks the font until the text fits, then draws it centred. */
function fitted(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, font: (px: number) => string, max = 1800) {
  let px = size;
  ctx.font = font(px);
  while (px > 24 && ctx.measureText(text).width > max) ctx.font = font((px -= 4));
  ctx.fillText(text, CERT_WIDTH / 2, y, max);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, y: number, width: number, line: number) {
  let current = '';
  for (const word of text.split(' ')) {
    const next = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(next).width > width) {
      ctx.fillText(current, CERT_WIDTH / 2, y, width);
      current = word;
      y += line;
    } else current = next;
  }
  ctx.fillText(current, CERT_WIDTH / 2, y, width);
}

export function drawCertificate(
  canvas: HTMLCanvasElement,
  data: CertificateData,
  signature: HTMLImageElement | null,
  preview: boolean,
  sunArt: HTMLImageElement | null = null,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = CERT_WIDTH;
  canvas.height = CERT_HEIGHT;
  const orbitron = (px: number) => `800 ${px}px Orbitron, sans-serif`;
  const inter = (px: number) => `400 ${px}px Inter, sans-serif`;
  const mid = CERT_WIDTH / 2;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);
  rain(ctx);
  sun(ctx, sunArt);
  ctx.strokeStyle = '#ff9c54';
  ctx.lineWidth = 8;
  ctx.strokeRect(60, 60, CERT_WIDTH - 120, CERT_HEIGHT - 120);
  ctx.strokeStyle = '#1d5fae';
  ctx.lineWidth = 3;
  ctx.strokeRect(90, 90, CERT_WIDTH - 180, CERT_HEIGHT - 180);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#c2540a';
  fitted(ctx, 'MISSION COMPLETE', 260, 44, orbitron);
  ctx.fillStyle = '#06224a';
  fitted(ctx, 'CERTIFICATE OF VOLUNTEERING', 390, 92, orbitron);
  ctx.fillStyle = '#1d5fae';
  fitted(ctx, 'AND STATEMENT OF IMPACT', 470, 46, orbitron);
  ctx.fillStyle = '#3d5375';
  fitted(ctx, 'This certifies that', 610, 42, inter);
  ctx.fillStyle = '#06224a';
  fitted(ctx, certificateName(data.volunteer) || 'Your name', 750, 112, orbitron);
  ctx.strokeStyle = '#ff9c54';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(500, 800);
  ctx.lineTo(CERT_WIDTH - 500, 800);
  ctx.stroke();
  ctx.fillStyle = '#1c3154';
  ctx.font = inter(48);
  const impact = certificateImpact(data.effort);
  wrap(ctx, certificateStatement(data.nonprofit), impact ? 894 : 910, 1600, impact ? 66 : 72);
  if (impact) wrap(ctx, impact, 1040, 1600, 62);
  ctx.fillStyle = '#1d5fae';
  fitted(ctx, 'Thank you. Your work was for people you may never meet.', impact ? 1185 : 1140, 40, inter);

  // Signature block, left. Date and id, right.
  if (signature) {
    const scale = Math.min(520 / signature.width, 220 / signature.height);
    const w = signature.width * scale;
    const h = signature.height * scale;
    ctx.drawImage(signature, 590 - w / 2, 1435 - h, w, h);
  } else {
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = '#a96a00';
    ctx.strokeRect(330, 1250, 520, 170);
    ctx.setLineDash([]);
    ctx.fillStyle = '#a96a00';
    ctx.font = orbitron(34);
    ctx.fillText('SIGNATURE PENDING', 590, 1348);
  }
  ctx.strokeStyle = '#7d90ae';
  ctx.lineWidth = 2;
  for (const x of [590, CERT_WIDTH - 590]) {
    ctx.beginPath();
    ctx.moveTo(x - 280, 1445);
    ctx.lineTo(x + 280, 1445);
    ctx.stroke();
  }
  ctx.fillStyle = '#06224a';
  ctx.font = inter(38);
  ctx.fillText('Jian Roachell', 590, 1490);
  ctx.fillText(certificateDate(data.completedOn), CERT_WIDTH - 590, 1420);
  ctx.fillStyle = '#3d5375';
  ctx.font = inter(30);
  ctx.fillText('Founder, NYC DSSG', 590, 1532);
  ctx.fillText('Date completed', CERT_WIDTH - 590, 1490);
  ctx.fillText('Data Diplomats for Nonprofits (NYC DSSG) · nyc-dssg.org', mid, 1592);
  if (data.certificateId) ctx.fillText(`Certificate ${data.certificateId}`, CERT_WIDTH - 590, 1532);

  if (preview) {
    ctx.save();
    ctx.translate(mid, CERT_HEIGHT / 2);
    ctx.rotate(-Math.PI / 7);
    ctx.fillStyle = 'rgba(194, 84, 10, 0.14)';
    ctx.font = orbitron(190);
    ctx.fillText('PREVIEW ONLY', 0, 0);
    ctx.restore();
  }
}
