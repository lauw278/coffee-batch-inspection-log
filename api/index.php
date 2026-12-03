<?php
declare(strict_types=1);

$rootDir = dirname(__DIR__);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = rtrim($path, '/') ?: '/';

if ($method === 'GET' && str_starts_with($path, '/assets/')) {
    $publicDir = realpath($rootDir . '/public');
    $staticFile = realpath($rootDir . '/public' . $path);
    if ($publicDir !== false && $staticFile !== false && str_starts_with($staticFile, $publicDir) && is_file($staticFile)) {
        $ext = strtolower(pathinfo($staticFile, PATHINFO_EXTENSION));
        $mimeTypes = [
            'css' => 'text/css; charset=utf-8',
            'js' => 'application/javascript; charset=utf-8',
            'png' => 'image/png',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'svg' => 'image/svg+xml',
            'ico' => 'image/x-icon',
        ];
        if (isset($mimeTypes[$ext])) {
            header('Content-Type: ' . $mimeTypes[$ext]);
        }
        header('Cache-Control: public, max-age=300');
        readfile($staticFile);
        exit;
    }
}

require_once $rootDir . '/config/db.php';
require_once $rootDir . '/controllers/BatchController.php';

if ($method === 'GET' && $path === '/') {
    $htmlFile = $rootDir . '/templates/index.html';
    if (!file_exists($htmlFile)) {
        http_response_code(404);
        echo 'templates/index.html not found';
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    readfile($htmlFile);
    exit;
}

if ($method === 'GET' && $path === '/health') {
    BatchController::health();
}

try {
    initDb();
} catch (Throwable $e) {
    error_log('Database initialization failed: ' . $e->getMessage());
    BatchController::sendJson(['error' => 'Database connection failed'], 500);
}

if ($method === 'GET' && $path === '/api/batches') {
    BatchController::getAll();
}

if ($method === 'GET' && $path === '/api/analytics') {
    BatchController::getAnalytics();
}

if ($method === 'GET' && $path === '/api/quality-monitoring') {
    BatchController::getQualityMonitoring();
}

if ($method === 'POST' && $path === '/api/batches') {
    BatchController::create();
}

if ($method === 'GET' && preg_match('#^/api/batches/code/(.+)$#', $path, $matches)) {
    $batchCode = urldecode($matches[1]);
    BatchController::getByCode($batchCode);
}

if (preg_match('#^/api/batches/(\d+)$#', $path, $matches)) {
    $batchId = (int) $matches[1];

    if ($method === 'PUT') {
        BatchController::update($batchId);
    }

    if ($method === 'DELETE') {
        BatchController::delete($batchId);
    }
}

BatchController::sendJson(['error' => 'Endpoint not found'], 404);
