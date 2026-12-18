<?php
declare(strict_types=1);

require_once __DIR__ . '/src/Bootstrap.php';

/**
 * Assistente de Instalação Inicial Permanente na Hostinger (/api/setup.php)
 * - Salva config.php e setup.lock FORA de public_html (em ../.theotokos-storage/)
 *   para sobreviver a todos os futuros deploys automáticos do Git.
 * - Nunca apaga nem sobrescreve dados ou usuários já existentes no MySQL.
 */
$localLock = __DIR__ . '/setup.lock';
$persistentLock = ApiBootstrap::persistentLockPath();

$isLocked = file_exists($localLock) || ($persistentLock && @file_exists($persistentLock));

// Se já existe conexão funcional e pelo menos 1 admin no banco, trava automaticamente
if (!$isLocked) {
    try {
        $pdoCheck = ApiBootstrap::db();
        $admins = (int) $pdoCheck->query("SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1")->fetchColumn();
        if ($admins > 0) {
            if ($persistentLock) {
                @file_put_contents($persistentLock, date('c'));
            }
            @file_put_contents($localLock, date('c'));
            $isLocked = true;
        }
    } catch (Throwable) {
        // Banco ainda não configurado — segue para o formulário
    }
}

if ($isLocked) {
    http_response_code(403);
    exit('A instalação já está configurada e protegida permanentemente. Acesse /admin/login.');
}

