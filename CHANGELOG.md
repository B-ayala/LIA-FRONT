# Changelog

Todas las modificaciones notables se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com) y el proyecto adhiere a [SemVer](https://semver.org).

## [Unreleased]

### Added
- Admin > Arrepentimientos: botón "Eliminar" (tachito) en cada solicitud, con confirmación "¿Estás seguro?". La solicitud deja de verse en el panel y en "Mis compras" del cliente. Requiere el backend y el script SQL nuevos.

### Changed
- Mis compras: los arrepentimientos ya no se mezclan con la lista de compras. Si el usuario pidió alguno aparece el botón "Ver mi(s) arrepentimiento(s)" con la cantidad, que abre su propia vista con "Volver a mis compras". El aviso en la compra vinculada se mantiene.

### Added
- Asistente del panel: consulta "Envíos a coordinar" (ventas pagadas con envío a coordinar que falta despachar), con localidad, dirección y botón para escribirle al comprador por WhatsApp. Separada de "Retiros a entregar".
- Checkout: entrega "Coordinar con el vendedor". Pide WhatsApp (precargado de la cuenta) y localidad, más dirección y aclaraciones opcionales, con validación al salir de cada campo. El envío figura "A coordinar" y no suma al total; los datos viajan en el pedido y en el mensaje de WhatsApp. Admin > Despachos los muestra con link a WhatsApp y suma el filtro. Requiere el backend y el script SQL nuevos.
- Mis compras: si el usuario pidió un arrepentimiento, aparece la sección "Tu arrepentimiento" con código, estado y qué sigue, y la compra vinculada muestra el aviso con el estado. Sin solicitudes no se muestra nada; se refresca cada 20 s como las compras.

### Fixed
- Checkout: si el comprador vuelve de Mercado Pago sin pagar, la forma de entrega y los datos para coordinar (WhatsApp, localidad, dirección y aclaraciones) vuelven precargados y se pueden modificar. Se guardan solo en la pestaña y para esa cuenta; se borran al pagar.

### Removed
- Correo Argentino: se quitó del tipo de envío del checkout (ya no se ofrecía). Admin: se quitaron los 2 campos de texto de Correo de Config. del sitio y la etiqueta, el ícono y el filtro de Correo en Despachos (no hay ventas con Correo; si apareciera una, se muestra con su valor crudo).

### Changed
- Modal de transferencia ("¿Pudiste completar tu compra?"): la X, Escape, el clic afuera y "No, cancelar mi pedido" piden confirmación antes de liberar la reserva; si el cliente no confirma, la reserva se mantiene.
- "Todavía no lo envié" ya no cierra el modal: informa cuánto tiempo queda (y hasta qué hora) para transferir y mandar el comprobante, según el vencimiento real de la reserva, y repite el alias y el monto con botón "Copiar". "Entendido" y la X cierran el aviso y dejan al cliente en el checkout con el alias y el monto a la vista, en vez de sacarlo a la tienda.
- Checkout por transferencia: si el cliente recarga la página con el pedido ya creado, vuelve el panel "Pedido creado" (alias, monto, WhatsApp) con la entrega elegida en lugar del botón de pago, así no se puede crear un segundo pedido igual. Vale para la misma cuenta y el mismo carrito, hasta que vence la reserva (5 h).
- Checkout por transferencia: el panel "Pedido creado" se valida con el backend al cargar, al volver a la pestaña y al vencer el plazo. Si el admin canceló el pedido o venció, se avisa "Tu pedido anterior ya no está activo" y vuelve el botón de pago con el carrito intacto; si el admin ya confirmó el pago, se vacía el carrito y vuelve a la tienda. Sin conexión se mantiene el panel. Requiere el backend con `POST /orders/transfer-status`.
- Leyenda de datos personales (Res. AAIP 14/2018): más discreta en todos los formularios (11 px, peso normal, gris con contraste AA). Sigue visible: es obligatoria.
- Checkout: se quitó la opción "Correo Argentino" (estaba deshabilitada); las entregas son "Retiro en local" y "Coordinar con el vendedor".
- Admin > Variantes > Fotos por color: el análisis también compara contra la paleta general; si una foto es de un color que el producto no tiene, ofrece "Agregar <color> y asignar". Ya no hace falta elegir los colores antes de analizar.

### Fixed (auditoría juez 2026-12-05)
- N-001: al volver de Mercado Pago sin pagar se piden liberar las ventas guardadas en la pestaña y la referencia de la compra por separado; si el servidor no encuentra la reserva, la pantalla ya no dice que la liberó.
- N-005/N-007: el detalle y el carrito respetan el tope de 20 unidades por producto (mensaje visible al llegar); un producto con stock vacío se toma como sin stock.
- N-008: un producto que dejó de estar disponible durante el checkout muestra el aviso de stock en vez de un error genérico.
- N-015: tildes y voseo en mensajes de compra, ingreso, validación y detalle de producto.
- N-016: "Mis compras" muestra "Mostrando X de Y" y "Ver compras anteriores" en vez de cortar en 200 en silencio; Admin → Ventas filtra el stock con un join en vez de cortar en 500 productos.
- N-018: reordenar las opciones de las cards es atómico (y si falla vuelve al orden anterior).
- S-001: si el servicio de ingreso no responde, se muestra "No pudimos conectarnos para iniciar tu sesión. Probá de nuevo en unos segundos." en vez de un error de credenciales.
- Panel: el botón ☰ del menú lateral (pantallas angostas) tiene nombre accesible ("Abrir/Cerrar menú del panel") y `aria-expanded`.
- Carrito: cerrado ya no queda en el árbol de accesibilidad (un lector de pantalla anunciaba un diálogo "Carrito" invisible); "Tu carrito está vacío" con tildes.
- Catálogo (desktop): los botones "Talle" y "Color" se anuncian con lo elegido ("Talle, 1 seleccionado"); el panel ya no repite el grupo "Talle" dentro de otro igual; desplegables, chips y "Ordenar por" miden 44 px de alto (tablets táctiles).

### Added (auditoría juez 2026-12-05)
- N-002: el formulario de contacto envía por la API del backend con captcha; nueva sección del panel **Mensajes** (`/admin/mensajes`) para leerlos.
- N-003: el formulario de arrepentimiento pide captcha (Turnstile).
- N-004: si los Términos cambiaron desde la última aceptación, el checkout pide revisarlos y aceptarlos antes de pagar.
- N-009: modales accesibles con teclado (`useDialogA11y`): `role="dialog"`, `aria-modal`, foco atrapado, Escape cierra y el foco vuelve al botón que lo abrió. Aplica al modal de variantes por unidad, al selector de Cloudinary, al administrador de imágenes y a los diálogos de categorías; los "✕" tienen nombre accesible.
- N-019: `/sitemap.xml` dinámico y metadatos por producto para buscadores y vistas previas al compartir (funciones de Vercel en `api/`); "Producto no disponible" lleva `noindex`.

### Changed (auditoría juez 2026-12-05)
- N-013: se quitaron ~13 MB de imágenes sin usar de `src/assets`; el logo se sirve como webp redimensionado.
- S-007: `npm audit fix` (sin cambios de versión mayor); `npm audit` queda en 0.
- E2E: specs puestas al día con la UI actual (desplegables de filtros, reintentos automáticos de la primera carga, regla de publicación, re-aceptación de Términos, carrusel con `LiaLoader`); helper `skipBrandSplash` para que la pantalla de marca no tape la página; `stress-loading` se saltea con motivo si el backend local no responde.

### Added
- Slide "péndulo" en el carrusel del home: ficha 3D con el logo (Three.js) que se balancea y revela preguntas a la izquierda y respuestas a la derecha; se puede arrastrar y soltar con mouse, touch o flechas del teclado. Quieto con "reducir movimiento" o sin WebGL. Requiere el script SQL `2026-12-01_add_carousel_pendulum_slides.sql`.
- Panel → Carrusel: "Crear slide péndulo" con editor y vista previa en vivo (pares de pregunta/respuesta, logo, colores, tipografía, duración del balanceo, ángulo y amortiguación).
- Dependencia `three` (chunk aparte, solo se descarga si hay un slide péndulo activo).
- Slide péndulo: "Tiempo en pantalla" configurable por slide (5–120 s, solo afecta a ese slide); avisa si no alcanza para mostrar todos los pares.
- Admin > Fotos por color: sugerencia automática por el nombre del archivo o la carpeta en Cloudinary ("remera-negra", "grises", "gris-oscuro", "black"), visible al abrir la pestaña sin analizar nada. Se combina con el análisis de colores: si coinciden lo indica, si se contradicen no sugiere y avisa. Nunca se aplica sola.
- Admin > Fotos por color: resumen por color ("Negro: 2 fotos propias", "Rojo: sin fotos propias (muestra todas)").
- Carrito compartido entre dispositivos para quien inició sesión (`useCartAccountSync`, `cartService`): se lee de la cuenta al entrar y al volver a la pestaña, y se guarda en cada cambio. Requiere el backend con `/api/cart`.
- Splash de marca en la primera entrada de cada sesión (`BrandSplash`): "LIA" con animación 3D que vuela hasta el logo del navbar. En recargas y con "reducir movimiento" sigue la pantalla de carga anterior.
- `public/og-image.jpg` (1200×630, logo LIA): las vistas previas en WhatsApp y redes ya muestran imagen; `og:image:width/height/alt` en `index.html`.
- `public/robots.txt`: permite el sitio y excluye `/admin`, `/checkout` y `/auth/`.
- Cerrar sesión pide confirmación (menú de perfil, menú mobile y sidebar del panel) con el `ConfirmationModal` existente (`useLogoutConfirmation`).
- Página "No encontramos esta página" para URLs inexistentes (con `noindex` y accesos a Inicio y Productos). En el panel, una subruta inexistente vuelve a `/admin`.

### Changed
- Detalle del producto: al elegir un color, la galería arranca por las fotos de ese color y después muestra las comunes (antes una foto común cargada primero quedaba como foto principal y como foto del carrito).
- Admin > Fotos por color: el botón "Sugerir colores" ahora se llama "Analizar colores de las fotos"; marcar una foto "Común para todos" deja de proponerle un color mientras el modal está abierto.
- Slide péndulo: la ficha siempre llega a destapar entera la pregunta y la respuesta (antes, con la amortiguación, muchos balanceos quedaban cortos y el texto no se leía completo).
- Al cerrar sesión, el carrito de la cuenta se quita del navegador (queda guardado en la cuenta y vuelve al iniciar sesión). El carrito de quien nunca inició sesión no cambia.
- Splash de marca con los colores del logo (blanco sobre negro).
- Cards del catálogo: la foto y "Leer más" son enlaces reales (`<a href>`): admiten clic medio / Ctrl+clic y los rastrean los buscadores. En touch, tocar la foto sigue alternando a la segunda foto; si la card tiene una sola foto, abre el detalle.
- Panel: todas las tablas paginan de a 20 (antes Ventas, Stock, Despachos y Arrepentimientos de a 50 y Productos y Usuarios de a 5).

### Fixed
- Detalle del producto: una foto que no carga (borrada en Cloudinary o link mal) se muestra como "Sin imagen", en la foto grande y en la miniatura, en lugar del ícono de imagen rota.
- Admin > Fotos por color: un color llamado "constructor" o "__proto__" ya no rompe el editor de productos (se perdía lo cargado).
- Admin > Fotos por color: "Aplicar todas", "Aplicar" y los chips respetan el máximo de 10 fotos por color que acepta el servidor; antes el guardado fallaba con error.
- Admin > Fotos por color: después de "Aplicar" el foco pasa al chip del color asignado (antes se perdía al principio de la página).
- Admin > Fotos por color: la sugerencia por nombre reconoce nombres codificados ("remera%20roja", "marr%C3%B3n"), "navy-blue" → Azul Marino, ignora colores repetidos y ya no elige uno al azar cuando el nombre menciona dos colores distintos.
- Detalle de producto: la descripción y las características usan como máximo peso 500 aunque en "Temas / Tipografía" se elija Semi Bold o Bold (antes quedaban enteras en negrita, poco legibles). El resto del sitio sigue usando el peso elegido.
- Una URL inexistente dejaba la pantalla de carga inicial colgada para siempre (ninguna ruta completaba la tarea `route`).
- Detalle de producto (mobile): con muchas miniaturas, la galería y el panel de compra se ensanchaban más que la pantalla y se cortaban el título, la flecha derecha y los puntos (columnas `minmax(0, 1fr)`).
- Detalle de producto (mobile): el botón flotante de WhatsApp ya no tapa "Agregar al carrito" en la barra fija inferior.
- Detalle de producto: botones, pestaña activa, miniatura y talle seleccionados usan el color del tema (`--button-dark`) en vez de negro y azul fijos, igual que las cards del catálogo.
- Carrito: se cierra con Escape, se anuncia como diálogo y, cerrado, no recibe foco (`inert`); los botones − / + tienen área tocable de 40 px.
- SEO: canonical y Open Graph apuntan a `https://liaa.com.ar` (antes `damiana-bella.vercel.app`) y se quitó el canonical fijo de `index.html`, que se duplicaba con el de cada página.
- Checkout: la pantalla "Tenés que iniciar sesión" ahora tiene título de pestaña y `h1` propios.
- Nosotros: sin título cargado, el `h1` ya no queda vacío (usa "Quiénes somos" solo para lectores de pantalla).
- Footer: la descripción respeta los saltos de línea cargados en el admin (antes se pegaban los párrafos: "Lía.Creemos").
- Contacto: la dirección sale de la configuración del sitio (antes estaba fija en el código y no coincidía con el footer) y solo se muestran los íconos de las redes configuradas.
- Textos: voseo unificado en Contacto, login, detalle y panel ("Tenés", "Escribinos", "Administrá", "No podés"), "Iniciar sesión" y "¿Quiénes somos?" con tilde y signos.
- Admin > Productos: el precio se muestra con separador de miles (`$69.000`), igual que en Ventas.

### Removed
- Código muerto del panel: `admin/pages/Dashboard` y `admin/components/ProductGallery` (sin ruta ni referencias; el segundo usaba `confirm()` nativo).

### Added
- Fotos por color en la tienda: el detalle muestra las fotos del color elegido (fundido suave, precarga al pasar sobre el color), el catálogo abre el detalle con el color filtrado, y el carrito, el resumen de compra y "Mis compras" muestran la foto y las muestras de color comprado.
- Admin > Productos > Variantes > "Fotos por color": asignar cada foto a uno o más colores o marcarla como común, con "Sugerir colores" opcional (Color Thief, solo bajo demanda y nunca se aplica sola; chunk lazy, dependencia `colorthief` 3.5.0). Confirmación al quitar un color con fotos asignadas. Sin asignación, el producto se ve como antes. Requiere el backend con `variants[].imagesByOption`.

### Fixed
- Historial de compras: una foto de producto que ya no existe en Cloudinary muestra la imagen de respaldo una sola vez, sin parpadear ni repetir pedidos.
- Admin > Fotos por color: "Reintentar" el análisis de una foto ya no corta el análisis del resto (quedaban en "Analizando…"); al cancelar o relanzar, las fotos pendientes vuelven a un estado coherente.
- Admin > Fotos por color: vaciar el campo URL de una foto y pegar otra conserva sus colores asignados. Las fotos que no son de Cloudinary no se pueden asociar a un color (quedan como comunes), y si el servidor rechaza las fotos por color se muestra un mensaje claro.
- Detalle de producto: al elegir un talle que no habilita el color seleccionado, el color se deselecciona (la galería no queda en un color no comprable); sin parpadeo al volver a una foto ya vista y la precarga al pasar sobre un color se limita a 2 fotos.
- Admin > Productos: al quitar un color de la variante Color se podan también los colores quitados de `colorsByOption` de cada talle (una entrada que queda vacía se descarta) y las fotos asignadas que ya no existen.
- Catálogo: la primera carga ya no muestra "No pudimos cargar los productos" cuando el backend estaba dormido (Render tarda hasta ~1 min en despertar). Reintenta solo hasta 3 veces con el skeleton visible; el error aparece únicamente si fallan todos (los errores 400 de contrato no se reintentan).

### Changed
- Catálogo (desktop): los filtros de talle y color pasan a una fila compacta junto a "Ordenar por", con desplegables animados (fade + deslizamiento, contador de seleccionados, cierre con Escape o clic afuera). Se desactivan las animaciones con "reducir movimiento". En mobile no cambia (bottom sheet).
- Checkout: rediseño visual de los pasos Entrega y Pago, el resumen y la pantalla de resultado. Opciones de pago y entrega como tarjetas con selección marcada, stepper con tramos completados, títulos y montos con jerarquía tipográfica, botón principal con sombra y elevación, campos de 52 px, y animaciones cortas de entrada (pasos, avisos, errores, resumen y resultado) que se desactivan con "reducir movimiento".
- Checkout: ya no pide ni muestra los términos y condiciones; se aceptan solo al crear la cuenta. El backend dejó de responder 409 `TERMS_NOT_ACCEPTED` al comprar y solo registra la constancia de compra si la cuenta ya había aceptado la versión vigente.

### Added
- Catálogo: las pestañas abiertas se enteran de los cambios de productos y categorías por `BroadcastChannel` (aviso sin datos sensibles, validado al recibir): la pestaña visible se actualiza en menos de 1 s sin skeleton; la oculta se marca vencida y se actualiza al volver a verla. Sin soporte del navegador, no hace nada y no da errores. Solo avisa después de que el backend confirmó el guardado.
- Categorías: el árbol tiene caché stale-while-revalidate propia (`services/categoryTree.ts`, mismo TTL de 60 s) que el catálogo usa para calcular sus claves sin esperar a la red.
- Catálogo: caché en memoria con stale-while-revalidate para `GET /api/products/catalog`. Volver a un filtro ya visto en los últimos 60 s se muestra al instante y sin pedir nada; si la copia es más vieja se muestra igual y se revalida en segundo plano (la lista cambia solo si el precio, stock o los productos cambiaron). Las opciones de talle/color se guardan por categoría. "Reintentar" y los cambios de producto del admin en la misma pestaña invalidan la caché. El precio/stock visible puede tener hasta 60 s de atraso; el checkout valida contra el servidor.
- Catálogo: chips de filtros activos bajo la barra ("Talle M", "Negro") que se quitan con un toque (aria-label "Quitar filtro X") y botón "Limpiar todo", con animación de entrada/salida. Reemplazan al link "Limpiar filtros (n)" de desktop.
- Catálogo: aviso para lectores de pantalla (aria-live) con "N productos encontrados" al terminar de cargar; al cambiar orden o filtros, si la persona está más abajo que la barra, el scroll vuelve suavemente al inicio de la lista ("Ver más" no lo mueve).
- Catálogo (/products): selector "Ordenar por" (más nuevos, menor/mayor precio, nombre A-Z/Z-A) y filtros por talle y color con chips multi-selección, en cada categoría y en "Todos". Mobile: botón "Filtrar (n)" con bottom sheet; desktop: filtros en línea. Los filtros viven en la URL (`sort`, `size`, `color`), así que el link se comparte y el botón atrás funciona. Estado "No hay productos con esos filtros" con "Limpiar filtros". Requiere el backend con `GET /api/products/catalog`.
- Checkout: al elegir "Transferencia por alias" se aplica el precio con transferencia de cada producto. La opción muestra "Ahorrás $X", el resumen agrega la línea "Descuento por transferencia" y el total baja con una animación corta (respeta "reducir movimiento"); debajo del alias aparece "Total a transferir". Volver a Mercado Pago restablece el precio de lista. El mensaje de WhatsApp incluye el descuento. Requiere el backend que cobra `transfer_price` en `POST /orders/transfer`.
- Checkout (transferencia): el panel "Pedido creado" muestra el alias y el monto a transferir, cada uno con botón "Copiar" (tilde animado y aviso para lectores de pantalla). El monto se copia listo para el banco ("128700", sin "$" ni puntos). Si el navegador no deja copiar, avisa "Copialo a mano" y deja el dato seleccionado.
- Checkout: si el precio cambió entre el carrito y la confirmación (409 `PRICE_CHANGED`), se avisa "El precio de tu pedido cambió", se recargan los precios y se muestra el total nuevo antes de volver a confirmar.
- Guía de talles con estructura predeterminada: una guía nueva de indumentaria precarga Busto/Cintura/Cadera/Entrepierna sin valores; se agregan unidad (cm/mm), a qué corresponden las medidas (corporales / de la prenda / sin indicar), aclaraciones generales o propias y modelo de referencia (la general, una propia del producto o no mostrar). Son campos opcionales de `size_guide`; las guías existentes no se modifican.
- Detalle de producto > "Ver guía de talles": tabla con unidad explícita y celdas "Pendiente", "¿Cómo tomar tus medidas?" con ilustración, "Aclaraciones importantes" y "Referencia de calce". Sin valores no se muestra tabla (aviso de medidas pendientes) y los campos vacíos no se publican.
- Admin > Talles > "Guía de talles general" (`/admin/sizes/guia`): instrucciones para medirse, aclaraciones por defecto y modelo general con foto de la biblioteca de imágenes, con vista previa de lo que ve el cliente (`site_content` clave `size_guide_content`).
- Ilustración de "¿Cómo tomar tus medidas?" de cuerpo entero con líneas punteadas a busto, cintura, cadera y entrepierna; la guía se acomoda al ancho disponible (container queries).
- Admin > Talles > Nuevo talle: el formulario de indumentaria precarga los nombres Busto, Cintura, Cadera y Entrepierna; las que quedan sin valor no se guardan.
- Validación de la guía antes de la vista previa: valores sin número, filas sin nombre, medidas repetidas, altura de la modelo fuera de rango y foto que no es del producto.
- Admin > Productos > Datos Básicos: campo opcional "En transferencia ($)" (en rojo). Si se carga, el detalle del producto muestra debajo del precio, en rojo, "$X con Transferencia". Es solo informativo: el checkout cobra el precio normal. Requiere el script SQL `2026-10-30_add_transfer_price_to_productos.sql` del backend (ya aplicado en producción).
- Detalle de producto: línea "Precio sin impuestos $X" bajo el precio, calculada automáticamente como precio final ÷ 1,21 (IVA 21 % incluido). Estilos de la línea de precios nuevos en mobile first.
- Admin > Editor de banner: botón "Enderezar (0°)" en el panel de cualquier elemento girado, para volver el giro a 0 sin ajustar el slider a mano.
- Admin > Opciones de la card (global y por producto): botón "Sin ícono" para mostrar el sello solo con texto.
- Admin > Config. del sitio > Entrega: texto de la página Contacto sobre la entrega y frase corta de entrega para las descripciones de Google (Inicio, Catálogo, productos, Contacto). Reemplaza la promesa fija "envíos a todo el país".
- Admin > Config. del sitio > Entrega: horario de retiro en el local y plazos de Correo (`site_content` clave `shipping_info`). Se usan en el checkout y en la pantalla de pago aprobado, que antes mostraban horarios distintos (10 a 19 hs y 10:00 a 18:00).
- Admin > Arrepentimientos > "Editar mail de constancia" (`/admin/arrepentimientos/mail`): el "Qué sigue" y el plazo de reintegro del mail que recibe el cliente (`site_content` clave `withdrawal_followup`), con vista previa.
- Admin > Política de privacidad (`/admin/privacidad`): editor del texto de `/privacidad` (clave `site_content` `legal_privacy`, sin versión ni nueva aceptación). La leyenda de la AAIP queda fija debajo del texto.
- Footer: enlace "Defensa de las y los Consumidores. Para reclamos: Ingrese aquí" a la ventanilla de la Secretaría de Industria y Comercio.
- Leyenda de protección de datos personales (Disp. DNPDP 10/2008) en los formularios de arrepentimiento, contacto, registro y en el paso Pago.
- Páginas "Términos y condiciones" (`/terminos`), "Política de privacidad" (`/privacidad`) y "Cambios y devoluciones" (`/cambios-y-devoluciones`), con el aviso "Borrador para revisión legal" apagado (se vuelve a encender con `LEGAL_TEXTS_ARE_DRAFT`, `users/pages/legal/LegalPage.tsx`) y enlaces en el Footer.
- Registro: casilla obligatoria "Acepto los Términos y condiciones y la Política de privacidad" (con enlaces); sin tildarla no se crea la cuenta. La versión aceptada y la fecha quedan en la cuenta y el backend guarda la constancia con la IP.
- Checkout, paso Pago: si la cuenta ya aceptó la versión vigente se muestra el aviso fijo "Al pagar aceptás los Términos y condiciones (versión X)…" sin casilla; si no (cuentas anteriores al tilde del registro, o cuando cambia la versión) se pide el tilde una sola vez y se registra antes de crear el pedido.
- Admin > "Términos y condiciones" (menú lateral, `/admin/terminos`): editor del texto de `/terminos` con vista previa y formato simple (`## título`, `- ítem`, enlaces `[texto](/ruta)`). "Es un cambio importante" publica una versión nueva (AAAA-MM-DD, `.2`, `.3`… el mismo día) y todos los clientes tendrán que aceptarla en su próxima compra; sin tildar, es una corrección y la versión no cambia. Se guarda en `site_content` clave `legal_terms`.
- Admin Productos > Variantes > Guía de talles: las columnas pueden ser talles globales del catálogo (con precarga de medidas) o propios del producto, con etiqueta de origen, sin duplicados; la guía nueva arranca sin columnas si hay globales activos del tipo (`size_guide.columnSources`).
- Admin > Arrepentimientos > "Editar Cambios y devoluciones" (`/admin/arrepentimientos/cambios-y-devoluciones`): editor del texto de `/cambios-y-devoluciones` con vista previa, formato simple (`##`, `###`, `- `, enlaces) y aviso de cuántos `[A DEFINIR: …]` quedan sin completar y no deja publicar hasta completarlos. Se guarda en `site_content` clave `legal_returns`; no tiene versión ni pide nueva aceptación. El editor es el mismo componente que el de Términos (`LegalContentEditor`).
- **Botón de arrepentimiento** (Disp. 954/2025): enlace "BOTÓN DE ARREPENTIMIENTO" siempre visible en el Footer (también mientras carga) que lleva a `/arrepentimiento`, un formulario público sin login (nombre, email, qué compraste y N° de pedido opcional) que entrega un código de seguimiento `ARR-…` para copiar. La ruta vive fuera de `AdminRedirect`.
- Footer: bloque **Datos del vendedor** (razón social, CUIT con dígito verificador, domicilio, horario de atención y área responsable), editable desde Configuración del sitio; los campos vacíos no se muestran.
- Footer: sello **Data Fiscal de ARCA** (Formulario 960/D). El admin pega el código de ARCA y solo se guarda el enlace oficial (hosts de ARCA/AFIP, siempre https); se revalida al mostrarlo.
- Admin: sección **Arrepentimientos** (`/admin/arrepentimientos`) con las solicitudes, filtro por estado, aviso de revisión manual, compras vinculadas, cambio de estado y nota interna.
- **Número de pedido**: "Mis compras" muestra "Pedido #N" en cada compra, y Ventas y Despachos del admin lo muestran en su listado. Si la base todavía no tiene la columna `order_number`, esas pantallas siguen funcionando sin el número.
- Admin Talles: campo opcional **Prenda** en los talles globales (ej: Camisa, Saco), para distinguir medidas de una misma talla según la prenda. El formulario ahora ordena Tipo, Prenda y Nombre del talle (con ayuda de qué va en cada uno), sugiere prendas ya usadas, y la lista suma columna y filtro por prenda. En el producto, los talles globales se agrupan por prenda ("M · Camisa") y no se pueden elegir dos con el mismo nombre. Requiere `garment` en `/api/sizes` del backend.
- Admin: sección **Talles** (`/admin/sizes`) con el catálogo global de talles: crear, editar (nombre, tipo, medidas), activar/desactivar con confirmación, y filtros por tipo y estado. No se asigna a ningún producto automáticamente. Requiere `/api/sizes` del backend (`services/sizeService.ts`, `types/size.ts`) y el campo opcional `variants[].optionMeta` de los productos.
- Cloudflare Web Analytics (Core Web Vitals reales, sin cookies): `utils/webAnalytics.ts` carga el beacon solo si `VITE_CF_ANALYTICS_TOKEN` está definida y fuera de `/admin`; CSP de `vercel.json` ampliada para `static.cloudflareinsights.com` y `cloudflareinsights.com`.
- `AppErrorBoundary`: un error de render muestra "Algo salió mal" con botón para recargar, en vez de pantalla en blanco.
- Admin Productos: **opciones de card por producto** (pestaña Promociones > "Opciones de la card"). Con "Usar opciones globales" desactivado, cada producto define sus propios sellos (texto de hasta 40 caracteres, ícono, activa/inactiva, orden por arrastre o botones, máx 10); la card muestra solo las activas del producto y, sin opciones propias, las globales. Las globales pasan a ser valores por defecto. Requiere la columna `productos.card_options` y el soporte de `cardOptions` en `/products` del backend.
- Contacto: el formulario limita nombre (120), email (254) y mensaje (5000) con `maxLength` y muestra un contador de caracteres en el mensaje; coincide con el CHECK `contact_messages_lengths` de la base, que antes rechazaba los mensajes largos con un error genérico.
- Mis compras: la transferencia en la que el usuario respondió "Sí, ya envié el comprobante" aparece de inmediato con el aviso "Verificando tu comprobante" y pasa a "Pagado" (con seguimiento de despacho), "Pedido cancelado" o "Reserva vencida" cuando el admin la resuelve (`PaymentStatusNotice`). Requiere el cambio de `GET /orders/user` del backend.
- Carrusel: **color del menú por slide**. El navbar (transparente sobre el carrusel) toma el color del slide visible en vez de uno único para todos; sin color propio usa el de Config. del sitio. En el admin, botón "Menú" en cada slide (y sección "Menú de la tienda" dentro del editor de banners) con vista previa del menú sobre la imagen o el banner, paleta + color libre, "Elegir el más legible" (analiza la franja superior de la foto o el fondo del banner) y aviso de contraste WCAG. En collage manda el color de la primera foto de cada slide. Requiere la migración `2026-10-16_add_navbar_color_to_carousel_images.sql` del backend.
- Admin Carrusel: **banners editables** ("Crear banner editable"). Un slide armado desde el panel con título, subtítulo, textos, botón con link, fotos (desde Cloudinary) y líneas; cada elemento se arrastra en un lienzo, se redimensiona, gira, cambia de color/tamaño/tipografía y de capa. Fondo con color, degradé y foto opcional. Incluye deshacer/rehacer (Ctrl+Z / Ctrl+Y), guías de centrado, teclado (flechas, Supr), confirmación al salir sin guardar y editor distinto por Desktop/Mobile. El banner ocupa siempre un slide completo y escala con el ancho de pantalla (`cqw`). Requiere la migración `2026-10-15_add_carousel_banner_slides.sql` del backend.
- Admin: `CloudinaryImagePicker` acepta `single` (elegir una foto reemplaza la anterior).
- Checkout: al entrar se releen precio, stock y talles de cada producto (sin caché); un precio nuevo se avisa y las líneas con talle agotado/inexistente o producto dado de baja se resaltan con "Cambiar talle" (`PurchaseVariantModal`) y "Quitar del carrito" ("Ver producto" en compra directa). El pago queda bloqueado mientras se verifica o si quedan líneas inválidas.
- Checkout: ante un error de stock del backend (`OUT_OF_STOCK`, `SIZE_OUT_OF_STOCK`, `SIZE_UNAVAILABLE`, `SIZE_REQUIRED`, `INVALID_VARIANT`) se muestra el mensaje del backend sobre la línea afectada con la salida concreta (error tipado `CheckoutStockError`).
- Checkout (transferencia): panel "Pedido creado" con botón "Abrir WhatsApp" (por si el navegador bloqueó la ventana) y "Volver a la tienda"; reemplaza al botón de envío, así un segundo click no crea otra venta.
- Carrito sincronizado entre pestañas (evento `storage` sobre `damiana-bella-cart` + `persist.rehydrate()`).
- Admin Ventas: estado "Pago en proceso" (y filtro) para ventas de Mercado Pago pendientes entre 15 min y 24 h; etiquetas "Revisar: monto distinto / cobro duplicado / reembolsado / contracargo" según `review_reason`; botón "Confirmar pago tardío" para transferencias `expirado` (`PATCH /orders/:id/confirm-late-transfer`) con confirmación y aviso si ya no había stock.
- Admin Productos: control de concurrencia al editar: se envía `expectedUpdatedAt` (el `updated_at` crudo leído de la base) y ante `409 PRODUCT_CHANGED` la vista previa recarga el producto, conserva lo escrito por el admin, toma el stock por talle actual y pide volver a confirmar.
- Mis compras: cada compra muestra un seguimiento visual del despacho (Pendiente → En preparación → Despachado / Listo para retiro → Entregado) con iconos, paso actual resaltado y mensaje de estado; refleja los cambios que hace el admin en Despachos y se actualiza solo cada 20 s mientras el modal está abierto (pausa con la pestaña oculta).
- Admin: nueva sección "Stock" (`/admin/stock`) en el sidebar para ver el stock de todos los productos, con búsqueda por nombre, filtros por nivel de stock / categoría / estado, orden y contadores.
- Admin Productos: "Guardar producto" pasa a "Ver vista previa" (`/admin/products/preview`): muestra el borrador 1:1 como la tienda (Vista Card con `ProductGrid`/`ProductCard` y Vista Detalle con `ProductDetailView`) y el producto se guarda recién con "Confirmar"; "Editar producto" vuelve al modal con el borrador.
- Admin: el modal de producto autocorrige mayúsculas/minúsculas mientras se escribe (títulos en nombre, categoría, variantes y especificaciones; oraciones en descripción, características, garantía, devolución y FAQ) y las vuelve a normalizar al guardar (`utils/textCase.ts`).
- **Tutorial de Color y Talle en la pestaña Variantes** (`VariantsTutorialModal.tsx`,
  `useVariantsTutorial.ts`, `adminPreferencesService.ts`): diálogo con guía de Color, Talle,
  calzado (35–42) e indumentaria (XS–XXL). Se muestra solo la primera vez por admin; el
  checkbox "No volver a mostrar este recordatorio" se guarda en base y sobrevive al logout.
  El botón "Ver guía" lo abre siempre.
- **Click en la foto de la card abre el detalle en desktop** (`ProductCard.tsx`,
  `ProductCard.css`): antes solo "Leer más" navegaba al producto. En dispositivos
  con hover, el click en la imagen lleva al mismo destino (con cursor de mano);
  en mobile el tap sigue alternando la foto.
- **Opciones configurables de la card de producto** (`admin/components/ProductCardOptionsManager`,
  tabla `product_card_options`): desde Admin → Productos ahora se puede
  agregar/editar/eliminar, activar/desactivar y reordenar (drag&drop) los
  "sellos" que se muestran abajo de cada card en los listados (ej: Mercado
  Pago, cuotas, envío gratis, retiro en el local), eligiendo texto e ícono
  (`utils/cardOptionIcons.ts`, íconos de `lucide-react`) sin tocar código.
  Las opciones activas se leen una sola vez por grilla
  (`fetchProductCardOptions`) y se pasan a cada `ProductCard`; si no hay
  ninguna activa, la card no reserva espacio vacío. El detalle de producto no
  se modificó.
- **Favicon y título dinámicos al cambiar de pestaña** (`hooks/useTabAwayMarketing.ts`,
  `config/tabAttention.ts`): mientras el usuario tiene la pestaña de LIA
  activa se muestra el favicon oficial (`public/favicons/favicon-lia.svg`);
  al salir de la pestaña, el favicon cambia a una variante con badge de
  atención (`favicon-lia-away.svg`) y el título muestra un mensaje breve de
  marketing elegido al azar (p. ej. "¡Volvé! 💕 | LIA"), estable mientras
  dure la ausencia. Al volver se restauran de inmediato el favicon y el
  título original de la página (el que corresponda a la ruta actual vía
  `react-helmet-async`), sin parpadeos. Deshabilitado en `/admin` y
  `/auth`. Un único listener de `visibilitychange` por montaje de `App`.
- **Toggle "comprador habilitado" en Usuarios (admin)**: nuevo botón por fila
  (`admin/pages/Users/Users.tsx`) para marcar/desmarcar a un usuario como
  comprador exclusivo, con popup de confirmación (`ConfirmationModal`) antes de
  aplicar el cambio. Mientras haya al menos un usuario marcado, se muestra un
  banner de aviso ("Modo de compra restringida activo...") y el resto de los
  usuarios recibe, al intentar pagar, el mensaje "Por el momento no es posible
  comprar. Sitio en mantenimiento, gracias por tu paciencia." (viene del
  backend, `PUT /api/users/:id` con `purchase_allowed_exclusive`).
