/**
 * Draws the certificate of volunteering onto a canvas (#108). The signature image is never
 * part of this repo or the site bundle: it is read from a private storage bucket whose policy
 * only lets people with a finished mission (and staff) download it.
 */

import { supabase } from './supabase';
import { certificateDate, certificateName, certificateStatement, type CertificateData } from './mission';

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
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = CERT_WIDTH;
  canvas.height = CERT_HEIGHT;
  const orbitron = (px: number) => `800 ${px}px Orbitron, sans-serif`;
  const inter = (px: number) => `400 ${px}px Inter, sans-serif`;
  const mid = CERT_WIDTH / 2;

  const sky = ctx.createLinearGradient(0, 0, CERT_WIDTH, CERT_HEIGHT);
  sky.addColorStop(0, '#03132e');
  sky.addColorStop(1, '#0d396a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);
  ctx.strokeStyle = '#ff9c54';
  ctx.lineWidth = 8;
  ctx.strokeRect(60, 60, CERT_WIDTH - 120, CERT_HEIGHT - 120);
  ctx.strokeStyle = '#2c5288';
  ctx.lineWidth = 3;
  ctx.strokeRect(90, 90, CERT_WIDTH - 180, CERT_HEIGHT - 180);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ff9c54';
  fitted(ctx, 'MISSION COMPLETE', 260, 44, orbitron);
  ctx.fillStyle = '#ffffff';
  fitted(ctx, 'CERTIFICATE OF VOLUNTEERING', 390, 92, orbitron);
  ctx.fillStyle = '#9cc8ff';
  fitted(ctx, 'AND STATEMENT OF IMPACT', 470, 46, orbitron);
  ctx.fillStyle = '#c0d2ec';
  fitted(ctx, 'This certifies that', 610, 42, inter);
  ctx.fillStyle = '#ffffff';
  fitted(ctx, certificateName(data.volunteer) || 'Your name', 750, 112, orbitron);
  ctx.strokeStyle = '#ff9c54';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(500, 800);
  ctx.lineTo(CERT_WIDTH - 500, 800);
  ctx.stroke();
  ctx.fillStyle = '#d7e7fc';
  ctx.font = inter(48);
  wrap(ctx, certificateStatement(data.nonprofit), 910, 1600, 72);
  ctx.fillStyle = '#9cc8ff';
  fitted(ctx, 'Thank you. Your work was for people you may never meet.', 1140, 40, inter);

  // Signature block, left. Date and id, right.
  if (signature) {
    const scale = Math.min(520 / signature.width, 190 / signature.height);
    const w = signature.width * scale;
    const h = signature.height * scale;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(590 - w / 2 - 20, 1420 - h - 20, w + 40, h + 30);
    ctx.drawImage(signature, 590 - w / 2, 1420 - h - 10, w, h);
  } else {
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = '#f5b942';
    ctx.strokeRect(330, 1250, 520, 170);
    ctx.setLineDash([]);
    ctx.fillStyle = '#f5b942';
    ctx.font = orbitron(34);
    ctx.fillText('SIGNATURE PENDING', 590, 1348);
  }
  ctx.strokeStyle = '#c0d2ec';
  ctx.lineWidth = 2;
  for (const x of [590, CERT_WIDTH - 590]) {
    ctx.beginPath();
    ctx.moveTo(x - 280, 1445);
    ctx.lineTo(x + 280, 1445);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = inter(38);
  ctx.fillText('Jian Roachell', 590, 1490);
  ctx.fillText(certificateDate(data.completedOn), CERT_WIDTH - 590, 1420);
  ctx.fillStyle = '#9cc8ff';
  ctx.font = inter(30);
  ctx.fillText('Founder, NYC DSSG', 590, 1532);
  ctx.fillText('Date completed', CERT_WIDTH - 590, 1490);
  ctx.fillText('Data Diplomats for Nonprofits (NYC DSSG) · nyc-dssg.org', mid, 1592);
  if (data.certificateId) ctx.fillText(`Certificate ${data.certificateId}`, CERT_WIDTH - 590, 1532);

  if (preview) {
    ctx.save();
    ctx.translate(mid, CERT_HEIGHT / 2);
    ctx.rotate(-Math.PI / 7);
    ctx.fillStyle = 'rgba(255, 156, 84, 0.2)';
    ctx.font = orbitron(190);
    ctx.fillText('PREVIEW ONLY', 0, 0);
    ctx.restore();
  }
}
