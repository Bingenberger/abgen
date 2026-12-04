import { backend as selected } from '#backend';
import type { Backend } from './types.js';

/** Server- oder Browser-Umsetzung, je nach Build (siehe `backendAlias` in vite.config.ts). */
export const backend: Backend = selected;