- **Temas / Tipografía — configuración avanzada de fuentes**: la sección "Temas" del panel admin pasa a llamarse "Temas / Tipografía" e incorpora un configurador completo de tipografía (familia, peso, espaciado entre letras, altura de línea). Los cambios se aplican en tiempo real sobre la sección del usuario, se persisten en localStorage por dispositivo y el admin puede publicarlos como predeterminado global desde Supabase. Las 8 familias disponibles (Poppins, Inter, Montserrat, Raleway, Nunito, Playfair Display, Cormorant Garamond, DM Sans) se cargan dinámicamente desde Google Fonts sin impacto en el bundle.
- **Guía de talles — selector de tipo**: el admin ahora elige entre *Indumentaria* (XS→XXL) y *Calzado* (35→42) antes de cargar medidas. Las columnas se pre-populan con los valores por defecto del tipo y son editables (agregar / quitar talle). Cambiar el tipo resetea la tabla automáticamente para evitar mezcla de sistemas de tallas.
- **Guía de talles — columnas propias**: la guía ya no depende de las opciones de la variante "Talle". Almacena su propio array `columns` en el campo `size_guide` de la DB; el componente `VariantTable` usa `sizeGuide.columns` con fallback a `sizes` (backward compat con productos existentes).
- **Nudge post-WhatsApp en checkout por transferencia**: al volver a la pestaña tras abrir
  WhatsApp, aparece "¿Pudiste completar tu compra?" con tres respuestas: *Sí, ya envié el
  comprobante* / *Todavía no* / *No, cancelar mi pedido*. La respuesta se guarda en la nueva
  columna `ventas.origin` (`wa_confirmado` / `wa_sin_confirmar` / `wa_abandonado`); cancelar
  además libera el stock en el backend (`POST /api/orders/nudge`, solo dueño o admin). El
  asistente muestra esa señal en "Pedidos pendientes de pago" y "Retiros por WhatsApp sin
  confirmar" para distinguir los pendientes reales del ruido. Requiere correr la migración
  `BACK/lia-store/db/migrations/2026-06-16_add_origin_to_ventas.sql` en Supabase.
