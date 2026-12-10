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

function optimizeImageFileInPlace($filePath, $ext, $maxDim = 2560) {
    if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
        return false;
    }
    if (!function_exists('imagecreatefromstring') || !is_file($filePath)) {
        return false;
    }
    $origSize = (int)@filesize($filePath);
    if ($origSize <= 500 * 1024) {
        return false;
    }
    $raw = @file_get_contents($filePath);
    if ($raw === false) {
        return false;
    }
    $img = @imagecreatefromstring($raw);
    unset($raw);
    if (!$img) {
        return false;
    }

    if (($ext === 'jpg' || $ext === 'jpeg') && function_exists('exif_read_data')) {
        $exif = @exif_read_data($filePath);
        if (is_array($exif) && !empty($exif['Orientation'])) {
            $ori = (int)$exif['Orientation'];
            if ($ori === 3) $img = @imagerotate($img, 180, 0) ?: $img;
            elseif ($ori === 6) $img = @imagerotate($img, -90, 0) ?: $img;
            elseif ($ori === 8) $img = @imagerotate($img, 90, 0) ?: $img;
        }
    }

    $w = imagesx($img);
    $h = imagesy($img);
    if ($w <= 0 || $h <= 0) {
        imagedestroy($img);
        return false;
    }

    $targetImg = $img;
    if ($w > $maxDim || $h > $maxDim) {
        $scale = min($maxDim / $w, $maxDim / $h);
        $nw = max(1, (int)round($w * $scale));
        $nh = max(1, (int)round($h * $scale));
        $resized = imagecreatetruecolor($nw, $nh);
        if ($resized) {
            if ($ext === 'png' || $ext === 'webp') {
                imagealphablending($resized, false);
                imagesavealpha($resized, true);
                $transparent = imagecolorallocatealpha($resized, 0, 0, 0, 127);
                imagefilledrectangle($resized, 0, 0, $nw, $nh, $transparent);
            }
            imagecopyresampled($resized, $img, 0, 0, 0, 0, $nw, $nh, $w, $h);
            imagedestroy($img);
            $targetImg = $resized;
        }
    }

    if ($ext === 'jpg' || $ext === 'jpeg') {
        @imageinterlace($targetImg, true);
    }

    $tmpPath = $filePath . '.opt_' . bin2hex(random_bytes(4));
    $saved = false;
    if ($ext === 'webp' && function_exists('imagewebp')) {
        $saved = @imagewebp($targetImg, $tmpPath, 94);
    } elseif ($ext === 'png') {
        imagealphablending($targetImg, false);
        imagesavealpha($targetImg, true);
        $saved = @imagepng($targetImg, $tmpPath, 6);
    } else {
        $saved = @imagejpeg($targetImg, $tmpPath, 92);
    }
    imagedestroy($targetImg);

    if ($saved && is_file($tmpPath)) {
        $newSize = (int)@filesize($tmpPath);
        if ($newSize > 0 && $newSize < $origSize) {
            if (@rename($tmpPath, $filePath)) {
                return true;
            }
        }
        @unlink($tmpPath);
    }
    return false;
}

function findFfmpegBinary() {
    if (!function_exists('exec')) {
        return null;
    }
    $disabled = array_map('trim', explode(',', (string)ini_get('disable_functions')));
    if (in_array('exec', $disabled, true)) {
        return null;
    }
    $candidates = ['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/bin/ffmpeg', '/opt/ffmpeg/bin/ffmpeg', 'ffmpeg'];
    foreach ($candidates as $bin) {
        if ($bin !== 'ffmpeg' && @is_executable($bin)) {
            return $bin;
        }
        if ($bin === 'ffmpeg') {
            $out = [];
            $code = 1;
            @exec('command -v ffmpeg 2>/dev/null', $out, $code);
            if ($code === 0 && !empty($out[0])) {
                return trim($out[0]);
            }
        }
    }
    return null;
}

