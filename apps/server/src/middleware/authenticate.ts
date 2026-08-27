import type { FastifyReply, FastifyRequest } from "fastify";
import { unauthorized } from "../lib/errors.js";
import { verifyAccessToken } from "../lib/tokens.js";

export async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw unauthorized();
  }
  const token = header.slice("Bearer ".length);
  try {
    request.user = verifyAccessToken(token);
  } catch {
    throw unauthorized("Tu sesión expiró. Vuelve a iniciar sesión.");
  }
}
