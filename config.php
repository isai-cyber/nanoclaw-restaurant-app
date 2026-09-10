<?php
// Configuration for Nanoclaw Classic PHP/MySQL Platform

$db_host = '127.0.0.1';
$db_port = '3306';
$db_name = 'nanoclaw';
$db_user = 'cla_app';
$db_pass = 'cla_app_local_pw';

try {
    $conn = new PDO("mysql:host=$db_host;port=$db_port;dbname=$db_name;charset=utf8mb4", $db_user, $db_pass);
    $conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $conn->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    die("Error de conexión a la base de datos: " . $e->getMessage());
}

// Session start helper (cookie hardened against session hijacking/XSS before the session opens)
if (session_status() === PHP_SESSION_NONE) {
    $is_https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'secure' => $is_https,
        'samesite' => 'Lax',
    ]);
    session_start();
}

if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

// Hidden form field carrying the CSRF token for state-changing POST forms.
function csrf_field(): string {
    return '<input type="hidden" name="csrf_token" value="' . htmlspecialchars($_SESSION['csrf_token']) . '">';
}

// Query-string fragment carrying the CSRF token for state-changing GET links (delete/status actions).
function csrf_query(): string {
    return 'csrf_token=' . urlencode($_SESSION['csrf_token']);
}

// Verifies the CSRF token on any state-changing request (POST body or GET query string).
function csrf_valid(): bool {
    $token = $_POST['csrf_token'] ?? $_GET['csrf_token'] ?? '';
    return !empty($_SESSION['csrf_token']) && is_string($token) && hash_equals($_SESSION['csrf_token'], $token);
}

// Restricts the current admin page to the given roles; anyone else is bounced to the dashboard.
function require_role(PDO $conn, array $allowed_roles): void {
    $role = $_SESSION['user_role'] ?? '';
    if (!in_array($role, $allowed_roles, true)) {
        header('Location: admin_dashboard.php?denied=1');
        exit;
    }
}

// Ends the admin session after a period of inactivity (protects unattended terminals).
define('SESSION_IDLE_LIMIT', 1800); // 30 minutes
function enforce_session_timeout(): void {
    if (isset($_SESSION['last_activity']) && (time() - $_SESSION['last_activity']) > SESSION_IDLE_LIMIT) {
        $_SESSION = [];
        session_destroy();
        header('Location: login.php?timeout=1');
        exit;
    }
    $_SESSION['last_activity'] = time();
}

// Load global system settings for Whitelabel
$settings = [
    'app_name' => 'Nanoclaw',
    'logo_path' => '',
    'theme_color' => '#2563eb',
    'theme_hover' => '#1d4ed8'
];
try {
    $settings_stmt = $conn->query("SELECT * FROM system_settings");
    while ($row = $settings_stmt->fetch()) {
        $settings[$row['key']] = $row['value'];
    }
} catch (PDOException $e) {
    // Fail silently if database is not fully initialized
}
define('APP_NAME', $settings['app_name']);
define('LOGO_PATH', $settings['logo_path']);
define('THEME_COLOR', $settings['theme_color']);
define('THEME_HOVER', $settings['theme_hover']);
?>
