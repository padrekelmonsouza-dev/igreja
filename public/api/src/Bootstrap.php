<?php
declare(strict_types=1);

final class ApiBootstrap
{
    private static ?PDO $pdo = null;
    private static array $config = [];
    private static string $configSource = 'unknown';

    public static function configSource(): string
    {
        self::config();
        return self::$configSource;
    }

    private static function env(string $key): string
    {
        $val = getenv($key);
        if ($val !== false && $val !== '') {
            return (string) $val;
        }
        if (!empty($_ENV[$key])) {
            return (string) $_ENV[$key];
        }
        if (!empty($_SERVER[$key])) {
            return (string) $_SERVER[$key];
        }
        return '';
    }

    /**
     * Diretório persistente FORA de public_html (sobrevive a deploys automáticos do Git na Hostinger).
     * Ex.: /home/u123456/domains/seudominio.com.br/.theotokos-storage
     */
    public static function persistentDir(): ?string
    {
        $candidates = [];
        $custom = self::env('THEOTOKOS_STORAGE_DIR');
        if ($custom !== '') {
            $candidates[] = rtrim($custom, '/');
        }
        // Pasta pai de public_html e pasta raiz da conta (fora do document root sobrescrito pelo deploy)
        $candidates[] = dirname(__DIR__, 3) . '/.theotokos-storage';
        $candidates[] = dirname(__DIR__, 4) . '/.theotokos-storage';
        $home = self::env('HOME');
        if ($home !== '') {
            $candidates[] = rtrim($home, '/') . '/.theotokos-storage';
        }

        foreach ($candidates as $dir) {
            if (@is_dir($dir) && @is_writable($dir)) {
                return $dir;
            }
            $parent = dirname($dir);
            if (@is_dir($parent) && @is_writable($parent)) {
                if (@mkdir($dir, 0750, true) || @is_dir($dir)) {
                    return $dir;
                }
            }
        }
        return null;
    }

    public static function persistentConfigPath(): ?string
    {
        $dir = self::persistentDir();
        return $dir ? $dir . '/config.php' : null;
    }

    public static function persistentLockPath(): ?string
    {
        $dir = self::persistentDir();
        return $dir ? $dir . '/setup.lock' : null;
    }

    /**
     * Parseia DATABASE_URL de forma segura mesmo quando a senha contém '+', '#', '?' ou '@'.
     */
    private static function parseDatabaseUrl(string $url): ?array
    {
        $url = trim($url);
        if ($url === '' || !preg_match('#^mysql(?:2)?://(.+)$#i', $url, $m)) {
            return null;
        }
        $rest = $m[1];
        // Divide no ÚLTIMO '@' (para suportar '@' na senha)
        $atPos = strrpos($rest, '@');
        if ($atPos === false) {
            return null;
        }
        $creds = substr($rest, 0, $atPos);
        $hostAndDb = substr($rest, $atPos + 1);

        $colonPos = strpos($creds, ':');
        $user = $colonPos === false ? $creds : substr($creds, 0, $colonPos);
        $pass = $colonPos === false ? '' : substr($creds, $colonPos + 1);

        // Remove query string (?ssl=...) do host/db
        $qPos = strpos($hostAndDb, '?');
        if ($qPos !== false) {
            $hostAndDb = substr($hostAndDb, 0, $qPos);
        }
        $slashPos = strpos($hostAndDb, '/');
        if ($slashPos === false) {
            return null;
        }
        $hostPort = substr($hostAndDb, 0, $slashPos);
        $dbName = ltrim(substr($hostAndDb, $slashPos + 1), '/');

        $host = $hostPort;
        $port = '3306';
        if (str_contains($hostPort, ':')) {
            [$host, $port] = explode(':', $hostPort, 2);
        }

        if ($host === '' || $dbName === '') {
            return null;
        }

        return [
            'db_host' => $host,
            'db_port' => $port ?: '3306',
            'db_name' => rawurldecode($dbName),
            'db_user' => rawurldecode($user),
            'db_pass' => rawurldecode($pass),
        ];
    }

