<?php
require_once 'layout/header.php';

$message = '';
$error = '';

// Handle creating a client
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'create') {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Recarga la página e intenta de nuevo.';
    } else {
    $name = trim($_POST['name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $address = trim($_POST['address'] ?? '');

    if ($name) {
        try {
            $stmt = $conn->prepare("INSERT INTO clients (name, email, phone, address) VALUES (?, ?, ?, ?)");
            $stmt->execute([$name, $email, $phone, $address]);
            $message = 'Cliente registrado correctamente.';
        } catch (PDOException $e) {
            error_log('admin_clients create error: ' . $e->getMessage());
            $error = 'Error al registrar el cliente.';
        }
    } else {
        $error = 'Por favor ingresa un nombre válido.';
    }
    }
}

// Handle deleting a client
if (isset($_GET['delete_id'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $id = intval($_GET['delete_id']);
    try {
        $stmt = $conn->prepare("DELETE FROM clients WHERE id = ?");
        $stmt->execute([$id]);
        $message = 'Cliente eliminado.';
    } catch (PDOException $e) {
        error_log('admin_clients delete error: ' . $e->getMessage());
        $error = 'Error al eliminar el cliente.';
    }
    }
}

// Fetch all clients
try {
    $clients_stmt = $conn->query("SELECT * FROM clients ORDER BY name ASC");
    $clients = $clients_stmt->fetchAll();
} catch (PDOException $e) {
    $clients = [];
}
?>

<div class="space-y-8">
    
    <div class="flex justify-between items-center">
        <div>
            <h1 class="text-3xl font-extrabold text-stone-900 tracking-tight">Directorio de Clientes</h1>
            <p class="text-stone-500 text-sm mt-1">Administra los datos de contacto y fidelización de tus clientes.</p>
        </div>
        <button onclick="document.getElementById('add-client-modal').classList.remove('hidden')" class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-xl text-xs uppercase tracking-wider transition-colors">
            <i class="fa-solid fa-plus mr-1"></i> Nuevo Cliente
        </button>
    </div>

    <!-- Alerts -->
    <?php if ($message): ?>
        <div class="bg-green-50 text-green-700 p-4 rounded-xl text-sm border border-green-200"><?php echo $message; ?></div>
    <?php endif; ?>
    <?php if ($error): ?>
        <div class="bg-red-50 text-red-700 p-4 rounded-xl text-sm border border-red-200"><?php echo $error; ?></div>
    <?php endif; ?>

    <!-- Clients list table -->
    <div class="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div class="px-6 py-5 border-b border-stone-100">
            <h3 class="font-bold text-lg text-stone-900">Listado de Clientes</h3>
        </div>
        <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
                <thead>
                    <tr class="bg-stone-50 text-stone-400 text-xs font-semibold uppercase tracking-wider border-b border-stone-100">
                        <th class="px-6 py-4">Nombre</th>
                        <th class="px-6 py-4">Teléfono</th>
                        <th class="px-6 py-4">Email</th>
                        <th class="px-6 py-4">Dirección</th>
                        <th class="px-6 py-4 text-right">Acciones</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-stone-100">
                    <?php if (empty($clients)): ?>
                        <tr>
                            <td colspan="5" class="px-6 py-8 text-center text-stone-400">No hay clientes registrados.</td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($clients as $c): ?>
                            <tr class="hover:bg-stone-50/50 transition-colors">
                                <td class="px-6 py-4 font-bold text-stone-900"><?php echo htmlspecialchars($c['name']); ?></td>
                                <td class="px-6 py-4"><?php echo htmlspecialchars($c['phone'] ?: '-'); ?></td>
                                <td class="px-6 py-4"><?php echo htmlspecialchars($c['email'] ?: '-'); ?></td>
                                <td class="px-6 py-4"><?php echo htmlspecialchars($c['address'] ?: '-'); ?></td>
                                <td class="px-6 py-4 text-right">
                                    <a href="admin_clients.php?delete_id=<?php echo $c['id']; ?>&<?php echo csrf_query(); ?>" onclick="return confirm('¿Eliminar a este cliente?')" class="text-stone-400 hover:text-red-500 transition-colors" title="Eliminar Cliente">
                                        <i class="fa-solid fa-trash-can"></i>
                                    </a>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    <?php endif; ?>
                </tbody>
            </table>
        </div>
    </div>

</div>

<!-- Add Client Modal -->
<div id="add-client-modal" class="fixed inset-0 bg-stone-900/40 backdrop-blur-sm z-50 flex items-center justify-center hidden">
    <div class="bg-white rounded-3xl p-8 max-w-md w-full border border-stone-200 shadow-xl space-y-6">
        <div class="flex justify-between items-center">
            <h3 class="text-lg font-bold text-stone-900">Agregar Nuevo Cliente</h3>
            <button onclick="document.getElementById('add-client-modal').classList.add('hidden')" class="text-stone-400 hover:text-stone-600 transition-colors">
                <i class="fa-solid fa-xmark text-lg"></i>
            </button>
        </div>

        <form action="admin_clients.php" method="POST" class="space-y-4">
            <?php echo csrf_field(); ?>
            <input type="hidden" name="action" value="create">
            
            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Nombre Completo</label>
                <input type="text" name="name" required placeholder="Ej: Armando Isai" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Teléfono</label>
                <input type="tel" name="phone" placeholder="Ej: 555-0101" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Email</label>
                <input type="email" name="email" placeholder="Ej: isai@example.com" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Dirección</label>
                <textarea name="address" placeholder="Dirección del domicilio..." rows="2" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none"></textarea>
            </div>

            <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl text-xs uppercase tracking-wider transition-colors mt-6">
                Guardar Cliente
            </button>
        </form>
    </div>
</div>

<?php
require_once 'layout/footer.php';
?>
