<?php
declare(strict_types=1);

final class ApiBootstrap
{
    private static ?PDO $pdo = null;
    private static array $config = [];

    public static function config(): array
    {
        if (empty(self::$config)) {
            $configFile = dirname(__DIR__) . '/config.php';
            if (file_exists($configFile)) {
                self::$config = require $configFile;
            } else {
                self::$config = require dirname(__DIR__) . '/config.example.php';
            }
        }
        return self::$config;
    }

    public static function db(): PDO
    {
        if (self::$pdo === null) {
            $cfg = self::config();
            $dsn = sprintf(
                'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
                $cfg['db_host'],
                $cfg['db_port'] ?? '3306',
                $cfg['db_name']
            );
            self::$pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        }
        return self::$pdo;
    }

    public static function json(mixed $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(string $message, int $status = 400): never
    {
        self::json(['error' => $message], $status);
    }

    public static function body(): array
    {
        $raw = file_get_contents('php://input');
        if (!$raw) {
            return [];
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }

    public static function setSessionCookie(string $token, int $ttlSeconds = 604800): void
    {
        $cfg = self::config();
        setcookie('th_session', $token, [
            'expires' => time() + $ttlSeconds,
            'path' => '/',
            'secure' => !empty($cfg['cookie_secure']),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    public static function clearSessionCookie(): void
    {
        $cfg = self::config();
        setcookie('th_session', '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => !empty($cfg['cookie_secure']),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    public static function currentUser(): ?array
    {
        $token = $_COOKIE['th_session'] ?? '';
        if ($token === '') {
            return null;
        }
        $hash = hash('sha256', $token);
        $stmt = self::db()->prepare(
            'SELECT u.id, u.name, u.email, u.role, u.active, u.last_login_at, u.created_at
             FROM auth_sessions s
             JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ? AND s.expires_at > NOW() AND u.active = 1
             LIMIT 1'
        );
        $stmt->execute([$hash]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'email' => $row['email'],
            'role' => $row['role'],
            'active' => (bool) $row['active'],
            'lastLoginAt' => $row['last_login_at'],
            'createdAt' => $row['created_at'],
        ];
    }

    public static function requireRole(array $allowedRoles): array
    {
        $user = self::currentUser();
        if (!$user) {
            self::error('Sessão expirada ou não autenticada.', 401);
        }
        if (!in_array($user['role'], $allowedRoles, true)) {
            self::error('Você não possui permissão para realizar esta ação.', 403);
        }
        return $user;
    }

    public static function logAudit(?array $user, string $action, string $entityType, ?string $entityId = null, ?string $details = null): void
    {
        try {
            $stmt = self::db()->prepare(
                'INSERT INTO audit_logs (user_id, user_name, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $user['id'] ?? null,
                $user['name'] ?? 'Sistema',
                $action,
                $entityType,
                $entityId,
                $details,
            ]);
        } catch (Throwable) {
            // Não interrompe fluxo principal
        }
    }

    public static function getSetting(string $key, array $default = []): array
    {
        $stmt = self::db()->prepare('SELECT setting_value FROM site_settings WHERE setting_key = ? LIMIT 1');
        $stmt->execute([$key]);
        $row = $stmt->fetch();
        if (!$row) {
            return $default;
        }
        $decoded = json_decode((string) $row['setting_value'], true);
        return is_array($decoded) ? $decoded : $default;
    }

    public static function saveSetting(string $key, mixed $value): void
    {
        $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $stmt = self::db()->prepare(
            'INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
        );
        $stmt->execute([$key, $json]);
    }

    public static function normalizePath(string $raw): string
    {
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return '/';
        }
        if (preg_match('#^https?://#i', $trimmed)) {
            return $trimmed;
        }
        $clean = '/' . trim($trimmed, '/');
        return $clean === '/' ? '/' : $clean;
    }

    public static function slugify(string $val): string
    {
        $s = mb_strtolower(trim($val), 'UTF-8');
        $map = [
            'á'=>'a','à'=>'a','ã'=>'a','â'=>'a','ä'=>'a','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e',
            'í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','ó'=>'o','ò'=>'o','õ'=>'o','ô'=>'o','ö'=>'o',
            'ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n',
        ];
        $s = strtr($s, $map);
        $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
        $s = trim($s, '-');
        return $s !== '' ? $s : 'item-' . time();
    }

    public static function handleUpload(string $field = 'file'): string
    {
        if (empty($_FILES[$field]) || $_FILES[$field]['error'] !== UPLOAD_ERR_OK) {
            self::error('Nenhum arquivo válido foi enviado.', 400);
        }

        $file = $_FILES[$field];
        $maxBytes = 20 * 1024 * 1024;
        if ($file['size'] > $maxBytes) {
            self::error('O arquivo excede o tamanho máximo de 20 MB.', 400);
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']) ?: '';

        $allowed = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'video/mp4' => 'mp4',
            'application/pdf' => 'pdf',
        ];

        if (!isset($allowed[$mime])) {
            self::error('Formato de arquivo não permitido. Use JPG, PNG, WebP, MP4 ou PDF.', 400);
        }

        $subDir = date('Y-m');
        $uploadsRoot = dirname(__DIR__, 2) . '/uploads/' . $subDir;
        if (!is_dir($uploadsRoot) && !mkdir($uploadsRoot, 0755, true) && !is_dir($uploadsRoot)) {
            self::error('Não foi possível criar diretório de uploads.', 500);
        }

        $filename = bin2hex(random_bytes(14)) . '.' . $allowed[$mime];
        $dest = $uploadsRoot . '/' . $filename;

        if (!move_uploaded_file($file['tmp_name'], $dest)) {
            self::error('Falha ao gravar arquivo enviado.', 500);
        }

        return '/uploads/' . $subDir . '/' . $filename;
    }
}
