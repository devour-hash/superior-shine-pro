# Qué está haciendo esta página — explicado fácil

Piensa en la web como el escaparate del negocio: la gente ve los servicios, toca el teléfono para llamar o llena el formulario para pedir un precio.

## Qué pasa cuando alguien pide un precio

1. La persona escribe su nombre, teléfono, ciudad o dirección si quiere, el servicio que necesita y una nota opcional.
2. Antes de aceptar el formulario, Cloudflare Turnstile ayuda a comprobar que no sea un robot. También hay un campo trampa invisible y una comprobación para rechazar envíos demasiado rápidos.
3. Una función privada de Supabase revisa el envío. Si parece válido, guarda la solicitud en una tabla llamada `quote_requests`.
4. El dueño entra en `tudominio.com/admin.html` con su cuenta. Desde ahí puede consultar el historial y cambiar el estado de cada solicitud.

Esto registra **personas que piden una cotización**. No cobra dinero, no guarda tarjetas y no significa que el cliente ya haya comprado un trabajo.

## ¿Cómo se evita que otros vean los datos?

La página pública puede enviar una solicitud, pero no puede abrir la lista de solicitudes. La base de datos tiene una regla que compara la cuenta que inició sesión con el número de usuario del dueño. Solo si coincide, permite ver o cambiar el historial.

Hay claves públicas y privadas. La clave pública se parece al número de teléfono del negocio: se puede mostrar para que la página encuentre el servicio. La clave privada se parece a la llave de la oficina: solo vive guardada en Supabase y nunca debe publicarse en la web.

## ¿Qué significa cada servicio?

- **Netlify** es donde se publica y se muestra la página.
- **Dominio** es la dirección que escribe el cliente, como `tudominio.com`. Todavía hay que comprarla y conectarla.
- **Supabase** guarda las solicitudes y controla el acceso privado del dueño.
- **Cloudflare Turnstile** ayuda a detener envíos automáticos de bots.

## Qué contiene la política de privacidad

La página `privacy.html` dice qué datos pide el formulario, para qué se usan, qué servicios técnicos pueden intervenir y cómo pedir una corrección o eliminación. El dueño debe leerla, comprobar que describe exactamente su negocio y confirmar el correo antes de publicar.

## Qué falta para que funcione en internet

Hay que crear las cuentas de Netlify, Supabase y Cloudflare, elegir/comprar el dominio, copiar las claves públicas a `site-config.js`, guardar las claves privadas dentro de Supabase, crear la tabla y publicar la función `submit-quote`. La guía `README.md` tiene los pasos, en orden.

Hasta completar esa configuración, la página se puede publicar como escaparate, pero el formulario todavía no guardará datos en una base real. Cuando esté configurado, se debe mandar una cotización de prueba y confirmar que solo la cuenta del dueño pueda verla.
