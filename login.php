<?php
require_once 'config.php';

$error = '';
$max_attempts = 5;
$lockout_minutes = 15;
$identifier = $_SERVER['REMOTE_ADDR'] ?? 'unknown';

if (isset($_SESSION['user_id'])) {
    header('Location: admin_dashboard.php');
    exit;
}

if (isset($_GET['timeout'])) {
    $error = 'Tu sesión expiró por inactividad. Inicia sesión de nuevo.';
}

// Brute-force lockout: block further attempts from this IP once it is locked.
// The lock/expiry comparison runs inside MySQL (NOW()) rather than in PHP, so it
// can't drift out of sync with a PHP process whose default timezone differs from
// the database server's (e.g. PHP defaults to UTC while MySQL uses the system TZ).
$attempt_stmt = $conn->prepare("
    SELECT *, (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked,
           TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS seconds_left
    FROM login_attempts WHERE identifier = ?
");
$attempt_stmt->execute([$identifier]);
$attempt_row = $attempt_stmt->fetch();
$locked = $attempt_row && $attempt_row['is_locked'];

if ($locked) {
    $wait_minutes = (int) ceil($attempt_row['seconds_left'] / 60);
    $error = "Demasiados intentos fallidos. Intenta de nuevo en {$wait_minutes} minuto(s).";
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!csrf_valid()) {
        $error = 'Sesión inválida. Recarga la página e intenta de nuevo.';
    } else {
        $username = trim($_POST['username'] ?? '');
        $password = trim($_POST['password'] ?? '');

        if ($username && $password) {
            try {
                $stmt = $conn->prepare("SELECT * FROM users WHERE username = ?");
                $stmt->execute([$username]);
                $user = $stmt->fetch();

                if ($user && password_verify($password, $user['password'])) {
                    // Successful login: clear this IP's failed-attempt history.
                    $conn->prepare("DELETE FROM login_attempts WHERE identifier = ?")->execute([$identifier]);

                    session_regenerate_id(true);
                    $_SESSION['user_id'] = $user['id'];
                    $_SESSION['user_name'] = $user['name'];
                    $_SESSION['user_role'] = $user['role'];
                    $_SESSION['last_activity'] = time();

                    header('Location: admin_dashboard.php');
                    exit;
                } else {
                    $error = 'Usuario o contraseña incorrectos.';

                    $attempts = ($attempt_row['attempts'] ?? 0) + 1;
                    $now_locked = $attempts >= $max_attempts;
                    $conn->prepare("
                        INSERT INTO login_attempts (identifier, attempts, last_attempt, locked_until)
                        VALUES (?, ?, NOW(), IF(? , DATE_ADD(NOW(), INTERVAL ? MINUTE), NULL))
                        ON DUPLICATE KEY UPDATE attempts = ?, last_attempt = NOW(),
                            locked_until = IF(?, DATE_ADD(NOW(), INTERVAL ? MINUTE), NULL)
                    ")->execute([
                        $identifier, $attempts, $now_locked, $lockout_minutes,
                        $attempts, $now_locked, $lockout_minutes,
                    ]);

                    if ($now_locked) {
                        $error = "Demasiados intentos fallidos. Intenta de nuevo en {$lockout_minutes} minuto(s).";
                    }
                }
            } catch (PDOException $e) {
                error_log('Login error: ' . $e->getMessage());
                $error = 'No se pudo procesar la solicitud. Intenta más tarde.';
            }
        } else {
            $error = 'Por favor completa todos los campos.';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo htmlspecialchars(APP_NAME); ?> - Acceso Administrativo</title>
    <!-- Tailwind CSS CDN -->
    <script src="https://cdn.tailwindcss.com"></script>
    <!-- FontAwesome -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Rubik:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        :root {
            --primary-color: <?php echo THEME_COLOR; ?>;
            --primary-hover: <?php echo THEME_HOVER; ?>;
        }
        .bg-blue-600 {
            background-color: var(--primary-color) !important;
        }
        .hover\:bg-blue-700:hover {
            background-color: var(--primary-hover) !important;
        }
        .text-blue-600 {
            color: var(--primary-color) !important;
        }
        .text-blue-500 {
            color: var(--primary-color) !important;
        }
        .border-blue-600 {
            border-color: var(--primary-color) !important;
        }
    </style>
</head>
<body class="bg-stone-100 flex items-center justify-center min-h-screen font-sans" style="font-family: 'Rubik', sans-serif;">

    <div class="w-full max-w-md bg-white p-8 rounded-3xl shadow-lg border border-stone-200">
        <div class="text-center mb-8 flex flex-col items-center justify-center">
            <a href="index.php" class="mb-2">
                <?php if (LOGO_PATH && file_exists(__DIR__ . '/' . LOGO_PATH)): ?>
                    <img src="<?php echo htmlspecialchars(LOGO_PATH); ?>" alt="Logo" class="max-h-12 object-contain mx-auto">
                <?php else: ?>
                    <span class="text-3xl font-extrabold text-blue-600 tracking-tight uppercase">
                        <?php echo htmlspecialchars(APP_NAME); ?>
                    </span>
                <?php endif; ?>
            </a>
            <p class="text-stone-400 text-xs uppercase tracking-widest mt-1">Panel de Administración</p>
        </div>

        <?php if ($error): ?>
            <div class="bg-red-50 text-red-600 p-4 rounded-xl text-xs mb-6 flex items-start gap-2">
                <i class="fa-solid fa-circle-exclamation mt-0.5"></i>
                <div><?php echo htmlspecialchars($error); ?></div>
            </div>
        <?php endif; ?>

        <form action="login.php" method="POST" class="space-y-4">
            <?php echo csrf_field(); ?>
            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Nombre de Usuario</label>
                <input type="text" name="username" required placeholder="admin" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Contraseña</label>
                <input type="password" name="password" required placeholder="••••••••" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl text-xs uppercase tracking-wider transition-colors mt-6">
                Iniciar Sesión
            </button>
        </form>

        <div class="text-center mt-6">
            <a href="index.php" class="text-xs text-stone-400 hover:text-blue-600 transition-colors">
                <i class="fa-solid fa-arrow-left mr-1"></i> Volver a la web
            </a>
        </div>
    </div>

</body>
</html>
