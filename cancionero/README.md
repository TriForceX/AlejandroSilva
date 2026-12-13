# Cancionero

Aplicación web que muestra las canciones de una carpeta pública de Google Drive. El índice muestra todos los idiomas por defecto y permite filtrar por Español o Inglés, además de buscar por nombre o letra. Puedes ver los documentos y videos de las canciones y abrir los archivos en Drive para editarlos con tu cuenta.

**Demo:** https://asilva.cl/cancionero

El total de canciones aparece en la barra superior. La búsqueda y los filtros están en el encabezado. En escritorio, el índice muestra hasta seis canciones por columna. Si hay más columnas, usa los botones **Anterior** y **Siguiente** o las teclas ← y → para pasar de página. La rueda del ratón sobre la lista hace los mismos saltos. Para desplazar la página verticalmente, mueve el cursor fuera de la lista. En pantallas de hasta 720 px, la lista es vertical y la barra de búsqueda y filtros permanece arriba al desplazarse. El selector **Letra** reemplaza la cuadrícula del alfabeto en ese tamaño de pantalla. **Abrir en Google Drive** lleva a la carpeta raíz `CANCIONERO`.

**Reiniciar filtros**, a la derecha del buscador, borra la búsqueda y restablece los filtros de idioma y letra, incluso con el campo de búsqueda vacío.

Los filtros del índice abren un menú con el estilo del Cancionero en escritorio. En móviles usan el selector nativo del navegador.

Los nombres se muestran con iniciales mayúsculas en el índice y en el detalle de cada canción. La pestaña muestra **Cancionero • Biblioteca Musical** en el inicio y el nombre de la canción al abrir su detalle.

## Vista previa de Word

Los `.docx` se leen directamente desde Drive con `docx-preview`, que se carga desde `assets/vendor/` al abrir la primera canción con ese formato. Al abrirse, se ajustan al ancho disponible hasta un máximo de 100 %. La barra del documento incluye zoom y ajuste al ancho y al alto, también en pantalla completa. Las hojas se muestran en pares en escritorio y en una columna en móvil. Si el archivo se dibuja como una sola hoja larga, el visor puede dividir el contenido al llegar a un párrafo o salto de línea. Esta paginación aproximada puede diferir de Word. Los documentos de otros formatos, como `.doc` o `.xlsx`, se abren en el visor de Drive y muestran un aviso que explica que se usará el visor genérico. El visor de Drive también se usa si falla la vista previa de un `.docx`.

El visor de documentos incrustado de Drive puede mostrar un botón de ventana emergente. El navegador bloquea las pestañas y ventanas que intente abrir el visor, también en pantalla completa. Usa **Editar** en la barra del Cancionero para abrir el documento en Drive en otra pestaña.

En el detalle de una canción, **Editar** y **Abrir carpeta en Drive** muestran un aviso con la opción **Aceptar y actualizar** para recargar la canción al volver de Drive.

Si una canción tiene varios documentos, el nombre completo del archivo actual funciona como selector. En escritorio el menú usa el mismo estilo que los filtros del índice y en móvil se abre el selector nativo.

En pantalla completa, puedes ajustar el zoom del documento Word pellizcando sobre la hoja en una pantalla táctil o con el trackpad. El porcentaje se actualiza en la barra del visor. También puedes usar Ctrl y la rueda del ratón sobre el documento.

**Imprimir**, a la izquierda de **Maximizar**, aparece cuando el Cancionero termina de cargar un `.docx` en su propio visor. Abre el diálogo del navegador con el contenido del documento y sin los encabezados y pies automáticos. Para imprimir un archivo que se muestra en el visor genérico, usa **Editar** para abrirlo en Drive.

## Reproductor de audio y video

**Reproductor** aparece cuando la canción tiene audio o video, también en pantalla completa. El panel flotante muestra los controles del archivo activo y recurre al visor de Drive si falla la reproducción directa. Si hay varios archivos, el título del panel funciona como selector, con el menú del Cancionero en escritorio y el selector nativo en móvil.

Puedes arrastrar el reproductor desde el título, la zona libre de su cabecera o el botón **Mover reproductor**. Si el título es un selector, un clic abre la lista de archivos. Con el botón de mover enfocado también puedes usar las teclas de flecha. Si el reproductor estaba minimizado, vuelve a su tamaño normal al cambiar de canción o de archivo.

