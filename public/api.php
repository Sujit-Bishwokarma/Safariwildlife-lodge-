<?php
@ini_set('max_execution_time', '600');
@ini_set('max_input_time', '600');
@ini_set('memory_limit', '512M');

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
$allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'avif', 'jfif', 'mp4', 'webm', 'mov', 'm4v', 'ogg'];
$maxUploadBytes = 500 * 1024 * 1024; // 500 MB

function respond($status, $data) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

function buildFinalMediaName($originalName, $ext) {
    $baseName = preg_replace('/[^a-zA-Z0-9_-]/', '_', pathinfo($originalName, PATHINFO_FILENAME));
    $baseName = substr($baseName ?: 'media', 0, 48);
    return date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '_' . $baseName . '.' . $ext;
}

function ensureUploadsDirWritable($uploadsDir) {
    if (!is_dir($uploadsDir) && !@mkdir($uploadsDir, 0755, true)) {
        respond(500, ['ok' => false, 'error' => 'Unable to create uploads directory']);
    }
    if (!is_writable($uploadsDir)) {
        respond(500, ['ok' => false, 'error' => 'Uploads directory is not writable (check cPanel permissions)']);
    }
}

function parsePhpSizeBytes($val) {
    $val = trim((string)$val);
    if ($val === '') return 0;
    $num = (int)$val;
    $unit = strtolower(substr($val, -1));
    if ($unit === 'g') $num *= 1024 * 1024 * 1024;
    elseif ($unit === 'm') $num *= 1024 * 1024;
    elseif ($unit === 'k') $num *= 1024;
    return $num;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && $action === 'upload_limits') {
    $uploadMax = parsePhpSizeBytes(ini_get('upload_max_filesize'));
    $postMax = parsePhpSizeBytes(ini_get('post_max_size'));
    $effective = ($uploadMax > 0 && $postMax > 0) ? min($uploadMax, $postMax) : max($uploadMax, $postMax);
    if ($effective <= 0) {
        $effective = 4 * 1024 * 1024;
    }
    $safeLimit = (int)floor($effective * 0.85);
    $recommendedChunk = max(512 * 1024, min(8 * 1024 * 1024, $safeLimit));
    respond(200, [
        'ok' => true,
        'maxUploadBytes' => $maxUploadBytes,
        'serverPerRequestBytes' => $safeLimit,
        'recommendedChunkBytes' => $recommendedChunk
    ]);
}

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

if ($method === 'POST' && $action === 'upload_chunk') {
    $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int)$_SERVER['CONTENT_LENGTH'] : 0;
    if ($contentLength > 0 && empty($_FILES) && empty($_POST)) {
        $postMax = ini_get('post_max_size') ?: 'server limit';
        respond(413, ['ok' => false, 'error' => "Chunk exceeds server PHP post_max_size ({$postMax})"]);
    }

    $uploadId = isset($_POST['uploadId']) ? trim((string)$_POST['uploadId']) : '';
    $chunkIndex = isset($_POST['chunkIndex']) ? (int)$_POST['chunkIndex'] : -1;
    $totalChunks = isset($_POST['totalChunks']) ? (int)$_POST['totalChunks'] : 0;
    $originalName = isset($_POST['fileName']) ? basename((string)$_POST['fileName']) : '';

    if (!preg_match('/^[a-f0-9]{16,32}$/', $uploadId)) {
        respond(400, ['ok' => false, 'error' => 'Invalid upload session ID']);
    }
    if ($totalChunks < 1 || $totalChunks > 2048 || $chunkIndex < 0 || $chunkIndex >= $totalChunks) {
        respond(400, ['ok' => false, 'error' => 'Invalid chunk metadata']);
    }
    if (!isset($_FILES['chunk'])) {
        respond(400, ['ok' => false, 'error' => 'Missing file chunk']);
    }

    $chunkErr = $_FILES['chunk']['error'];
    if ($chunkErr !== UPLOAD_ERR_OK) {
        if ($chunkErr === UPLOAD_ERR_INI_SIZE || $chunkErr === UPLOAD_ERR_FORM_SIZE) {
            $uploadMax = ini_get('upload_max_filesize') ?: 'server limit';
            respond(413, ['ok' => false, 'error' => "Chunk exceeds server PHP upload_max_filesize ({$uploadMax})"]);
        }
        respond(400, ['ok' => false, 'error' => 'Chunk upload failed (error code ' . (int)$chunkErr . ')']);
    }

    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    if (!in_array($ext, $allowedExts, true)) {
        respond(400, ['ok' => false, 'error' => 'Unsupported file extension: .' . $ext]);
    }

    ensureUploadsDirWritable($uploadsDir);

    // Clean stale temporary partial/chunk files older than 2 hours once at start
    if ($chunkIndex === 0) {
        $staleFiles = array_merge(
            @glob($uploadsDir . '/.part_*') ?: [],
            @glob($uploadsDir . '/.chunk_*') ?: []
        );
        $cutoff = time() - 7200;
        foreach ($staleFiles as $staleFile) {
            if (@is_file($staleFile) && @filemtime($staleFile) < $cutoff) {
                @unlink($staleFile);
            }
        }
    }

    $chunkSize = (int)($_FILES['chunk']['size'] ?? 0);
    if ($chunkSize <= 0 || $chunkSize > $maxUploadBytes) {
        respond(413, ['ok' => false, 'error' => 'Invalid chunk size or exceeds maximum 500 MB limit']);
    }

    $chunkPath = $uploadsDir . '/.chunk_' . $uploadId . '_' . $chunkIndex;
    if (!is_uploaded_file($_FILES['chunk']['tmp_name']) || !@move_uploaded_file($_FILES['chunk']['tmp_name'], $chunkPath)) {
        respond(500, ['ok' => false, 'error' => 'Unable to store uploaded chunk in uploads/']);
    }

    respond(200, ['ok' => true, 'chunkIndex' => $chunkIndex, 'size' => $chunkSize]);
}

