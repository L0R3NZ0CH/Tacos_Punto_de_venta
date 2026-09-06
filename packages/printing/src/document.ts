/**
 * Representación abstracta de un ticket (§10 del plan): un TicketDocument no
 * sabe nada de ESC/POS ni de texto plano. Cada renderer (escpos.ts, text.ts)
 * interpreta la misma lista de operaciones a su manera, así que agregar un
 * renderer nuevo (p. ej. HTML para vista previa) no toca los templates.
 */
export type TicketAlign = "left" | "center" | "right";
export type TicketTextSize = "normal" | "double";

export type TicketOp =
  | { type: "line"; text: string; align?: TicketAlign; bold?: boolean; size?: TicketTextSize }
  | { type: "row"; left: string; right: string; bold?: boolean }
  | { type: "rule" }
  | { type: "feed"; lines?: number }
  | { type: "cut" }
  | { type: "drawer" };

export interface TicketDocument {
  charsPerLine: number;
  ops: TicketOp[];
}

export class TicketBuilder {
  private ops: TicketOp[] = [];

  constructor(private readonly charsPerLine: number) {}

  line(text: string, opts: { align?: TicketAlign; bold?: boolean; size?: TicketTextSize } = {}): this {
    this.ops.push({ type: "line", text, ...opts });
    return this;
  }

  center(text: string, opts: { bold?: boolean; size?: TicketTextSize } = {}): this {
    return this.line(text, { ...opts, align: "center" });
  }

  row(left: string, right: string, opts: { bold?: boolean } = {}): this {
    this.ops.push({ type: "row", left, right, ...opts });
    return this;
  }

  rule(): this {
    this.ops.push({ type: "rule" });
    return this;
  }

  feed(lines = 1): this {
    this.ops.push({ type: "feed", lines });
    return this;
  }

  cut(): this {
    this.ops.push({ type: "cut" });
    return this;
  }

  drawer(): this {
    this.ops.push({ type: "drawer" });
    return this;
  }

  build(): TicketDocument {
    return { charsPerLine: this.charsPerLine, ops: this.ops };
  }
}
