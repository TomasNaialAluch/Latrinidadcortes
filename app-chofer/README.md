# App del chofer para Android ("Trinidad Reparto")

Las pantallas son las mismas de la página (`../src/equipo/Chofer.jsx`) y la lógica es la compartida de Mi Reparto
(`mireparto-react/src/compartido`). Acá está solo lo del celular: entrar, la ubicación con la pantalla apagada, los avisos y el botón
"atrás". Está hecha con [Capacitor](https://capacitorjs.com). Sirve desde Android 8.

## Qué hace
- El chofer entra una vez con su usuario (tiene que tener el permiso `chofer`, en "Equipo y accesos") y toca **Empezar el reparto**.
- Desde ahí manda la ubicación, también con la pantalla apagada o en Google Maps. Mientras tanto hay un aviso fijo en el celular. Se corta
  al tocar "Dejar de mostrar por dónde voy", una hora después de la última entrega o a las 14 horas. Fuera del reparto no manda nada.
- Cerca del próximo cliente avisa "Estás llegando", y al irse pregunta si ya le entregó. Los avisos son ayudas: no anotan nada solos.
- Sin señal, lo que se anota queda guardado en el celular aunque se cierre la app, y sale al volver la señal. Las posiciones de ese
  rato no se guardan: cuando vuelve se manda la del momento. Con algo sin mandar no deja salir de la cuenta.

## Antes de dársela a un chofer
Publicar las reglas de la base y las funciones (ver `PUBLICAR-ACCESOS.md` en Reparto). Sin eso "Llegué" da error y los pagos no pasan
solos a la lista.

## Instalarla
**Por enlace:** subir el archivo `.apk` a Google Drive y pasar el enlace por WhatsApp. Gmail bloquea los `.apk` adjuntos. En el celular:
abrir el archivo, aceptar "Permitir de esta fuente" y tocar Instalar. Si Play Protect avisa que no conoce la app: "Más detalles",
"Instalar de todos modos".

**Por cable:** copiar el archivo a Descargas y abrirlo desde el celular. O con depuración USB: `adb install -r trinidad-reparto.apk`.

La primera vez, al tocar "Empezar el reparto", Android pregunta tres cosas: los avisos, la ubicación (elegir **"Precisa"** y
**"Mientras se usa la app"**, alcanza) y la batería (**Permitir**). En Xiaomi, Motorola y Samsung conviene además entrar a Ajustes >
Aplicaciones > Trinidad Reparto > Batería y elegir "Sin restricciones".

## Generar el archivo
Hace falta Node 24, Java 21 y el SDK de Android (plataforma 37, build-tools 37) con `ANDROID_HOME` apuntando ahí.

```
npm install                       # en Latrinidadcortes y en app-chofer
CHOFER_FIRMA=/ruta/keystore.properties npm run apk
```

Sale en `android/app/build/outputs/apk/release/app-release.apk`.

**La llave no está en el repositorio ni tiene que estar: es público.** Son dos archivos, `chofer.jks` y `keystore.properties`, en la misma
carpeta. Sin esa misma llave, Android no deja actualizar la app instalada: habría que desinstalarla y ponerla de nuevo.

**Para actualizar:** subir `version` en `app-chofer/package.json`, generar el archivo e instalarlo encima. Cambiar la página no cambia la
app: lleva las pantallas adentro para abrir sin señal.

## Probar en la compu
Con la [versión de prueba](https://github.com/TomasNaialAluch/Reparto/blob/master/README-VERSION-DE-PRUEBA.md) andando, acá
`PUBLIC_PRUEBA=emulador npm run dev` (puerto 4330) y en Reparto `npm run prueba:chofer`: simula el celular, la ubicación y el corte de
señal. Lo propio de Android (permisos, batería, pantalla apagada) se prueba en un celular.
