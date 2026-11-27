import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Pendiente: generar los tipos de Supabase (supabase gen types) y reemplazar
      // los `any` de las respuestas de la base. Mientras tanto, advertencia.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Scripts sueltos de diagnóstico/pruebas manuales (no forman parte de la app)
    "scratch/**",
    "scripts/**",
    "test*.js",
    "check_*.{js,ts}",
    "force-*.js",
    "fix_*.js",
    "patch_*.ts",
    "setup-*.ts",
  ]),
]);

export default eslintConfig;
