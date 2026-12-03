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
    $sslMode = null;

    if ($databaseUrl) {
        $parts = parse_url($databaseUrl);
        if ($parts === false) {
            throw new RuntimeException('Invalid DATABASE_URL format.');
        }

        $host = $parts['host'] ?? '127.0.0.1';
        $port = $parts['port'] ?? 5432;
        $user = isset($parts['user']) ? urldecode($parts['user']) : 'postgres';
        $pass = isset($parts['pass']) ? urldecode($parts['pass']) : '';
        $dbname = ltrim($parts['path'] ?? '', '/');

        if (!empty($parts['query'])) {
            parse_str($parts['query'], $queryParams);
            $rawSslMode = strtolower((string) ($queryParams['sslmode'] ?? $queryParams['ssl-mode'] ?? ''));
            if ($rawSslMode !== '') {
                $sslModeMap = [
                    'disable' => 'disable',
                    'allow' => 'allow',
                    'prefer' => 'prefer',
                    'require' => 'require',
                    'required' => 'require',
                    'verify-ca' => 'verify-ca',
                    'verify_ca' => 'verify-ca',
                    'verify-full' => 'verify-full',
                    'verify_identity' => 'verify-full',
                    'true' => 'require',
                ];
                if (isset($sslModeMap[$rawSslMode])) {
                    $sslMode = $sslModeMap[$rawSslMode];
                    $useSsl = $sslMode !== 'disable';
                }
            }
        }
    } else {
        $host = getEnvValue('DB_HOST', '127.0.0.1');
        $port = getEnvValue('DB_PORT', '5432');
        $dbname = getEnvValue('DB_NAME', 'coffee_db');
        $user = getEnvValue('DB_USER', 'postgres');
        $pass = getEnvValue('DB_PASS', '') ?? '';
    }

    $dsn = "pgsql:host={$host};port={$port};dbname={$dbname}";

    if ($sslMode !== null) {
        $dsn .= ";sslmode={$sslMode}";
    } elseif ($useSsl) {
        $dsn .= ';sslmode=require';
    }

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    $pdo = new PDO($dsn, $user, $pass, $options);
    $pdo->exec("SET client_encoding TO 'UTF8'");

    return $pdo;
}

function initDb(): void
{
    $pdo = getDbConnection();
    $exists = $pdo->query("SELECT to_regclass('public.coffee_batches')")->fetchColumn();

    if ($exists === null) {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS coffee_batches (
                id SERIAL PRIMARY KEY,
                batch_code VARCHAR(30) NOT NULL UNIQUE,
                coffee_origin VARCHAR(120) NOT NULL,
                processing_method VARCHAR(80) NOT NULL,
                inspection_date DATE NOT NULL,
                quality_status VARCHAR(30) NOT NULL,
                moisture_content NUMERIC(4,2) DEFAULT NULL,
                water_activity NUMERIC(4,3) DEFAULT NULL,
                primary_defects INTEGER DEFAULT NULL,
                secondary_defects INTEGER DEFAULT NULL,
                screen_size VARCHAR(20) NOT NULL DEFAULT '',
                cupping_score NUMERIC(5,2) DEFAULT NULL,
                sca_grade VARCHAR(40) NOT NULL DEFAULT '',
                notes VARCHAR(1000) NOT NULL DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ");
    } else {
        $pdo->exec("
            ALTER TABLE coffee_batches
                ADD COLUMN IF NOT EXISTS moisture_content NUMERIC(4,2) DEFAULT NULL,
                ADD COLUMN IF NOT EXISTS water_activity NUMERIC(4,3) DEFAULT NULL,
                ADD COLUMN IF NOT EXISTS primary_defects INTEGER DEFAULT NULL,
                ADD COLUMN IF NOT EXISTS secondary_defects INTEGER DEFAULT NULL,
                ADD COLUMN IF NOT EXISTS screen_size VARCHAR(20) NOT NULL DEFAULT '',
                ADD COLUMN IF NOT EXISTS cupping_score NUMERIC(5,2) DEFAULT NULL,
                ADD COLUMN IF NOT EXISTS sca_grade VARCHAR(40) NOT NULL DEFAULT ''
        ");
    }
}