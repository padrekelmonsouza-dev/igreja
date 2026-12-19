<?php
declare(strict_types=1);

require_once __DIR__ . '/src/Bootstrap.php';
require_once __DIR__ . '/src/Mappers.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($method === 'GET' && !empty($_GET['media'])) {
    ApiBootstrap::servePersistentMedia((string) $_GET['media']);
}

$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/api', PHP_URL_PATH) ?: '/api';
$route = preg_replace('#^/api/?#', '', $uriPath) ?? '';
$route = trim($route, '/');

if ($route === 'health' && $method === 'GET') {
    $dbOk = false;
    $dbErr = null;
    try {
        ApiBootstrap::db()->query('SELECT 1');
        $dbOk = true;
    } catch (Throwable $e) {
        $dbErr = $e->getMessage();
    }
    ApiBootstrap::json([
        'ok' => true,
        'db' => $dbOk,
        'configSource' => ApiBootstrap::configSource(),
        'persistentDirAvailable' => ApiBootstrap::persistentDir() !== null,
        'error' => $dbOk ? null : $dbErr,
    ]);
}

function jsonCol(mixed $val): string
{
    return json_encode($val ?? [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '[]';
}

try {
    $pdo = ApiBootstrap::db();

    // =========================================================================
    // AUTH ROUTES
    // =========================================================================
    if ($route === 'auth/me' && $method === 'GET') {
        ApiBootstrap::json(['user' => ApiBootstrap::currentUser()]);
    }

    if ($route === 'auth/login' && $method === 'POST') {
        $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        $check = $pdo->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip_address = ? AND attempted_at > (NOW() - INTERVAL 15 MINUTE)');
        $check->execute([$ip]);
        if ((int) $check->fetchColumn() >= 10) {
            ApiBootstrap::error('Muitas tentativas de login. Aguarde 15 minutos e tente novamente.', 429);
        }

        $body = ApiBootstrap::body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $row = $stmt->fetch();

        if (!$row || !(bool) $row['active'] || !password_verify($password, (string) $row['password_hash'])) {
            $pdo->prepare('INSERT INTO login_attempts (ip_address, email) VALUES (?, ?)')->execute([$ip, $email]);
            ApiBootstrap::error('E-mail ou senha inválidos.', 401);
        }

        $pdo->prepare('DELETE FROM login_attempts WHERE ip_address = ?')->execute([$ip]);
        $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$row['id']]);

        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $ua = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 250);
        $pdo->prepare('INSERT INTO auth_sessions (token_hash, user_id, ip_address, user_agent, expires_at) VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))')
            ->execute([$tokenHash, $row['id'], $ip, $ua]);

        ApiBootstrap::setSessionCookie($token);
        $user = ApiMappers::user($row);
        $user['lastLoginAt'] = date('Y-m-d H:i:s');
        ApiBootstrap::logAudit($user, 'login', 'user', (string) $user['id'], 'Login realizado');
        ApiBootstrap::json(['user' => $user]);
    }

    if ($route === 'auth/logout' && $method === 'POST') {
        $token = $_COOKIE['th_session'] ?? '';
        if ($token !== '') {
            $pdo->prepare('DELETE FROM auth_sessions WHERE token_hash = ?')->execute([hash('sha256', $token)]);
        }
        ApiBootstrap::clearSessionCookie();
        ApiBootstrap::json(['ok' => true]);
    }

    if ($route === 'auth/password' && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor', 'lojista']);
        $body = ApiBootstrap::body();
        $current = (string) ($body['currentPassword'] ?? '');
        $newPass = (string) ($body['newPassword'] ?? '');
        if (strlen($newPass) < 6) {
            ApiBootstrap::error('A nova senha deve ter no mínimo 6 caracteres.');
        }
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = ?');
        $stmt->execute([$user['id']]);
        $hash = (string) $stmt->fetchColumn();
        if (!password_verify($current, $hash)) {
            ApiBootstrap::error('A senha atual está incorreta.', 400);
        }
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
            ->execute([password_hash($newPass, PASSWORD_BCRYPT), $user['id']]);
        ApiBootstrap::logAudit($user, 'change_password', 'user', (string) $user['id']);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // PUBLIC ROUTES
    // =========================================================================
    if ($route === 'public/bootstrap' && $method === 'GET') {
        ApiBootstrap::json([
            'general' => ApiBootstrap::getSetting('general'),
            'home' => ApiBootstrap::getSetting('home'),
            'hubs' => ApiBootstrap::getSetting('hubs'),
            'liturgical' => ApiBootstrap::getSetting('liturgical'),
            'menus' => array_map([ApiMappers::class, 'menu'], $pdo->query('SELECT * FROM menu_items WHERE visible = 1 ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'pages' => array_map([ApiMappers::class, 'page'], $pdo->query('SELECT * FROM pages WHERE published = 1 ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'clergy' => array_map([ApiMappers::class, 'clergy'], $pdo->query('SELECT * FROM clergy WHERE visible = 1 ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'communities' => array_map([ApiMappers::class, 'community'], $pdo->query('SELECT * FROM communities WHERE visible = 1 ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'catalog' => array_map([ApiMappers::class, 'catalog'], $pdo->query('SELECT * FROM catalog_items WHERE visible = 1 ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'faq' => array_map([ApiMappers::class, 'faq'], $pdo->query('SELECT * FROM faq_items WHERE visible = 1 ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'glossary' => array_map([ApiMappers::class, 'glossary'], $pdo->query('SELECT * FROM glossary_terms WHERE visible = 1 ORDER BY term ASC')->fetchAll()),
            'storeCategories' => array_map([ApiMappers::class, 'storeCategory'], $pdo->query('SELECT * FROM store_categories ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'products' => array_map([ApiMappers::class, 'storeProduct'], $pdo->query('SELECT * FROM store_products WHERE active = 1 ORDER BY sort_order ASC, id ASC')->fetchAll()),
        ]);
    }

    if ($route === 'public/prayer-requests' && $method === 'POST') {
        $b = ApiBootstrap::body();
        $name = trim((string) ($b['name'] ?? ''));
        $city = trim((string) ($b['city'] ?? ''));
        $reqText = trim((string) ($b['request'] ?? ''));
        if ($name === '' || $reqText === '') {
            ApiBootstrap::error('Informe seu nome e o pedido de oração.');
        }
        $stmt = $pdo->prepare('INSERT INTO prayer_requests (name, city, request, public_id) VALUES (?, ?, ?, ?)');
        $stmt->execute([$name, $city, $reqText, !empty($b['publicId']) ? 1 : 0]);
        ApiBootstrap::json(['ok' => true, 'id' => (int) $pdo->lastInsertId()], 201);
    }

    if ($route === 'public/vocational' && $method === 'POST') {
        $b = ApiBootstrap::body();
        $name = trim((string) ($b['name'] ?? ''));
        $msg = trim((string) ($b['message'] ?? ''));
        if ($name === '' || $msg === '') {
            ApiBootstrap::error('Informe nome e mensagem.');
        }
        $stmt = $pdo->prepare('INSERT INTO vocational_messages (name, whatsapp, phone, email, message) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([
            $name,
            trim((string) ($b['whatsapp'] ?? '')),
            trim((string) ($b['phone'] ?? '')),
            trim((string) ($b['email'] ?? '')),
            $msg,
        ]);
        ApiBootstrap::json(['ok' => true, 'id' => (int) $pdo->lastInsertId()], 201);
    }

    // =========================================================================
    // ADMIN: DASHBOARD & UPLOAD
    // =========================================================================
    if ($route === 'admin/dashboard' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor', 'lojista']);
        $counts = [
            'menus' => (int) $pdo->query('SELECT COUNT(*) FROM menu_items')->fetchColumn(),
            'pages' => (int) $pdo->query('SELECT COUNT(*) FROM pages')->fetchColumn(),
            'clergy' => (int) $pdo->query('SELECT COUNT(*) FROM clergy')->fetchColumn(),
            'communities' => (int) $pdo->query('SELECT COUNT(*) FROM communities')->fetchColumn(),
            'catalog' => (int) $pdo->query('SELECT COUNT(*) FROM catalog_items')->fetchColumn(),
            'products' => (int) $pdo->query('SELECT COUNT(*) FROM store_products')->fetchColumn(),
            'faq' => (int) $pdo->query('SELECT COUNT(*) FROM faq_items')->fetchColumn(),
            'glossary' => (int) $pdo->query('SELECT COUNT(*) FROM glossary_terms')->fetchColumn(),
            'pendingPrayers' => (int) $pdo->query("SELECT COUNT(*) FROM prayer_requests WHERE status = 'pending'")->fetchColumn(),
            'unreadVocational' => (int) $pdo->query("SELECT COUNT(*) FROM vocational_messages WHERE status = 'unread'")->fetchColumn(),
            'users' => (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn(),
        ];
        $logs = array_map([ApiMappers::class, 'auditLog'], $pdo->query('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 15')->fetchAll());
        $prayers = array_map([ApiMappers::class, 'prayer'], $pdo->query('SELECT * FROM prayer_requests ORDER BY id DESC LIMIT 5')->fetchAll());
        $voc = array_map([ApiMappers::class, 'vocational'], $pdo->query('SELECT * FROM vocational_messages ORDER BY id DESC LIMIT 5')->fetchAll());
        ApiBootstrap::json(['counts' => $counts, 'recentLogs' => $logs, 'recentPrayers' => $prayers, 'recentVocational' => $voc]);
    }

    if ($route === 'admin/upload' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor', 'lojista']);
        $url = ApiBootstrap::handleUpload('file');
        ApiBootstrap::logAudit($user, 'upload', 'media', null, $url);
        ApiBootstrap::json(['url' => $url], 201);
    }

    // =========================================================================
    // ADMIN: SETTINGS
    // =========================================================================
    if ($route === 'admin/settings' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor', 'lojista']);
        ApiBootstrap::json([
            'general' => ApiBootstrap::getSetting('general'),
            'home' => ApiBootstrap::getSetting('home'),
            'hubs' => ApiBootstrap::getSetting('hubs'),
            'liturgical' => ApiBootstrap::getSetting('liturgical'),
        ]);
    }

    if (preg_match('#^admin/settings/(general|home|hubs|liturgical)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $key = $m[1];
        $current = ApiBootstrap::getSetting($key);
        $merged = array_merge($current, ApiBootstrap::body());
        ApiBootstrap::saveSetting($key, $merged);
        ApiBootstrap::logAudit($user, 'update_settings', 'settings', $key);
        ApiBootstrap::json(['ok' => true, 'data' => $merged]);
    }

    // =========================================================================
    // ADMIN: MENUS
    // =========================================================================
    if ($route === 'admin/menus' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor']);
        $rows = $pdo->query('SELECT * FROM menu_items ORDER BY location ASC, sort_order ASC, id ASC')->fetchAll();
        ApiBootstrap::json(['menus' => array_map([ApiMappers::class, 'menu'], $rows)]);
    }

    if ($route === 'admin/menus' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $label = trim((string) ($b['label'] ?? ''));
        if ($label === '') {
            ApiBootstrap::error('Informe o nome do menu.');
        }
        $href = ApiBootstrap::normalizePath((string) ($b['href'] ?? '/' . ApiBootstrap::slugify($label)));
        $location = (string) ($b['location'] ?? 'header');
        $sortStmt = $pdo->prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM menu_items WHERE location = ?');
        $sortStmt->execute([$location]);
        $sortOrder = isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $sortStmt->fetchColumn();

        $stmt = $pdo->prepare('INSERT INTO menu_items (location, parent_id, label, href, icon, open_in_new_tab, sort_order, visible) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            $location,
            !empty($b['parentId']) ? (int) $b['parentId'] : null,
            $label,
            $href,
            (string) ($b['icon'] ?? 'church'),
            !empty($b['openInNewTab']) ? 1 : 0,
            $sortOrder,
            ($b['visible'] ?? true) ? 1 : 0,
        ]);
        $id = (int) $pdo->lastInsertId();

        $createdPage = null;
        if (!empty($b['createPage']) && str_starts_with($href, '/')) {
            $check = $pdo->prepare('SELECT id FROM pages WHERE path = ? LIMIT 1');
            $check->execute([$href]);
            if (!$check->fetch()) {
                $pTitle = (string) ($b['pageTitle'] ?? $label);
                $pIntro = (string) ($b['pageIntro'] ?? "Conteúdo da página {$label}. Edite este texto no painel administrativo.");
                $pBody = (string) ($b['pageBody'] ?? "Esta página foi criada dinamicamente junto ao menu \"{$label}\".");
                $pStmt = $pdo->prepare('INSERT INTO pages (path, kicker, title, intro, description, cover_image, category, sections_json, related_json, published, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 99)');
                $pStmt->execute([
                    $href,
                    (string) ($b['pageKicker'] ?? 'Associação Theotokos'),
                    $pTitle,
                    $pIntro,
                    $pIntro,
                    (string) ($b['pageCoverImage'] ?? ''),
                    'institucional',
                    jsonCol([['title' => $label, 'body' => [$pBody]]]),
                    '[]',
                ]);
                $pRow = $pdo->query('SELECT * FROM pages WHERE id = ' . (int) $pdo->lastInsertId())->fetch();
                $createdPage = $pRow ? ApiMappers::page($pRow) : null;
            }
        }

        ApiBootstrap::logAudit($user, 'create_menu', 'menu', (string) $id, "{$label} -> {$href}");
        $row = $pdo->query("SELECT * FROM menu_items WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::menu($row), 'createdPage' => $createdPage], 201);
    }

    if ($route === 'admin/menus/reorder' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $stmt = $pdo->prepare('UPDATE menu_items SET sort_order = ? WHERE id = ?');
        foreach (($b['items'] ?? []) as $entry) {
            $stmt->execute([(int) ($entry['sortOrder'] ?? 0), (int) ($entry['id'] ?? 0)]);
        }
        ApiBootstrap::logAudit($user, 'reorder_menus', 'menu');
        ApiBootstrap::json(['ok' => true]);
    }

    if (preg_match('#^admin/menus/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM menu_items WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('Menu não encontrado.', 404);
        }
        $b = ApiBootstrap::body();
        $stmt = $pdo->prepare('UPDATE menu_items SET location = ?, parent_id = ?, label = ?, href = ?, icon = ?, open_in_new_tab = ?, sort_order = ?, visible = ? WHERE id = ?');
        $stmt->execute([
            $b['location'] ?? $cur['location'],
            array_key_exists('parentId', $b) ? ($b['parentId'] ? (int) $b['parentId'] : null) : $cur['parent_id'],
            isset($b['label']) ? trim((string) $b['label']) : $cur['label'],
            isset($b['href']) ? ApiBootstrap::normalizePath((string) $b['href']) : $cur['href'],
            $b['icon'] ?? $cur['icon'],
            isset($b['openInNewTab']) ? ($b['openInNewTab'] ? 1 : 0) : (int) $cur['open_in_new_tab'],
            isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $cur['sort_order'],
            isset($b['visible']) ? ($b['visible'] ? 1 : 0) : (int) $cur['visible'],
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_menu', 'menu', (string) $id);
        $row = $pdo->query("SELECT * FROM menu_items WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::menu($row)]);
    }

    if (preg_match('#^admin/menus/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM menu_items WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_menu', 'menu', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // ADMIN: PAGES
    // =========================================================================
    if ($route === 'admin/pages' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor']);
        $rows = $pdo->query('SELECT * FROM pages ORDER BY sort_order ASC, id ASC')->fetchAll();
        ApiBootstrap::json(['pages' => array_map([ApiMappers::class, 'page'], $rows)]);
    }

    if ($route === 'admin/pages' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $title = trim((string) ($b['title'] ?? ''));
        if ($title === '') {
            ApiBootstrap::error('Informe o título da página.');
        }
        $path = ApiBootstrap::normalizePath((string) ($b['path'] ?? '/' . ApiBootstrap::slugify($title)));
        $stmt = $pdo->prepare('INSERT INTO pages (path, kicker, title, intro, description, cover_image, category, sections_json, related_json, published, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            $path,
            (string) ($b['kicker'] ?? ''),
            $title,
            (string) ($b['intro'] ?? ''),
            (string) ($b['description'] ?? $b['intro'] ?? $title),
            (string) ($b['coverImage'] ?? ''),
            (string) ($b['category'] ?? 'institucional'),
            jsonCol($b['sections'] ?? []),
            jsonCol($b['related'] ?? []),
            ($b['published'] ?? true) ? 1 : 0,
            (int) ($b['sortOrder'] ?? 99),
        ]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_page', 'page', (string) $id, $path);
        $row = $pdo->query("SELECT * FROM pages WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['page' => ApiMappers::page($row)], 201);
    }

    if (preg_match('#^admin/pages/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM pages WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('Página não encontrada.', 404);
        }
        $b = ApiBootstrap::body();
        $stmt = $pdo->prepare('UPDATE pages SET path=?, kicker=?, title=?, intro=?, description=?, cover_image=?, category=?, sections_json=?, related_json=?, published=?, sort_order=? WHERE id=?');
        $stmt->execute([
            isset($b['path']) ? ApiBootstrap::normalizePath((string) $b['path']) : $cur['path'],
            $b['kicker'] ?? $cur['kicker'],
            isset($b['title']) ? trim((string) $b['title']) : $cur['title'],
            $b['intro'] ?? $cur['intro'],
            $b['description'] ?? $cur['description'],
            $b['coverImage'] ?? $cur['cover_image'],
            $b['category'] ?? $cur['category'],
            isset($b['sections']) ? jsonCol($b['sections']) : $cur['sections_json'],
            isset($b['related']) ? jsonCol($b['related']) : $cur['related_json'],
            isset($b['published']) ? ($b['published'] ? 1 : 0) : (int) $cur['published'],
            isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $cur['sort_order'],
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_page', 'page', (string) $id);
        $row = $pdo->query("SELECT * FROM pages WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['page' => ApiMappers::page($row)]);
    }

    if (preg_match('#^admin/pages/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM pages WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_page', 'page', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // ADMIN: CLERGY
    // =========================================================================
    if ($route === 'admin/clergy' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor']);
        $rows = $pdo->query('SELECT * FROM clergy ORDER BY sort_order ASC, id ASC')->fetchAll();
        ApiBootstrap::json(['clergy' => array_map([ApiMappers::class, 'clergy'], $rows)]);
    }

    if ($route === 'admin/clergy' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $name = trim((string) ($b['name'] ?? ''));
        if ($name === '') {
            ApiBootstrap::error('Informe o nome.');
        }
        $slug = ApiBootstrap::slugify((string) ($b['slug'] ?? $name));
        $stmt = $pdo->prepare('INSERT INTO clergy (slug, name, role, category, image, summary, facts_json, sections_json, gallery_json, timeline_json, sort_order, visible) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            $slug,
            $name,
            (string) ($b['role'] ?? ''),
            (string) ($b['category'] ?? 'presbitero'),
            (string) ($b['image'] ?? '/media/logo-theotokos-card.webp'),
            (string) ($b['summary'] ?? ''),
            jsonCol($b['facts'] ?? []),
            jsonCol($b['sections'] ?? []),
            jsonCol($b['gallery'] ?? []),
            jsonCol($b['timeline'] ?? []),
            (int) ($b['sortOrder'] ?? 99),
            ($b['visible'] ?? true) ? 1 : 0,
        ]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_clergy', 'clergy', (string) $id, $name);
        $row = $pdo->query("SELECT * FROM clergy WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::clergy($row)], 201);
    }

    if (preg_match('#^admin/clergy/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM clergy WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('Perfil não encontrado.', 404);
        }
        $b = ApiBootstrap::body();
        $stmt = $pdo->prepare('UPDATE clergy SET slug=?, name=?, role=?, category=?, image=?, summary=?, facts_json=?, sections_json=?, gallery_json=?, timeline_json=?, sort_order=?, visible=? WHERE id=?');
        $stmt->execute([
            isset($b['slug']) ? ApiBootstrap::slugify((string) $b['slug']) : $cur['slug'],
            isset($b['name']) ? trim((string) $b['name']) : $cur['name'],
            $b['role'] ?? $cur['role'],
            $b['category'] ?? $cur['category'],
            $b['image'] ?? $cur['image'],
            $b['summary'] ?? $cur['summary'],
            isset($b['facts']) ? jsonCol($b['facts']) : $cur['facts_json'],
            isset($b['sections']) ? jsonCol($b['sections']) : $cur['sections_json'],
            isset($b['gallery']) ? jsonCol($b['gallery']) : $cur['gallery_json'],
            isset($b['timeline']) ? jsonCol($b['timeline']) : $cur['timeline_json'],
            isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $cur['sort_order'],
            isset($b['visible']) ? ($b['visible'] ? 1 : 0) : (int) $cur['visible'],
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_clergy', 'clergy', (string) $id);
        $row = $pdo->query("SELECT * FROM clergy WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::clergy($row)]);
    }

    if (preg_match('#^admin/clergy/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM clergy WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_clergy', 'clergy', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // ADMIN: COMMUNITIES
    // =========================================================================
    if ($route === 'admin/communities' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor']);
        $rows = $pdo->query('SELECT * FROM communities ORDER BY sort_order ASC, id ASC')->fetchAll();
        ApiBootstrap::json(['communities' => array_map([ApiMappers::class, 'community'], $rows)]);
    }

    if ($route === 'admin/communities' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $name = trim((string) ($b['name'] ?? ''));
        if ($name === '') {
            ApiBootstrap::error('Informe o nome da comunidade.');
        }
        $slug = ApiBootstrap::slugify((string) ($b['slug'] ?? $name));
        $stmt = $pdo->prepare('INSERT INTO communities (slug, name, city, state, state_name, address, cep, phone, whatsapp, email, clergy, clergy_href, patron, schedule_note, photos_json, maps_query, summary, pending_official_json, sort_order, visible) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            $slug,
            $name,
            (string) ($b['city'] ?? ''),
            (string) ($b['state'] ?? ''),
            (string) ($b['stateName'] ?? ''),
            (string) ($b['address'] ?? ''),
            (string) ($b['cep'] ?? ''),
            (string) ($b['phone'] ?? ''),
            (string) ($b['whatsapp'] ?? ''),
            (string) ($b['email'] ?? ''),
            (string) ($b['clergy'] ?? ''),
            (string) ($b['clergyHref'] ?? ''),
            (string) ($b['patron'] ?? ''),
            (string) ($b['scheduleNote'] ?? ''),
            jsonCol($b['photos'] ?? []),
            (string) ($b['mapsQuery'] ?? $b['address'] ?? ''),
            (string) ($b['summary'] ?? ''),
            jsonCol($b['pendingOfficial'] ?? []),
            (int) ($b['sortOrder'] ?? 99),
            ($b['visible'] ?? true) ? 1 : 0,
        ]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_community', 'community', (string) $id, $name);
        $row = $pdo->query("SELECT * FROM communities WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::community($row)], 201);
    }

    if (preg_match('#^admin/communities/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM communities WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('Comunidade não encontrada.', 404);
        }
        $b = ApiBootstrap::body();
        $stmt = $pdo->prepare('UPDATE communities SET slug=?, name=?, city=?, state=?, state_name=?, address=?, cep=?, phone=?, whatsapp=?, email=?, clergy=?, clergy_href=?, patron=?, schedule_note=?, photos_json=?, maps_query=?, summary=?, pending_official_json=?, sort_order=?, visible=? WHERE id=?');
        $stmt->execute([
            isset($b['slug']) ? ApiBootstrap::slugify((string) $b['slug']) : $cur['slug'],
            isset($b['name']) ? trim((string) $b['name']) : $cur['name'],
            $b['city'] ?? $cur['city'],
            $b['state'] ?? $cur['state'],
            $b['stateName'] ?? $cur['state_name'],
            $b['address'] ?? $cur['address'],
            $b['cep'] ?? $cur['cep'],
            $b['phone'] ?? $cur['phone'],
            $b['whatsapp'] ?? $cur['whatsapp'],
            $b['email'] ?? $cur['email'],
            $b['clergy'] ?? $cur['clergy'],
            $b['clergyHref'] ?? $cur['clergy_href'],
            $b['patron'] ?? $cur['patron'],
            $b['scheduleNote'] ?? $cur['schedule_note'],
            isset($b['photos']) ? jsonCol($b['photos']) : $cur['photos_json'],
            $b['mapsQuery'] ?? $cur['maps_query'],
            $b['summary'] ?? $cur['summary'],
            isset($b['pendingOfficial']) ? jsonCol($b['pendingOfficial']) : $cur['pending_official_json'],
            isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $cur['sort_order'],
            isset($b['visible']) ? ($b['visible'] ? 1 : 0) : (int) $cur['visible'],
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_community', 'community', (string) $id);
        $row = $pdo->query("SELECT * FROM communities WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::community($row)]);
    }

    if (preg_match('#^admin/communities/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM communities WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_community', 'community', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // ADMIN: CATALOG
    // =========================================================================
    if ($route === 'admin/catalog' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor']);
        $rows = $pdo->query('SELECT * FROM catalog_items ORDER BY sort_order ASC, id DESC')->fetchAll();
        ApiBootstrap::json(['items' => array_map([ApiMappers::class, 'catalog'], $rows)]);
    }

    if ($route === 'admin/catalog' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $title = trim((string) ($b['title'] ?? ''));
        if ($title === '') {
            ApiBootstrap::error('Informe o título.');
        }
        $stmt = $pdo->prepare('INSERT INTO catalog_items (kind, slug, category, title, summary, body_json, href, image, event_date, author, youtube_id, file_url, featured, sort_order, visible) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            (string) ($b['kind'] ?? 'news'),
            ApiBootstrap::slugify((string) ($b['slug'] ?? $title)),
            (string) ($b['category'] ?? 'geral'),
            $title,
            (string) ($b['summary'] ?? ''),
            jsonCol($b['body'] ?? []),
            (string) ($b['href'] ?? ''),
            (string) ($b['image'] ?? ''),
            (string) ($b['eventDate'] ?? ''),
            (string) ($b['author'] ?? ''),
            (string) ($b['youtubeId'] ?? ''),
            (string) ($b['fileUrl'] ?? ''),
            !empty($b['featured']) ? 1 : 0,
            (int) ($b['sortOrder'] ?? 99),
            ($b['visible'] ?? true) ? 1 : 0,
        ]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_catalog', 'catalog', (string) $id, $title);
        $row = $pdo->query("SELECT * FROM catalog_items WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::catalog($row)], 201);
    }

    if (preg_match('#^admin/catalog/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM catalog_items WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('Item não encontrado.', 404);
        }
        $b = ApiBootstrap::body();
        $stmt = $pdo->prepare('UPDATE catalog_items SET kind=?, slug=?, category=?, title=?, summary=?, body_json=?, href=?, image=?, event_date=?, author=?, youtube_id=?, file_url=?, featured=?, sort_order=?, visible=? WHERE id=?');
        $stmt->execute([
            $b['kind'] ?? $cur['kind'],
            isset($b['slug']) ? ApiBootstrap::slugify((string) $b['slug']) : $cur['slug'],
            $b['category'] ?? $cur['category'],
            isset($b['title']) ? trim((string) $b['title']) : $cur['title'],
            $b['summary'] ?? $cur['summary'],
            isset($b['body']) ? jsonCol($b['body']) : $cur['body_json'],
            $b['href'] ?? $cur['href'],
            $b['image'] ?? $cur['image'],
            $b['eventDate'] ?? $cur['event_date'],
            $b['author'] ?? $cur['author'],
            $b['youtubeId'] ?? $cur['youtube_id'],
            $b['fileUrl'] ?? $cur['file_url'],
            isset($b['featured']) ? ($b['featured'] ? 1 : 0) : (int) $cur['featured'],
            isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $cur['sort_order'],
            isset($b['visible']) ? ($b['visible'] ? 1 : 0) : (int) $cur['visible'],
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_catalog', 'catalog', (string) $id);
        $row = $pdo->query("SELECT * FROM catalog_items WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::catalog($row)]);
    }

    if (preg_match('#^admin/catalog/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM catalog_items WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_catalog', 'catalog', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // ADMIN: FAQ & GLOSSARY
    // =========================================================================
    if ($route === 'admin/faq' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor']);
        $rows = $pdo->query('SELECT * FROM faq_items ORDER BY sort_order ASC, id ASC')->fetchAll();
        ApiBootstrap::json(['items' => array_map([ApiMappers::class, 'faq'], $rows)]);
    }

    if ($route === 'admin/faq' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $stmt = $pdo->prepare('INSERT INTO faq_items (question, answer, href, sort_order, visible) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([
            trim((string) ($b['question'] ?? '')),
            trim((string) ($b['answer'] ?? '')),
            trim((string) ($b['href'] ?? '')),
            (int) ($b['sortOrder'] ?? 99),
            ($b['visible'] ?? true) ? 1 : 0,
        ]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_faq', 'faq', (string) $id);
        $row = $pdo->query("SELECT * FROM faq_items WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::faq($row)], 201);
    }

    if (preg_match('#^admin/faq/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM faq_items WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('FAQ não encontrado.', 404);
        }
        $b = ApiBootstrap::body();
        $pdo->prepare('UPDATE faq_items SET question=?, answer=?, href=?, sort_order=?, visible=? WHERE id=?')->execute([
            $b['question'] ?? $cur['question'],
            $b['answer'] ?? $cur['answer'],
            $b['href'] ?? $cur['href'],
            isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $cur['sort_order'],
            isset($b['visible']) ? ($b['visible'] ? 1 : 0) : (int) $cur['visible'],
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_faq', 'faq', (string) $id);
        $row = $pdo->query("SELECT * FROM faq_items WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::faq($row)]);
    }

    if (preg_match('#^admin/faq/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM faq_items WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_faq', 'faq', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    if ($route === 'admin/glossary' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor']);
        $rows = $pdo->query('SELECT * FROM glossary_terms ORDER BY term ASC')->fetchAll();
        ApiBootstrap::json(['items' => array_map([ApiMappers::class, 'glossary'], $rows)]);
    }

    if ($route === 'admin/glossary' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $stmt = $pdo->prepare('INSERT INTO glossary_terms (term, definition, href, sort_order, visible) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([
            trim((string) ($b['term'] ?? '')),
            trim((string) ($b['definition'] ?? '')),
            trim((string) ($b['href'] ?? '')),
            (int) ($b['sortOrder'] ?? 99),
            ($b['visible'] ?? true) ? 1 : 0,
        ]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_glossary', 'glossary', (string) $id);
        $row = $pdo->query("SELECT * FROM glossary_terms WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::glossary($row)], 201);
    }

    if (preg_match('#^admin/glossary/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM glossary_terms WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('Verbete não encontrado.', 404);
        }
        $b = ApiBootstrap::body();
        $pdo->prepare('UPDATE glossary_terms SET term=?, definition=?, href=?, sort_order=?, visible=? WHERE id=?')->execute([
            $b['term'] ?? $cur['term'],
            $b['definition'] ?? $cur['definition'],
            $b['href'] ?? $cur['href'],
            isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $cur['sort_order'],
            isset($b['visible']) ? ($b['visible'] ? 1 : 0) : (int) $cur['visible'],
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_glossary', 'glossary', (string) $id);
        $row = $pdo->query("SELECT * FROM glossary_terms WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::glossary($row)]);
    }

    if (preg_match('#^admin/glossary/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM glossary_terms WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_glossary', 'glossary', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // ADMIN: STORE
    // =========================================================================
    if ($route === 'admin/store' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'lojista']);
        $general = ApiBootstrap::getSetting('general');
        ApiBootstrap::json([
            'categories' => array_map([ApiMappers::class, 'storeCategory'], $pdo->query('SELECT * FROM store_categories ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'products' => array_map([ApiMappers::class, 'storeProduct'], $pdo->query('SELECT * FROM store_products ORDER BY sort_order ASC, id ASC')->fetchAll()),
            'storeConfig' => [
                'storeWhatsapp' => $general['storeWhatsapp'] ?? '',
                'storeKicker' => $general['storeKicker'] ?? '',
                'storeTitle' => $general['storeTitle'] ?? '',
                'storeSubtitle' => $general['storeSubtitle'] ?? '',
                'storePixKey' => $general['storePixKey'] ?? '',
            ],
        ]);
    }

    if ($route === 'admin/store/config' && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'lojista']);
        $general = ApiBootstrap::getSetting('general');
        $b = ApiBootstrap::body();
        foreach (['storeWhatsapp', 'storeKicker', 'storeTitle', 'storeSubtitle', 'storePixKey'] as $k) {
            if (array_key_exists($k, $b)) {
                $general[$k] = (string) $b[$k];
            }
        }
        ApiBootstrap::saveSetting('general', $general);
        ApiBootstrap::logAudit($user, 'update_store_config', 'store', 'config');
        ApiBootstrap::json(['ok' => true]);
    }

    if ($route === 'admin/store/categories' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'lojista']);
        $b = ApiBootstrap::body();
        $label = trim((string) ($b['label'] ?? ''));
        $slug = ApiBootstrap::slugify((string) ($b['slug'] ?? $label));
        $pdo->prepare('INSERT INTO store_categories (slug, label, sort_order) VALUES (?, ?, 99)')->execute([$slug, $label]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_store_category', 'store_category', (string) $id, $label);
        $row = $pdo->query("SELECT * FROM store_categories WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::storeCategory($row)], 201);
    }

    if (preg_match('#^admin/store/categories/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'lojista']);
        $pdo->prepare('DELETE FROM store_categories WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_store_category', 'store_category', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    if ($route === 'admin/store/products' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin', 'lojista']);
        $b = ApiBootstrap::body();
        $name = trim((string) ($b['name'] ?? ''));
        $slug = ApiBootstrap::slugify((string) ($b['slug'] ?? $name));
        $price = (isset($b['price']) && $b['price'] !== '' && $b['price'] !== null) ? (float) $b['price'] : null;
        $stmt = $pdo->prepare('INSERT INTO store_products (slug, name, subtitle, category, badge, image, price, summary, description_json, details_json, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            $slug,
            $name,
            (string) ($b['subtitle'] ?? ''),
            (string) ($b['category'] ?? 'livros'),
            (string) ($b['badge'] ?? ''),
            (string) ($b['image'] ?? '/media/logo-theotokos-card.webp'),
            $price,
            (string) ($b['summary'] ?? ''),
            jsonCol($b['description'] ?? []),
            jsonCol($b['details'] ?? []),
            ($b['active'] ?? true) ? 1 : 0,
            (int) ($b['sortOrder'] ?? 99),
        ]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_product', 'product', (string) $id, $name);
        $row = $pdo->query("SELECT * FROM store_products WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::storeProduct($row)], 201);
    }

    if (preg_match('#^admin/store/products/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'lojista']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM store_products WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('Produto não encontrado.', 404);
        }
        $b = ApiBootstrap::body();
        $price = array_key_exists('price', $b)
            ? (($b['price'] === '' || $b['price'] === null) ? null : (float) $b['price'])
            : ($cur['price'] !== null ? (float) $cur['price'] : null);
        $stmt = $pdo->prepare('UPDATE store_products SET slug=?, name=?, subtitle=?, category=?, badge=?, image=?, price=?, summary=?, description_json=?, details_json=?, active=?, sort_order=? WHERE id=?');
        $stmt->execute([
            isset($b['slug']) ? ApiBootstrap::slugify((string) $b['slug']) : $cur['slug'],
            isset($b['name']) ? trim((string) $b['name']) : $cur['name'],
            $b['subtitle'] ?? $cur['subtitle'],
            $b['category'] ?? $cur['category'],
            $b['badge'] ?? $cur['badge'],
            $b['image'] ?? $cur['image'],
            $price,
            $b['summary'] ?? $cur['summary'],
            isset($b['description']) ? jsonCol($b['description']) : $cur['description_json'],
            isset($b['details']) ? jsonCol($b['details']) : $cur['details_json'],
            isset($b['active']) ? ($b['active'] ? 1 : 0) : (int) $cur['active'],
            isset($b['sortOrder']) ? (int) $b['sortOrder'] : (int) $cur['sort_order'],
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_product', 'product', (string) $id);
        $row = $pdo->query("SELECT * FROM store_products WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['item' => ApiMappers::storeProduct($row)]);
    }

    if (preg_match('#^admin/store/products/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'lojista']);
        $pdo->prepare('DELETE FROM store_products WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_product', 'product', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // ADMIN: REQUESTS (PRAYERS & VOCATIONAL)
    // =========================================================================
    if ($route === 'admin/requests' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin', 'editor']);
        ApiBootstrap::json([
            'prayers' => array_map([ApiMappers::class, 'prayer'], $pdo->query('SELECT * FROM prayer_requests ORDER BY id DESC')->fetchAll()),
            'vocational' => array_map([ApiMappers::class, 'vocational'], $pdo->query('SELECT * FROM vocational_messages ORDER BY id DESC')->fetchAll()),
        ]);
    }

    if (preg_match('#^admin/prayer-requests/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $pdo->prepare('UPDATE prayer_requests SET status = ? WHERE id = ?')->execute([$b['status'] ?? 'prayed', (int) $m[1]]);
        ApiBootstrap::logAudit($user, 'update_prayer', 'prayer_request', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    if (preg_match('#^admin/prayer-requests/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM prayer_requests WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_prayer', 'prayer_request', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    if (preg_match('#^admin/vocational/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $b = ApiBootstrap::body();
        $pdo->prepare('UPDATE vocational_messages SET status = ? WHERE id = ?')->execute([$b['status'] ?? 'read', (int) $m[1]]);
        ApiBootstrap::logAudit($user, 'update_vocational', 'vocational', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    if (preg_match('#^admin/vocational/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin', 'editor']);
        $pdo->prepare('DELETE FROM vocational_messages WHERE id = ?')->execute([(int) $m[1]]);
        ApiBootstrap::logAudit($user, 'delete_vocational', 'vocational', $m[1]);
        ApiBootstrap::json(['ok' => true]);
    }

    // =========================================================================
    // ADMIN: USERS & AUDIT
    // =========================================================================
    if ($route === 'admin/users' && $method === 'GET') {
        ApiBootstrap::requireRole(['admin']);
        ApiBootstrap::json([
            'users' => array_map([ApiMappers::class, 'user'], $pdo->query('SELECT * FROM users ORDER BY id ASC')->fetchAll()),
            'auditLogs' => array_map([ApiMappers::class, 'auditLog'], $pdo->query('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 80')->fetchAll()),
        ]);
    }

    if ($route === 'admin/users' && $method === 'POST') {
        $user = ApiBootstrap::requireRole(['admin']);
        $b = ApiBootstrap::body();
        $name = trim((string) ($b['name'] ?? ''));
        $email = strtolower(trim((string) ($b['email'] ?? '')));
        $pass = (string) ($b['password'] ?? '');
        $role = (string) ($b['role'] ?? 'editor');
        if ($name === '' || $email === '' || strlen($pass) < 6) {
            ApiBootstrap::error('Informe nome, e-mail e senha (mínimo 6 caracteres).');
        }
        $pdo->prepare('INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, 1)')
            ->execute([$name, $email, password_hash($pass, PASSWORD_BCRYPT), $role]);
        $id = (int) $pdo->lastInsertId();
        ApiBootstrap::logAudit($user, 'create_user', 'user', (string) $id, "{$email} ({$role})");
        $row = $pdo->query("SELECT * FROM users WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['user' => ApiMappers::user($row)], 201);
    }

    if (preg_match('#^admin/users/(\d+)$#', $route, $m) && $method === 'PUT') {
        $user = ApiBootstrap::requireRole(['admin']);
        $id = (int) $m[1];
        $cur = $pdo->query("SELECT * FROM users WHERE id = {$id}")->fetch();
        if (!$cur) {
            ApiBootstrap::error('Usuário não encontrado.', 404);
        }
        $b = ApiBootstrap::body();
        $hash = (!empty($b['password']) && strlen((string) $b['password']) >= 6)
            ? password_hash((string) $b['password'], PASSWORD_BCRYPT)
            : $cur['password_hash'];
        $pdo->prepare('UPDATE users SET name=?, role=?, active=?, password_hash=? WHERE id=?')->execute([
            isset($b['name']) ? trim((string) $b['name']) : $cur['name'],
            $b['role'] ?? $cur['role'],
            isset($b['active']) ? ($b['active'] ? 1 : 0) : (int) $cur['active'],
            $hash,
            $id,
        ]);
        ApiBootstrap::logAudit($user, 'update_user', 'user', (string) $id);
        $row = $pdo->query("SELECT * FROM users WHERE id = {$id}")->fetch();
        ApiBootstrap::json(['user' => ApiMappers::user($row)]);
    }

    if (preg_match('#^admin/users/(\d+)$#', $route, $m) && $method === 'DELETE') {
        $user = ApiBootstrap::requireRole(['admin']);
        $id = (int) $m[1];
        if ($id === $user['id']) {
            ApiBootstrap::error('Você não pode excluir seu próprio usuário.');
        }
        $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
        ApiBootstrap::logAudit($user, 'delete_user', 'user', (string) $id);
        ApiBootstrap::json(['ok' => true]);
    }

    ApiBootstrap::error("Rota não encontrada: /api/{$route}", 404);
} catch (PDOException $e) {
    ApiBootstrap::error('Erro de banco de dados: ' . $e->getMessage(), 500);
} catch (Throwable $e) {
    ApiBootstrap::error('Erro interno: ' . $e->getMessage(), 500);
}
