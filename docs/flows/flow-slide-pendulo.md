# Flujo: Slide péndulo del carrusel

## Objetivo
Que el admin arme, sin tocar código, un slide donde una ficha 3D con el logo se balancea y revela preguntas y respuestas.

## Actores
- Admin (panel → Carrusel)
- Visitante del home
- Supabase (`carousel_images`)

## Pre-condiciones
- Script SQL `2026-12-01_add_carousel_pendulum_slides.sql` aplicado (la base acepta `kind = 'pendulum'`).
- Sesión de admin para crear o editar.

## Pasos principales (happy path)
1. El admin elige dispositivo (Desktop / Mobile) y toca "Crear slide péndulo".
2. Se abre el editor con 3 pares de ejemplo y vista previa en vivo.
3. Edita pares de pregunta/respuesta (1 a 8), logo, colores, tipografía y movimiento.
4. "Guardar slide" valida que cada par tenga pregunta y respuesta, e inserta la fila (`kind = 'pendulum'`, `design` = configuración, `url` vacío).
5. El listado muestra la miniatura quieta; se reordena, activa o desactiva como cualquier slide.
6. En el home, al llegar a ese slide se descarga Three.js (solo la primera vez), la ficha se balancea y cada balanceo completo muestra el par siguiente.
7. El carrusel avanza cuando se cumple el "Tiempo en pantalla" de ese péndulo (5–120 s, por defecto 20). El resto de los slides sigue con el tiempo general.

## Caminos alternativos
- Con "reducir movimiento": ficha quieta en el centro y el primer par, pregunta a la izquierda y respuesta a la derecha.
- Sin WebGL: lo mismo, con la imagen del logo.
- El visitante arrastra la ficha (mouse o touch) o la empuja con las flechas: al soltarla sigue con esa inercia.
- La pestaña se oculta o el slide sale de pantalla: la animación se pausa.
- La ficha pierde impulso por la amortiguación: en el punto más bajo recibe el empujón justo para que el próximo extremo destape entero el texto de ese lado (con una variación chica para que no parezca un loop). Si el texto es ancho, se abre más que el ángulo configurado (tope 70°).
- "Tiempo en pantalla" menor que lo necesario para todos los pares → el editor avisa y ofrece usar el mínimo.

## Errores esperados
- Par incompleto al guardar → "Completá la pregunta y la respuesta del par N." y no guarda.
- Base sin el script SQL (CHECK 23514) → "La base todavía no acepta slides péndulo. Corré el script SQL…".
- Diseño ilegible o sin pares en la base → el slide se descarta y el carrusel sigue con el resto.
- Logo que no carga → la ficha queda lisa.

## Diagrama
```mermaid
sequenceDiagram
  actor Admin
  participant Panel as Panel (PendulumEditor)
  participant DB as Supabase carousel_images
  actor Visitante
  participant Home as Home (Carousel + PendulumSlide)
  Admin->>Panel: Crear slide péndulo y editar
  Panel->>Panel: findPendulumProblem(design)
  Panel->>DB: insert kind='pendulum', design
  Visitante->>Home: abre el home
  Home->>DB: select activos del dispositivo
  DB-->>Home: filas
  Home->>Home: parsePendulumDesign (saneado)
  alt WebGL y sin "reducir movimiento"
    Home->>Home: import('three') + loop rAF
  else
    Home->>Home: versión quieta
  end
```

## Datos involucrados
- Entrada: `PendulumDesign` (pares, `logoUrl` https o null, colores hex, `font`, `periodSeconds` 1.5–6, `maxAngle` 10–45°, `damping` 0–1, `slideSeconds` 5–120), `navbar_color`.
- Persistencia: `carousel_images` (`kind = 'pendulum'`, `design` jsonb, `url` vacío, `order`, `is_active`, `device_type`).
- Salida: slide del carrusel; textos accesibles en una lista oculta para lectores de pantalla.
