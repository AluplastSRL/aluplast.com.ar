# Pedido del cliente, 30/12/2026

Resumen y contraste del mensaje enviado por la persona responsable de la renovación en Aluplast. **En análisis:** no reemplaza a `docs/31` hasta que se aprueben los cambios. Los nombres de los contactos no se copian porque el repositorio es público.

## Cambios contra lo aprobado

| ID | Pedido | Hoy | Tratamiento |
|---|---|---|---|
| P01 | Design sin compra directa ni carrito; la consulta deriva a WhatsApp | `docs/31` aprueba carrito, transferencia, Mercado Pago y comprobantes | **Requiere decisión.** Afecta 01, 03, 06, 08, 10, 12, 15, 19, 22, 23, 25 (F10-01, F10-02) y 28 |
| P02 | Solo los sillones muestran precio, que varía según el color | Design con precios en general | Precio por variante y visibilidad por producto. Falta la lista (D03) |
| P03 | «Cotizar» en la ficha pide medidas y envía | Carrito de presupuesto con varios productos | Propuesta: cotizar desde la ficha y permitir sumar otros productos al mismo envío |
| P04 | Destino del envío a definir: correo, planilla o CRM | Panel, aviso por correo y exportación CSV/PDF, ya aprobados | Propuesta: mantener lo aprobado, cubre los tres usos sin contratar un CRM |
| P05 | Proyectos sin categorías: primeros N y «ver más» | Proyectos categorizados (03, 31) | Cambiar. Las tres páginas por tipo actuales necesitan redirección |
| P06 | Servicios como sección propia | Servicios dentro de Nosotros (01, 31) | Cambiar. El pedido no menciona Nosotros |
| P07 | Paleta blanco, negro y gris; rojo en botones; azul en logo y acentos | Propuesta visual v3 en azul marino | Rehacer la paleta |
| P08 | Design más cálido, «Aluplast» en blanco y «Design» en verde | Propuesta visual v3 en grafito | Rehacer la paleta. Falta el logo con ese verde |
| P09 | Preguntas frecuentes, reseñas de Google y franja de trayectoria | Reseñas previstas; el resto no | Sumar. Las preguntas y respuestas las aporta o valida el cliente |

## Inicio institucional, en orden

1. Portada a pantalla completa con video exterior de la fábrica e imagen estática de respaldo.
2. Categorías destacadas y botón al catálogo completo.
3. Aluplast Design.
4. Proyectos o productos destacados, a definir. Propuesta: proyectos, porque las categorías ya muestran productos.
5. Reseñas de Google en HTML.
6. Novedades desde redes, con caché.
7. Video del interior de la fábrica, con carga diferida.
8. Empresas que confían en Aluplast.

Sugeridos por el cliente: franja de trayectoria (desde 1970, más de 80 personas, más de 5.000 m²) y preguntas frecuentes. No figuran el buscador ni el bloque «se nota» del sitio anterior.

## Catálogo y fichas

- Grilla de tarjetas limpias y configurador en la ficha propia de cada producto.
- Aberturas: selector Gamma (baja), Mónaco (media) y Mediterránea (alta) que cambia la foto. Solo puertas y ventanas.
- Video de funcionamiento bajo demanda, colores y texturas integrados, productos recomendados y botón «Cotizar».
- Características: material, tipo de apertura, corte de perfil a 45° o 90° y tipo de vidrio.
- Vidrios: videos que comparan la rotura de vidrios de seguridad y comunes.
- Design: sillones, pérgolas, barras y reposeras, ampliable.
- El mensaje de confirmación solicitado es: «Presupuesto enviado, te contactará un asesor con el presupuesto realizado. En caso de querer solicitar un presupuesto personalizado, por favor contactar al WhatsApp: 3446 63-5566». Pendiente de adaptar al trato de usted de la interfaz.

## URLs duplicadas: origen encontrado

Según `data/legacy/urls.jsonl`:

- **Puerta Balcón no está duplicada:** tiene una sola URL (`puertabalcon.html`) y figura en dos categorías, Puertas y Ventanas.
- **14 subcategorías responden en dos rutas,** con la superior y sin ella. Ejemplo: `/aberturas/puertas` y `/puertas`. Las 14 rutas largas responden 200 y están fuera del sitemap.
- **Una ficha de Design responde con y sin `.html`:** `sillonsimplealuminiosoft`.
- **Las 10 fichas de Muebles existen en los dos catálogos** con el mismo slug (D04).
- **Títulos repetidos o equivocados:** `/puertas` se titula «línea elite».

Solución: una URL por producto y por categoría, pertenencia a categorías sin generar rutas, filtros que no crean páginas indexables, canonical y redirección 301 de cada variante.

## Buscadores e IA

- El `robots.txt` de la copia local permite todos los rastreadores. Falta revisar las reglas de Cloudflare, con acceso autorizado a la cuenta.
- El contenido clave (qué se fabrica, para quién, planta, sucursales y trayectoria) va en texto HTML y en datos estructurados.

## Teléfonos y sucursales

| Punto | Informado ahora | Sitio anterior | Observación |
|---|---|---|---|
| WhatsApp general | 3446 63-5566 | 3446 59-8417 | Cambia |
| Urdinarrain | 3446 41-3909 | 3446 48-0213 | Cambia |
| Gualeguaychú | 3446 63-1295 | 3446 42-4528 | Mismo número que Gualeguay |
| Gualeguay | 3446 63-1295 | 3446 63-6419 | Mismo número que Gualeguaychú |
| Concepción del Uruguay | 3446 35-4009 | 3442 44-8001 | Cambia |
| Colón | 3446 60-4155 | 3447 42-7831 | Cambia |
| Concordia | 3446 37-4867 | 3446 50-7870 | Cambia |
| Villa Elisa | 3446 60-2865 | 3446 60-2865 | Falta la dirección |
| Zona Norte, Buenos Aires | 3446 63-6419 | No figura | Nueva. Usa el número anterior de Gualeguay. Falta la dirección |

## Preguntas para el cliente

1. ¿Gualeguay y Gualeguaychú comparten número, y el de Zona Norte es correcto?
2. ¿Los teléfonos fijos anteriores se mantienen junto a los nuevos?
3. Direcciones de Villa Elisa y Zona Norte, y horarios de todos los puntos.
4. «Puerta Rebatir» y «Modelos - Puertas Exterior» están publicadas y no figuran en la lista de puertas. ¿Siguen?
5. ¿Siguen Cortavistas y Toldos, publicados y no mencionados?
6. ¿Qué barandas son para balcón y cuáles para pileta?
7. Foto de cada abertura en cada línea, video de funcionamiento, y colores disponibles por línea.
8. Pérgolas, barras y reposeras: no hay contenido publicado. ¿Fotos, medidas y fecha?
9. Lista de precios de sillones por color, moneda, impuestos y vigencia.
10. Logo de Design con «Design» en verde, en vectorial, y videos originales de la fábrica por fuera y por dentro.
11. Accesos a Google Business y a Facebook e Instagram para reseñas y publicaciones.