- **Asistente del panel admin**: widget flotante (FAB) disponible en todas las rutas
  `/admin/*` con acciones rápidas para consultar el negocio en segundos, sin navegar entre
  pantallas. **7 consultas**: stock bajo, ventas de hoy, pendientes de pago, retiros por
  WhatsApp sin confirmar, más vendidos, mayor crecimiento y retiros por confirmar (los envíos
  a domicilio quedan fuera de esta release). Cada resultado se muestra como tarjeta con
  métricas, filas, indicador de
  criticidad y acción sugerida (navegar / contactar por email). Incluye estados `loading`
  (skeleton) / `empty` / `error` (con reintento), historial de consultas recientes y
  favoritos (persistidos en `localStorage`), badge de alerta en el launcher y cierre con
  `Escape` / click afuera. Al ejecutar una consulta, el panel **desliza automáticamente al
  resultado**. Consume los endpoints solo-admin `GET /api/admin/insights/*` vía
  `services/insightsService.ts`. Registro de acciones data-driven en `assistantConfig.ts`
  (sumar una consulta = una entrada + endpoint).
  - **UI mobile-first**: las acciones rápidas van en **una sola columna** (compactas, menos
    cargado) y el panel ocupa casi toda la pantalla en teléfonos (≤480px).
  - **Retiros por WhatsApp**: se listan desde el momento en que se genera el pedido (sin
    esperar 15 min); se mantienen hasta que el admin confirma/cancela o el backend los
    expira a las 5 h.
