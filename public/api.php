<?php
$action = isset($_GET['action']) ? $_GET['action'] : '';

function getBaseUrl() {
    $isHttps = (
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443) ||
        (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https')
    );
    $scheme = $isHttps ? 'https' : 'http';
    $host = !empty($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : 'localhost';
    $scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
    return $scheme . '://' . $host . ($scriptDir === '' || $scriptDir === '.' ? '' : $scriptDir);
}

if ($action === 'robots') {
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: public, max-age=3600');
    $baseUrl = getBaseUrl();
    echo "User-agent: *\n";
    echo "Allow: /\n";
    echo "Disallow: /api.php\n";
    echo "Disallow: /site_config.json\n";
    echo "Sitemap: " . $baseUrl . "/sitemap.xml\n";
    exit;
}

if ($action === 'sitemap') {
    header('Content-Type: application/xml; charset=utf-8');
    header('Cache-Control: public, max-age=3600');
    $baseUrl = htmlspecialchars(getBaseUrl(), ENT_XML1, 'UTF-8');
    $configPath = __DIR__ . '/site_config.json';
    $lastmod = file_exists($configPath) ? gmdate('Y-m-d', filemtime($configPath)) : gmdate('Y-m-d');
    echo "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
    echo "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
    echo "  <url>\n";
    echo "    <loc>{$baseUrl}/</loc>\n";
    echo "    <lastmod>{$lastmod}</lastmod>\n";
    echo "    <changefreq>weekly</changefreq>\n";
    echo "    <priority>1.0</priority>\n";
    echo "  </url>\n";
    echo "</urlset>\n";
    exit;
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$configFile = __DIR__ . '/site_config.json';
$uploadsDir = __DIR__ . '/uploads';

function respond($status, $data) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    if (!file_exists($configFile)) {
        if ($action === 'get_config') {
            respond(200, ['ok' => true, 'config' => new stdClass()]);
        }
        respond(200, new stdClass());
    }

    $raw = @file_get_contents($configFile);
    if ($raw === false) {
        respond(500, ['ok' => false, 'error' => 'Unable to read site_config.json']);
    }

    $decoded = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
        $empty = new stdClass();
        respond(200, $action === 'get_config' ? ['ok' => true, 'config' => $empty] : $empty);
    }

    $output = empty($decoded) ? new stdClass() : $decoded;
    if ($action === 'get_config') {
        respond(200, ['ok' => true, 'config' => $output]);
    }
    respond(200, $output);
}

if ($method === 'POST' && $action === 'upload') {
    $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int)$_SERVER['CONTENT_LENGTH'] : 0;
    if ($contentLength > 0 && empty($_FILES) && empty($_POST)) {
        $postMax = ini_get('post_max_size') ?: 'server limit';
        respond(413, ['ok' => false, 'error' => "File exceeds server PHP post_max_size ({$postMax})"]);
    }

    if (!isset($_FILES['file'])) {
        respond(400, ['ok' => false, 'error' => 'No file received by server']);
    }

    $uploadError = $_FILES['file']['error'];
    if ($uploadError !== UPLOAD_ERR_OK) {
        if ($uploadError === UPLOAD_ERR_INI_SIZE || $uploadError === UPLOAD_ERR_FORM_SIZE) {
            $uploadMax = ini_get('upload_max_filesize') ?: 'server limit';
            respond(413, ['ok' => false, 'error' => "File exceeds server PHP upload_max_filesize ({$uploadMax})"]);
        }
        respond(400, ['ok' => false, 'error' => 'File upload failed (error code ' . (int)$uploadError . ')']);
    }

    if (!is_dir($uploadsDir) && !@mkdir($uploadsDir, 0755, true)) {
        respond(500, ['ok' => false, 'error' => 'Unable to create uploads directory']);
    }

    if (!is_writable($uploadsDir)) {
        respond(500, ['ok' => false, 'error' => 'Uploads directory is not writable (check cPanel permissions)']);
    }

    $originalName = basename($_FILES['file']['name']);
    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    $allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'avif', 'jfif', 'mp4', 'webm', 'mov', 'm4v', 'ogg'];

    if (!in_array($ext, $allowedExts, true)) {
        respond(400, ['ok' => false, 'error' => 'Unsupported file extension: .' . $ext]);
    }

    $baseName = preg_replace('/[^a-zA-Z0-9_-]/', '_', pathinfo($originalName, PATHINFO_FILENAME));
    $baseName = substr($baseName ?: 'media', 0, 48);
    $finalName = date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '_' . $baseName . '.' . $ext;
    $targetPath = $uploadsDir . '/' . $finalName;

    if (!is_uploaded_file($_FILES['file']['tmp_name']) || !@move_uploaded_file($_FILES['file']['tmp_name'], $targetPath)) {
        respond(500, ['ok' => false, 'error' => 'Failed to move uploaded file into uploads/']);
    }

    respond(200, ['ok' => true, 'url' => './uploads/' . $finalName]);
}

if ($method === 'POST') {
    $rawInput = file_get_contents('php://input');
    if ($rawInput === false || trim($rawInput) === '') {
        respond(400, ['ok' => false, 'error' => 'Empty JSON payload']);
    }

    $payload = json_decode($rawInput, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($payload)) {
        respond(400, ['ok' => false, 'error' => 'Invalid JSON payload']);
    }

    if (file_exists($configFile) && !is_writable($configFile)) {
        respond(500, ['ok' => false, 'error' => 'site_config.json is not writable']);
    }

    if (!file_exists($configFile) && !is_writable(__DIR__)) {
        respond(500, ['ok' => false, 'error' => 'Directory permissions do not allow writing site_config.json']);
    }

    $encoded = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    if ($encoded === false || @file_put_contents($configFile, $encoded . "\n", LOCK_EX) === false) {
        respond(500, ['ok' => false, 'error' => 'Unable to write site_config.json']);
    }

    respond(200, ['ok' => true]);
}

respond(405, ['ok' => false, 'error' => 'Method not allowed']);
