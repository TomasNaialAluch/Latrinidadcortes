# Las apps de Android: gerentes, operarios y clientes

| App | Nombre en el celular | Quién entra | Con qué |
|---|---|---|---|
| `gerentes` | Trinidad Gerentes | permiso `gerente` | usuario y clave de "Equipo y accesos" |
| `operarios` | Trinidad Operarios | permiso `kilos` (y los gerentes) | usuario y clave de "Equipo y accesos" |
| `clientes` | La Trinidad | clientes | su mail y una clave |

La de los choferes es otra, [`app-chofer`](../app-chofer/README.md), porque además manda la ubicación.

Las pantallas son **las mismas de la página** (`src/equipo/` y `src/pages/cuenta.astro`): si se cambia algo ahí, cambia en los dos lados
al armar la app de nuevo. Acá está solo lo del celular. Es un solo proyecto de Android que genera tres apps, con
[Capacitor](https://capacitorjs.com). Sirven desde Android 8. Cada una lleva adentro solo lo suyo.

## Qué cambia respecto de la página
- Se abren con su dibujo, sin navegador, y queda la sesión abierta. El "atrás" vuelve de a un paso y no cierra la app.
- **Gerentes:** "Imprimirlo" abre la impresión de Android. "Mandarlo por mail" abre el correo con el PDF ya adjunto, la dirección y el
  texto. El micrófono pide permiso la primera vez.
- **Clientes:** "Guardar" deja el comprobante en las fotos, en la carpeta "La Trinidad" (en Android 8 y 9 abre "Compartir").
- El mapa de la camioneta es el de OpenStreetMap: la clave de Google Maps es solo para nuestra dirección.

## Lo que todavía no
- **Entrar con Google.** Google no lo permite adentro de una app sin registrarla antes en Firebase con su llave. Los gerentes que en la
  compu entran con Google necesitan, para la app, un usuario con permiso de gerente. Los clientes que usaban Google escriben ese mail, tocan "Me olvidé la clave" y eligen una.
- **Avisos con la app cerrada.** Hoy avisan solo mientras están abiertas.
- **Sin señal** abren, pero no muestran ni guardan datos.
- **iPhone.** Ahí se usa la página.

## Antes de dárselas a alguien
Publicar las funciones y las reglas (`PUBLICAR-ACCESOS.md` en Reparto, "Publicar todo"). Sin eso no se puede entrar.

## Generar los archivos
Hace falta Node 22, Java 21 y el SDK de Android (plataforma 37, build-tools 37) con `ANDROID_HOME` apuntando ahí.

```
npm install                                        # en Latrinidadcortes y en apps
APPS_FIRMA=/ruta/keystore.properties npm run apk   # las tres; para una sola: npm run apk -- clientes
```

Salen en `apps/salida/`. Se firman con la misma llave que la app de los choferes, que **no está en el repositorio ni tiene que estar: es
público**. Sin esa llave no se pueden actualizar las apps ya instaladas.

**Para actualizar:** subir `version` en `apps/package.json`, generar e instalar encima. Publicar la página no cambia las apps.

## Instalarlas
Subir el `.apk` a Google Drive y pasar el enlace por WhatsApp (Gmail los bloquea). En el celular: abrirlo, aceptar "Permitir de esta
fuente" e Instalar.

## Probar
Con la [base de prueba](https://github.com/TomasNaialAluch/Reparto/blob/master/README-VERSION-DE-PRUEBA.md) andando, acá
`PUBLIC_PRUEBA=emulador npm run armar` y en Reparto `npm run prueba:apps`: abre los mismos archivos que van adentro de cada app, con
Android simulado. Lo propio de Android (permisos, impresión, fotos, teclado) se prueba en un celular.
