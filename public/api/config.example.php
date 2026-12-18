<?php
/**
 * Configuração do Banco de Dados MySQL (Hostinger hPanel -> Bancos de Dados MySQL)
 * Copie este arquivo para `config.php` na mesma pasta ou utilize `/api/setup.php`.
 */
return [
    'db_host' => getenv('DB_HOST') ?: '127.0.0.1',
    'db_port' => getenv('DB_PORT') ?: '3306',
    'db_name' => getenv('DB_NAME') ?: 'u000000000_theotokos',
    'db_user' => getenv('DB_USER') ?: 'u000000000_admin',
    'db_pass' => getenv('DB_PASS') ?: 'SUA_SENHA_MYSQL_AQUI',
    'cookie_secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
];
