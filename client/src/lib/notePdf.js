// Builds a branded A4 PDF of one note. Loaded only when someone asks for a download.
import { jsPDF } from 'jspdf';
import regularUrl from '../assets/instrument-400.ttf?url';
import boldUrl from '../assets/instrument-700.ttf?url';

const BLUE = '#1d43d8', INK = '#10162b', MUTED = '#566079', LINE = '#e3e7f1', SOFT = '#f3f5fb';
const PAGE_W = 210, PAGE_H = 297, LEFT = 20, WIDTH = 170, BOTTOM = 274, MM_PER_PT = 25.4 / 72;
// Characters the embedded font can draw. Any other script is drawn by the browser as a picture.
const PLAIN = /^[\u0000-\u024F\u2010-\u2027\u20AC\u2122]*$/;

const canvas = document.createElement('canvas');
const pen = canvas.getContext('2d');
const fontFor = (px, bold) => `${bold ? 700 : 400} ${px}px "Instrument Sans Variable", sans-serif`;

async function base64(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load the PDF font. Check your connection and try again.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

// Wraps one paragraph to a width in mm, breaking very long words.
function wrap(text, size, bold, width) {
  pen.font = fontFor(100, bold);
  const fits = (value) => (pen.measureText(value).width / 100) * size * MM_PER_PT <= width;
  const lines = [];
  let line = '';
  for (const word of text.split(/(\s+)/)) {
    if (fits(line + word)) { line += word; continue; }
    if (line.trim()) lines.push(line.trimEnd());
    line = '';
    if (!word.trim()) continue;
    for (const letter of word) {
      if (!fits(line + letter)) { lines.push(line); line = ''; }
      line += letter;
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

// Draws one line with its baseline at y.
function draw(doc, text, x, y, { size = 11, bold = false, color = INK, align = 'left' } = {}) {
  if (PLAIN.test(text)) {
    doc.setFont('Instrument', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
    doc.text(text, x, y, { align });
    return;
  }
  const px = 48, mm = (size * MM_PER_PT) / px;
  pen.font = fontFor(px, bold);
  canvas.width = Math.ceil(pen.measureText(text).width) + 4;
  canvas.height = px * 2;
  pen.font = fontFor(px, bold);
  pen.fillStyle = color;
  pen.fillText(text, 2, px * 1.35);
  const w = canvas.width * mm;
  doc.addImage(canvas.toDataURL('image/png'), 'PNG', align === 'right' ? x - w : x, y - px * 1.35 * mm, w, canvas.height * mm, undefined, 'FAST');
}

function logo(doc, x, y) {
  doc.setFillColor('#ffffff').roundedRect(x, y, 2.6, 5.2, 0.8, 0.8, 'F');
  doc.setFillColor('#9fb8ff').roundedRect(x + 3.4, y + 2.6, 2.6, 5.8, 0.8, 0.8, 'F');
  doc.setFillColor('#ffffff').roundedRect(x + 6.8, y, 2.6, 3.7, 0.8, 0.8, 'F');
}

export async function downloadNotePdf({ title, body, subject, updatedAt }) {
  const [regular, bold] = await Promise.all([base64(regularUrl), base64(boldUrl)]);
  await document.fonts?.ready;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.addFileToVFS('r.ttf', regular);
  doc.addFont('r.ttf', 'Instrument', 'normal');
  doc.addFileToVFS('b.ttf', bold);
  doc.addFont('b.ttf', 'Instrument', 'bold');
  const name = title.trim() || 'Untitled note';
  const date = new Date(updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  // Cover band.
  doc.setFillColor(BLUE).rect(0, 0, PAGE_W, 30, 'F');
  logo(doc, LEFT, 11);
  draw(doc, 'Termwise', LEFT + 13, 18, { size: 17, bold: true, color: '#ffffff' });
  draw(doc, 'Study notes', PAGE_W - LEFT, 18, { size: 10, color: '#ffffff', align: 'right' });

  let y = 47;
  const space = (needed) => {
    if (y + needed <= BOTTOM) return;
    doc.addPage();
    doc.setFillColor(BLUE).rect(0, 0, PAGE_W, 4, 'F');
    y = 22;
  };
  const block = (text, { indent = 0, size = 11, bold: heavy = false, leading = 6.2, color = INK, mark } = {}) => {
    wrap(text, size, heavy, WIDTH - indent).forEach((line, index) => {
      space(leading);
      if (index === 0 && mark === 'bullet') doc.setFillColor(BLUE).circle(LEFT + indent - 3.6, y - 1.3, 0.8, 'F');
      else if (index === 0 && mark) draw(doc, mark, LEFT + indent - 2, y, { size, bold: true, color: BLUE, align: 'right' });
      draw(doc, line, LEFT + indent, y, { size, bold: heavy, color });
      y += leading;
    });
  };

  block(name, { size: 24, bold: true, leading: 10.5 });
  // Subject and date.
  const color = subject ? getComputedStyle(document.documentElement).getPropertyValue(`--c-${subject.color}`).trim() || BLUE : MUTED;
  doc.setFillColor(color).circle(LEFT + 1.4, y - 1.2, 1.4, 'F');
  draw(doc, subject?.name ?? 'No subject', LEFT + 5, y, { size: 10.5, bold: true });
  draw(doc, `Updated ${date}`, PAGE_W - LEFT, y, { size: 10, color: MUTED, align: 'right' });
  y += 5;
  doc.setDrawColor(LINE).setLineWidth(0.4).line(LEFT, y, PAGE_W - LEFT, y);
  y += 10;

  // The note itself. "#" lines become headings, "-" and "1." lines become lists.
  for (const raw of (body.trim() || 'Nothing written yet.').replace(/\t/g, '    ').split(/\r?\n/)) {
    const line = raw.trimEnd();
    const heading = line.match(/^(#{1,3})\s+(.*)/);
    const item = line.match(/^\s*(?:([-*•])|(\d{1,3}[.)]))\s+(.*)/);
    if (!line) y += 3.5;
    else if (heading) {
      y += 2;
      space(20);
      const size = 17 - heading[1].length * 1.5;
      block(heading[2], { size, bold: true, leading: 7.5 });
      y += 1;
    } else if (item) block(item[3], { indent: 8, mark: item[2] ?? 'bullet' });
    else block(line);
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFillColor(SOFT).rect(0, PAGE_H - 15, PAGE_W, 15, 'F');
    const short = wrap(name, 9, false, 120);
    draw(doc, short.length > 1 ? `${short[0]}…` : name, LEFT, PAGE_H - 6, { size: 9, color: MUTED });
    draw(doc, `Page ${page} of ${pages}`, PAGE_W - LEFT, PAGE_H - 6, { size: 9, color: MUTED, align: 'right' });
  }
  const file = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'note';
  doc.save(`${file}.pdf`);
}