    public static function config(): array
    {
        if (!empty(self::$config)) {
            return self::$config;
        }

        $cookieSecure = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https');

        // 1. Arquivo persistente FORA de public_html (gravado e validado pelo /api/setup.php — sobrevive a todos os deploys)
        $persistentCfg = self::persistentConfigPath();
        if ($persistentCfg && @file_exists($persistentCfg)) {
            $loaded = require $persistentCfg;
            if (is_array($loaded) && !empty($loaded['db_name'])) {
                self::$configSource = 'persistent:storage/config.php';
                $loaded['cookie_secure'] = $cookieSecure;
                self::$config = $loaded;
                return self::$config;
            }
        }

        // 2. Arquivo local api/config.php
        $localCfg = dirname(__DIR__) . '/config.php';
        if (file_exists($localCfg)) {
            $loaded = require $localCfg;
            if (is_array($loaded) && !empty($loaded['db_name'])) {
                self::$configSource = 'local:api/config.php';
                $loaded['cookie_secure'] = $cookieSecure;
                self::$config = $loaded;
                return self::$config;
            }
        }

        // 3. Variáveis de ambiente explícitas DB_NAME / DB_USER / DB_PASS
        $envDbName = self::env('DB_NAME');
        $envDbUser = self::env('DB_USER');
        if ($envDbName !== '' && $envDbUser !== '') {
            self::$configSource = 'env:DB_NAME';
            self::$config = [
                'db_host' => self::env('DB_HOST') ?: '127.0.0.1',
                'db_port' => self::env('DB_PORT') ?: '3306',
                'db_name' => $envDbName,
                'db_user' => $envDbUser,
                'db_pass' => self::env('DB_PASS') ?: self::env('DB_PASSWORD'),
                'cookie_secure' => $cookieSecure,
            ];
            return self::$config;
        }

        // 4. Variável de ambiente DATABASE_URL (Hostinger) com parser seguro para caracteres especiais
        $parsedUrl = self::parseDatabaseUrl(self::env('DATABASE_URL'));
        if ($parsedUrl !== null) {
            self::$configSource = 'env:DATABASE_URL';
            self::$config = [...$parsedUrl, 'cookie_secure' => $cookieSecure];
            return self::$config;
        }

        // 5. Fallback de exemplo
        self::$configSource = 'example';
        self::$config = require dirname(__DIR__) . '/config.example.php';
        return self::$config;
    }

    public static function db(): PDO
    {
        if (self::$pdo === null) {
            $cfg = self::config();
            $hostsToTry = [$cfg['db_host']];
            if ($cfg['db_host'] === '127.0.0.1') {
                $hostsToTry[] = 'localhost';
            } elseif ($cfg['db_host'] === 'localhost') {
                $hostsToTry[] = '127.0.0.1';
            }

            $lastEx = null;
            foreach ($hostsToTry as $host) {
                try {
                    $dsn = sprintf(
                        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
                        $host,
                        $cfg['db_port'] ?? '3306',
                        $cfg['db_name']
                    );
                    self::$pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
                        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                        PDO::ATTR_EMULATE_PREPARES => false,
                    ]);
                    return self::$pdo;
                } catch (PDOException $e) {
                    $lastEx = $e;
                }
            }
            throw $lastEx;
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
        $filename = bin2hex(random_bytes(14)) . '.' . $allowed[$mime];

        $publicDir = dirname(__DIR__, 2) . '/uploads/' . $subDir;
        if (!is_dir($publicDir)) {
            @mkdir($publicDir, 0755, true);
        }

        $persistentDir = self::persistentDir();
        $saved = false;

        if ($persistentDir) {
            $persUploads = $persistentDir . '/uploads/' . $subDir;
            if (!@is_dir($persUploads)) {
                @mkdir($persUploads, 0755, true);
            }
            $persDest = $persUploads . '/' . $filename;
            if (@move_uploaded_file($file['tmp_name'], $persDest)) {
                $saved = true;
                // Espelha também em public_html/uploads para entrega direta pelo Apache
                if (@is_dir($publicDir)) {
                    @copy($persDest, $publicDir . '/' . $filename);
                }
            }
        }

        if (!$saved) {
            if (!is_dir($publicDir) && !mkdir($publicDir, 0755, true) && !is_dir($publicDir)) {
                self::error('Não foi possível criar diretório de uploads.', 500);
            }
            if (!move_uploaded_file($file['tmp_name'], $publicDir . '/' . $filename)) {
                self::error('Falha ao gravar arquivo enviado.', 500);
            }
        }

        return '/uploads/' . $subDir . '/' . $filename;
    }

    /**
     * Entrega mídia persistente salva fora de public_html caso um redeploy tenha limpo public_html/uploads/.
     */
    public static function servePersistentMedia(string $relPath): never
    {
        $clean = ltrim(str_replace('\\', '/', $relPath), '/');
        if ($clean === '' || str_contains($clean, '..') || !preg_match('#^[a-zA-Z0-9._/-]+$#', $clean)) {
            http_response_code(400);
            exit('Invalid media path');
        }

        $persistentDir = self::persistentDir();
        $source = $persistentDir ? $persistentDir . '/uploads/' . $clean : null;

        if (!$source || !@is_file($source)) {
            http_response_code(404);
            exit('Not Found');
        }

        // Restaura cópia em public_html/uploads/ para acelerar próximos acessos
        $publicTarget = dirname(__DIR__, 2) . '/uploads/' . $clean;
        $publicParent = dirname($publicTarget);
        if (!@is_dir($publicParent)) {
            @mkdir($publicParent, 0755, true);
        }
        if (@is_dir($publicParent) && !@is_file($publicTarget)) {
            @copy($source, $publicTarget);
        }

        $ext = strtolower(pathinfo($source, PATHINFO_EXTENSION));
        $mimeMap = [
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'webp' => 'image/webp',
            'mp4' => 'video/mp4',
            'pdf' => 'application/pdf',
        ];
        header('Content-Type: ' . ($mimeMap[$ext] ?? 'application/octet-stream'));
        header('Content-Length: ' . (string) filesize($source));
        header('Cache-Control: public, max-age=31536000, immutable');
        readfile($source);
        exit;
    }
}
