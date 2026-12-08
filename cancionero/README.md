# Cancionero

Aplicación web que muestra las canciones de una carpeta pública de Google Drive. Cada subcarpeta es una canción. Puedes buscar en el índice, ver sus documentos y videos, y abrir los archivos en Drive para editarlos con tu cuenta.

## Abrir en Windows

1. Si ya tienes `config.js`, conserva ese archivo. Si falta, sigue los pasos de configuración de Drive más abajo.
2. Ejecuta `iniciar-cancionero.bat`, deja abierta la ventana del servidor y entra en [localhost:8000](http://localhost:8000/).

## Configurar Google Drive

1. Comparte la carpeta `CANCIONERO` como **Cualquier persona con el enlace → Lector**. Cada subcarpeta corresponde a una canción. `folderId` es el texto que sigue a `/folders/` en el enlace compartido, antes de los parámetros de la URL.
2. En Google Cloud, habilita **Google Drive API** y limita la clave a esa API. En **Restricciones de aplicaciones → Sitios web**, autoriza los sitios donde usarás la app, por ejemplo `http://localhost:8000/*`, `https://asilva.cl` y `https://asilva.cl/*`.
3. Copia `config.example.js` como `config.js` y completa `driveApiKey` y `folderId`. Git ignora `config.js`.

El índice público abre sin iniciar sesión. Para editar una canción, Drive solicita una cuenta con permisos de edición.

## Publicar

Sube `index.html`, `styles.css`, `app.js` y tu `config.js` a la carpeta pública del hosting. La aplicación funciona con HTML, CSS y JavaScript sin compilación. `config.js` será visible para el navegador y debe contener solo la clave restringida y el ID público. Si publicas en GitHub Pages, incluye su dominio en los sitios autorizados y suministra `config.js` al despliegue.