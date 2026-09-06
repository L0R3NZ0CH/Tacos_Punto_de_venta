import type { TicketDocument } from "../document.js";

function wrap(text: string, width: number): string[] {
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

function align(text: string, width: number, mode: "left" | "center" | "right"): string {
  if (text.length >= width) return text;
  const pad = width - text.length;
  if (mode === "right") return " ".repeat(pad) + text;
  if (mode === "center") {
    const left = Math.floor(pad / 2);
    return " ".repeat(left) + text + " ".repeat(pad - left);
  }
  return text;
}

/**
 * Renderiza a texto plano monoespaciado, tal como saldría de la impresora
 * pero sin comandos de control (§10). Sirve para la vista previa en pantalla
 * y para las pruebas unitarias de los templates.
 */
export function renderText(doc: TicketDocument): string {
  const lines: string[] = [];
  const width = doc.charsPerLine;

  for (const op of doc.ops) {
    switch (op.type) {
      case "line":
        for (const wrapped of wrap(op.text, width)) {
          lines.push(align(wrapped, width, op.align ?? "left"));
        }
        break;
      case "row": {
        const right = op.right;
        const leftWidth = Math.max(0, width - right.length - 1);
        const left = op.left.length > leftWidth ? `${op.left.slice(0, Math.max(0, leftWidth - 1))}…` : op.left;
        const gap = width - left.length - right.length;
        lines.push(left + " ".repeat(Math.max(1, gap)) + right);
        break;
      }
      case "rule":
        lines.push("-".repeat(width));
        break;
      case "feed":
        for (let i = 0; i < (op.lines ?? 1); i++) lines.push("");
        break;
      case "cut":
      case "drawer":
        break;
    }
  }

  return lines.join("\n");
}
