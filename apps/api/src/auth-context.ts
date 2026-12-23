import type { AuthPrincipal } from './db/store.js';

declare module 'fastify' {
  interface FastifyRequest {
    authPrincipal?: AuthPrincipal;
    authSessionAuth?: boolean;
  }
}

export {};
