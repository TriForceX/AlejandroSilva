# Cancionero

Aplicación web que muestra las canciones de una carpeta pública de Google Drive. El índice muestra todos los idiomas por defecto y permite filtrar por Español o Inglés, además de buscar por nombre o letra. Puedes ver los documentos y videos de las canciones y abrir los archivos en Drive para editarlos con tu cuenta.

El total de canciones aparece en la barra superior. La búsqueda y los filtros están en el encabezado. En escritorio, el índice muestra hasta seis canciones por columna. Si hay más columnas, usa los botones **Anterior** y **Siguiente** o las teclas ← y → para pasar de página. La rueda del ratón sobre la lista hace los mismos saltos. Para desplazar la página verticalmente, mueve el cursor fuera de la lista. En pantallas de hasta 720 px, la lista es vertical y la barra de búsqueda y filtros permanece arriba al desplazarse. El selector **Letra** reemplaza la cuadrícula del alfabeto en ese tamaño de pantalla. **Abrir en Google Drive** lleva a la carpeta raíz `CANCIONERO`.

**Reiniciar filtros**, a la derecha del buscador, borra la búsqueda y restablece los filtros de idioma y letra, incluso con el campo de búsqueda vacío.

## Vista previa de Word

Los `.docx` se leen directamente desde Drive con `docx-preview`, que se carga desde jsDelivr al abrir la primera canción con ese formato. Se abren al 100 %. La barra del documento incluye zoom y ajuste al ancho y al alto, también en pantalla completa. Las hojas se muestran en pares en escritorio y en una columna en móvil. Si el archivo se dibuja como una sola hoja larga, el visor puede dividir el contenido al llegar a un párrafo o salto de línea. Esta paginación aproximada puede diferir de Word. Los `.doc` antiguos, los demás formatos y los `.docx` que el visor no logra abrir se muestran en Drive.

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
       $root = (Get-Location).ProviderPath
       $contentTypes = @{
           'index.html' = 'text/html; charset=utf-8'
           'styles.css' = 'text/css; charset=utf-8'
           'app.js' = 'text/javascript; charset=utf-8'
           'config.js' = 'text/javascript; charset=utf-8'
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
               try {
                   $client.ReceiveTimeout = 1000
                   $stream = $client.GetStream()
                   $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII)
                   if ($reader.ReadLine() -notmatch '^(GET|HEAD) /([^ ]*) HTTP/1[.][01]$') { continue; }
                   $method = $Matches[1]
                   $name = ($Matches[2] -split '[?#]', 2)[0]
                   if ($name -eq '') { $name = 'index.html'; }
                   for ($i = 0; $i -lt 64; $i++) { if (!$reader.ReadLine()) { break; }; }
                   $status = '404 Not Found'
                   $type = 'text/plain; charset=utf-8'
                   $body = [byte[]]@()
                   if ($contentTypes.ContainsKey($name)) {
                       $file = Join-Path $root $name
                       if (Test-Path -LiteralPath $file -PathType Leaf) {
                           $status = '200 OK'
                           $type = $contentTypes[$name]
                           $body = [IO.File]::ReadAllBytes($file)
                       }
                   }
                   $header = 'HTTP/1.1 {0}{3}Content-Type: {1}{3}Content-Length: {2}{3}Cache-Control: no-store{3}Connection: close{3}{3}' -f $status, $type, $body.Length, $newLine
                   $bytes = [Text.Encoding]::ASCII.GetBytes($header)
                   $stream.Write($bytes, 0, $bytes.Length)
                   if ($method -eq 'GET' -and $body.Length -gt 0) { $stream.Write($body, 0, $body.Length); }
               } catch [IO.IOException] {
                   continue
               } finally {
                   $client.Close()
               }
           }
       } finally { $listener.Stop(); }
   }
   ```

   </details>
3. Deja la terminal abierta. Se abrirá [http://localhost:8000/](http://localhost:8000/) en tu navegador predeterminado.

Pulsa **Ctrl+C** en la terminal para detener el servidor.

## Configurar Google Drive

1. Comparte la carpeta `CANCIONERO` como **Cualquier persona con el enlace → Lector**. Dentro de ella, crea `ESPAÑOL` e `INGLES` y guarda una carpeta por canción en el idioma correspondiente. Las canciones que aún estén directamente en `CANCIONERO` aparecen en **Todas**. `folderId` sigue siendo el identificador de `CANCIONERO`, que aparece después de `/folders/` en el enlace compartido.
2. En Google Cloud, habilita **Google Drive API** y limita la clave a esa API. En **Restricciones de aplicaciones → Sitios web**, autoriza los sitios donde usarás la app, por ejemplo `http://localhost:8000/*`, `https://asilva.cl` y `https://asilva.cl/*`.
3. Copia `config.example.js` como `config.js` y completa `driveApiKey` y `folderId`. Git ignora `config.js`.

El índice público abre sin iniciar sesión. Para editar una canción, Drive solicita una cuenta con permisos de edición.

## Publicar

Sube `index.html`, `styles.css`, `app.js` y tu `config.js` a la carpeta pública del hosting. La aplicación funciona con HTML, CSS y JavaScript sin compilación. `config.js` será visible para el navegador y debe contener solo la clave restringida y el ID público. Si publicas en GitHub Pages, incluye su dominio en los sitios autorizados y suministra `config.js` al despliegue.