El botón flotante de la esquina inferior derecha abre el **Reproductor global**. Al abrirlo por primera vez, consulta las carpetas de las canciones y sus subcarpetas para reunir los audios y videos. La lista permite elegir una pista, avanzar, retroceder, reproducir, pausar, detener y ajustar el volumen. Al terminar una pista pasa a la siguiente. Los archivos que el navegador no logra reproducir directamente se marcan y se saltan durante la reproducción continua.

Al minimizar el panel con una pista seleccionada, el título alterna entre reproducir y pausar. El botón **+** vuelve a abrir el panel. **Detener** quita la selección y vuelve a **Elige una pista** con la lista abierta. Si minimizas en ese estado, aparece el botón circular de reproducción. La música sigue al cambiar entre el índice y el detalle. Si abres el reproductor de una canción, el global se minimiza y se pausa en la posición actual para que puedas retomarlo manualmente.

El volumen inicial del reproductor global es del 50 %. También puedes ajustarlo con la rueda del ratón sobre la barra.

## Abrir en VS Code

1. Si ya tienes `config.js`, conserva ese archivo. Si falta, sigue los pasos de configuración de Drive más abajo.
2. Abre `cancionero.code-workspace` en VS Code. La tarea **Iniciar servidor local** usa Windows PowerShell y se inicia al abrir un workspace de confianza si permitiste sus tareas automáticas. También puedes iniciarla desde **Terminal → Ejecutar tarea**.
3. Cuando esté listo, la tarea abre [localhost:8000](http://localhost:8000/) en tu navegador predeterminado. La terminal de VS Code muestra el mismo enlace.

## Abrir desde una terminal

1. Abre **Windows PowerShell** en la carpeta `cancionero`, donde está `index.html`. Si te falta `config.js`, sigue la sección de configuración de Google Drive.
2. Copia y pega todo el siguiente comando en PowerShell:
   <details><summary>Ver código</summary>

   ```powershell
   & {
       $ErrorActionPreference = 'Stop'
       $url = 'http://localhost:8000/'
       $root = Get-Item -LiteralPath (Get-Location).ProviderPath
       Add-Type -AssemblyName System.Web
       $mimeOverrides = @{
           '.js' = 'text/javascript'
           '.mjs' = 'text/javascript'
           '.woff2' = 'font/woff2'
           '.svg' = 'image/svg+xml'
       }
       $invalidNameChars = [IO.Path]::GetInvalidFileNameChars()
       function Get-LocalFile($requestPath) {
           $name = [Uri]::UnescapeDataString(($requestPath -split '[?#]', 2)[0])
           if ($name -eq '' -or $name.EndsWith('/')) { $name += 'index.html' }
           $item = $root
           foreach ($segment in ($name -split '/')) {
               if (!$item.PSIsContainer -or !$segment -or $segment.StartsWith('.') -or
                   $segment.TrimEnd([char[]]' .') -ne $segment -or $segment.IndexOfAny($invalidNameChars) -ge 0) { return }
               $item = Get-Item -LiteralPath (Join-Path $item.FullName $segment) -ErrorAction SilentlyContinue
               if (!$item -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { return }
           }
           if (!$item.PSIsContainer) { return $item }
       }
       $newLine = [string]::Concat([char]13, [char]10)
       $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 8000)
       try { $listener.Start(); } catch { throw ('No se pudo iniciar el Cancionero en ' + $url + ': ' + $_.Exception.Message); }
       try {
           Write-Host ('Cancionero disponible en ' + $url)
           try { Start-Process $url; } catch { Write-Host ('Abre ' + $url + ' en el navegador.'); }
           while ($true) {
               if (!$listener.Pending()) { Start-Sleep -Milliseconds 25; continue; }
               $client = $listener.AcceptTcpClient()
               $content = $null
               try {
                   $client.ReceiveTimeout = 1000
                   $stream = $client.GetStream()
                   $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII)
                   if ($reader.ReadLine() -notmatch '^(GET|HEAD) /([^ ]*) HTTP/1[.][01]$') { continue; }
                   $method = $Matches[1]
                   $requestPath = $Matches[2]
                   for ($i = 0; $i -lt 64; $i++) { if (!$reader.ReadLine()) { break; }; }
                   $status = '404 Not Found'
                   $type = 'text/plain; charset=utf-8'
                   $length = 0
                   $file = Get-LocalFile $requestPath
                   if ($file) {
                       $status = '200 OK'
                       $type = $mimeOverrides[$file.Extension]
                       if (!$type) { $type = [System.Web.MimeMapping]::GetMimeMapping($file.Name) }
                       if ($type.StartsWith('text/')) { $type += '; charset=utf-8' }
                       $length = $file.Length
                       if ($method -eq 'GET') {
                           $content = $file.OpenRead()
                           $length = $content.Length
                       }
                   }
                   $header = 'HTTP/1.1 {0}{3}Content-Type: {1}{3}Content-Length: {2}{3}Cache-Control: no-store{3}Connection: close{3}{3}' -f $status, $type, $length, $newLine
                   $bytes = [Text.Encoding]::ASCII.GetBytes($header)
                   $stream.Write($bytes, 0, $bytes.Length)
                   if ($content) { $content.CopyTo($stream) }
               } catch [IO.IOException], [UnauthorizedAccessException] {
                   continue
               } finally {
                   if ($content) { $content.Dispose() }
                   $client.Close()
               }
           }
       } finally { $listener.Stop(); }
   }
   ```

   </details>
3. Deja la terminal abierta. Se abrirá [http://localhost:8000/](http://localhost:8000/) en tu navegador predeterminado.

Pulsa **Ctrl+C** en la terminal para detener el servidor.

El servidor local sirve los archivos de la carpeta de la app y sus subcarpetas. Usa la detección de tipos de Windows y aplica excepciones para `.js`, `.mjs`, `.woff2` y `.svg`. Puedes agregar archivos sin editar el comando. Las rutas que terminan en `/` buscan un `index.html` en esa carpeta.

## Configurar Google Drive

1. Comparte la carpeta `CANCIONERO` como **Cualquier persona con el enlace → Lector**. Dentro de ella, crea `ESPAÑOL` e `INGLES` y guarda una carpeta por canción en el idioma correspondiente. Las canciones que aún estén directamente en `CANCIONERO` aparecen en **Todas**. `folderId` sigue siendo el identificador de `CANCIONERO`, que aparece después de `/folders/` en el enlace compartido.
2. En Google Cloud, habilita **Google Drive API** y limita la clave a esa API. En **Restricciones de aplicaciones → Sitios web**, autoriza los sitios donde usarás la app, por ejemplo `http://localhost:8000/*`, `https://asilva.cl` y `https://asilva.cl/*`.
3. Copia `config.example.js` como `config.js` y completa `driveApiKey` y `folderId`. Git ignora `config.js`.

El índice público abre sin iniciar sesión. Para editar una canción, Drive solicita una cuenta con permisos de edición.

## Desarrollo y mantenimiento

El desarrollo y la integración del Cancionero están a cargo de una persona con experiencia en programación web que utiliza Codex como herramienta de apoyo. Todo cambio debe tener un propósito claro, responder a una necesidad concreta de la aplicación y estar técnicamente fundamentado.

## Publicar

Sube la carpeta completa `assets/` a la carpeta pública del hosting. Deja `index.html` y tu `config.js` en la raíz de la aplicación. Si actualizas una instalación existente, sube `assets/` antes de reemplazar `index.html`. La aplicación funciona con HTML, CSS y JavaScript sin compilación. `config.js` será visible para el navegador y debe contener solo la clave restringida y el ID público. Si publicas en GitHub Pages, incluye su dominio en los sitios autorizados y suministra `config.js` al despliegue.

Las rutas principales son `assets/css/styles.css` y `assets/js/app.js`. En `assets/` también están las fuentes DM Sans y Source Serif 4, la fuente completa y estática de Material Symbols Rounded en peso 400, el favicon en ICO, el logo y el disco decorativo en SVG, y los módulos `docx-preview` 0.4.1 y JSZip 3.10.2. Para usar otro icono incluido en Material Symbols Rounded, basta con cambiar el texto del `span.material-icon` al nombre del icono. Las licencias están junto a sus recursos. La conexión a Google Drive sigue siendo necesaria para consultar el repertorio y abrir sus archivos.
