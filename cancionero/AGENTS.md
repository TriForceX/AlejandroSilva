# Instrucciones del proyecto para Codex

## Contexto y comunicación

- Este proyecto se trabaja con el usuario en español. Responde y documenta en español, salvo que pida otro idioma.
- Trabaja en `AlejandroSilva/cancionero/`, la carpeta del Cancionero dentro del repositorio público `AlejandroSilva`.
- Antes de cambiar código, lee `README.md` para conocer el funcionamiento, la configuración y los pasos de publicación.
- Mantén la app estática con HTML, CSS y JavaScript del navegador. Cualquier backend, compilación o dependencia nueva requiere una necesidad clara y explicada.
- Mantén la compatibilidad con `http://localhost:8000/`, `https://asilva.cl/cancionero` y la publicación en una subruta de GitHub Pages. Conserva las referencias relativas a los archivos de la app y la base que `index.html` calcula a partir de la ruta.

## Diseño e integración

- Publica `index.html` y el `config.js` de la instalación en la raíz de la aplicación, junto con la carpeta completa `assets/`. Las rutas principales son `assets/css/styles.css` y `assets/js/app.js`. Las fuentes, los iconos y las bibliotecas también se sirven desde `assets/`.
- En VS Code, abre `cancionero.code-workspace` y usa la tarea **Iniciar servidor local**. La tarea usa Windows PowerShell para servir los archivos de la app en la interfaz de loopback y abre `http://localhost:8000/` en el navegador predeterminado. El README incluye un comando autocontenido para arrancar el mismo servidor desde PowerShell.
- El índice público consulta Google Drive API con una API key restringida y el ID de la carpeta que el usuario hizo pública. No requiere OAuth para leer. La edición sucede en Drive y sus permisos normales.
- Mantén el filtro, búsqueda, orden alfabético y navegación de canciones en la misma pestaña con historial Atrás/Adelante.
- Mantén el botón de edición que abre el editor o visor de Drive en otra pestaña y muestra un modal para recargar la canción al aceptar.
- Usa `docx-preview` para los `.docx`, con ajuste inicial al ancho hasta un máximo de 100 %, controles manuales de ajuste al ancho y al alto, y páginas en pares en escritorio y en una columna en móvil. Conserva el visor de Drive para otros formatos y como respaldo si falla la vista previa de Word.
- Conserva la pantalla completa, los controles del visor de Word dentro de ese modo y el reproductor flotante arrastrable de audio y video.
- La aplicación usa el `folderId` de la carpeta pública del Cancionero. Dentro, busca las carpetas de idioma `ESPAÑOL` e `INGLES`, con una carpeta por canción. Las carpetas de canciones que estén directamente en la raíz también aparecen en **Todas**, que es la vista predeterminada.

## Configuración y privacidad

- Conserva el `config.js` configurado por el usuario y mantenlo fuera de Git mediante `.gitignore`. La plantilla que se versiona es `config.example.js`.
- El navegador puede leer el `config.js` publicado. Incluye solo la clave de navegador restringida y el ID de la carpeta pública. Limita la clave a Google Drive API y a los sitios que correspondan, como `asilva.cl`, localhost y GitHub Pages si se usa.
- Mantén tokens, contraseñas, secretos y datos de Drive fuera del repositorio. Evita mostrar los valores de `config.js` en las respuestas o registros.
- Comparte solo la carpeta y los archivos que el usuario quiere hacer accesibles a cualquiera. Un CAPTCHA del lado del cliente no protege archivos públicos. Validar un CAPTCHA requiere backend o función serverless; no prometer protección fuerte en GitHub Pages estático.

## Trabajo y validación

- Antes de implementar un cambio, define su propósito, identifica la necesidad concreta que resuelve y revisa el código relacionado.
- Fundamenta la solución en el comportamiento observado y en la arquitectura del proyecto. Ajusta el alcance al objetivo y revisa el flujo afectado siguiendo las pautas de validación de esta sección.
- Al comunicar el resultado, explica con claridad qué cambió, por qué y qué pudiste comprobar.
- Actualiza `README.md` cuando cambien el funcionamiento, la configuración o los pasos de publicación.
- Para confirmar la lectura real desde Drive, verifica el flujo con la carpeta pública y la clave de navegador configuradas. Indica si la validación se limitó a una revisión del código.
- No agregues ni ejecutes pruebas automáticamente; hazlo si el usuario lo pide. Para cambios de UI, explica cómo el usuario puede abrir la versión local.
- Consulta el estado de Git desde `AlejandroSilva/` cuando el trabajo lo requiera.