function optimizeHeroVideoInPlace($filePath, $ext) {
    if (!in_array($ext, ['mp4', 'mov', 'm4v', 'webm'], true) || !is_file($filePath)) {
        return ['optimized' => false, 'path' => $filePath];
    }
    $origSize = (int)@filesize($filePath);
    if ($origSize <= 1536 * 1024) {
        return ['optimized' => false, 'path' => $filePath];
    }
    $ffmpeg = findFfmpegBinary();
    if (!$ffmpeg) {
        return ['optimized' => false, 'path' => $filePath];
    }

    @set_time_limit(600);
    $isWebm = ($ext === 'webm');
    $targetExt = $isWebm ? 'webm' : 'mp4';
    $dir = dirname($filePath);
    $baseNoExt = pathinfo($filePath, PATHINFO_FILENAME);
    $finalPath = ($ext === $targetExt) ? $filePath : ($dir . '/' . $baseNoExt . '.' . $targetExt);
    $tmpPath = $dir . '/.vidopt_' . bin2hex(random_bytes(4)) . '.' . $targetExt;

    $escapedBin = escapeshellarg($ffmpeg);
    $escapedIn = escapeshellarg($filePath);
    $escapedOut = escapeshellarg($tmpPath);

    if ($isWebm) {
        $cmd = "{$escapedBin} -y -i {$escapedIn} -an -c:v libvpx-vp9 -crf 20 -b:v 0 -deadline good -cpu-used 4 -vf \"scale='min(1920,iw)':-2\" {$escapedOut} 2>&1";
    } else {
        $cmd = "{$escapedBin} -y -i {$escapedIn} -an -c:v libx264 -preset veryfast -crf 18 -profile:v high -level 4.1 -pix_fmt yuv420p -vf \"scale='min(1920,iw)':-2\" -movflags +faststart {$escapedOut} 2>&1";
    }

    $output = [];
    $exitCode = 1;
    @exec($cmd, $output, $exitCode);

    if ($exitCode === 0 && is_file($tmpPath)) {
        $newSize = (int)@filesize($tmpPath);
        if ($newSize > 0 && $newSize < $origSize) {
            if (@rename($tmpPath, $finalPath)) {
                if ($finalPath !== $filePath && is_file($filePath)) {
                    @unlink($filePath);
                }
                return [
                    'optimized' => true,
                    'path' => $finalPath,
                    'origBytes' => $origSize,
                    'newBytes' => $newSize
                ];
            }
        }
    }
    if (is_file($tmpPath)) {
        @unlink($tmpPath);
    }
    return ['optimized' => false, 'path' => $filePath];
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
        optimizeImageFileInPlace($targetPath, $ext);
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

    optimizeImageFileInPlace($targetPath, $ext);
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

    optimizeImageFileInPlace($targetPath, $ext);

    respond(200, ['ok' => true, 'url' => './uploads/' . $finalName]);
}

if ($method === 'POST' && $action === 'optimize_uploads') {
    ensureUploadsDirWritable($uploadsDir);
    $optimizedCount = 0;
    $files = @glob($uploadsDir . '/*') ?: [];
    foreach ($files as $filePath) {
        if (!is_file($filePath)) continue;
        $base = basename($filePath);
        if (strpos($base, '.') === 0) continue;
        $ext = strtolower(pathinfo($base, PATHINFO_EXTENSION));
        if (optimizeImageFileInPlace($filePath, $ext)) {
            $optimizedCount++;
            if ($optimizedCount >= 30) break;
        }
    }
    respond(200, ['ok' => true, 'optimizedCount' => $optimizedCount]);
}

if ($method === 'POST' && $action === 'optimize_hero_video') {
    ensureUploadsDirWritable($uploadsDir);
    $rawInput = file_get_contents('php://input');
    $payload = json_decode($rawInput ?: '', true);
    $videoUrl = is_array($payload) && isset($payload['url']) ? trim((string)$payload['url']) : '';
    if ($videoUrl === '' && file_exists($configFile)) {
        $cfgData = json_decode((string)@file_get_contents($configFile), true);
        if (is_array($cfgData) && isset($cfgData['heroBgVideo'])) {
            $videoUrl = trim((string)$cfgData['heroBgVideo']);
        }
    }

    if ($videoUrl === '' || (!preg_match('#^(\./)?uploads/[^/]+$#', $videoUrl))) {
        respond(200, ['ok' => true, 'optimized' => false]);
    }

    $baseName = basename($videoUrl);
    if (strpos($baseName, '.') === 0) {
        respond(400, ['ok' => false, 'error' => 'Invalid filename']);
    }

    $targetPath = $uploadsDir . '/' . $baseName;
    if (!is_file($targetPath)) {
        respond(200, ['ok' => true, 'optimized' => false]);
    }

    $ext = strtolower(pathinfo($baseName, PATHINFO_EXTENSION));
    $res = optimizeHeroVideoInPlace($targetPath, $ext);
    if (!empty($res['optimized'])) {
        $newUrl = './uploads/' . basename($res['path']);
        if ($newUrl !== $videoUrl && file_exists($configFile)) {
            $cfgData = json_decode((string)@file_get_contents($configFile), true);
            if (is_array($cfgData) && isset($cfgData['heroBgVideo']) && $cfgData['heroBgVideo'] === $videoUrl) {
                $cfgData['heroBgVideo'] = $newUrl;
                $encodedCfg = json_encode($cfgData, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
                if ($encodedCfg !== false) {
                    @file_put_contents($configFile, $encodedCfg . "\n", LOCK_EX);
                }
            }
        }
        respond(200, [
            'ok' => true,
            'optimized' => true,
            'url' => $newUrl,
            'origBytes' => $res['origBytes'] ?? 0,
            'newBytes' => $res['newBytes'] ?? 0
        ]);
    }

    respond(200, ['ok' => true, 'optimized' => false, 'url' => $videoUrl]);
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
