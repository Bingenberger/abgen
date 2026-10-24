import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://abgen:abgen@localhost:5432/abgen',
  },
  casing: 'snake_case',
  verbose: true,
  strict: true,
});
