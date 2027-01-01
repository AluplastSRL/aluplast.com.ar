# Estilos del panel

Para cambiar el aspecto sin recorrer las pantallas. Hay tres capas, de la más general a la más particular:

| Capa | Dónde | Qué se cambia ahí |
|---|---|---|
| Variables | `apps/admin/src/theme.css` | Colores, tamaños de texto, bordes redondeados, sombras, separaciones y anchos |
| Componentes | `apps/admin/src/components` | La forma de un botón, una tarjeta, una tabla o el menú |
| Páginas | `apps/admin/src/routes` y `features` | Nada: solo combinan componentes |

Las variables se nombran por su función y no por su valor: `primary`, `danger`, `card`. Por eso cambiar una alcanza a todo lo que cumple esa función.

## Cambios frecuentes
| Quiero cambiar | Variable o archivo |
|---|---|
| Color de los botones y de lo seleccionado | `--color-primary` y sus variantes `hover` y `soft` |
| Fondo general, o de tarjetas y ventanas | `--color-canvas`, `--color-surface` |
| Bordes más o menos redondeados | `--radius-control`, `--radius-card`, `--radius-window` |
| Tipografía y tamaños | `--font-sans`, `--text-*` |
| Más o menos aire en todo el panel | `--spacing` |
| Aire dentro de las tarjetas | `--spacing-card` |
| Ancho del menú o del contenido | `--spacing-sidebar`, `--container-page` |
| Logo | `components/layout/Logo.tsx` |
| Menú lateral y páginas de ingreso | `--color-menu` y sus variantes, `--color-on-menu` |
| Sombra de las tarjetas | `--shadow-card` |
| Color que distingue a Aluplast Design | `--color-accent`, `--color-accent-soft` |
| Colores de los estados | `--color-success`, `--color-warning`, `--color-neutral` |

Al cambiar un color hay que mantener el contraste: 4,5:1 en textos y 3:1 en el borde de los controles.

## Componentes
- **Estructura:** `Stack`, `Row`, `Actions`, `FigureGrid`, `Halves`, `FilterBar`, `SplitLayout`, `FieldRow`, `ChoiceGrid`, `RemovableBox`, `Card` y `Form`, en `ui/layout.tsx`.
- **Texto y enlaces:** `SubTitle`, `Hint`, `Unbroken`, `Quote`, `ExternalLink`, `TextLink`, `FormFooter`, `CardLink` y `FigureLink`, en `ui/text.tsx`.
- **Encabezado:** `PageHeader` lleva el título, el estado y las acciones de la página.
- **Acciones:** `Button`, `IconButton` y `ActionsMenu`. Los dos primeros y cada acción del menú aceptan un ícono. `quietDanger` es para una acción peligrosa que convive con otras; `danger`, para la ventana que la confirma.
- **Elegir entre pocas opciones a la vista:** `SegmentedControl`.
- **Formularios:** `TextField`, `PasswordField`, `NewPasswordField` (reglas y nivel de seguridad), `TextAreaField`, `SelectField`, `CheckboxField`, `ColorField`, `TextListField`, `MarkdownField`, `NumberField`, `NumberListField`, `SearchField`, `DateFilter`, `DateField` y `CoordinatesField`. `FieldGroup` reúne varios controles bajo un título.
- **Imágenes:** `Picture`, `Thumbnail`, `FilePicture`, `ColorSample`, `NoPicture`, `PictureName` y `ProgressBar`, en `ui/media.tsx`.
- **Buscadores:** `SearchPreview`.
- **Estados y avisos:** `Badge`, `Callout`, `ErrorMessage` y `useNotify`.
- **Listados:** `ListPanel` reúne tabla, carga, vacío, error y páginas. `SortableList` se ordena arrastrando o con botones.
- **Fichas:** `DetailList`, `Timeline` y `Total`, en `ui/details.tsx`. `ShortList` muestra las primeras filas de un listado y `LineList` filas simples separadas por una línea.
- **Pestañas:** `Tabs`. Cada una se carga al abrirla y conserva lo escrito al pasar a otra.
- **Ventanas:** `Modal`, `ConfirmDialog` y `UnsavedChanges`.

## Reglas
- Lo escrito con el editor visual no lleva clases: su aspecto está en `.rich-text`, en `styles.css`.
- Las páginas no llevan `className` ni `style`. Si falta algo, se agrega o amplía un componente.
- `Button` y los demás no aceptan clases desde afuera. Una variante nueva se suma en el componente.
- Las escalas de Tailwind están anuladas: `bg-white`, `text-sm` o `rounded-lg` no existen. Solo valen los nombres de `theme.css`.
- `apps/admin/test/styles.test.ts` falla si alguna de estas reglas no se cumple.