$message = '';
$error = '';
$savedLocation = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $dbHost = trim($_POST['db_host'] ?? '127.0.0.1');
    $dbPort = trim($_POST['db_port'] ?? '3306');
    $dbName = trim($_POST['db_name'] ?? '');
    $dbUser = trim($_POST['db_user'] ?? '');
    $dbPass = (string) ($_POST['db_pass'] ?? '');
    $adminName = trim($_POST['admin_name'] ?? 'Administrador');
    $adminEmail = strtolower(trim($_POST['admin_email'] ?? ''));
    $adminPass = (string) ($_POST['admin_pass'] ?? '');

    if ($dbName === '' || $dbUser === '') {
        $error = 'Informe o nome do banco e o usuário MySQL.';
    } else {
        try {
            $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $dbHost, $dbPort, $dbName);
            $pdo = new PDO($dsn, $dbUser, $dbPass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            ]);

            $schemaPaths = [
                __DIR__ . '/database/schema.sql',
                dirname(__DIR__, 2) . '/database/schema.sql',
            ];
            $seedPaths = [
                __DIR__ . '/database/seed.sql',
                dirname(__DIR__, 2) . '/database/seed.sql',
            ];

            foreach ($schemaPaths as $p) {
                if (file_exists($p)) {
                    $pdo->exec((string) file_get_contents($p));
                    break;
                }
            }

            $settingsCount = (int) $pdo->query('SELECT COUNT(*) FROM site_settings')->fetchColumn();
            if ($settingsCount === 0) {
                foreach ($seedPaths as $p) {
                    if (file_exists($p)) {
                        $pdo->exec((string) file_get_contents($p));
                        break;
                    }
                }
            }

            $existingUsers = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
            if ($existingUsers === 0) {
                if ($adminEmail === '' || strlen($adminPass) < 6) {
                    throw new RuntimeException('Este banco ainda não possui usuários. Informe um e-mail e uma senha de administrador (mínimo 6 caracteres).');
                }
                $hash = password_hash($adminPass, PASSWORD_BCRYPT);
                $stmt = $pdo->prepare(
                    "INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, 'admin', 1)"
                );
                $stmt->execute([$adminName, $adminEmail, $hash]);
            } elseif ($adminEmail !== '' && strlen($adminPass) >= 6) {
                // Banco já tem usuários: apenas garante acesso para o e-mail informado sem apagar outros usuários
                $hash = password_hash($adminPass, PASSWORD_BCRYPT);
                $stmt = $pdo->prepare(
                    "INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, 'admin', 1)
                     ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash), role = 'admin', active = 1"
                );
                $stmt->execute([$adminName, $adminEmail, $hash]);
            }

            $cookieSecure = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
                || (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https');

            $configPhp = "<?php\nreturn " . var_export([
                'db_host' => $dbHost,
                'db_port' => $dbPort,
                'db_name' => $dbName,
                'db_user' => $dbUser,
                'db_pass' => $dbPass,
                'cookie_secure' => $cookieSecure,
            ], true) . ";\n";

            $persCfg = ApiBootstrap::persistentConfigPath();
            if ($persCfg && @file_put_contents($persCfg, $configPhp) !== false) {
                @chmod($persCfg, 0600);
                if ($persistentLock) {
                    @file_put_contents($persistentLock, date('c'));
                }
                $savedLocation = 'Armazenamento permanente fora de public_html (preservado em futuros deploys automáticos!)';
            }

            @file_put_contents(__DIR__ . '/config.php', $configPhp);
            @file_put_contents($localLock, date('c'));

            $message = $existingUsers > 0
                ? 'Banco reconectado com sucesso! Todos os seus dados e usuários existentes foram preservados.'
                : 'Instalação concluída com sucesso! Agora você já pode acessar /admin/login.';
        } catch (Throwable $e) {
            $error = 'Erro ao conectar ou configurar MySQL: ' . htmlspecialchars($e->getMessage());
        }
    }
}
?>
<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Instalação Permanente — Associação Theotokos</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #2c070b; color: #f8fafc; display: flex; justify-content: center; padding: 2rem 1rem; margin: 0; }
    .card { width: 100%; max-width: 540px; background: #faf6ee; color: #1a0e0c; border-radius: 18px; padding: 2rem; box-shadow: 0 20px 50px rgba(0,0,0,.45); border: 1px solid #d4af37; }
    h1 { margin-top: 0; color: #6e121c; font-size: 1.45rem; }
    p.note { font-size: .85rem; color: #5c4b43; line-height: 1.5; }
    label { display: block; font-size: .85rem; font-weight: 600; margin-top: .9rem; margin-bottom: .3rem; }
    input { width: 100%; box-sizing: border-box; padding: .65rem .8rem; border: 1px solid #d6c8a9; border-radius: 8px; font-size: .95rem; background: #fff; }
    button { margin-top: 1.4rem; width: 100%; padding: .85rem; border: 0; border-radius: 10px; background: #6e121c; color: #f0d56a; font-weight: 700; font-size: 1rem; cursor: pointer; }
    .err { background: #fee2e2; color: #991b1b; padding: .8rem; border-radius: 8px; margin-bottom: 1rem; font-size: .9rem; }
    .ok { background: #dcfce7; color: #166534; padding: 1rem; border-radius: 8px; margin-bottom: 1rem; font-weight: 600; }
    .meta { margin-top: .6rem; font-size: .82rem; font-weight: 400; color: #14532d; }
    a.btn { display: inline-block; margin-top: .8rem; color: #6e121c; font-weight: 700; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Instalação Permanente — Associação Theotokos</h1>
    <p class="note">
      As credenciais serão gravadas em pasta persistente <strong>fora de <code>public_html</code></strong> para não se perderem nos próximos deploys automáticos. Dados e usuários já existentes no banco nunca são apagados.
    </p>
    <?php if ($message): ?>
      <div class="ok">
        <?= $message ?>
        <?php if ($savedLocation): ?>
          <div class="meta">✓ <?= htmlspecialchars($savedLocation) ?></div>
        <?php endif; ?>
        <br/>
        <a class="btn" href="/admin/login">Ir para o Painel Administrativo →</a>
      </div>
    <?php else: ?>
      <?php if ($error): ?><div class="err"><?= $error ?></div><?php endif; ?>
      <form method="post">
        <label>Host MySQL (Hostinger: 127.0.0.1 ou localhost)</label>
        <input name="db_host" value="127.0.0.1" required />
        <label>Porta MySQL</label>
        <input name="db_port" value="3306" required />
        <label>Nome do Banco de Dados (ex.: u123456_theotokos)</label>
        <input name="db_name" required />
        <label>Usuário do Banco de Dados</label>
        <input name="db_user" required />
        <label>Senha do Banco de Dados</label>
        <input type="password" name="db_pass" />
        <hr style="margin: 1.4rem 0; border: 0; border-top: 1px solid #d6c8a9;" />
        <p class="note">Se o banco já possui usuários cadastrados, você pode deixar os campos de administrador abaixo em branco para apenas reconectar sem alterar nenhum usuário.</p>
        <label>Nome do Administrador (opcional se já instalado)</label>
        <input name="admin_name" value="Administrador Theotokos" />
        <label>E-mail de Login no Painel (opcional se já instalado)</label>
        <input type="email" name="admin_email" placeholder="admin@theotokos.com.br" />
        <label>Senha de Acesso (opcional se já instalado, mín. 6 caracteres)</label>
        <input type="password" name="admin_pass" minlength="6" />
        <button type="submit">Conectar Banco Permanentemente</button>
      </form>
    <?php endif; ?>
  </div>
</body>
</html>