- **Estados de carga (skeleton)** en contenido público que antes aparecía vacío/pop-in al
  navegar (el loader global solo cubre el primer arranque; el de navegación dura un tiempo
  fijo y no espera a los datos): productos destacados del Home (`ProductGrid` con prop
  `loading`), Footer y About. Nueva utilidad `.skeleton` compartida (shimmer) en `index.css`.
- **Empty state** en "Productos Destacados" del Home: si no hay destacados con stock, se
  muestra un mensaje + CTA "Ver todo el catálogo" en vez del título con la grilla vacía.
- Tema **Blanco y Negro** (monocromático) en el panel de Temas: paleta negro/blanco/grises
  al estilo del panel admin. Se suma a las estaciones existentes (data-driven: entrada en
  `SEASONS` + bloque `:root[data-season='mono']` en `seasons.css`), sin animación de fondo.
- Configuración de despliegue en **Vercel**: `vercel.json` declara `framework`,
  `buildCommand`, `outputDirectory` e `installCommand` explícitos (Vite → `dist`).
- `.env.example` documentando las variables requeridas (`VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL_LOCAL`) para cargar en Vercel.
- `confirmMpPayment` en `orderService` + llamada desde `CheckoutResult`: al volver
  de Mercado Pago con pago aprobado, el front llama a `POST /api/orders/mp-confirm`
  para que el backend verifique el pago contra MP y marque la venta como `pagado`.
- `extractCloudinaryPublicId` en `utils/cloudinary.ts`: deriva el `public_id`
  real (con carpeta, sin versión ni extensión) desde una URL de Cloudinary.
- Validación en el modal de productos: al intentar guardar un producto en estado
  **"Activo" con stock total 0** (manual o derivado de talles), se bloquea el guardado
  y se muestra un popup ("No se puede activar sin stock"). Evita el estado engañoso de
  un producto "Activo" que el catálogo público oculta por falta de stock. El estado
  "Inactivo" sigue permitiendo stock 0.
- Validación inline de **precio** en el modal de productos: precio vacío o ≤ 0
  marca error en el campo (antes sólo fallaba con un 400 genérico del backend al guardar).

### Fixed
- Checkout: si el backend responde 409 `CHECKOUT_ATTEMPT_CLOSED` (la compra de esa `Idempotency-Key` ya terminó), el próximo intento genera una key nueva en vez de repetir la anterior y volver a fallar.
- Catálogo: si el árbol de categorías no se puede leer, la página muestra el error con "Reintentar" en lugar de pedir y cachear una consulta de una sola categoría; el árbol vacío por error ya no queda cacheado.
- Catálogo: una respuesta de opciones de talle/color que salió antes de una invalidación ya no queda guardada como fresca.
- Catálogo: las revalidaciones en segundo plano, "Reintentar" y el refetch tras un cambio salen con `cache: 'no-cache'` (revalidan con el ETag) y no reciben una copia HTTP vieja del navegador.
- Catálogo: tocar un talle y enseguida un color (o dos veces el mismo chip) ya no pierde el primer filtro; los cambios se calculan sobre la URL más reciente.
- Catálogo: los chips de talle de una letra ("S", "L") miden al menos 44 px de ancho y los chips de filtros activos tienen un área táctil real de 44 px (eran 37 px y 42 px).
- Catálogo (mobile): el bottom sheet vuelve a respetar su altura máxima del 85 % (los estilos de MUI la pisaban).
- Detalle de producto: los círculos de color tenían un borde casi blanco y un color blanco o muy claro no se distinguía del fondo. Ahora tienen un borde gris oscuro semitransparente que se ve sobre cualquier color, también cuando está seleccionado.
- Editar/Nuevo Producto: al tocar "Ver vista previa" con un dato inválido, el mensaje de error podía quedar fuera de la vista y el punto rojo marcaba siempre "Datos Básicos" (aun si el error era de la guía de talles, en Variantes). Ahora el punto aparece en la pestaña correcta y el panel se desplaza hasta el campo con error y lo enfoca.
- Editar/Nuevo Producto > Variantes: los errores de la guía de talles se veían en gris, como texto de ayuda; ahora se muestran en rojo.
- Editar Producto > Promociones: un texto escrito en "Nueva opción" sin tocar "Añadir opción" se perdía al ir a la vista previa; ahora se añade solo (o muestra su error y no avanza).
- Editar Producto > Promociones: al editar una opción, el campo de texto quedaba aplastado por los íconos en la misma línea; ahora el texto ocupa todo el ancho y los íconos van debajo, en cualquier tamaño de pantalla.
- Los cambios del admin (carrusel, banners, footer, About, WhatsApp, envíos, textos legales, productos, categorías, talles) llegan a las pestañas públicas ya abiertas: se revalidan al volver a la pestaña (cada 60 s como máximo) y el contenido del sitio también por Realtime. Ya no hace falta F5.
- El carrusel guardado desde el admin se ve al instante: las mutaciones invalidan su caché, que además baja de 2 min a 30 s.
- Tras un deploy, una pestaña abierta con archivos viejos se recarga sola una vez (`vite:preloadError` y error de chunk en el `AppErrorBoundary`, con tope anti-bucle) en vez de mostrar "Algo salió mal".
- `vercel.json`: el rewrite SPA ya no devuelve `index.html` para `/assets/` (un chunk viejo da 404 real); HTML con `no-cache` y `/assets` con `immutable`.
- Admin Talles: tras desactivar, activar o editar un talle la tabla seguía mostrando el estado anterior hasta 30 s, porque el navegador reutilizaba el `GET /api/sizes` cacheado por el backend; el catálogo ahora revalida siempre contra el servidor (`cache: 'no-cache'` en `sizeService`).
- Detalle de producto: "Ver guía de talles" ya no aparece con la guía anterior cuando sus filas están vacías (el editor viejo las guardaba en blanco); antes mostraba una tabla de guiones sin información.
- Admin Productos > Variantes > Talle: la etiqueta de origen ("Global · Camisa") ya no queda cortada ni tapada por el campo de stock en pantallas angostas.
- Carrusel: en los banners con foto de fondo, los textos claros "desaparecían" mientras la foto terminaba de bajar (quedaban blancos sobre el color de fondo). Ahora el banner muestra el loader sobre gris y revela textos y foto juntos al cargar (`BannerCanvas`); el editor no espera.
- Home en 3G / sin caché: el carrusel ya no queda en el skeleton hasta bajar la imagen a pantalla completa; aparece apenas llegan los datos y mientras bajan las imágenes muestra el loader de marca con "Preparando la mejor moda para vos" sobre fondo claro; la imagen entra con fade. Antes la espera no tenía tope.
- Carrusel: el pase automático espera a que el slide siguiente esté precargado (y no avanza si la red no lo entregó), y las imágenes ya no son `lazy`; el degradado oscuro solo aparece con las imágenes ya cargadas: se acabó el fondo negro al cambiar de slide.
- Carrusel: el fetch de imágenes y de layout tiene timeout de 12 s y un reintento con jitter (antes el layout no tenía timeout y 8 s daban por vacío un carrusel que solo estaba lento); el resultado se reusa 2 min al volver al Home.
- Carrusel: las URLs de Cloudinary usan anchos/altos por escalones (en vez del tamaño exacto del viewport) para compartir versiones en el CDN entre visitantes, y bajan a DPR 1 y calidad 60 con conexión lenta o ahorro de datos. Cambiar el alto en móvil (barra del navegador) ya no recarga las imágenes.
- Admin Productos: editar un producto sin stock por talle mandaba `stock: 0` y borraba su stock; ahora no se envía `stock` y el formulario muestra el stock actual en solo lectura.
- Checkout: volver con Atrás desde Mercado Pago (bfcache) dejaba "Redirigiendo a Mercado Pago..." deshabilitado para siempre; ahora se reinicia al restaurar la página (`pageshow`) y hay un tope de 15 s en la redirección.
- Checkout (transferencia): Safari iOS/Firefox bloqueaban WhatsApp porque la ventana se abría después de un `await`; ahora se abre en el click y recibe la URL al crear la orden.
- `/checkout/result`: recargar la página ya no vacía un carrito ajeno a la compra; se eliminaron el `console.error`, el `catch` vacío y el `setState` sincrónico en efecto.
- "Mis compras": el refresco automático corta a los 15 s un request colgado y cancela los pendientes al cerrar el modal, para que el polling no se frene.
- Mis compras: si la carga inicial fallaba, el mensaje de error quedaba fijo aunque el refresco automático trajera las compras; ahora se limpia.
- Mis compras: con dos compras del mismo producto, abrir la segunda mostraba el detalle (cantidad, total, seguimiento) de la primera; ahora se abre la compra elegida.
- Mis compras: el seguimiento ubica el 3er paso según el estado real ("Despachado" o "Listo para retiro") y el mensaje de ayuda coincide siempre con el paso resaltado, aunque el método de envío histórico no concuerde.
- Mis compras: el seguimiento no desborda en pantallas de 320 px; las etiquetas largas cortan línea dentro de su columna.
- Mis compras: respuestas tardías (cerrar/reabrir el modal, volver atrás o abrir otra compra mientras carga el detalle) ya no pisan lo que se está viendo.
- Mis compras: el texto atenuado del seguimiento cumple contraste AA y los pasos completados/actual se leen bien también en los temas estacionales de acento claro.
- Mis compras: el seguimiento anuncia a lectores de pantalla "completado / paso actual / pendiente" en cada paso, los pasos completados muestran un tilde y se quitó la región en vivo por compra que generaba ruido.
- Mis compras: el pulso del paso actual se repite 3 veces en lugar de animarse indefinidamente y el halo toma el color del tema.
- Mis compras: un `dispatch_status` con nombre de propiedad de objeto (`constructor`, `toString`) ya no rompe el modal; se muestra como "Pendiente".
- Checkout: "Volver al checkout" tras un pago fallido de Mercado Pago reabre el paso de pago con el envío que se había elegido, en vez de volver al primer paso con valores por defecto.
- Checkout: entrar en frío o recargar `/checkout` dejaba colgada la pantalla de carga inicial (la ruta no marcaba la tarea `route` como lista desde que se quitó la espera artificial).
- Cards de producto: el nombre reserva siempre 2 líneas, así precio, sellos y botón quedan alineados entre cards sin importar el largo del nombre.
- Login de admin: el Footer (y el botón de WhatsApp) ya no parpadea entre el login y el redirect a `/admin` (`App.tsx`).
- **Volteo de imagen de las cards en mobile** (`ProductCard.tsx`, `ProductCard.css`):
  en touch el `:hover` quedaba "pegado" tras el tap, así que tocar de nuevo la
  misma card no volvía a la foto principal (solo se revertía tocando otra card).
  En dispositivos sin hover el volteo ahora lo controla un estado: cada tap sobre
  la imagen alterna entre las dos fotos y tocar fuera de la card la revierte.
  Desktop sigue con el hover de siempre.
