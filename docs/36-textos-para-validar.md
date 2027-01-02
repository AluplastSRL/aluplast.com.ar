# Textos para validar con Aluplast

**Estado: borrador. Nada de esto está publicado.** Las preguntas y los datos de las empresas se cargan con `pnpm legacy:load` solo en entornos de prueba. Una empresa que ya estaba cargada no cambia: sus datos se completan en el panel. Cada texto sale solo de lo que Aluplast ya tiene publicado en su sitio: nombres de productos, servicios y sucursales. Alguien de Aluplast tiene que leerlos, corregirlos y cargarlos en el panel. Donde falta un dato, lo dice.

Para qué sirven: hoy ninguna categoría tiene descripción y las preguntas frecuentes de prueba están sin validar. Son los textos que más usan los buscadores y los asistentes para entender qué ofrece la empresa.

## Cómo se cargan
- **Categorías:** en el panel, «Categorías», el campo «Descripción». El texto aparece debajo del título de la página y en el resultado del buscador.
- **Preguntas:** en «Preguntas frecuentes». Si el «Tema» es igual al nombre de una categoría, la pregunta aparece en esa categoría. Sin tema, aparece en el inicio.

## Categorías

| Categoría | Borrador |
|---|---|
| Aberturas | Ventanas y puertas Aluplast: corredizas, de rebatir, oscilobatientes, proyectantes, banderola, desplazables y de paño fijo, puertas balcón, pivotantes, plegadizas y vaivén, y modelos de puertas exteriores. |
| Ventanas | Ventanas corredizas, de rebatir, oscilobatientes, proyectantes, desplazables, banderola y de paño fijo, y puertas balcón. |
| Puertas | Puertas balcón, pivotantes, plegadizas, plegadizas vidriadas y vaivén. |
| Puertas interior | Puertas interiores de las líneas 2000, 2006, Elite, Masonite y Clásica, y línea F30 resistente al fuego. |
| Mamparas de baño | Mamparas de vidrio para ducha y bañera: paños fijos, puertas rebatibles, frontales corredizos, esquineros, plegadizas y boxes de tres caras. |
| Barandas | Barandas de la línea Frente Integral y de los sistemas BBA, SP, SPL y SPU. |
| Vidrios | Doble vidrio hermético (DVH), templado, laminado, Blindex acústico, antirrobo y de control solar, Profilit y vidrios decorativos VIIO. |
| Control solar | Cortinas de interior, cortinas de enrollar, celosías, postigos, cortavistas y toldos. |
| Cortinas interior | Cortinas roller, roller dúo, celulares, Nantucket, horizontales de aluminio y de madera, paneles orientales y toldos. |
| Postigos aluminio | Celosías, postigos y cortinas de enrollar de tablilla fija o regulable, y cortavistas. |
| Fachadas vidriadas | Sistemas Frame, Frente Integral, Frente Vidriado y Vidrio Corrido, y parasoles. |
| Puertas garaje | Portones levadizos, enrollables y corredizos, de riel lineal o curvo. |
| Muebles | Sillones y muebles de exterior de las líneas NET, SOFT y Cúbica, en aluminio con tres terminaciones y telas a elección. |

Para confirmar:
- Si las mamparas son todas de vidrio y si sirven tanto para ducha como para bañera.
- Qué significan BBA, SP, SPL y SPU, para explicarlos.
- Si los toldos corresponden a «Cortinas interior», donde están publicados hoy.

## Preguntas que ya se pueden responder

| Pregunta | Borrador de respuesta | De dónde sale |
|---|---|---|
| ¿A qué zonas llegan? | Con flota propia y técnicos especializados llegamos a obras en Entre Ríos, Buenos Aires, Santa Fe y zonas aledañas. También hacemos envíos a todo el país. | Servicio «Logística e instalación» |
| ¿Hacen la instalación? | Sí. El servicio va desde la planificación hasta la colocación final. | Servicio «Logística e instalación» |
| ¿Me ayudan a elegir la abertura? | Sí. Un equipo de arquitectos y diseñadores ayuda a definir las aberturas más adecuadas para cada proyecto. | Servicio «Asesoramiento profesional integral» |
| ¿Dónde puedo ver los productos? | En los showrooms de Entre Ríos. La dirección y el teléfono de cada uno están en «Sucursales». | Servicio «Showrooms» y sucursales |
| ¿Dónde se fabrican? | En la planta industrial de Urdinarrain, Entre Ríos. | Sucursal «Planta industrial» |
| ¿Cómo pido un presupuesto? | Elija los productos en el catálogo, agréguelos a «Mi pedido» y envíelo. Un vendedor lo contacta. También puede escribir por WhatsApp. | Funcionamiento del sitio |
| ¿Qué fabrica Aluplast? | Ver `plan-faqs.ts` | Categorías del catálogo |
| ¿En qué colores se hacen las aberturas? | Ver `plan-faqs.ts` | Página «Colores» |
| ¿Qué tipos de vidrio ofrecen? | Ver `plan-faqs.ts` | Productos de «Vidrios» |
| ¿Puedo pagar en el sitio? | No. El pedido es una solicitud de presupuesto: un vendedor confirma el precio y las condiciones. | Funcionamiento del sitio |

