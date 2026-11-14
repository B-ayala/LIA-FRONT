# Flujo: Fotos por color

## Objetivo
Que cada color de un producto muestre sus propias fotos (detalle, carrito e historial de compras), con una sugerencia automática opcional para el admin.

## Actores
- Admin (asigna fotos a colores en el editor de productos).
- Cliente (elige color y ve la galería; compra y ve su historial).
- Backend Express (valida y normaliza `imagesByOption`).
- Cloudinary (origen de las fotos y de las miniaturas que se analizan).
- Librería `colorthief` 3.5.0 (chunk lazy, solo bajo demanda).

## Pre-condiciones
- El producto tiene variante Color con opciones y fotos en `images[]` (URLs https de `res.cloudinary.com`).
- Las asignaciones son opcionales: sin ellas, todo funciona como antes.

## Reglas
- Color sin fotos asignadas, o producto sin asignación = se muestran todas las fotos.
- Foto "común" = no asignada a ningún color; se ve con cualquier color.
- Con fotos asignadas, la galería de un color = sus fotos + las comunes, en el orden de `images[]`.
- La sugerencia nunca se aplica sola.

## Pasos principales (happy path)
Admin:
1. En Productos > Variantes, elegir los colores y cargar las fotos (Datos Básicos).
2. En "Fotos por color", tocar el color de cada foto (varios colores por foto) o "Foto común".
3. Opcional: "Sugerir colores" analiza las fotos (de a 2, solo Cloudinary) y propone un color por foto; el admin aplica una a una o "Aplicar todas".
4. Vista previa > Confirmar: el front poda las asignaciones (colores y fotos que ya no existen) y envía `variants[].imagesByOption`.
5. El backend valida, normaliza y guarda dentro de `variants` (sin columna nueva).

Cliente:
1. En el catálogo, con filtro de color, la card muestra la foto del color; al abrir el detalle llega `?color=<color>`.
2. El detalle preselecciona el color (solo si hay un único valor y existe en el producto) y muestra su galería.
3. Al cambiar de color, el índice vuelve a la primera foto y la nueva funde sobre la anterior (precarga al pasar sobre el color y en reposo).
4. Al agregar al carrito, el drawer y el resumen del checkout muestran la foto del color de la primera unidad.
5. "Mis compras" muestra la foto del primer color comprado (según el producto actual), las muestras de color con cantidad y talle, y el precio.

## Caminos alternativos
- Quitar un color con fotos asignadas: diálogo "Quitar color"; al confirmar se descartan esas asignaciones (las fotos quedan) y se podan también `colorsByOption` de los talles.
- Editar a mano la URL de una foto: la asignación sigue a la URL nueva (remapUrl).
- Eliminar una foto: se poda su asignación al guardar.
- `?color=` inexistente, vacío o repetido: se ignora y se muestran todas las fotos.
- Carrito viejo del localStorage sin mapa: foto de siempre; `mergeFreshProduct` trae `images` y `variants` vigentes.
- Historial con producto borrado/pausado, color sin fotos hoy o color cambiado: foto guardada en la compra (`product_image`).
- Preferencia de "reducir movimiento": el cambio de foto es instantáneo, sin fundido.

## Errores esperados
- Foto que no carga en el análisis (timeout 10 s, sin CORS, red) → estado de error en esa fila con "Reintentar"; no bloquea el guardado.
- URL no Cloudinary o no https → "no analizable", asignación manual.
- Análisis cancelado (cerrar modal, cambiar de pestaña, "Cancelar") → se abortan las cargas, sin error.
- 400 del backend (clave `__proto__`/`constructor`/`prototype`, URL `data:`/`http:`/otro host, más de 10 fotos por color, más de 100 colores, clave que no está en `options`, variante que no es Color) → el guardado falla con mensaje del campo.
- 409 `PRODUCT_CHANGED` → se relee el producto, se conserva el borrador y se pide confirmar de nuevo.
- Imagen rota en carrito/historial → cae a la foto guardada o al ícono neutro, nunca al ícono de imagen rota.

## Diagrama
```mermaid
sequenceDiagram
  actor A as Admin
  participant M as ProductModal
  participant CT as Color Thief (chunk lazy)
  participant API as Backend
  participant DB as Supabase (productos.variants)
  A->>M: Asigna fotos a colores / "Foto común"
  opt Sugerir colores
    A->>M: Tocar "Sugerir colores"
    M->>CT: Analiza fotos Cloudinary (de a 2)
    CT-->>M: Paleta por foto
    M-->>A: Sugerencias (no se aplican solas)
  end
  A->>M: Confirmar
  M->>M: Poda colores y fotos inexistentes
  M->>API: PUT variants[].imagesByOption
  API->>API: Valida (https, Cloudinary, límites) y normaliza
  alt válido
    API->>DB: Guarda variants
    API-->>M: 200
  else inválido / conflicto
    API-->>M: 400 o 409 PRODUCT_CHANGED
  end
```

```mermaid
flowchart TD
  C[Catálogo con filtro de color] -->|click en card| D["/product/:id?color=X"]
  D --> V{X existe en el producto y es único?}
  V -- sí --> S[Color preseleccionado]
  V -- no --> N[Sin color: todas las fotos]
  S --> G{El color tiene fotos asignadas?}
  N --> ALL[Galería: todas las fotos]
  G -- sí --> OWN[Fotos del color + comunes]
  G -- no --> ALL
  OWN --> CH[Cambiar de color: índice 0 y fundido]
  ALL --> CH
  CH --> CART[Carrito: foto del color de la primera unidad]
  CART --> H[Mis compras: foto del color si aún tiene fotos; si no, la guardada en la compra]
```

## Datos involucrados
- Entrada admin: `variants[].imagesByOption` = `{ "<opción de Color>": [urls] }` (solo en la variante Color; claves que existen en `options`).
- Persistencia: dentro de `variants` (JSON) de `productos`; sin columna ni script SQL nuevo. `colorsByOption` (en Talle) se poda al quitar un color.
- Lectura pública: `images[]` + `variants` del producto; `purchase.units_config` (color/talle por unidad) y `product_image` en las compras.
- Código: front `utils/imagesByColor.ts`, `colorSelection.ts`, `purchaseColors.ts`, `imageColors.ts`, `admin/components/ColorImageAssignment/`, `users/pages/producDetail/ProductGallery.tsx` y `useProductGallery.ts`; backend `utils/colorImages.js` y `schemas/variantSchema.js`.
