# Cancionero

Aplicación web que muestra las canciones de una carpeta pública de Google Drive. El índice muestra todos los idiomas por defecto y permite filtrar por Español o Inglés, además de buscar por nombre o letra. Puedes ver los documentos y videos de las canciones y abrir los archivos en Drive para editarlos con tu cuenta.

El total de canciones aparece en la barra superior. La búsqueda y los filtros están en el encabezado. En escritorio, el índice muestra hasta seis canciones por columna. Si hay más columnas, usa los botones **Anterior** y **Siguiente** o las teclas ← y → para pasar de página. La rueda del ratón sobre la lista hace los mismos saltos. En los extremos, vuelve a desplazar la página verticalmente. En pantallas de hasta 720 px, la lista es vertical y la barra de búsqueda y filtros permanece arriba al desplazarse. El selector **Letra** reemplaza la cuadrícula del alfabeto en ese tamaño de pantalla. **Abrir en Google Drive** lleva a la carpeta raíz `CANCIONERO`.

Al escribir en el buscador, aparece un basurero que borra la búsqueda y restablece los filtros de idioma y letra.

## Abrir en VS Code

1. Si ya tienes `config.js`, conserva ese archivo. Si falta, sigue los pasos de configuración de Drive más abajo.
2. Abre `cancionero.code-workspace` en VS Code. La tarea **Iniciar servidor del Cancionero** usa el servidor HTTP incluido en Python y se inicia al abrir un workspace de confianza si permitiste sus tareas automáticas. También puedes iniciarla desde **Terminal → Ejecutar tarea**.
3. Cuando esté listo, la tarea abre [localhost:8000](http://localhost:8000/) en tu navegador predeterminado. La terminal de VS Code muestra el mismo enlace.

El arranque está definido en el workspace y usa el comando `python`. El código de la app se ejecuta directamente en el navegador.

## Abrir desde una terminal

1. Con Python 3 instalado, abre una terminal en la carpeta `cancionero`, donde está `index.html`. Si te falta `config.js`, sigue la sección de configuración de Google Drive.
2. Ejecuta el servidor HTTP incluido en Python:

   ```sh
   python -m http.server 8000 --bind 127.0.0.1
   ```

   Si en tu equipo el comando es `python3` o `py`, úsalo en lugar de `python`.
3. Deja la terminal abierta y entra en [http://localhost:8000/](http://localhost:8000/). Escribe `localhost` en el navegador aunque la terminal muestre `127.0.0.1`, para que el sitio coincida con el autorizado en Google Cloud.

Pulsa **Ctrl+C** en la terminal para detener el servidor.

## Configurar Google Drive

1. Comparte la carpeta `CANCIONERO` como **Cualquier persona con el enlace → Lector**. Dentro de ella, crea `ESPAÑOL` e `INGLES` y guarda una carpeta por canción en el idioma correspondiente. Las canciones que aún estén directamente en `CANCIONERO` aparecen en **Todas**. `folderId` sigue siendo el identificador de `CANCIONERO`, que aparece después de `/folders/` en el enlace compartido.
2. En Google Cloud, habilita **Google Drive API** y limita la clave a esa API. En **Restricciones de aplicaciones → Sitios web**, autoriza los sitios donde usarás la app, por ejemplo `http://localhost:8000/*`, `https://asilva.cl` y `https://asilva.cl/*`.
3. Copia `config.example.js` como `config.js` y completa `driveApiKey` y `folderId`. Git ignora `config.js`.

El índice público abre sin iniciar sesión. Para editar una canción, Drive solicita una cuenta con permisos de edición.

## Publicar

Sube `index.html`, `styles.css`, `app.js` y tu `config.js` a la carpeta pública del hosting. La aplicación funciona con HTML, CSS y JavaScript sin compilación. `config.js` será visible para el navegador y debe contener solo la clave restringida y el ID público. Si publicas en GitHub Pages, incluye su dominio en los sitios autorizados y suministra `config.js` al despliegue.
