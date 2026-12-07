# Superior Shine Pro — sitio y guía de publicación

Esta carpeta tiene el sitio listo para publicar y los archivos para guardar solicitudes de cotización en Supabase. La web pública es una página estática; Supabase es el servicio aparte que guardará las solicitudes y protegerá el historial del dueño.

## Antes de publicar

- El mockup original nombra `superiorshinepro.com`, pero todavía no sabemos si está disponible ni se ha comprado. El canonical, sitemap y robots.txt usan ese dominio como ejemplo de destino. Sustitúyelo por el dominio real en todos los archivos que lo mencionan antes de publicar.
- El teléfono agregado es **+1 929-471-8832**. Los enlaces permiten llamar desde un móvil.
- Confirma que `info@superiorshinepro.com` funciona. Si usarás otro correo, reemplázalo en `index.html` y `privacy.html`.
- Confirma que la empresa, tarifas, horarios, ciudades atendidas y demás afirmaciones de la página sean correctas.
- La política de privacidad es un borrador sencillo basado en las funciones preparadas aquí. El dueño debe confirmar que describe sus prácticas reales y revisar si necesita asesoría legal para su negocio.

## Publicar el sitio en Netlify

1. Descarga y descomprime `Superior-Shine-Pro-Site.zip`.
2. Entra o crea una cuenta en Netlify y abre **Add new project → Deploy manually**.
3. Arrastra la carpeta `Superior-Shine-Pro-Site` completa al área de publicación. Debes arrastrar la carpeta que contiene `index.html` directamente en la raíz, no la carpeta `outputs` que la contiene.
4. Netlify te dará una dirección temporal terminada en `netlify.app`. Ábrela para revisar la página y compartirla temporalmente.
5. Cuando cambies archivos, vuelve a arrastrar la carpeta actualizada al mismo sitio para publicar la nueva versión.

