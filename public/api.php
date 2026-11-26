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

if ($action === 'get_config') {
    if (!file_exists($configFile)) {
        respond(200, ['ok' => true, 'config' => new stdClass()]);
    }
    $raw = file_get_contents($configFile);
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        $decoded = [];
    }
    respond(200, ['ok' => true, 'config' => $decoded]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'save_config') {
    $rawInput = file_get_contents('php://input');
    $payload = json_decode($rawInput, true);
    if (!is_array($payload)) {
        respond(400, ['ok' => false, 'error' => 'Invalid JSON payload']);
    }

    $existing = [];
    if (file_exists($configFile)) {
        $prev = json_decode(file_get_contents($configFile), true);
        if (is_array($prev)) {
            $existing = $prev;
        }
    }

    $allowedKeys = [
        'rooms',
        'galleryItems',
        'amenities',
        'testimonials',
        'heroBgImage',
        'heroBgVideo',
        'updatesVideoUrl',
        'brandLogoImage',
        'ownerPhotoImage',
        'ownerName',
        'diningPhotos',
        'saurahaPhotos',
        'instagramUrl',
        'facebookUrl',
        'tiktokUrl',
        'whatsappPhone',
        'gmailEnquiryTarget'
    ];

    foreach ($allowedKeys as $key) {
        if (array_key_exists($key, $payload)) {
            $existing[$key] = $payload[$key];
        }
    }

    $encoded = json_encode($existing, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    if ($encoded === false || file_put_contents($configFile, $encoded, LOCK_EX) === false) {
        respond(500, ['ok' => false, 'error' => 'Unable to write site_config.json']);
    }

    respond(200, ['ok' => true]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'upload') {
    if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        respond(400, ['ok' => false, 'error' => 'No valid file uploaded']);
    }

    if (!is_dir($uploadsDir) && !mkdir($uploadsDir, 0755, true)) {
        respond(500, ['ok' => false, 'error' => 'Unable to create uploads directory']);
    }

    $originalName = basename($_FILES['file']['name']);
    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    $allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'mp4', 'webm', 'mov', 'm4v', 'ogg'];

    if (!in_array($ext, $allowedExts, true)) {
        respond(400, ['ok' => false, 'error' => 'Unsupported file extension']);
    }

    $baseName = preg_replace('/[^a-zA-Z0-9_-]/', '_', pathinfo($originalName, PATHINFO_FILENAME));
    $baseName = substr($baseName ?: 'media', 0, 48);
    $finalName = date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '_' . $baseName . '.' . $ext;
    $targetPath = $uploadsDir . '/' . $finalName;

    if (!move_uploaded_file($_FILES['file']['tmp_name'], $targetPath)) {
        respond(500, ['ok' => false, 'error' => 'Failed to store uploaded file']);
    }

    respond(200, ['ok' => true, 'url' => './uploads/' . $finalName]);
}

respond(400, ['ok' => false, 'error' => 'Unsupported action']);
