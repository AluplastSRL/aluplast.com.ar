# Convenciones verificadas en Hospeda — 29/12/2026
Fuentes consultadas en rama main: https://github.com/qazuor/hospeda/blob/main/CLAUDE.md ; https://github.com/qazuor/hospeda/blob/main/package.json ; https://github.com/qazuor/hospeda/blob/main/biome.json ; https://github.com/qazuor/hospeda/blob/main/turbo.json . Revisión de estos archivos, no auditoría integral del repositorio.

## Adoptar
- TypeScript strict, sin any; named exports salvo exigencia de framework; RO-RO; máximo 500 líneas por archivo; JSDoc en exports; Zod en fronteras; async/await, readonly cuando corresponda, import type.
- Componentes PascalCase.tsx/.astro, utilidades kebab-case.ts, sufijos .schema.ts, .model.ts, .service.ts; tests .test.ts/.tsx en test/ con AAA. Regresión antes de corregir bugs. No .only ni skip incondicional.
- Biome compartido, pnpm fijado por packageManager, lockfile congelado, Turbo con dependencias e inputs explícitos. Hospeda declara Node >=22.19 y pnpm 11.x; verificar compatibilidad y fijar versiones para Aluplast al bootstrap.
- Separar schemas, db, service-core, config, media, email, payments, design-tokens, logger y UI según necesidad; no crear paquetes vacíos. API pública y admin separadas. No copiar lógica de turismo, billing, mobile ni CLI hops.
- CI: lint, typecheck, tests críticos, build con fixtures. Tests locales dirigidos a cambios. No adoptar objetivo 90% de Hospeda: prevalece decisión de cobertura selectiva de Aluplast.
- Hospeda usa despliegue manual de producción en Coolify; Aluplast conserva staging automático y producción con aprobación explícita.

## Guardas a adaptar
Hospeda declara check:cloudinary-isolation, check:bare-cloudinary-img y check:local-media-placeholders en package.json. Inspeccionar implementación antes de portar; no se ha revisado su código. Exigir adapter único, fixtures locales, bloqueo de red hacia Cloudinary en pruebas/build y ausencia de credenciales reales. Probar que el guard falla ante una llamada o URL remota indebida. No bloquear URLs de entrega legítimas en runtime.