- **Franja rosada al cambiar de foto en el carrusel del Home**
  (`Carousel.tsx`, `Carousel.css`): el slide que entraba y el que salía se
  desplazaban 1000 px fijos, así que en pantallas más angostas quedaba entre
  ambos una franja permanente del ancho faltante, y el crossfade de opacidad
  dejaba ver el fondo del contenedor, que usaba `--primary-dark` (el color del
  tema del Admin: en el tema "rose", `#A83464`). Ahora el desplazamiento es
  100% del ancho del slide, la transición es de empuje puro sin fade, y el
  fondo del carrusel pasó al neutro `--dark-bg`, que no lo pinta el tema.
- **Color y tipografía publicados desde Admin no llegaban a otros dispositivos**
  (`SeasonThemeProvider.tsx`, `TypographyProvider.tsx`): ambos providers
  guardaban en `localStorage` un flag de "preferencia explícita" cada vez que
  se llamaba a `setSeason`/`setConfig`/etc., y mientras ese flag estuviera
  activo el dispositivo dejaba de aplicar lo publicado por el admin — para
  siempre, sin importar cuántas veces se volviera a guardar. El panel Admin
  (`ThemesManager.tsx`, `TypographySection.tsx`) usaba esos mismos setters
  para armar la vista previa, así que cualquier equipo donde alguna vez se
  hubiera abierto el panel de temas quedaba bloqueado a una copia local
  vieja — no se resolvía borrando el caché del navegador porque esa acción no
  limpia `localStorage`. No existía ningún control equivalente del lado del
  visitante, así que esa persistencia local no tenía uso funcional. Se quitó
  por completo: ambos providers ahora siempre reflejan lo último publicado en
  `site_content` (fetch al montar + suscripción realtime), sin ninguna copia
  local que pueda pisarlo. De paso, el modo Automático/Manual y las
  animaciones por estación —que tampoco se publicaban nunca al backend— ahora
  se incluyen en el payload de `season_theme`, así que también son reales
  para todos los visitantes.
- **Tema personalizado ("custom") publicado para todos los usuarios no llegaba
  a los visitantes** (`ThemesManager.tsx`): al guardar, la paleta se buscaba en
  `customThemes` (lista de temas con nombre, puramente local al navegador del
  admin) por `activeCustomThemeId`; si se publicaba desde un navegador/sesión
  sin ese tema guardado localmente, la búsqueda fallaba en silencio y se
  publicaba `season: "custom"` sin `customPalette`. Los visitantes recibían
  ese registro incompleto y quedaban con la paleta por defecto, mientras el
  admin seguía viendo los colores correctos en su propio navegador (estado en
  memoria). Ahora se publica directamente la paleta activa del provider
  (`customPalette`), que siempre existe mientras el tema "custom" esté
  aplicado.
- **Panel de Usuarios no mostraba nada en mobile (<768px)**: `Users.css` no
  restablecía el `display` de `.admin-table` para el layout de tarjetas, así
  que quedaba con el `display: none` base de `adminShared.css` y la tabla
  entera desaparecía en viewport móvil (en desktop sí se veía). Ahora
  `Users.css` fija `display: block/table` explícitamente en cada breakpoint,
  igual que hacen las demás páginas admin con tabla propia.
- **Panel de Usuarios no protegía al admin principal ("owner")**: `Users.tsx`
  ahora deshabilita "sacar admin" y "eliminar" para el usuario marcado como
  owner (`is_owner`, viene de `GET /api/users`) y muestra la insignia
  "Principal" junto a su rol. Antes el único chequeo era "no te saques el rol
  a vos mismo", que no protegía ninguna cuenta específica.
- **Dropdown de categoría (alta/edición de producto) se recortaba en vez de
  scrollear**: el panel (`ProductModal.tsx`, `ProductModal.css`) era
  `position: absolute` dentro de `.product-modal-content`, que tiene
  `overflow-y: auto` — al abrirse cerca del borde inferior del modal, el
  navegador lo recortaba en la línea de scroll del contenedor en vez de
  mostrarlo completo o dejarlo scrollear. Ahora se monta en un portal a
  `document.body`, se posiciona con coordenadas de viewport (`position:
  fixed`) calculadas desde el trigger, y su alto máximo se ajusta al espacio
  real disponible (abriendo hacia arriba si no entra hacia abajo),
  recalculando en scroll/resize mientras está abierto.
- **Tabla de productos y filtros no eran responsive en desktop**: la tabla
  (`ProductTable.tsx`/`.css`) no tenía contenedor con scroll horizontal, así
  que en anchos de escritorio angostos (laptop con sidebar, zoom) las 7
  columnas podían desbordar el layout. Se agregó un wrapper
  `.admin-table-scroll` con `overflow-x: auto` y `min-width` en la tabla. Además,
  la barra de filtros (`adminShared.css`, compartida con Ventas y Despachos)
  forzaba `flex-wrap: nowrap` con selects de ancho automático a partir de
  640px, lo que hacía que el tercer filtro ("Todo el stock") quedara cortado
  en vez de bajar de línea; se removió esa regla y quedan con `flex-wrap: wrap`
  en todos los anchos.
- **Routing — admin ve sección de usuario**: agregado guard `AdminRedirect` en las rutas públicas; un usuario con rol admin es redirigido automáticamente a `/admin` al intentar acceder a cualquier ruta pública (home, productos, detalle, checkout, etc.), tanto al navegar directo, al recargar el servidor de desarrollo como al presionar el botón atrás del navegador.
- **BUG-001 — Transferencia bancaria bloqueada por RLS**: `createOrder()` ahora llama a `POST /api/orders/transfer` en el backend Express (pool DB con service_role) en lugar de insertar directo a Supabase con anon key. Resuelve el bloqueo RLS que impedía a usuarios estándar crear órdenes por transferencia.
- **BUG-002 — Opción "Despachado" faltante en panel Despachos**: el filtro de estado ya incluye "Despachado"; el selector de cambio de estado muestra "Despachado" para envíos a domicilio o "Listo para retiro" para retiro en local (lógica condicional por shipping_method).
- **Admin — editar producto**: verificado que el modal de edición abre correctamente, persiste cambios y los refleja en tabla sin recargar.
- **Admin — eliminar producto**: dialog de confirmación presente; eliminar remueve el item de la lista inmediatamente.
- **Nombres de producto con espacios sobrantes** (ej. `"sandalias "`, `"Campera "` cargados
  desde el admin) ahora se normalizan: nueva utilidad `cleanText` (trim + colapso de espacios)
  aplicada al leer el catálogo (`mapDbRowToProduct`, `searchProducts`) y en los mappers del
  admin, y al **guardar** (`buildProductBody` recorta el nombre, cortando el problema de raíz).
- **Categorías con espacios sobrantes** normalizadas en ambos lados del match del filtro de
  catálogo (árbol `fetchCategoriesTree` ↔ `productos.category`), para que la comparación sea
  siempre texto-limpio ↔ texto-limpio y ningún producto desaparezca de su categoría. Cubre
  lectura pública/admin, dropdown de categorías, escritura (`buildProductBody`, `createCategory`)
  y URLs manuales con espacios (`?category=Campera%20`) en `/products`.
- **Carrito persistente sin caducidad:** un ítem podía quedar meses en `localStorage`. Se le
  agregó un **TTL deslizante de 30 días** vía storage custom (`expiringStorage`): se restampa en
  cada cambio y al rehidratar descarta el carrito si la última actividad supera el límite (también
  limpia entradas con JSON corrupto).
- Pantallas de carga (inicial y de navegación) ahora **siguen el tema activo** en vez de
  quedar fijas en la paleta lila/magenta: usan las variables del tema (`--primary-color`,
  `--primary-accent`, `--primary-dark`, `--season-soft`, `--season-ribbon`, `--text-dark`)
  vía `color-mix`, con los colores previos como fallback. Así el loader matchea el tema
  elegido desde el panel (mono, invierno, etc.).
- Tabs del **modal de producto** ya no se recortan en mobile: la barra de pestañas pasa de
  scroll horizontal (con scrollbar oculto, última pestaña cortada y 2 pestañas inaccesibles)
  a **wrap** en dos filas, mostrando las 6 pestañas completas. En desktop sigue como sidebar vertical.
- Footer del **modal de producto** en pantallas ≤360px: los botones (flex:1 + `overflow:hidden`
  del shimmer) recortaban "Guardar producto". Ahora se apilan en vertical full-width y la
  etiqueta se ve completa.
- Al abrir el **menú mobile** desde el detalle de producto, la barra de acciones fija
  ("Comprar ahora / Agregar al carrito") ya no queda por encima del overlay: se bajó su
  `z-index` (200 → 90) por debajo del stacking context del navbar, así el overlay/slider la tapan.
- Botón flotante de **WhatsApp** ahora es responsive (CSS en vez de estilos inline): en mobile
  se achica (60→50px) y se pega a la esquina (bottom/right 40→18/16px) para no tapar contenido
  interactivo (p. ej. la primera opción de envío en checkout).
- Tarjetas de producto sin imagen ya no renderizan `<img src="">` (warning de React y
  re-descarga de página): nuevo helper `productImageSrc` que cae a un placeholder SVG.
- Panel de **Cloudinary** ("Consumo de tu plan") ya no muestra créditos negativos
  (ej. "-0.01"): se clampea el consumo y el porcentaje a 0 como mínimo.
- **Detalle de producto** inactivo/retirado/inexistente —y también **sin stock** (accesible
  solo por link directo; el catálogo ya lo oculta)— ya no redirige en silencio al catálogo:
  muestra un estado claro "Producto no disponible" con CTA "Volver al catálogo".
  Además `fetchProductById` usa `maybeSingle()`, eliminando los errores 406/PGRST116 que
  ese caso esperado generaba en consola.
- Filtros de los paneles **Ventas** y **Despachos** ya no se recortan ni se salen del
  viewport en tablet (≥640px) y desktop. Se quitó el prop `fullWidth` de los `Select`
  de filtro: el `MuiFormControl-fullWidth` (`width:100%`) ganaba en especificidad sobre
  el `width:auto` del layout y, con `flex-wrap:nowrap`, empujaba los filtros "Método de
  pago"/"Stock" (y "Estado de despacho") fuera de la pantalla, sin scroll para alcanzarlos.
  En mobile el comportamiento (apilado con wrap) se mantiene igual.
