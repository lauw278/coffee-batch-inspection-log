<?php
declare(strict_types=1);

const AUTH_COOKIE = 'coffee_auth';

function authConfigReady(): bool {
    return (getenv('AUTH_USERNAME') ?: '') !== ''
        && (getenv('AUTH_PASSWORD') ?: '') !== ''
        && (getenv('AUTH_SESSION_SECRET') ?: '') !== '';
}

function authBase64UrlEncode(string $value): string {
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

function authBase64UrlDecode(string $value): string|false {
    $padded = strtr($value, '-_', '+/');
    $padded .= str_repeat('=', (4 - strlen($padded) % 4) % 4);
    return base64_decode($padded, true);
}

function authTokenFor(string $username): string {
    $payload = authBase64UrlEncode(json_encode([
        'u' => $username,
        'exp' => time() + 28800
    ], JSON_THROW_ON_ERROR));
    $signature = hash_hmac('sha256', $payload, (string) getenv('AUTH_SESSION_SECRET'));
    return $payload . '.' . $signature;
}

function authCurrentUser(): ?string {
    if (!authConfigReady()) return null;
    $token = $_COOKIE[AUTH_COOKIE] ?? '';
    if (!is_string($token) || substr_count($token, '.') !== 1) return null;
    [$payload, $signature] = explode('.', $token, 2);
    $expected = hash_hmac('sha256', $payload, (string) getenv('AUTH_SESSION_SECRET'));
    if (!hash_equals($expected, $signature)) return null;
    $decoded = authBase64UrlDecode($payload);
    if ($decoded === false) return null;
    $data = json_decode($decoded, true);
    if (!is_array($data) || !isset($data['u'], $data['exp'])) return null;
    if (!is_string($data['u']) || !is_numeric($data['exp']) || (int) $data['exp'] < time()) return null;
    if (!hash_equals((string) getenv('AUTH_USERNAME'), $data['u'])) return null;
    return $data['u'];
}

function authSetCookie(string $value, int $expires): void {
    setcookie(AUTH_COOKIE, $value, [
        'expires' => $expires,
        'path' => '/',
        'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'),
        'httponly' => true,
        'samesite' => 'Lax'
    ]);
}

function authRequireJson(): void {
    if (authCurrentUser() !== null) return;
    http_response_code(401);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Authentication required']);
    exit;
}
