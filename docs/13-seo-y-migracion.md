# SEO y migración
Inventariar URLs y metadatos existentes, pedir Search Console/Analytics o configurar cuentas nuevas del cliente. Reglas de URL: sin `.html`, siempre con barra final, una sola URL por producto y por categoría. Un producto puede estar en varias categorías sin sumar rutas, y los filtros no crean páginas indexables.

Antes de eliminar una duplicada o elegir la definitiva, revisar en Search Console cuáles están indexadas, sus clics y sus enlaces, y qué canónica eligió Google. Con ese dato se completa `data/legacy/redirects.csv`. Los casos conocidos están en `docs/32`.

Los rastreadores de buscadores e IA no deben quedar bloqueados por robots, firewall ni Cloudflare. El contenido clave va en texto HTML.

Mapear redirecciones 301 individuales, directas y sin cadenas, conservar URLs útiles, canonical, sitemap, robots, Open Graph y datos estructurados verificables. No indexar staging; proteger con autenticación. Validar enlaces, imágenes, status HTTP y redirecciones antes del corte. Monitorear indexación y errores después. No inventar reseñas ni precios en datos estructurados.