Guía oficial: [publicar archivos locales en Netlify](https://docs.netlify.com/manage/projects/add-new-project/).

## Comprar y conectar tu dominio

1. Compra el dominio que prefieras en un registrador. `superiorshinepro.com` es solo el nombre escrito en el mockup; comprueba si está libre antes de elegirlo.
2. En Netlify abre tu sitio → **Domain management → Add a domain → Add a domain you already own**.
3. Copia los registros DNS que Netlify te indique y pégalos en el panel donde compraste el dominio. No borres registros de correo que ya existan.
4. Espera a que Netlify confirme el dominio y prepare HTTPS.
5. Elige una sola dirección principal, por ejemplo `https://tudominio.com/`. Actualiza ese dominio en `site-config.js`, `index.html`, `privacy.html`, `robots.txt` y `sitemap.xml`. También actualiza URL, canonical y datos estructurados que encuentres en `index.html`.
6. En el panel de Turnstile (pasos de abajo) registra el mismo nombre de host principal. La función compara el dominio que reporta Turnstile con el valor privado que guardarás en Supabase.

Guía oficial: [agregar un dominio personalizado a Netlify](https://docs.netlify.com/manage/domains/get-started-with-domains/).

## Crear Supabase y guardar solicitudes

La base de datos de este paquete guarda **solicitudes para pedir precio**: fecha, nombre, teléfono, dirección o ciudad, servicio, notas y estado. No cobra dinero ni representa automáticamente una orden de trabajo pagada. El dueño puede abrir `/admin.html` para revisar las solicitudes y cambiar su estado.

### 1. Crear el proyecto y la cuenta del dueño

1. Crea un proyecto en [Supabase](https://supabase.com/dashboard). Elige una región cercana a tus clientes y guarda la contraseña del proyecto en un administrador de contraseñas.
2. En **Authentication → Users**, crea la cuenta del dueño. Abre ese usuario y copia el **User UID** (UUID).
3. En los ajustes de Authentication, desactiva el registro público de usuarios. El dueño es la única cuenta que debe poder entrar al historial.

### 2. Crear la tabla privada

1. Abre `supabase/schema.sql` en un editor de texto.
2. Busca las dos apariciones de `00000000-0000-0000-0000-000000000000` y reemplaza cada una por el User UID del dueño.
3. Copia todo el SQL y ejecútalo en **SQL Editor → New query → Run** en Supabase.

El SQL activa RLS y permisos para que el público no lea la tabla. Solo el UUID del dueño puede leer solicitudes y cambiar su estado.

### 3. Conectar el sitio a Supabase

1. En Supabase, copia **Project URL** y la clave **publishable** desde **Settings → API Keys**.
2. Abre `site-config.js` y completa estas líneas:

   ```js
   window.SITE_CONFIG = Object.freeze({
     siteUrl: "https://TU-DOMINIO.com/",
     supabaseUrl: "https://TU-PROJECT-REF.supabase.co",
     supabasePublishableKey: "sb_publishable_TU_CLAVE",
     turnstileSiteKey: "TU_CLAVE_PUBLICA_DE_TURNSTILE"
   });
   ```

   La clave **publishable** y la clave **pública** de Turnstile están hechas para ir en la página. Nunca pegues una clave `secret`, `service_role` o contraseña en `site-config.js`, HTML o JavaScript público.

### 4. Activar protección contra spam con Turnstile

1. Crea una cuenta en Cloudflare si no tienes una y abre Turnstile.
2. Añade un widget para el dominio real del sitio. En la lista de hostnames incluye el nombre principal exacto, por ejemplo `tudominio.com`.
3. Copia el **Site Key** público a `turnstileSiteKey` en `site-config.js`.
4. Copia la **Secret Key** privada. En el proyecto Supabase abre **Edge Functions → Secrets** y crea `TURNSTILE_SECRET_KEY` con ese valor.
5. Crea otro secreto llamado `TURNSTILE_EXPECTED_HOSTNAME` y pon solo el host principal, por ejemplo `tudominio.com` (sin `https://` ni `/`). Debe coincidir con el dominio registrado en Turnstile y el que el visitante usa para abrir la página.
6. Turnstile comprueba que la persona no sea un bot. Además, el formulario tiene un campo invisible de señuelo y rechaza envíos hechos demasiado rápido. La verificación del token ocurre dentro de Supabase, antes de guardar los datos.

Ayuda oficial: [agregar el widget](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/) y [validar el token en el servidor](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/). Cloudflare exige verificación en servidor para que el widget proteja el formulario.

### 5. Crear la función que recibe el formulario

1. En Supabase abre **Edge Functions → Deploy a new function → Via Editor**.
2. Nombra la función `submit-quote`.
3. Reemplaza el ejemplo con todo el código de `supabase/functions/submit-quote/index.ts` y despliega.
4. Deja **Verify JWT** desactivado para esta función. El cliente que pide precio no tiene cuenta; la función valida Turnstile, filtra el formulario y escribe con una clave privada del servidor.
5. Supabase proporciona a la función la URL y la clave secreta del proyecto en el entorno del servidor. No copies esa clave a la página.

Guías oficiales: [crear una función desde el Dashboard](https://supabase.com/docs/guides/functions/quickstart-dashboard) y [guardar secretos para Edge Functions](https://supabase.com/docs/guides/functions/secrets).

### 6. Publicar la configuración y revisar

1. Vuelve a publicar la carpeta actualizada en Netlify.
2. Abre el sitio por el dominio final. Completa Turnstile y manda una solicitud real de prueba.
3. En Supabase → **Table Editor → quote_requests**, confirma que llegó el registro.
4. Abre `https://TU-DOMINIO.com/admin.html`, inicia sesión con la cuenta del dueño y confirma que puede ver la solicitud y cambiar su estado.
5. Cierra sesión e intenta abrir el portal como otra cuenta: no debe poder ver el historial. No compartas el acceso del dueño.
6. Si algo falla, revisa los logs de `submit-quote` en **Edge Functions**. Comprueba que el dominio de Turnstile, `TURNSTILE_EXPECTED_HOSTNAME`, la clave secreta y las claves públicas coincidan.

## Cómo se guardan y protegen los datos

1. El cliente escribe sus datos en el formulario público.
2. Turnstile revisa el envío y el servidor comprueba el token, los campos y el señuelo anti-bot.
3. La función de Supabase guarda la solicitud en `quote_requests`. El sitio público no puede leer esa tabla.
4. El dueño inicia sesión en `/admin.html`. Las reglas de la base permiten ver y actualizar las solicitudes solo al UUID del dueño configurado en el SQL.

La política de privacidad está en `privacy.html`. Confirma que el texto coincide con las herramientas y prácticas reales antes de publicarla. El archivo explica también que Cloudflare puede procesar señales técnicas del navegador para detectar bots y enlaza los avisos de privacidad de los proveedores.

## Qué trae el paquete y qué queda por hacer

Ya tiene diseño adaptable, corrección de desbordamiento horizontal, fotos más livianas, logo y teléfono clicables, enlaces de email, navegación reducida, formulario con mensajes de éxito/error, honeypot y Turnstile listo para configurar, política de privacidad, página 404, favicon, meta descripción, títulos y encabezados por página, canonical, sitemap, robots.txt, año automático y portal de solicitudes para el dueño.

Falta comprar/conectar un dominio, crear las cuentas de Netlify/Supabase/Cloudflare, introducir las claves, confirmar correo y datos comerciales, desplegar la función y hacer la prueba final. Hasta completar esos pasos, el formulario no guardará solicitudes en una base real. El historial son cotizaciones; para manejar trabajos aceptados, pagos o recibos se tendría que añadir después una sección de órdenes.

## Archivos principales

- `index.html`: página pública con servicios y formulario.
- `privacy.html`: política de privacidad pública.
- `404.html`: página de error para direcciones inexistentes.
- `admin.html`: acceso del dueño al historial.
- `assets/`: estilos, funciones del navegador y fotos optimizadas.
- `site-config.js`: direcciones y claves públicas; no lleva secretos.
- `supabase/schema.sql`: tabla, permisos y regla de acceso del dueño.
- `supabase/functions/submit-quote/index.ts`: verificación de spam y recepción de solicitudes.
- `Explicacion-simple.md`: resumen sin términos técnicos.
