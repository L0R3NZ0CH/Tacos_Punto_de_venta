import net from "node:net";

/** target tiene forma "host:puerto", p. ej. "192.168.1.50:9100" (puerto RAW estándar de impresoras de red). */
function parseTarget(target: string): { host: string; port: number } {
  const [host, portText] = target.split(":");
  const port = Number(portText ?? 9100);
  if (!host || !Number.isFinite(port)) {
    throw new Error(`Destino de impresora de red inválido: "${target}". Usa el formato host:puerto, ej. 192.168.1.50:9100.`);
  }
  return { host, port };
}

/**
 * Envía los bytes crudos a una impresora de red (driver "network", §10) vía
 * un socket TCP directo al puerto RAW — sin protocolo de impresión de por
 * medio, la impresora interpreta el ESC/POS tal cual llega.
 */
export function printOverNetwork(target: string, buffer: Buffer, timeoutMs = 5000): Promise<void> {
  const { host, port } = parseTarget(target);

  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    let settled = false;

    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      reject(error);
    };

    socket.setTimeout(timeoutMs);
    socket.once("timeout", () => fail(new Error(`Tiempo de espera agotado conectando con la impresora en ${target}.`)));
    socket.once("error", (err) => fail(new Error(`No se pudo conectar con la impresora en ${target}: ${err.message}`)));

    socket.connect(port, host, () => {
      socket.write(buffer, (err) => {
        if (err) return fail(err);
        socket.end();
      });
    });

    socket.once("close", () => {
      if (settled) return;
      settled = true;
      resolve();
    });
  });
}
