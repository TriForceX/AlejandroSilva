# Instrucciones del proyecto para Codex

## Contexto y comunicación

- Este proyecto se trabaja con el usuario en español. Responde y documenta en español, salvo que pida otro idioma.
- Trabaja en `AlejandroSilva/cancionero/`, la carpeta del Cancionero dentro del repositorio público `AlejandroSilva`.
- Antes de cambiar código, lee `README.md` para conocer la configuración y los pendientes.
- Mantén la app estática con HTML, CSS y JavaScript del navegador. Cualquier backend, compilación o dependencia nueva requiere una necesidad clara y explicada.
- Mantén la compatibilidad con `http://localhost:8000/`, `https://asilva.cl/cancionero` y la publicación en una subruta de GitHub Pages. Conserva las referencias relativas a los archivos de la app y la base que `index.html` calcula a partir de la ruta.

## Diseño e integración

- La versión publicada en el hosting usa `index.html`, `app.js`, `styles.css` y el `config.js` de esa instalación.
- En VS Code, abre `cancionero.code-workspace` y usa la tarea **Iniciar servidor local**. La tarea usa Windows PowerShell para servir los archivos de la app en la interfaz de loopback y abre `http://localhost:8000/` en el navegador predeterminado. El README incluye un comando autocontenido para arrancar el mismo servidor desde PowerShell.
- El índice público consulta Google Drive API con una API key restringida y el ID de la carpeta que el usuario hizo pública. No requiere OAuth para leer. La edición sucede en Drive y sus permisos normales.
- Mantén el filtro, búsqueda, orden alfabético y navegación de canciones en la misma pestaña con historial Atrás/Adelante.
- Mantén la hoja a todo el ancho. El botón de edición abre el editor o visor de Drive en otra pestaña y muestra un modal que recarga la canción al aceptar.
- Conserva el modo pantalla completa del documento, sus controles de zoom/ajustar al alto y el video flotante arrastrable dentro de ese modo.
- La carpeta de Drive esperada se llama `CANCIONERO` en la raíz de Mi unidad. Contiene `ESPAÑOL` e `INGLES`, con una carpeta por canción dentro de cada idioma. El índice muestra todas las canciones por defecto.

## Configuración y privacidad

- Conserva el `config.js` configurado por el usuario y mantenlo fuera de Git mediante `.gitignore`. La plantilla que se versiona es `config.example.js`.
- El navegador puede leer el `config.js` publicado. Incluye solo la clave de navegador restringida y el ID de la carpeta pública. Limita la clave a Google Drive API y a los sitios que correspondan, como `asilva.cl`, localhost y GitHub Pages si se usa.
- Mantén tokens, contraseñas, secretos y datos de Drive fuera del repositorio. Evita mostrar los valores de `config.js` en las respuestas o registros.
- Comparte solo la carpeta y los archivos que el usuario quiere hacer accesibles a cualquiera. Un CAPTCHA del lado del cliente no protege archivos públicos. Validar un CAPTCHA requiere backend o función serverless; no prometer protección fuerte en GitHub Pages estático.

## Trabajo y validación

- Actualiza `README.md` cuando cambien la configuración, la publicación o los pendientes.
- No afirmes que la app funciona con Drive si no se ha probado con la cuenta y credenciales reales del usuario. Distingue entre inspección de código y prueba real.
- No agregues ni ejecutes pruebas automáticamente; hazlo si el usuario lo pide. Para cambios de UI, explica cómo el usuario puede abrir la versión local.
- Consulta el estado de Git desde `AlejandroSilva/` cuando el trabajo lo requiera.
