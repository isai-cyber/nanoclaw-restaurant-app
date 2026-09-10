<?php
require_once 'layout/header.php';

$message = '';
$error = '';

// Handle creating a table
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'create') {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Recarga la página e intenta de nuevo.';
    } else {
    $number = intval($_POST['number'] ?? 0);
    $name = trim($_POST['name'] ?? '');
    $capacity = intval($_POST['capacity'] ?? 2);

    if ($number > 0 && $name) {
        try {
            $stmt = $conn->prepare("INSERT INTO restaurant_tables (number, name, capacity, status) VALUES (?, ?, ?, 'AVAILABLE')");
            $stmt->execute([$number, $name, $capacity]);
            $message = 'Mesa creada correctamente.';
        } catch (PDOException $e) {
            error_log('admin_tables create error: ' . $e->getMessage());
            $error = 'Error al crear la mesa (posible número duplicado).';
        }
    } else {
        $error = 'Por favor ingresa campos válidos.';
    }
    }
}

// Handle updating a table status
if (isset($_GET['status_id']) && isset($_GET['new_status'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $id = intval($_GET['status_id']);
    $new_status = $_GET['new_status'];

    if (in_array($new_status, ['AVAILABLE', 'OCCUPIED', 'RESERVED'])) {
        try {
            $stmt = $conn->prepare("UPDATE restaurant_tables SET status = ? WHERE id = ?");
            $stmt->execute([$new_status, $id]);
            $message = 'Estado de mesa actualizado.';
        } catch (PDOException $e) {
            error_log('admin_tables status error: ' . $e->getMessage());
            $error = 'Error al actualizar el estado.';
        }
    }
    }
}

// Handle deleting a table
if (isset($_GET['delete_id'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $id = intval($_GET['delete_id']);
    try {
        $stmt = $conn->prepare("DELETE FROM restaurant_tables WHERE id = ?");
        $stmt->execute([$id]);
        $message = 'Mesa eliminada correctamente.';
    } catch (PDOException $e) {
        error_log('admin_tables delete error: ' . $e->getMessage());
        $error = 'Error al eliminar la mesa.';
    }
    }
}

// Fetch all tables
try {
    $tables_stmt = $conn->query("SELECT * FROM restaurant_tables ORDER BY number ASC");
    $tables = $tables_stmt->fetchAll();
} catch (PDOException $e) {
    $tables = [];
}
?>

<div class="space-y-8">
    
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
            <h1 class="text-3xl font-extrabold text-stone-900 tracking-tight">Gestión de Mesas</h1>
            <p class="text-stone-500 text-sm mt-1">Supervisa y edita el salón del restaurante.</p>
        </div>
        <button onclick="document.getElementById('add-table-modal').classList.remove('hidden')" class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-xl text-xs uppercase tracking-wider transition-colors">
            <i class="fa-solid fa-plus mr-1"></i> Nueva Mesa
        </button>
    </div>

    <!-- Alert Messages -->
    <?php if ($message): ?>
        <div class="bg-green-50 text-green-700 p-4 rounded-xl text-sm flex items-center gap-2 border border-green-200">
            <i class="fa-solid fa-circle-check"></i>
            <div><?php echo $message; ?></div>
        </div>
    <?php endif; ?>
    <?php if ($error): ?>
        <div class="bg-red-50 text-red-700 p-4 rounded-xl text-sm flex items-center gap-2 border border-red-200">
            <i class="fa-solid fa-circle-exclamation"></i>
            <div><?php echo $error; ?></div>
        </div>
    <?php endif; ?>

    <!-- Tables Grid Layout -->
    <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        <?php foreach ($tables as $t): ?>
            <div class="bg-white rounded-2xl border border-stone-200 p-6 flex flex-col justify-between shadow-sm relative">
                
                <!-- Delete Action -->
                <a href="admin_tables.php?delete_id=<?php echo $t['id']; ?>&<?php echo csrf_query(); ?>" onclick="return confirm('¿Estás seguro de eliminar esta mesa?')" class="absolute top-4 right-4 text-stone-300 hover:text-red-500 transition-colors" title="Eliminar Mesa">
                    <i class="fa-solid fa-trash-can text-sm"></i>
                </a>

                <div class="space-y-4">
                    <!-- Icon / ID -->
                    <div class="flex items-center gap-4">
                        <div class="h-12 w-12 rounded-2xl flex items-center justify-center text-lg font-bold <?php
                            echo $t['status'] === 'AVAILABLE' ? 'bg-green-50 text-green-600' : ($t['status'] === 'OCCUPIED' ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600');
                        ?>">
                            <i class="fa-solid fa-square-poll-vertical"></i>
                        </div>
                        <div>
                            <h4 class="font-bold text-stone-900"><?php echo htmlspecialchars($t['name']); ?></h4>
                            <p class="text-xs text-stone-400">Capacidad: <?php echo $t['capacity']; ?> personas</p>
                        </div>
                    </div>

                    <!-- Badge Status -->
                    <div class="flex items-center gap-2">
                        <span class="h-2 w-2 rounded-full <?php
                            echo $t['status'] === 'AVAILABLE' ? 'bg-green-500' : ($t['status'] === 'OCCUPIED' ? 'bg-blue-500' : 'bg-red-500');
                        ?>"></span>
                        <span class="text-xs font-semibold uppercase tracking-wider text-stone-500"><?php
                            echo $t['status'] === 'AVAILABLE' ? 'Disponible' : ($t['status'] === 'OCCUPIED' ? 'Ocupada' : 'Reservada');
                        ?></span>
                    </div>
                </div>

                <!-- Status Action Buttons -->
                <div class="grid grid-cols-3 gap-1.5 mt-6 border-t border-stone-100 pt-4">
                    <a href="admin_tables.php?status_id=<?php echo $t['id']; ?>&new_status=AVAILABLE&<?php echo csrf_query(); ?>" class="text-center py-1.5 rounded-lg text-[10px] font-bold uppercase transition-colors <?php echo $t['status'] === 'AVAILABLE' ? 'bg-green-50 text-green-700' : 'bg-stone-50 text-stone-500 hover:bg-stone-100'; ?>">Libre</a>
                    <a href="admin_tables.php?status_id=<?php echo $t['id']; ?>&new_status=OCCUPIED&<?php echo csrf_query(); ?>" class="text-center py-1.5 rounded-lg text-[10px] font-bold uppercase transition-colors <?php echo $t['status'] === 'OCCUPIED' ? 'bg-blue-50 text-blue-700' : 'bg-stone-50 text-stone-500 hover:bg-stone-100'; ?>">Ocupada</a>
                    <a href="admin_tables.php?status_id=<?php echo $t['id']; ?>&new_status=RESERVED&<?php echo csrf_query(); ?>" class="text-center py-1.5 rounded-lg text-[10px] font-bold uppercase transition-colors <?php echo $t['status'] === 'RESERVED' ? 'bg-red-50 text-red-700' : 'bg-stone-50 text-stone-500 hover:bg-stone-100'; ?>">Reservar</a>
                </div>
            </div>
        <?php endforeach; ?>
    </div>

</div>

<!-- Create Table Modal -->
<div id="add-table-modal" class="fixed inset-0 bg-stone-900/40 backdrop-blur-sm z-50 flex items-center justify-center hidden">
    <div class="bg-white rounded-3xl p-8 max-w-md w-full border border-stone-200 shadow-xl space-y-6">
        <div class="flex justify-between items-center">
            <h3 class="text-lg font-bold text-stone-900">Agregar Nueva Mesa</h3>
            <button onclick="document.getElementById('add-table-modal').classList.add('hidden')" class="text-stone-400 hover:text-stone-600 transition-colors">
                <i class="fa-solid fa-xmark text-lg"></i>
            </button>
        </div>

        <form action="admin_tables.php" method="POST" class="space-y-4">
            <?php echo csrf_field(); ?>
            <input type="hidden" name="action" value="create">
            
            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Número de Mesa</label>
                <input type="number" name="number" required placeholder="Ej: 5" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Nombre identificador</label>
                <input type="text" name="name" required placeholder="Ej: Mesa 5" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Capacidad (Personas)</label>
                <select name="capacity" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none bg-white">
                    <option value="2" selected>2 Personas</option>
                    <option value="4">4 Personas</option>
                    <option value="6">6 Personas</option>
                    <option value="8">8 Personas</option>
                </select>
            </div>

            <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl text-xs uppercase tracking-wider transition-colors mt-6">
                Crear Mesa
            </button>
        </form>
    </div>
</div>

<?php
require_once 'layout/footer.php';
?>