if ($method === 'POST' && $action === 'finalize_upload') {
    $rawInput = file_get_contents('php://input');
    $payload = json_decode($rawInput ?: '', true);
    if (!is_array($payload)) {
        $payload = $_POST;
    }

    $uploadId = isset($payload['uploadId']) ? trim((string)$payload['uploadId']) : '';
    $totalChunks = isset($payload['totalChunks']) ? (int)$payload['totalChunks'] : 0;
    $originalName = isset($payload['fileName']) ? basename((string)$payload['fileName']) : '';

    if (!preg_match('/^[a-f0-9]{16,32}$/', $uploadId)) {
        respond(400, ['ok' => false, 'error' => 'Invalid upload session ID']);
    }
    if ($totalChunks < 1 || $totalChunks > 2048) {
        respond(400, ['ok' => false, 'error' => 'Invalid chunk count']);
    }

    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    if (!in_array($ext, $allowedExts, true)) {
        respond(400, ['ok' => false, 'error' => 'Unsupported file extension: .' . $ext]);
    }

    ensureUploadsDirWritable($uploadsDir);

    $chunkPaths = [];
    $totalSize = 0;
    for ($i = 0; $i < $totalChunks; $i++) {
        $chunkPath = $uploadsDir . '/.chunk_' . $uploadId . '_' . $i;
        if (!is_file($chunkPath)) {
            respond(400, ['ok' => false, 'error' => "Missing chunk {$i} of {$totalChunks}"]);
        }
        $totalSize += (int)@filesize($chunkPath);
        if ($totalSize > $maxUploadBytes) {
            foreach ($chunkPaths as $cp) {
                @unlink($cp);
            }
            @unlink($chunkPath);
            respond(413, ['ok' => false, 'error' => 'File exceeds maximum 500 MB upload limit']);
        }
        $chunkPaths[] = $chunkPath;
    }

    $finalName = buildFinalMediaName($originalName, $ext);
    $targetPath = $uploadsDir . '/' . $finalName;

    if ($totalChunks === 1) {
        if (!@rename($chunkPaths[0], $targetPath)) {
            @unlink($chunkPaths[0]);
            respond(500, ['ok' => false, 'error' => 'Failed to save uploaded file in uploads/']);
        }
        respond(200, ['ok' => true, 'complete' => true, 'url' => './uploads/' . $finalName]);
    }

    $out = @fopen($targetPath, 'wb');
    if (!$out) {
        respond(500, ['ok' => false, 'error' => 'Unable to create finalized file in uploads/']);
    }

    foreach ($chunkPaths as $chunkPath) {
        $in = @fopen($chunkPath, 'rb');
        if (!$in) {
            @fclose($out);
            @unlink($targetPath);
            respond(500, ['ok' => false, 'error' => 'Failed reading uploaded chunk from uploads/']);
        }
        $copied = @stream_copy_to_stream($in, $out);
        @fclose($in);
        @unlink($chunkPath);
        if ($copied === false) {
            @fclose($out);
            @unlink($targetPath);
            respond(500, ['ok' => false, 'error' => 'Failed assembling uploaded video file']);
        }
    }
    @fclose($out);

    respond(200, ['ok' => true, 'complete' => true, 'url' => './uploads/' . $finalName]);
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

    ensureUploadsDirWritable($uploadsDir);

    $originalName = basename($_FILES['file']['name']);
    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

    if (!in_array($ext, $allowedExts, true)) {
        respond(400, ['ok' => false, 'error' => 'Unsupported file extension: .' . $ext]);
    }

    $fileSize = (int)($_FILES['file']['size'] ?? 0);
    if ($fileSize > $maxUploadBytes) {
        respond(413, ['ok' => false, 'error' => 'File exceeds maximum 500 MB upload limit']);
    }

    $finalName = buildFinalMediaName($originalName, $ext);
    $targetPath = $uploadsDir . '/' . $finalName;

    if (!is_uploaded_file($_FILES['file']['tmp_name']) || !@move_uploaded_file($_FILES['file']['tmp_name'], $targetPath)) {
        respond(500, ['ok' => false, 'error' => 'Failed to move uploaded file into uploads/']);
    }

    respond(200, ['ok' => true, 'url' => './uploads/' . $finalName]);
}

