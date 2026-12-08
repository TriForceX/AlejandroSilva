
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="Sitio web de Alejandro Silva O. Próximamente disponible.">
    <title>Alejandro Silva</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>

    <main class="coming-soon">

        <header class="header">
            <a href="/" class="brand">
                <span class="brand-logo">ASilva</span>
                <span class="brand-name">Alejandro Silva O.</span>
            </a>
        </header>

        <section class="hero">

            <div class="hero-content">
                <span class="eyebrow">PRÓXIMAMENTE</span>

                <h1>Sitio en<br>construcción<span>.</span></h1>

                <p>
                    Estoy trabajando en un nuevo sitio web para compartir
                    información, proyectos y más contenido.
                    ¡Vuelve pronto!
                </p>

                <div class="status">
                    <span class="status-icon">↻</span>
                    <span>Próximamente</span>
                </div>
            </div>

            <div class="hero-visual">
                <div class="visual-shape"></div>
                <div class="visual-circle"></div>

                <div class="visual-card">
                    <div class="visual-icon">⚙</div>
                    <div class="progress">
                        <span></span>
                    </div>
                    <span class="visual-label">Trabajando en algo nuevo</span>
                </div>
            </div>

        </section>

        <section class="features">

            <article class="feature">
                <span class="feature-icon">⌘</span>
                <div>
                    <h2>Nuevas ideas</h2>
                    <p>Contenido renovado y actualizado.</p>
                </div>
            </article>

            <article class="feature">
                <span class="feature-icon">↗</span>
                <div>
                    <h2>Mejor experiencia</h2>
                    <p>Un sitio más rápido, moderno y útil.</p>
                </div>
            </article>

            <article class="feature">
                <span class="feature-icon">◇</span>
                <div>
                    <h2>Gracias por tu visita</h2>
                    <p>Tu apoyo me motiva a seguir mejorando.</p>
                </div>
            </article>

        </section>

        <footer class="footer">
            <p>© <span id="year"></span> Alejandro Silva O. <span class="separator">|</span> Todos los derechos reservados.</p>
        </footer>

    </main>

    <script>
        document.getElementById('year').textContent = new Date().getFullYear();
    </script>

</body>
</html>