- Producto destacado/activo con stock a nivel producto (sin `stockByOption` por
  talle) ya no se calcula como stock 0 ni desaparece del home y del catálogo.
  `sanitizeVariant` deja de fabricar ceros cuando la variante de talle no trackea
  stock por opción, y `getSelectionStockLimit` cae al stock del producto. Antes el
  panel marcaba el producto como destacado ("X en home") pero el público nunca lo veía.
- El tema global publicado desde el panel de Temas ("Aplicar a todos los usuarios")
  ahora sí se aplica a los visitantes sin preferencia propia: `SeasonThemeProvider`
  lee `site_content.season_theme` al iniciar. La elección manual del usuario sigue
  teniendo prioridad y el tema global aplicado no se persiste, así futuros cambios
  del admin se reflejan en visitantes pasivos.
- Validación de URL (http/https) en TikTok/Facebook del editor de Configuración del
  sitio: evita guardar enlaces rotos o esquemas peligrosos en el footer público.
- Imagen de "Acerca de" ya no se renderiza con `src=""` durante la carga (eliminado
  el warning de React y la posible re-descarga de la página).
- Admin Cloudinary: el panel de uso mostraba "casi todo tu límite (96%)" comparando
  la **cantidad de archivos** (24) contra los **25 créditos** del plan free (dos
  métricas distintas). Ahora la barra refleja el consumo real del plan
  (`credits.usage` / `credits.limit`), con texto amigable y la cantidad de imágenes
  como dato informativo, sin la alarma falsa.
- Admin Ventas: la tarjeta "Total ventas" contaba solo las pagadas (mismo valor
  que "Pagadas") y no cuadraba con la lista; ahora cuenta todas las ventas.
- Checkout MP: si el backend no devuelve `init_point`, ahora se muestra un error
  claro en lugar de redirigir a `about:undefined`.
- `createOrder` (transferencia): los errores de inserción en `ventas` ya no se
  pierden en silencio (Supabase devuelve `{ error }`, no lanza; el `try/catch`
  anterior era código muerto). Se loguean para diagnóstico.
- `cancelMpOrder`: el fallo de cancelación queda registrado en consola en lugar
  de desaparecer sin rastro.
- `userService` (admin): los errores con cuerpo no-JSON ahora informan el status
  HTTP real en lugar de un mensaje genérico que ocultaba la causa.
- `publicId` de productos: se deriva con `extractCloudinaryPublicId`; antes
  (`url.split('/').pop()`) perdía la carpeta y conservaba la extensión, por lo
  que el cleanup de imágenes en Cloudinary al borrar productos fallaba siempre.
- `CloudinaryManager` ya no rompe la página (white-screen) cuando el backend
  devuelve una respuesta de imágenes sin `resources`: se normaliza a `[]` y se
  muestra el estado vacío/error en lugar del `TypeError` en `images.filter`.
- Build roto por variable sin usar (`setErrorMessage`) en `ResetPassword.tsx`
  (`tsc` TS6133). Ahora `tsc -b && vite build` pasa en verde.
- Lectura de perfil en login/`me` usa `maybeSingle` en vez de `single`: si todavía
  no existe la fila en `profiles`, devuelve `null` (rol `user`) en lugar de tirar un 406.