La redacción completa está en `scripts/legacy-catalog/src/load/plan-faqs.ts`. El año 1970 y los 5.000 m² salen de `docs/32`.

## Empresas que confían en Aluplast
El sitio anterior publica los logos sin nombre ni enlace. Los nombres se leyeron de cada logo y los sitios se buscaron a mano el 02/01/2027. Están en `plan-partners.ts`. Confirmar los 27 enlaces y completar:
- **Sin sitio encontrado:** Sarandí, Agrinsur, Hornus, Imperial Cord, Cardenal Constructora y Agrother.
- **Con dudas, sin cargar:** Baci (`baci.com.ar`) y Rontaltex (`rontaltex.com.ar`).
- **Sin identificar:** el logo azul con las letras CPS.

## Filtros del catálogo
- **Apertura**, en puertas y ventanas: se leyó del nombre de cada producto («Ventana Corrediza», «Puerta Pivotante») y solo está en los datos de prueba. Confirmar los valores y completar los productos que no la dicen: «Puerta Balcón» y «Modelos - Puertas Exterior».
- **Estructura y Tela**, en Muebles: salen de los colores de cada producto.
- «Tipo de Puerta» no se muestra: sus dos valores tienen los mismos seis productos.
- ¿Qué otros filtros sirven? Por ejemplo, tipo de vidrio o ambiente. Se cargan en el panel, en Atributos.

## Líneas y colores de puertas y ventanas
Están solo en los datos de prueba (`opening-choices.ts`). Confirmar:
- **Colores:** el sitio anterior muestra los 16 colores de estructura para las aberturas en general, sin decir cuáles tiene cada una. Se cargaron todos en las 14. ¿Hay alguno que no esté en todas, o que dependa de la línea?
- **Líneas:** salen de lo publicado en cada producto. «Puerta Pivotante» no las nombra: se supuso que tiene Gamma, Mónaco y Mediterránea.
- **Herrero:** las puertas plegadizas se publican en Gamma y Herrero. Falta su prestación.
- **Prestación:** se muestra baja para Gamma, media para Mónaco y alta para Mediterránea. ¿Son las palabras correctas?
- **Muebles:** la ficha no pide medidas. ¿Se fabrican a medida?
- **Modelos de Línea 5000:** tres llevan una ventaja como nombre («Segura y Funcional», «Apertura hacia el exterior» y «Ventilación eficiente»). ¿Cómo se llaman?
- **Fotos:** cuál corresponde a cada línea y a cada modelo.

## Preguntas que solo puede responder Aluplast
- ¿Qué garantía tienen los productos y la instalación?
- ¿Cuánto demora la fabricación y cuánto la instalación?
- ¿Qué medios de pago aceptan y hay financiación?
- ¿Qué diferencia hay entre aluminio y PVC, y cuál conviene en cada caso?
- ¿Las aberturas vienen con doble vidrio o se elige?
- ¿Toman las medidas en la obra? ¿Tiene costo?
- ¿Qué mantenimiento necesitan?
- ¿Cuál es el horario de la fábrica y de cada showroom?

## Otros textos para corregir en el panel
- Ocho productos tienen como descripción solo signos, como «!!». El sitio los ignora y arma una frase con el nombre y la categoría.
- Hay cinco grupos de productos con la misma descripción. Conviene que cada uno tenga la suya.
- El bloque de Aluplast Design dice «únicoss».
- El servicio «Logística e Instalacion» no lleva tilde.
- Las direcciones de las sucursales repiten código postal, localidad y provincia, que ya tienen su campo. Conviene dejar solo la calle y el número.
- La descripción del inicio dice «más de 50 años de trayectoria» y «presupuesto sin cargo en toda Argentina». Viene del sitio anterior y aparece en los buscadores: confirmar que siga siendo cierto.
- Los textos mezclan «vos» y «usted». Hay que elegir uno.
