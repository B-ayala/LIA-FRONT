# Flujo: Aceptación de Términos y condiciones

## Objetivo
Dejar constancia de qué versión de los Términos aceptó cada cuenta, y pedir una nueva aceptación solo cuando el texto cambia de forma importante.

## Actores
- Cliente (con o sin cuenta).
- Admin del negocio.
- Backend (`/api/terms/*`, `/api/orders/*`) y Supabase (`site_content`, `terms_acceptances`, Auth).

## Pre-condiciones
- Script SQL `2026-10-28_terms_acceptance_and_withdrawal_search_fields.sql` aplicado (tabla `terms_acceptances` con `context`).
- Comprar exige tener cuenta (el checkout está detrás de login).

## Versión vigente
- La publica el admin en **Admin → Términos y condiciones**: se guarda en `site_content`, clave `legal_terms`, como `{ version, body, updatedAt }`.
- Sin publicación, rige `DEFAULT_TERMS_VERSION` (`utils/termsVersion.js` en el backend y `termsVersion.ts` en el front; deben coincidir).
- Formato de versión: `AAAA-MM-DD`, y `.2`, `.3`… si se publica más de una el mismo día.
- "Corrección menor" conserva la versión; "cambio importante" genera una nueva y obliga a volver a aceptar.

## Pasos principales (happy path)
1. **Registro:** el cliente tilda "Acepto los Términos y la Política de privacidad". El front crea la cuenta con `terms_version` y `terms_accepted_at` en los datos del usuario y envía `POST /api/terms/registration` (constancia con IP).
2. **Checkout, cuenta que ya aceptó la versión vigente:** al entrar se consulta `GET /api/terms/status` (`useTermsReacceptance`); con `accepted: true` no se muestra nada y el pago queda habilitado.
3. **Checkout, cuenta que no aceptó la versión vigente** (cuentas anteriores al tilde del registro, o el admin publicó un "cambio importante" después; N-004): se abre `TermsReacceptModal` con los Términos y el botón de pago queda bloqueado con "Aceptá los Términos y condiciones actualizados para poder pagar.". Al aceptar, el front llama `POST /api/terms/accept` (constancia `reacceptance`), cierra el modal y habilita el pago.
4. **Compra:** el backend no exige los términos. Si la cuenta ya aceptó la versión vigente guarda una fila `checkout` con el N° de pedido y la versión que fija el servidor; si no, la compra sigue igual y no se registra constancia.

## Caminos alternativos
- Si el admin publica otra versión mientras el modal está abierto: `accept` responde 409 `TERMS_VERSION_OUTDATED`; el modal toma la versión nueva, avisa y vuelve a pedir que la acepte.
- Si el cliente cierra el modal sin aceptar: el pago sigue bloqueado y el aviso "Revisar y aceptar" del checkout lo vuelve a abrir.
- El bloqueo es solo del front: el backend no rechaza la compra por los términos (decisión de 2026-12-05; un cliente que no use la tienda podría comprar sin re-aceptar y esa compra queda sin constancia).
- Si falla `POST /api/terms/registration`: el registro sigue (es solo evidencia).

## Errores esperados
- Mientras se consulta `GET /api/terms/status` el pago espera con "Estamos verificando los Términos y condiciones…". Si la consulta falla, NO se bloquea la compra (el backend la permite igual; bloquear por una falla de red dejaría sin vender).
- `POST /api/terms/accept` falla → mensaje humano en el modal, el pago sigue bloqueado y se puede reintentar.
- Checkout sin aceptación vigente → la compra procede (ya no devuelve 409 `TERMS_NOT_ACCEPTED`).

## Diagrama
```mermaid
sequenceDiagram
  participant C as Cliente
  participant F as Front
  participant B as Backend
  participant S as Supabase
  Note over C,S: Registro
  C->>F: tilda términos y se registra
  F->>S: signUp (terms_version, terms_accepted_at)
  F->>B: POST /api/terms/registration (email, versión)
  B->>S: INSERT terms_acceptances (context=registration, IP)
  Note over C,S: Pago
  F->>B: GET /api/terms/status
  B->>S: versión vigente + ¿aceptó?
  alt no aceptó la versión vigente
    F->>C: modal con los Términos, pago bloqueado
    C->>F: Acepto
    F->>B: POST /api/terms/accept
    B->>S: INSERT (context=reacceptance, IP)
  end
  F->>B: POST /api/orders/transfer | mp-preference
  B->>S: reserva y crea venta (sin exigir términos)
  opt la cuenta aceptó la versión vigente
    B->>S: INSERT (context=checkout, N° de pedido)
  end
```

## Datos involucrados
- `site_content` (`legal_terms`): lectura pública, escritura solo admin (RLS).
- `terms_acceptances`: `user_id`, `buyer_email`, `order_number`, `terms_version`, `ip`, `context` (`registration` / `reacceptance` / `checkout`), `accepted_at`. RLS sin policies: solo el backend la lee y escribe.
- `user_metadata.terms_version` (Supabase Auth): la versión que tildó al registrarse. Vale como aceptación solo si coincide con la vigente.

## Seguridad
- La versión que se guarda y la que se compara las decide el servidor; el body del cliente no la fija.
- `/api/terms/registration` es público y solo deja evidencia: nunca habilita una compra, así que no se puede falsificar una aceptación a nombre de otra persona.
- El texto editable se muestra sin HTML crudo; solo se enlazan rutas internas (`/…`) y `https://`.