if ($method === 'POST' && $action === 'send_booking') {
    $rawInput = file_get_contents('php://input');
    $payload = json_decode($rawInput ?: '', true);
    if (!is_array($payload)) {
        $payload = $_POST;
    }
    if (!is_array($payload) || empty($payload)) {
        respond(400, ['ok' => false, 'error' => 'Empty booking payload']);
    }

    $cleanLine = function ($val) {
        return trim(preg_replace('/[\r\n]+/', ' ', (string)$val));
    };

    $to = 'info@safariwildlifecamp.com.np';
    $guestName = $cleanLine($payload['guestName'] ?? 'Guest');
    $contactValue = $cleanLine($payload['contactValue'] ?? '');
    $checkIn = $cleanLine($payload['checkIn'] ?? '');
    $checkOut = $cleanLine($payload['checkOut'] ?? '');
    $guestsCount = $cleanLine($payload['guestsCount'] ?? '1');
    $roomName = $cleanLine($payload['roomName'] ?? 'Room');
    $totalPricing = $cleanLine($payload['totalPricing'] ?? '');
    $message = trim((string)($payload['message'] ?? ''));

    $subject = "New Room Booking: {$roomName} - {$guestName}";
    $bodyLines = [
        "New reservation received from Safari Wildlife Lodge & Camp website:",
        "",
        "Guest Name: {$guestName}",
        "Phone / Email: {$contactValue}",
        "Room: {$roomName}",
        "Check-in: {$checkIn}",
        "Check-out: {$checkOut}",
        "Number of Guests: {$guestsCount}",
        "Estimated Total: {$totalPricing}",
        "Message: " . ($message !== '' ? $message : 'None')
    ];
    $body = implode("\r\n", $bodyLines);

    $host = preg_replace('/[^a-zA-Z0-9.-]/', '', $_SERVER['HTTP_HOST'] ?? 'safariwildlifecamp.com.np');
    if ($host === '' || $host === 'localhost') {
        $host = 'safariwildlifecamp.com.np';
    }
    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'From: Safari Wildlife Lodge & Camp <noreply@' . $host . '>',
        'X-Mailer: PHP/' . phpversion()
    ];
    if (filter_var($contactValue, FILTER_VALIDATE_EMAIL)) {
        $headers[] = 'Reply-To: ' . $contactValue;
    }

    $sent = @mail($to, $subject, $body, implode("\r\n", $headers));
    if (!$sent) {
        respond(200, ['ok' => true, 'mailSent' => false, 'to' => $to]);
    }
    respond(200, ['ok' => true, 'mailSent' => true, 'to' => $to]);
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
