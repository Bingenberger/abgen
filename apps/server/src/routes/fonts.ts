import type { FastifyPluginAsync } from 'fastify';
import { availableFonts, FONTS, FONT_IDS } from '@abgen/model';

/**
 * `GET /api/fonts` – Allowlist mit Lizenzangaben. Der Editor lädt die Dateien
 * statisch, der PDF-Dienst braucht die Liste zum Einbetten.
 */
export const fontRoutes: FastifyPluginAsync = async (app) => {
  app.get('/api/fonts', async () => ({
    available: availableFonts().map(({ id, entry }) => ({
      id,
      name: entry.name,
      purpose: entry.purpose,
      cssFamily: entry.cssFamily,
      files: entry.files,
      license: entry.license,
    })),
    pending: FONT_IDS.filter((id) => FONTS[id].status === 'pending').map((id) => ({
      id,
      name: FONTS[id].name,
      reason: FONTS[id].pendingReason,
    })),
  }));
};
