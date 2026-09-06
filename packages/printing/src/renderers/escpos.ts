import type { TicketDocument, TicketOp } from "../document.js";

/**
 * Subconjunto de CP858 necesario para español (acentos, ñ, ¿, ¡). Fuera de
 * este mapa, cualquier carácter con código > 127 se sustituye por "?": mejor
 * un ticket con un carácter raro que un byte que la impresora interprete
 * como otro símbolo (§10 — "Atendió" saliendo como "Atendió" es justo el
 * bug que este mapa evita).
 */
const CP858: Record<string, number> = {
  ü: 0x81, é: 0x82, ç: 0x87, ë: 0x89, ï: 0x8b, Ä: 0x8e, É: 0x90,
  Ö: 0x99, Ü: 0x9a, á: 0xa0, í: 0xa1, ó: 0xa2, ú: 0xa3, ñ: 0xa4, Ñ: 0xa5,
  "¿": 0xa8, "¡": 0xad, Á: 0xb5, "¢": 0xbd, "¥": 0xbe, "£": 0x9c, Ê: 0xd2, Ë: 0xd3,
  È: 0xd4, Í: 0xd6, Î: 0xd7, Ï: 0xd8, Ó: 0xe0, ß: 0xe1, Ô: 0xe2, Ò: 0xe3,
  Ú: 0xe9,
};

function encodeCp858(text: string): Buffer {
  const bytes: number[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0x3f;
    if (code < 128) {
      bytes.push(code);
    } else {
      bytes.push(CP858[ch] ?? 0x3f);
    }
  }
  return Buffer.from(bytes);
}

function wrapPlain(text: string, width: number): string[] {
  if (text.length <= width) return [text];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > width) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function justifyRow(left: string, right: string, width: number): string {
  const leftWidth = Math.max(0, width - right.length - 1);
  const clippedLeft = left.length > leftWidth ? `${left.slice(0, Math.max(0, leftWidth - 1))}…` : left;
  const gap = width - clippedLeft.length - right.length;
  return clippedLeft + " ".repeat(Math.max(1, gap));
}

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

const ALIGN_CODE = { left: 0, center: 1, right: 2 } as const;

/** Página de códigos PC858 en la tabla de Epson (§10 — TM-T20: ESC t 19). */
const CODEPAGE_PC858 = 19;

function opBytes(op: TicketOp, width: number): Buffer[] {
  const parts: Buffer[] = [];

  switch (op.type) {
    case "line": {
      parts.push(Buffer.from([ESC, 0x61, ALIGN_CODE[op.align ?? "left"]]));
      if (op.bold) parts.push(Buffer.from([ESC, 0x45, 1]));
      if (op.size === "double") parts.push(Buffer.from([GS, 0x21, 0x11]));
      for (const wrapped of wrapPlain(op.text, width)) {
        parts.push(encodeCp858(wrapped), Buffer.from([LF]));
      }
      if (op.size === "double") parts.push(Buffer.from([GS, 0x21, 0x00]));
      if (op.bold) parts.push(Buffer.from([ESC, 0x45, 0]));
      break;
    }
    case "row": {
      parts.push(Buffer.from([ESC, 0x61, 0]));
      if (op.bold) parts.push(Buffer.from([ESC, 0x45, 1]));
      parts.push(encodeCp858(justifyRow(op.left, op.right, width)), encodeCp858(op.right), Buffer.from([LF]));
      if (op.bold) parts.push(Buffer.from([ESC, 0x45, 0]));
      break;
    }
    case "rule":
      parts.push(Buffer.from([ESC, 0x61, 0]), encodeCp858("-".repeat(width)), Buffer.from([LF]));
      break;
    case "feed":
      parts.push(Buffer.from(new Array(op.lines ?? 1).fill(LF)));
      break;
    case "cut":
      // GS V 66 0 — corte parcial, sin avance extra de papel (§10).
      parts.push(Buffer.from([GS, 0x56, 66, 0]));
      break;
    case "drawer":
      // ESC p 0 25 250 — pulso por el puerto DK, solo al cobrar en efectivo (§10).
      parts.push(Buffer.from([ESC, 0x70, 0, 25, 250]));
      break;
  }

  return parts;
}

/** Renderiza un TicketDocument a los bytes ESC/POS crudos que espera la impresora (§10). */
export function renderEscPos(doc: TicketDocument): Buffer {
  const parts: Buffer[] = [
    Buffer.from([ESC, 0x40]), // inicializa la impresora
    Buffer.from([ESC, 0x74, CODEPAGE_PC858]),
  ];

  for (const op of doc.ops) {
    parts.push(...opBytes(op, doc.charsPerLine));
  }

  return Buffer.concat(parts);
}
