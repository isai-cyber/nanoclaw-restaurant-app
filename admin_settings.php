<?php
require_once 'layout/header.php';

$message = '';
$error = '';

// Handle save actions
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'save_settings') {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Recarga la página e intenta de nuevo.';
    } else {
    $app_name = trim($_POST['app_name'] ?? '');
    $theme_color = trim($_POST['theme_color'] ?? '');
    $theme_hover = trim($_POST['theme_hover'] ?? '');

    try {
        $conn->beginTransaction();

        // Update application name
        if ($app_name) {
            $stmt = $conn->prepare("UPDATE system_settings SET value = ? WHERE `key` = 'app_name'");
            $stmt->execute([$app_name]);
        }

        // Update theme color
        if ($theme_color) {
            $stmt = $conn->prepare("UPDATE system_settings SET value = ? WHERE `key` = 'theme_color'");
            $stmt->execute([$theme_color]);
        }

        // Update theme hover
        if ($theme_hover) {
            $stmt = $conn->prepare("UPDATE system_settings SET value = ? WHERE `key` = 'theme_hover'");
            $stmt->execute([$theme_hover]);
        }

        // Handle logo file upload. SVG is deliberately excluded: a browser executes
        // <script> embedded in an SVG when it's opened directly (not just via <img>),
        // making it a stored-XSS vector for an "image" upload.
        if (isset($_FILES['logo_file']) && $_FILES['logo_file']['error'] === UPLOAD_ERR_OK) {
            $file_tmp = $_FILES['logo_file']['tmp_name'];
            $file_name = $_FILES['logo_file']['name'];
            $file_ext = strtolower(pathinfo($file_name, PATHINFO_EXTENSION));

            $allowed_exts = ['png', 'jpg', 'jpeg'];
            if (in_array($file_ext, $allowed_exts) && getimagesize($file_tmp) !== false) {
                // Ensure upload directory exists
                $upload_dir = __DIR__ . '/uploads';
                if (!is_dir($upload_dir)) {
                    mkdir($upload_dir, 0755, true);
                }

                $target_path = 'uploads/logo_' . time() . '.' . $file_ext;
                $full_target_path = __DIR__ . '/' . $target_path;

                if (move_uploaded_file($file_tmp, $full_target_path)) {
                    // Update database path
                    $stmt_logo = $conn->prepare("UPDATE system_settings SET value = ? WHERE `key` = 'logo_path'");
                    $stmt_logo->execute([$target_path]);
                } else {
                    throw new Exception('No se pudo guardar la imagen en el directorio uploads.');
                }
            } else {
                throw new Exception('Formato de imagen no permitido o archivo corrupto (solo PNG, JPG, JPEG).');
            }
        }

        $conn->commit();
        header('Location: admin_settings.php?success=1');
        exit;

    } catch (Exception $e) {
        if ($conn->inTransaction()) {
            $conn->rollBack();
        }
        error_log('admin_settings save error: ' . $e->getMessage());
        $error = 'Error al actualizar configuración: ' . $e->getMessage();
    }
    }
}

if (isset($_GET['success'])) {
    $message = 'Configuración guardada correctamente. Los cambios ya se aplican en todo el software.';
}

// Fetch current raw settings from database
try {
    $current_settings_stmt = $conn->query("SELECT * FROM system_settings");
    $raw_settings = [];
    while ($row = $current_settings_stmt->fetch()) {
        $raw_settings[$row['key']] = $row['value'];
    }
} catch (PDOException $e) {
    $raw_settings = [
        'app_name' => 'Nanoclaw', 
        'logo_path' => '',
        'theme_color' => '#2563eb',
        'theme_hover' => '#1d4ed8'
    ];
}
?>

<div class="space-y-8">
    
    <div>
        <h1 class="text-3xl font-extrabold text-stone-900 tracking-tight">Personalización (Whitelabel)</h1>
        <p class="text-stone-500 text-sm mt-1">Configura el nombre, los colores y el logotipo de tu software de marca blanca.</p>
    </div>

    <!-- Alerts -->
    <?php if ($message): ?>
        <div class="bg-green-50 text-green-700 p-4 rounded-xl text-sm border border-green-200"><?php echo $message; ?></div>
    <?php endif; ?>
    <?php if ($error): ?>
        <div class="bg-red-50 text-red-700 p-4 rounded-xl text-sm border border-red-200"><?php echo $error; ?></div>
    <?php endif; ?>

    <div class="bg-white rounded-2xl border border-stone-200 shadow-sm p-8 max-w-2xl">
        <h3 class="font-bold text-lg text-stone-900 mb-6 flex items-center gap-2">
            <i class="fa-solid fa-palette text-blue-600"></i> Ajustes de Marca
        </h3>

        <form action="admin_settings.php" method="POST" enctype="multipart/form-data" class="space-y-6">
            <?php echo csrf_field(); ?>
            <input type="hidden" name="action" value="save_settings">

            <!-- App Name -->
            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Nombre de la Aplicación / Empresa</label>
                <input type="text" name="app_name" value="<?php echo htmlspecialchars($raw_settings['app_name'] ?? 'Nanoclaw'); ?>" required class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <!-- Custom Colors Section -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                    <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Color Primario (Tema)</label>
                    <div class="flex items-center gap-3">
                        <input type="color" name="theme_color" value="<?php echo htmlspecialchars($raw_settings['theme_color'] ?? '#2563eb'); ?>" class="h-10 w-16 rounded-lg border border-stone-200 cursor-pointer">
                        <span class="text-xs text-stone-500"><?php echo htmlspecialchars($raw_settings['theme_color'] ?? '#2563eb'); ?></span>
                    </div>
                </div>

                <div>
                    <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Color Hover (Acento)</label>
                    <div class="flex items-center gap-3">
                        <input type="color" name="theme_hover" value="<?php echo htmlspecialchars($raw_settings['theme_hover'] ?? '#1d4ed8'); ?>" class="h-10 w-16 rounded-lg border border-stone-200 cursor-pointer">
                        <span class="text-xs text-stone-500"><?php echo htmlspecialchars($raw_settings['theme_hover'] ?? '#1d4ed8'); ?></span>
                    </div>
                </div>
            </div>

            <!-- Current Logo Preview -->
            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Logo Actual</label>
                <div class="p-4 bg-stone-50 rounded-xl border border-stone-200 inline-block">
                    <?php if (!empty($raw_settings['logo_path']) && file_exists(__DIR__ . '/' . $raw_settings['logo_path'])): ?>
                        <img src="<?php echo htmlspecialchars($raw_settings['logo_path']); ?>" alt="Logo actual" class="max-h-16 object-contain">
                    <?php else: ?>
                        <span class="text-stone-400 text-xs italic">Sin logo personalizado (mostrando texto)</span>
                    <?php endif; ?>
                </div>
            </div>

            <!-- Upload new Logo File -->
            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Subir Nuevo Logo</label>
                <input type="file" name="logo_file" accept=".png, .jpg, .jpeg" class="w-full text-sm text-stone-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 transition-all">
                <p class="text-[10px] text-stone-400 mt-1">Formatos admitidos: PNG, JPG, JPEG. Se recomienda fondo transparente y diseño horizontal.</p>
            </div>

            <!-- Action button -->
            <button type="submit" class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 px-6 rounded-xl text-xs uppercase tracking-wider transition-colors mt-8">
                Guardar Cambios
            </button>
        </form>
    </div>

</div>

<?php
require_once 'layout/footer.php';
?>
