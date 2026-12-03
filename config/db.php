<?php
declare(strict_types=1);

function getEnvValue(string $key, ?string $default = null): ?string
{
    if (isset($_ENV[$key]) && $_ENV[$key] !== '') {
        return (string) $_ENV[$key];
    }
    if (isset($_SERVER[$key]) && $_SERVER[$key] !== '') {
        return (string) $_SERVER[$key];
    }
    $val = getenv($key);
    if ($val !== false && $val !== '') {
        return (string) $val;
    }
    return $default;
}

function getDbConnection(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $databaseUrl = getEnvValue('DATABASE_URL');
    $useSsl = strtolower((string) getEnvValue('DB_SSL', 'false')) === 'true';

    if ($databaseUrl) {
        $parts = parse_url($databaseUrl);
        if ($parts === false) {
            throw new RuntimeException('Invalid DATABASE_URL format.');
        }

        $host = $parts['host'] ?? '127.0.0.1';
        $port = $parts['port'] ?? 3306;
        $user = isset($parts['user']) ? urldecode($parts['user']) : 'root';
        $pass = isset($parts['pass']) ? urldecode($parts['pass']) : '';
        $dbname = ltrim($parts['path'] ?? '', '/');

        if (!empty($parts['query'])) {
            parse_str($parts['query'], $queryParams);
            $sslMode = strtolower((string) ($queryParams['sslmode'] ?? $queryParams['ssl-mode'] ?? ''));
            if (in_array($sslMode, ['require', 'required', 'verify_ca', 'verify_identity', 'true'], true)) {
                $useSsl = true;
            }
        }
    } else {
        $host = getEnvValue('DB_HOST', '127.0.0.1');
        $port = getEnvValue('DB_PORT', '3306');
        $dbname = getEnvValue('DB_NAME', 'coffee_db');
        $user = getEnvValue('DB_USER', 'root');
        $pass = getEnvValue('DB_PASS', '') ?? '';
    }

    $dsn = "mysql:host={$host};port={$port};dbname={$dbname};charset=utf8mb4";

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    if ($useSsl) {
        $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;
        if (file_exists('/etc/ssl/certs/ca-certificates.crt')) {
            $options[PDO::MYSQL_ATTR_SSL_CA] = '/etc/ssl/certs/ca-certificates.crt';
        } elseif (file_exists('/etc/pki/tls/certs/ca-bundle.crt')) {
            $options[PDO::MYSQL_ATTR_SSL_CA] = '/etc/pki/tls/certs/ca-bundle.crt';
        }
    }

    $pdo = new PDO($dsn, $user, $pass, $options);

    return $pdo;
}

function initDb(): void
{
    $pdo = getDbConnection();
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS coffee_batches (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            batch_code VARCHAR(30) NOT NULL UNIQUE,
            coffee_origin VARCHAR(120) NOT NULL,
            processing_method VARCHAR(80) NOT NULL,
            inspection_date DATE NOT NULL,
            quality_status VARCHAR(30) NOT NULL,
            notes VARCHAR(1000) NOT NULL DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
}
