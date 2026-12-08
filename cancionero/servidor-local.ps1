$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PSScriptRoot)
$rootPrefix = $root.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$listener = [Net.HttpListener]::new()
$listener.Prefixes.Add('http://localhost:8000/')

try {
    $listener.Start()
    Write-Host "Cancionero disponible en http://localhost:8000/"
    Write-Host 'Deja esta ventana abierta mientras usas la aplicación.'
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        try {
            $relative = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart('/'))
            if ([string]::IsNullOrWhiteSpace($relative)) { $relative = 'index.html' }
            $relative = $relative.Replace('/', [IO.Path]::DirectorySeparatorChar)
            $file = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $relative))
            if (-not $file.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
                $context.Response.StatusCode = 403
                $context.Response.Close()
                continue
            }
            if ([IO.Directory]::Exists($file)) { $file = [IO.Path]::Combine($file, 'index.html') }
            if (-not [IO.File]::Exists($file)) {
                $context.Response.StatusCode = 404
                $context.Response.Close()
                continue
            }
            $extension = [IO.Path]::GetExtension($file).ToLowerInvariant()
            $types = @{
                '.html' = 'text/html; charset=utf-8'
                '.js' = 'text/javascript; charset=utf-8'
                '.css' = 'text/css; charset=utf-8'
                '.md' = 'text/markdown; charset=utf-8'
                '.json' = 'application/json; charset=utf-8'
                '.svg' = 'image/svg+xml'
            }
            if ($types.ContainsKey($extension)) { $context.Response.ContentType = $types[$extension] }
            else { $context.Response.ContentType = 'application/octet-stream' }
            $context.Response.Headers.Add('Cache-Control', 'no-store')
            $bytes = [IO.File]::ReadAllBytes($file)
            $context.Response.ContentLength64 = $bytes.Length
            $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
            $context.Response.Close()
        }
        catch {
            try { $context.Response.StatusCode = 500; $context.Response.Close() } catch { }
        }
    }
}
finally {
    $listener.Close()
}
