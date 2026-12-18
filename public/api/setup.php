<?php
declare(strict_types=1);

/**
 * Assistente de Instalação Inicial na Hostinger (/api/setup.php)
 * Cria config.php, executa schema.sql + seed.sql, cria o Administrador Geral e trava com setup.lock.
 */
$lockFile = __DIR__ . '/setup.lock';
if (file_exists($lockFile)) {
    http_response_code(403);
    exit('A instalação já foi concluída e bloqueada por segurança (remova api/setup.lock via File Manager apenas se precisar reinstalar).');
}

$message = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $dbHost = trim($_POST['db_host'] ?? '127.0.0.1');
    $dbPort = trim($_POST['db_port'] ?? '3306');
    $dbName = trim($_POST['db_name'] ?? '');
    $dbUser = trim($_POST['db_user'] ?? '');
    $dbPass = (string) ($_POST['db_pass'] ?? '');
    $adminName = trim($_POST['admin_name'] ?? 'Administrador');
    $adminEmail = strtolower(trim($_POST['admin_email'] ?? ''));
    $adminPass = (string) ($_POST['admin_pass'] ?? '');

    if ($dbName === '' || $dbUser === '' || $adminEmail === '' || strlen($adminPass) < 6) {
        $error = 'Preencha todos os campos obrigatórios (senha do admin deve ter ao menos 6 caracteres).';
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

            $count = (int) $pdo->query('SELECT COUNT(*) FROM site_settings')->fetchColumn();
            if ($count === 0) {
                foreach ($seedPaths as $p) {
                    if (file_exists($p)) {
                        $pdo->exec((string) file_get_contents($p));
                        break;
                    }
                }
            }

            $hash = password_hash($adminPass, PASSWORD_BCRYPT);
            $stmt = $pdo->prepare(
                "INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, 'admin', 1)
                 ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash), role = 'admin', active = 1"
            );
            $stmt->execute([$adminName, $adminEmail, $hash]);

            $configPhp = "<?php\nreturn " . var_export([
                'db_host' => $dbHost,
                'db_port' => $dbPort,
                'db_name' => $dbName,
                'db_user' => $dbUser,
                'db_pass' => $dbPass,
                'cookie_secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            ], true) . ";\n";

            file_put_contents(__DIR__ . '/config.php', $configPhp);
            file_put_contents($lockFile, date('c'));
            $message = 'Instalação concluída com sucesso! Agora você já pode acessar /admin/login.';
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
  <title>Instalação — Associação Theotokos</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #2c070b; color: #f8fafc; display: flex; justify-content: center; padding: 2rem 1rem; margin: 0; }
    .card { width: 100%; max-width: 520px; background: #faf6ee; color: #1a0e0c; border-radius: 18px; padding: 2rem; box-shadow: 0 20px 50px rgba(0,0,0,.45); border: 1px solid #d4af37; }
    h1 { margin-top: 0; color: #6e121c; font-size: 1.45rem; }
    label { display: block; font-size: .85rem; font-weight: 600; margin-top: .9rem; margin-bottom: .3rem; }
    input { width: 100%; box-sizing: border-box; padding: .65rem .8rem; border: 1px solid #d6c8a9; border-radius: 8px; font-size: .95rem; background: #fff; }
    button { margin-top: 1.4rem; width: 100%; padding: .85rem; border: 0; border-radius: 10px; background: #6e121c; color: #f0d56a; font-weight: 700; font-size: 1rem; cursor: pointer; }
    .err { background: #fee2e2; color: #991b1b; padding: .8rem; border-radius: 8px; margin-bottom: 1rem; font-size: .9rem; }
    .ok { background: #dcfce7; color: #166534; padding: 1rem; border-radius: 8px; margin-bottom: 1rem; font-weight: 600; }
    a.btn { display: inline-block; margin-top: .8rem; color: #6e121c; font-weight: 700; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Instalação Inicial — Associação Theotokos</h1>
    <?php if ($message): ?>
      <div class="ok">
        <?= $message ?><br/>
        <a class="btn" href="/admin/login">Ir para o Painel Administrativo →</a>
      </div>
    <?php else: ?>
      <?php if ($error): ?><div class="err"><?= $error ?></div><?php endif; ?>
      <form method="post">
        <label>Host MySQL (Hostinger geralmente é 127.0.0.1 ou localhost)</label>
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
        <label>Seu Nome (Administrador Geral)</label>
        <input name="admin_name" value="Administrador Theotokos" required />
        <label>Seu E-mail de Login no Painel</label>
        <input type="email" name="admin_email" placeholder="admin@theotokos.com.br" required />
        <label>Sua Senha de Acesso (mínimo 6 caracteres)</label>
        <input type="password" name="admin_pass" minlength="6" required />
        <button type="submit">Instalar Banco de Dados e Criar Admin</button>
      </form>
    <?php endif; ?>
  </div>
</body>
</html>
