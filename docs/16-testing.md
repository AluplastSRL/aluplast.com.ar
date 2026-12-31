# Testing

> Requisitos iniciales. Cómo se prueba hoy está en [pruebas.md](pruebas.md).

Vitest integración con PostgreSQL aislado y Playwright para recorridos críticos. Probar catálogo/filtros, combinaciones válidas e inválidas, pedido de presupuesto, precio por color, errores de proveedor, duplicados, permisos y publicación. Mocks Cloudinary/Brevo/R2; ninguna llamada real en CI. Happy paths y errores relevantes, sin cobertura arbitraria ni duplicación de tests. Smoke staging con sandbox y datos ficticios. CI sin credenciales productivas.