### Changed
- Catálogo: al volver a la pestaña se revalida apenas la copia (página o árbol de categorías) venció o fue invalidada, sin el intervalo mínimo extra de 60 s. El atraso máximo real de precio/stock con las capas actuales es de unos 120 s en el peor caso (servidor 20 s + caché HTTP hasta 40 s + front 60 s) hasta que se reduzca desde el backend; el checkout valida precio y stock en el servidor.
- Catálogo: las requests de una consulta anterior ya no se cancelan al cambiar de filtro (se descartan al llegar y su resultado queda en la caché bajo su propia clave); la lógica de carga pasó de `Products.tsx` al hook `useCatalogProducts`.
- Catálogo (UX/animaciones): el contador "Filtrar (n)" hace un pop al cambiar; los chips de talle/color muestran un tilde que aparece al elegirlos, feedback al tocar y swatches con borde de mayor contraste; barra de progreso fina mientras carga; el bottom sheet entra/sale con slide-up y fade del fondo, tiene manija, respeta el área segura de iOS y su botón "Ver productos" muestra la cantidad (o un spinner si está cargando); las cards nuevas aparecen con un fade corto sin re-animar las ya mostradas; estados vacío y error con ícono, mensaje claro y botón evidente. Todo respeta "reducir movimiento" y el foco vuelve a "Filtrar" al cerrar el sheet.
- Catálogo: la lista de productos ya no se lee directo de Supabase; se pide al backend (`/api/products/catalog`), que ordena, filtra y pagina. "Ver más" sigue paginando con los filtros activos.
- Editar/Nuevo Producto: "Activo" exige categoría, al menos una foto, un color y un talle con stock; si falta algo, "Ver vista previa" lleva al campo y no deja seguir. "Inactivo" funciona como borrador: solo pide nombre y precio. Se quitó el aviso "Faltan datos del producto — Continuar igualmente". Las etiquetas marcan qué es obligatorio y debajo de "Estado" se explica la regla. Requiere el backend con `PRODUCT_INCOMPLETE`.
- El precio "con transferencia" deja de ser solo informativo: es lo que se cobra al pagar por transferencia.
- Panel admin: los colores del tema publicado (Temas / estaciones / personalizado) dejan de aplicarse al panel, que queda siempre en blanco y negro (incluye modales y scrollbars). El editor de Temas y la vista previa de producto siguen mostrando el tema real de la tienda. La tipografía ya no afectaba al panel.
- Card de producto: el sello "$X con transferencia" sale del campo "En transferencia ($)" del producto (el mismo que usa el detalle), ya no de un sello escrito a mano. Los sellos de Promociones y los globales no aceptan textos que mencionen transferencia y la card oculta los viejos. Requiere correr antes el script SQL `2026-10-30_move_transfer_badge_to_transfer_price.sql` del backend, que pasa los montos ya cargados al campo.
- Caché en memoria de categorías, opciones de card y talles: de 5 min a 60 s.
- Carrusel del home: se quitan las flechas anterior/siguiente; la navegación queda con los puntos y el avance automático.
- Registro: las recomendaciones de cada campo (nombre, celular, contraseña) ya no se muestran de entrada; aparecen junto al error al salir del input o al presionar "Registrarse", y el error se limpia en vivo al corregirlo.
- Card de producto: los sellos (ej. "con transferencia") ocupan el 100% del ancho de la card y se apilan, en todos los tamaños de pantalla. Se quita el espaciado de letras global de los sellos para que el texto entre en una sola línea en tablet y desktop.
- Contacto y descripciones del sitio ya no prometen "envíos a todo el país": por defecto dicen que la entrega es con retiro en el local (editable desde Config. del sitio).
- "Cambios y devoluciones" pasa a formato de preguntas y respuestas (cambios, devoluciones, reintegros, fallas, documentación) adaptado a retiro en el local, sin costos de flete. Los plazos y condiciones que solo define el negocio (plazo de cambio, estado de la prenda, cambio por otro talle o producto, ofertas, productos sin cambio, plazo de revisión y reintegro) quedan como `[A DEFINIR]` hasta que el admin los complete. La página ya no muestra "Versión".
- Botón de arrepentimiento: el N° de pedido sigue siendo opcional y se suman fecha e importe de la compra (opcionales) para encontrar la compra; el botón del Footer es más chico y sin subrayado; la constancia avisa que también se envía por mail; también aparece en "Mis compras".
- Detalle de producto: el título fijo "Devolución gratis" pasa a "Política de devolución"; el texto de cada producto no cambia.
- Admin Productos > Variantes > Talle y "Ver guía de talles" vuelven al flujo anterior (talle libre con stock y colores + editor manual de guía; la guía pública usa `size_guide` y, si no hay, las opciones de la variante). La sección Talles queda como catálogo independiente que por ahora no alimenta al producto.
- Admin: las miniaturas de Productos, Destacados, Galería, Despachos y de las grillas de Cloudinary (gestor y selector) se piden a Cloudinary a 240–400 px (`buildCloudinaryUrl`) con `loading="lazy"`; antes bajaban la imagen original completa. Sin cambios visuales.
- Admin Productos > Variantes > Talle: ahora tiene tres bloques (talles globales a elegir, talles de este producto con origen "Global"/"Propio" y stock, y "Agregar talle propio" con medidas opcionales). Quitar un talle solo lo saca del producto. Los talles ya cargados quedan como propios, sin migrar. El editor manual de "Guía de talles" por producto se eliminó: la guía anterior (`size_guide`) se conserva sin cambios y solo se muestra si ningún talle tiene medidas.
- Detalle de producto: "Ver guía de talles" se arma con los talles del producto (una fila por talle, columnas = medidas; las de los talles globales salen del catálogo, con estados de carga y error) y se oculta si no hay medidas ni guía anterior.
- Panel de usuarios: nombres y emails largos se cortan con elipsis (valor completo en el tooltip) en vez de desbordar la tabla.
- Realtime: los cambios de `site_content` (banner, navbar, tema, tipografía) comparten un único canal (`services/siteContentRealtime.ts`) en vez de abrir 4 por visitante.
- Sesión: al cargar la app no se pide `POST /api/auth/refresh` si este navegador ya sabe que no tiene sesión (marca `lia:auth-no-session`, sin tokens); la primera visita lo intenta una vez como siempre.
- Imágenes: detalle de producto (principal con `srcset`, miniaturas y modal), "Mis compras", resumen del checkout y resultado de pago se piden a Cloudinary redimensionadas, no en tamaño original.
- Cambio de contraseña: la contraseña actual se valida por el backend (con bloqueo por fuerza bruta).
- Se eliminó el login con Google (botón, `signInWithGoogle` y la adopción de su sesión): solo se inicia sesión con email y contraseña.
- Checkout: al volver de Mercado Pago sin pasar por el resultado, la reserva anterior se libera con `POST /orders/mp-cancel` (un request por compra) y se ESPERA la respuesta: mientras tanto el pago queda bloqueado ("Liberando tu reserva anterior…", tope de 15 s con "Reintentar"); `held` avisa "Tu pago todavía se está procesando" y bloquea el pago; `paid` muestra "¡Tu pago ya fue acreditado!" con acceso a Mis compras y saca del carrito solo lo comprado. El aviso de plazo vencido solo aparece si la reserva realmente se liberó. La compra guardada incluye el e-mail del dueño y no se libera con otra cuenta.
- `/checkout/result`: muestra "Confirmando tu pago…" mientras corre `mp-confirm`; si falla, "Recibimos tu pago y lo estamos verificando"; `pending` informa el pago en proceso con acceso a Mis compras; en un pago fallido espera el resultado de liberar la reserva (con "Reintentar" si falla). Solo se quitan del carrito los productos de esa compra.
- Checkout: el aviso previo a Mercado Pago atrapa el foco, arranca en "Volver" y dice "se liberará el producto si no se acredita el pago".
- Creación de órdenes (`mp-preference`/`transfer`) con timeout de 20 s; los errores de red/timeout se muestran como "No pudimos conectarnos. Revisá tu conexión y reintentá." (en todo el sitio vía `extractErrorMessage`). Reintentar reutiliza la misma `Idempotency-Key`.
- Precios del front redondeados a centavos y montos con máximo 2 decimales.
- Admin Ventas: se quitó el estado `fallido` (el backend no lo escribe); los avisos usan el modal de confirmación global en lugar de `alert()`; la consulta incluye `review_reason` y, si la columna no existe, se muestra un error con "Reintentar" que lo explica.
- Admin Productos: al abrir un producto para editar se relee sin caché.
- Admin Ventas: etiqueta "Sin stock: reembolsar" en las ventas con `oversold` (pago acreditado cuando ya no había stock). Requiere la migración `2026-10-13` del backend.
- Checkout: el aviso previo a Mercado Pago muestra la hora límite exacta de pago; si el usuario vuelve a `/checkout` con Atrás sin pagar, se cancela su reserva anterior (el backend rechaza cancelar órdenes ya pagadas) para que el reintento no dé 409 contra su propia reserva, y si el plazo de 15 minutos había vencido se muestra el aviso "Se venció el tiempo para pagar…".
- Admin Ventas: se quitó la tarjeta "Alertas de stock" (el seguimiento de stock pasa a la sección Stock).
- Admin Productos: el precio original (tachado) ahora se guarda; el precio que escribe el admin es el precio final exacto que ve y paga el cliente (antes se perdía el original y la tienda aplicaba el % sobre el precio final).
- `ProductDetail` se divide en carga de datos + `ProductDetailView` (presentacional, reutilizado por la vista previa del admin); sin cambios visibles en la tienda.
- Admin Productos (crear/editar): si falta foto, stock o color, al guardar se muestra el popup de confirmación existente ("Guardar igualmente" / "Editar") indicando qué falta; reemplaza el aviso previo de "sin stock".
- Admin Ventas y Despachos: paginación server-side (50 por página, `.range()` + `count exact`); filtros, búsqueda (debounce 300 ms, caracteres reservados saneados), orden y filtro de stock se resuelven en el servidor, los contadores usan consultas de conteo dedicadas y, ante un fallo, se muestra un error con "Reintentar" en lugar de una tabla vacía.
- Checkout: se elimina la espera artificial de 1,5 s y ya no se bloquea por la revalidación de sesión si el usuario está hidratado.
- Admin Ventas: las alertas de stock se cargan en paralelo con las ventas.
- Búsqueda: se descartan respuestas fuera de orden, se sanean caracteres reservados del filtro y se elimina el fallback de `original_price`.
- `apiFetch` avisa por consola si falta `VITE_API_URL_LOCAL` en producción.
- `apiFetch`: un 503 `AUTH_UNAVAILABLE` no refresca ni desloguea; se reintenta una vez tras `Retry-After` (máx 2 s) y, si persiste, se muestra "El servicio está lento, reintentá en unos segundos".
- Checkout: envía `Idempotency-Key` (una por intento de compra, reutilizada en reintentos) y deshabilita el botón mientras se envía también en transferencia.
- Catálogo público: paginación server-side de 24 productos con botón "Ver más", filtro por categoría en el servidor y estado de error con reintento distinto del vacío.
- Admin: Productos, Destacados y Galería comparten un caché con columnas explícitas (invalidado al crear/editar/borrar); Ventas y Despachos acotan columnas.
- SQL `2026-10-06_ventas_restrict_update.sql`: `ventas` solo permite UPDATE de `dispatch_status` desde el cliente y se revoca todo a `anon` (pendiente de aplicar).
- Checkout: la forma de entrega por defecto pasa a ser "Retiro en local" (antes "Envío por moto").
- Checkout rediseñado: stepper Carrito → Entrega → Pago con dos vistas reales sincronizadas con `?paso=pago` (el botón atrás del navegador vuelve a Entrega sin perder datos), foco al título del paso y anuncio `aria-live`.
- Checkout: layout de 2 columnas en desktop con resumen sticky (miniatura, variantes, subtotal, envío y total) y resumen colapsable con el total visible en mobile.
- Checkout: formas de entrega y pago como radiogroup accesible; Correo Argentino muestra el motivo por el que está deshabilitado y "Continuar para el pago" explica por qué no se puede avanzar.
- Checkout: el e-mail de contacto se muestra en solo lectura con la aclaración de que es el de la cuenta (es la clave de propiedad de la compra); si el perfil no tiene nombre se pide "Nombre y apellido" en lugar de bloquear sin aviso.
- Checkout: el aviso de 15 minutos de Mercado Pago pasa a ser un `role="dialog"` que cierra con Escape y devuelve el foco.
- Paleta: nuevos tokens no tematizables en `index.css` (`--color-ink` azul petróleo #0b2a3a, `--color-ink-muted`, `--color-border-*`, `--color-surface*`, estados y `--space-*`); `--text-dark`/`--text-light` pasan a apuntar a ellos y los textos con hex fijo del sitio público migran a tokens. Los colores de los temas del admin no cambian.
- `CheckoutResult`: estilos migrados a tokens (sin cambios de lógica).
- Admin: chips de opciones/stock por talle en el modal de producto ahora son negros y se mantienen en una sola fila en mobile.
- **Color y Talle son variantes permanentes en el admin** (`ProductModal.tsx`,
  `productVariants.ts`): siempre aparecen (también en productos guardados sin ellas),
  con nombre bloqueado y sin botón "Eliminar variante". Dejarlas vacías equivale a no
  usarlas (se descartan al guardar, como hasta ahora). Las demás variantes no cambian.
- **Sellos de la card de producto responsive y mobile first** (`ProductCard.css`):
  la base es 320px y escala con `min-width` (481px y 1024px). El texto del sello
  hace salto de línea en vez de cortarse con "…".
- **Íconos de `/contact` con el color de cada marca** (`Contact.css`, `index.css`):
  WhatsApp en verde, TikTok en negro y Facebook en azul (tokens `--brand-*`); correo y
  ubicación en el fucsia `--primary-accent`. Antes eran lila pálido con poco contraste.
- **Variantes Color y Talle precargadas en el formulario de productos**: al crear o
  editar un producto que todavía no tiene variantes, la pestaña Variantes ya muestra
  `Color` y `Talle` listas para configurar. Si el producto ya tiene variantes se
  muestran exactamente las guardadas (no se duplican ni reaparecen las que el admin
  eliminó); "+ Agregar variante" sigue disponible y las que quedan vacías no se guardan.
- **MUI fuera del bundle crítico (−93 kB gzip en la carga inicial)**: el
  `ThemeProvider` y el `CssBaseline` de MUI salieron de `App.tsx`, donde
  envolvían toda la app y obligaban a descargar y parsear el chunk de MUI
  (246 kB / 75 kB gzip) en el primer render de **toda** visita, incluida la de
  un anónimo que entra al Home y nunca abre un componente MUI. Ahora el theme lo
  monta cada consumidor vía el nuevo `components/common/MuiTheme/MuiThemeScope`
  (público) y una sola vez a nivel de ruta para `/admin`. Para que MUI quedara
  realmente fuera del camino crítico también pasaron a `lazy()` los componentes
  que lo arrastraban desde módulos eager: los modales del `NavBar` (`AuthModal`,
  `UserProfileDropdown`, `ChangePasswordModal`, `MyPurchasesModal`), el
  `CartDrawer` (importaba `AuthModal`) y el `Modal` de guía de talles en
  `ProductDetail`. El reset global que aportaba `CssBaseline` quedó replicado en
  `index.css` (`box-sizing` en pseudo-elementos, `-webkit-text-size-adjust`,
  `font-weight: 700` en negritas y `line-height: 1.5` en `body` — MUI se
  inyectaba después del CSS propio y venía ganando con 1.5, así que el sitio
  está diseñado contra ese valor). Verificado con Playwright contra el build de
  producción: la ola crítica bajó de ~310 kB a 217 kB gzip y MUI se pide recién
  en tiempo idle; `body`, `html` y pseudo-elementos computan exactamente los
  mismos valores que antes del cambio. Sin cambios visuales ni de comportamiento.
- **Caché en memoria para datos de configuración** (nuevo
  `utils/createCachedFetcher.ts`): `fetchCategoriesTree` y
  `fetchProductCardOptions` (`services/productService.ts`) memoizan por 5 minutos
  y deduplican los pedidos en vuelo. Antes se repetían en cada mount — el árbol
  de categorías se pedía de nuevo al entrar a `/products` aunque el NavBar ya lo
  tuviera, y las opciones de card en cada `ProductGrid` que montara. Las
  mutadoras (`createCategory`, `deleteCategory`, y las cuatro de
  `product_card_options`) invalidan la caché, así que el admin nunca lee datos
  viejos después de modificarlos.
- **WebSocket de Realtime fuera del camino crítico** (nuevo
  `utils/runWhenIdle.ts`): el canal de `site_content:navbarStyle` del `NavBar`
  abría su conexión en el mount, compitiendo con el contenido crítico en mobile.
  Ahora se suscribe cuando el hilo principal queda libre; la actualización en
  vivo del color del navbar se mantiene igual. Con el mismo helper se
  precalientan en idle los chunks de `AuthModal` y `CartDrawer`, para que abrir
  el login siga siendo instantáneo pese a ser lazy.
- **Performance del primer render del Home**: `Home` pasó de import `lazy()` a
  import estático en `routes/AppRouter.tsx` (era la única ruta pública que
  pagaba una vuelta de red extra para descargar su propio chunk antes de poder
  arrancar sus fetches, siendo la puerta de entrada del sitio). `fetchFeaturedProducts`
  (`services/productService.ts`) dejó de traer `select('*')` y ahora selecciona
  explícitamente solo las columnas que el Home renderiza (id, name, price,
  original_price, image_url, images, discount, stock, hover_image_enabled,
  variants), reduciendo el payload y el tiempo de query de los productos
  destacados. Sin cambios de comportamiento ni de UI.
- **Precarga especulativa de la imagen del carrusel** (`users/components/header/Carousel.tsx`,
  nuevo `utils/carouselImageCache.ts`): se guarda en `localStorage` (por
  dispositivo) la URL y el tamaño de la primera imagen de portada de la última
  visita, para arrancar su descarga en paralelo con el fetch real a Supabase
  en la siguiente visita. Medido con Playwright contra un build de producción:
  primera visita sin pista, imagen real ~300ms después del fetch; segunda
  visita con pista, la imagen carga desde cache del browser (`transferSize: 0`)
  a los ~80ms, sin esperar al fetch. Si el admin cambió el carrusel, la pista
  queda obsoleta y se descarta sola sin ningún efecto visible — el flujo real
  no cambió. Sin cambios de diseño ni de comportamiento visible.
- **Performance de `ProductDetail` y del catálogo `/products`**: `ProductDetail`
  pasó de `lazy()` a import estático en `routes/AppRouter.tsx` (recibe tráfico
  de entrada directo por link compartido/SEO, igual que Home) — ya no tiene
  chunk propio, verificado en `dist/`. Nuevo `fetchCatalogProducts`
  (`services/productService.ts`) con `select` acotado a las columnas que
  `ProductGrid`/`ProductCard` y el filtro por categoría del catálogo
  realmente usan; `Products.tsx` lo usa en vez de `fetchProducts`, que sigue
  intacta para los consumidores admin (`FeaturedProductsManager`,
  `ProductGallery`, `admin/Products`) que sí necesitan el row completo.
- **Waterfall evitable en About**: `About.tsx` pedía las keys `about` y
  `hero_image` de `site_content` en dos `await` seguidos sin ninguna
  dependencia entre sí; ahora se piden con `Promise.all`. El hero (candidato
  a LCP de la página) ya no espera a que resuelva primero el texto.
- **Favicon de la pestaña usa el isotipo real de la marca** (`public/favicons/favicon-lia.png`,
  `favicon-lia-away.png`, `apple-touch-icon.png`, generados a partir de
  `src/assets/img/Adaptaciones3.jpg.jpeg`): se reemplaza el corazón genérico
  por un recorte cuadrado del tacón ("A" del isotipo LIA) sobre fondo
  transparente, legible a 16px. La variante de "pestaña inactiva"
  (`useTabAwayMarketing.ts`) conserva el mismo isotipo con el badge de
  atención en la esquina. `index.html` pasa de un único `<link rel="icon">`
  SVG a PNG.
- **Card de producto muestra la 2da imagen al interactuar (hover en desktop,
  tap en mobile)** (`users/components/ProductCard/ProductCard.tsx`,
  `ProductCard.css`): la rotación usa únicamente las dos primeras imágenes
  del producto **según el orden configurado desde Admin** (`images[0]` como
  imagen principal, `images[1]` como imagen de interacción); la 3ra imagen
  en adelante no participa. Si el producto tiene una sola imagen, no se
  renderiza ninguna imagen secundaria y no hay crossfade.
- **Cards de producto en los listados ya no muestran los círculos de color**
  de la variante "Color" (`users/components/ProductCard/ProductCard.tsx`):
  esa información se movió conceptualmente a los detalles de la variante en
  el detalle del producto (que no se tocó). En su lugar, la card muestra la
  nueva sección de opciones configurables desde Admin (ver arriba).
- **Card de producto pide la imagen de Cloudinary con `srcSet` (400w/800w/1200w)**
  en vez de un único ancho fijo de 400px: en pantallas de alta densidad
  (retina, la mayoría de los celulares) la card se veía pixelada porque el
  navegador escalaba una imagen más chica que el tamaño real en pantalla.
- **Reenviar confirmación de email y pedir reset de contraseña ahora pasan por
  el backend propio** (`POST /api/auth/resend-confirmation` y
  `/api/auth/forgot-password`) en vez de llamar a Supabase directo desde el
  navegador (`services/authService.ts`). El backend limita a **3 intentos
  cada 24hs por email**; al 4° pedido se muestra un mensaje pidiendo esperar
  en vez de seguir mandando emails.
- **Producto "Activo" sin stock ya no bloquea el guardado**: en `ProductModal`
  (alta y edición, mismo componente), guardar un producto "Activo" con stock 0
  (simple o por variantes) ya no muestra un error bloqueante. Ahora abre una
  confirmación ("Producto sin stock — ¿Deseás mostrarlo igualmente...?") con
  "Mostrar igualmente" / "Cancelar"; al confirmar, el producto se guarda
  "Activo" y queda visible en la tienda marcado "Sin stock" (no comprable). Si
  el usuario cancela, no se guarda nada (comportamiento anterior).
- **Catálogo, destacados y detalle ya no ocultan productos sin stock**:
  `Products.tsx` y `Home.tsx` dejaron de filtrar `stock > 0`; `ProductDetail`
  dejó de redirigir a "no disponible" por stock 0 (solo lo hace si el producto
  está inactivo/no existe). `ProductCard` agrega una insignia "Sin stock". La
  imposibilidad real de compra ya estaba cubierta en `ProductDetail` y
  `cartStore` (límite de stock por producto/variante), sin cambios ahí.
- `DOCUMENTACION_FRONTEND.md` §4.2, §4.3, §6.1, §6.3, §6.4, §9 y §10 corregidos contra el
  código: la doc describía una **auth con JWT propio** (`/auth/login`, `/auth/me`, `/auth/refresh`)
  que no existe — la sesión la maneja Supabase Auth — y decía que la transferencia insertaba
  directo en `ventas` (va por `POST /orders/transfer` desde el fix de BUG-001). Se sumaron
  `shippingService`, `insightsService` y el endpoint `nudge`.
- `DOCUMENTACION_FRONTEND.md` §7.4: se elimina GitHub Pages como destino de despliegue (el
  workflow ya no existe); queda solo Vercel.
- `README.md` reescrito: era el template por defecto de Vite; ahora describe el proyecto, la
  puesta en marcha y el índice de documentación.
- `CLAUDE.md`: el contrato con el backend está alineado (ya no hay "endpoints que el backend no
  implementa").
- `ONBOARDING_TESTERS.md`: la base URL es `/`, no `/LIA` (quedó de la etapa GitHub Pages).
- `DOCUMENTACION_FRONTEND.md` §7.1: `VITE_API_URL_LOCAL` documenta que aplica a **todos** los
  entornos (no solo local) y que requiere el sufijo `/api`; el env se copia de `.env.example`
  a `.env.local`.
- `DOCUMENTACION_FRONTEND.md` §8 "Cómo levantar el proyecto": Node 22.x, puerto real y salto a
  5174, comando `test:e2e`, nuevas §8.1 (stack completo frontend + backend) y §8.2 (tabla de
  problemas frecuentes en local).
- **Asistente admin — labels de acciones más claros**: se renombraron las tres consultas que
  se confundían entre sí para hacer explícito el solapamiento. "Pendientes de pago" → "Pagos
  pendientes (todos)" (todo lo impago, cualquier medio); "Retiros por WhatsApp" → "Retiros
  impagos" (solo el subconjunto de retiro en local por WhatsApp sin pagar); "Retiros por
  confirmar" → "Retiros a entregar" (ya pagados, falta entrega). Solo cambian textos de UI;
  los endpoints y filtros del backend no se tocan.
- **Categorías con la primera letra en mayúscula** automáticamente: nueva utilidad
  `normalizeCategory` (= `capitalizeFirst` + `cleanText`) aplicada al crear (`createCategory`),
  guardar (`buildProductBody`) y mostrar (catálogo, navbar, breadcrumbs, dropdown y admin). Las
  categorías cargadas en minúscula (ej. `"campera"`) se ven `"Campera"` sin tocar la base. La
  capitalización es neutra para el filtro (la coincidencia compara en minúsculas).
- Campo **Stock** del modal de productos unificado entre crear y editar: si el producto
  no trackea stock por talle, se muestra un input editable (antes, al **crear** sólo
  había una tarjeta derivada y no se podía cargar stock manual, naciendo el producto en 0).
- Vista previa de **Promociones** del modal ahora usa `getProductPricing` (la misma
  función que la tienda): muestra exactamente el precio tachado y final que verá el
  cliente, en lugar del `original_price` viejo/contradictorio de la base.
- La tabla de productos del admin muestra el **stock derivado de variantes** (suma de
  talles) cuando aplica, igual que el modal y la tienda pública, en vez de la columna
  `stock` que podía quedar desincronizada.
- `getAuthToken` devuelve un mensaje humano ("Tu sesión expiró. Volvé a iniciar sesión
  para continuar.") en lugar del técnico "Token no disponible" cuando no hay sesión.
- Tarjetas mobile de **Despachos** ahora usan el mismo `<select>` de estado que la tabla
  desktop (todas las opciones, incluida "Entregado"), en vez del badge + botón "Avanzar"
  que sólo permitía avanzar de a un paso y no llegaba a estados terminales. Unifica la
  forma de cambiar el estado de despacho entre mobile y desktop.
- URL base del API centralizada: `API_BASE_URL` se exporta desde `utils/apiFetch.ts`
  y la consumen `orderService`, `userService`, `productService`, `Sales`,
  `CloudinaryManager` y `ProductDetail`. Antes estaba duplicada en 6 archivos y
  dos de ellos quedaban con `undefined/...` si faltaba `VITE_API_URL_LOCAL`.
- Flujo de cuentas alineado con el backend, todo vía **Supabase Auth**:
  registro (`signUp`), confirmación de email (`verifyOtp` / sesión del link),
  recuperación (`resetPasswordForEmail` + `updateUser` con sesión de recovery),
  cambio de contraseña (re-auth + `updateUser`), reenvío de confirmación (`resend`),
  logout (`signOut`) y `me` (`getUser`). Antes apuntaban a endpoints `/api/auth/*`
  inexistentes en el backend.
- Login alineado con el backend: ahora autentica vía **Supabase Auth**
  (`supabase.auth.signInWithPassword`) en lugar de un endpoint inexistente
  (`/auth/login`). El access token de Supabase se persiste y se envía como Bearer,
  que el backend acepta para autorizar. El rol/nombre se leen de `profiles`.
- `AuthModal` muestra el mensaje real del error de login (credenciales inválidas /
  email sin confirmar) en vez de un texto genérico.

### Security
- Alta, recuperación y cambio de contraseña: contraseña de 8 a 64 caracteres con mayúscula, minúscula, número y símbolo (coincide con "Password requirements" de Supabase) (antes mínimo 6 sin más reglas); se rechaza lo que superaría 72 bytes en vez de truncarlo en silencio. Nombre de 2 a 60 caracteres (solo letras, espacios, apóstrofes, puntos y guiones), email hasta 254 y celular de 7 a 20. Los formularios muestran el límite como ayuda y frenan la escritura al llegar al máximo. Reglas en `utils/validation.ts`.
- `npm audit fix`: `react-router`/`react-router-dom` (open redirect, XSS, DoS), `ws` y `yaml` actualizados. 0 vulnerabilidades en dependencias de producción.
- Auth: la sesión ya no se guarda en `localStorage`. El login pasa por `POST /api/auth/login`: el refresh token queda en cookie httpOnly y el access token solo en memoria (se recupera al recargar con `/api/auth/refresh`). Se purgan las claves viejas (`db_*`, `sb-*-auth-token`).
- `vercel.json`: Content-Security-Policy, HSTS y Cross-Origin-Opener-Policy.
- Captcha Cloudflare Turnstile opcional (`VITE_TURNSTILE_SITE_KEY`) en login, registro, recuperación, reenvío de confirmación y cambio de contraseña.

### Removed
- Checkout: opción "Envío por moto" (AMBA, base $4.000 + $800/km) con su modal de domicilio, búsqueda de localidad por código postal (mapas CABA/GBA y API GeoRef), validación de zonas AMBA/restringidas y el total "+ envío a coordinar".
- `CheckoutResult`: mensaje de pago aprobado específico de moto.
- Admin Despachos: filtro e ícono "Envío por moto"; `SHIPPING_METHOD_LABEL` ya no traduce `moto` (ventas históricas muestran el valor crudo).
- `MODAL_GUIDE.md` y `REGISTRATION_IMPROVEMENTS.md`: describían un patrón de modales y un
  cambio de registro que ya no reflejan el código.
- **Asistente admin — sección "Recientes"**: se quitó el historial de consultas recientes del
  panel (chips bajo las acciones rápidas) por ser información redundante; las acciones ya están
  siempre visibles. Se eliminó también el estado, la persistencia en `localStorage`
  (`assistant:history`) y el CSS asociado.
- Código muerto del modal de productos: manejo de `autoInactive` / `missingFields` y el
  aviso "Producto guardado como inactivo". El backend nunca devolvía esos campos, así que
  la rama no se ejecutaba nunca.
- Código muerto en **Despachos** tras unificar el control de estado mobile: `handleAdvanceDispatch`,
  `nextDispatchStatus`, el chequeo `isTerminal` y el import `DISPATCH_STATUS_LABEL` que ya no se usan.
- **Calculadora de costo de envío** del detalle de producto (sección "Calcular costo de envío"):
  input de código postal + botón "Calcular" + resultado. Se eliminó el bloque junto con su estado
  (`postalCode`, `shippingCost`, `shippingDays`), la función `calculateShipping`, el import
  `API_BASE_URL` (ya no se usaba en el archivo) y los estilos asociados (`.shipping-calculator*`).
- `.github/workflows/deploy.yml` (despliegue a GitHub Pages en cada push),
  reemplazado por el despliegue continuo de Vercel.
- Función muerta `getCloudinarySignature` en `productService.ts` (nunca se usaba;
  el firmado real se hace inline en `CloudinaryManager` con Bearer token).
- `console.log`/`console.error` de debug en el handler de login de `AuthModal`.

### QA — sesión 2026-07-01 (cobertura acumulada)
- **TC-130** ✅ Login con contraseña incorrecta → 401 "Credenciales inválidas"
- **TC-131** ✅ GET /api/users/auth/:userId → 200 con perfil completo
- **TC-120** ✅ Cotización de envío (API): CP válido → cost=4400; CP inválido → 400
- **TC-153** ✅ Insights low-stock: threshold inválido satura a [1,100] y usa default 5; sin 500
- **TC-167** ✅ Columna WhatsApp/origin presente en pending-payment insight
- **TC-169** ✅ POST /api/orders/transfer vía API: 201 + trigger decrementa stock
- **TC-170** ✅ Admin confirma transferencia vía UI → pagado; sin doble descuento de stock
- **TC-171** ✅ Admin cancela transferencia vía UI → cancelado; stock restaurado
- **Mis compras** ✅ API: GET /api/orders/user devuelve órdenes pagadas; UI bloqueada para admin (AdminRedirect)
- **HALL-006** ✅ Confirmado: "Agregar al carrito" truncado en sticky bar a 375px (pendiente fix)
- **HALL-007** ✅ Confirmado: /contact — Redes Sociales y Correo Electrónico sin CTA funcional (pendiente fix)
- Pendientes que requieren cuenta de usuario regular: TC-111, TC-120 UI, TC-163, TC-164, TC-152

### Known Issues
- **HALLAZGO-006** — Texto "Agregar al carrito" cortado ("Agregar al ca...") en la barra sticky inferior del detalle de producto en viewport 375px. Los dos botones no tienen suficiente espacio horizontal.
- **HALLAZGO-007** — `/contact`: Cards "Redes Sociales" y "Correo Electrónico" no tienen CTAs funcionales. Iconos de TikTok/Facebook son decorativos sin href; card de Correo no tiene botón mailto ni formulario.
- **HALLAZGO-008** — `AdminRedirect` bloquea al usuario admin del acceso a rutas públicas (/checkout, /about, /contact, /products) incluso via URL directa. El admin no puede probar el flujo de compra desde su misma cuenta.
