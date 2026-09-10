<?php
require_once 'layout/header.php';

$message = '';
$error = '';

// Handle creating a bill/expense
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'create') {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Recarga la página e intenta de nuevo.';
    } else {
    $concept = trim($_POST['concept'] ?? '');
    $amount = floatval($_POST['amount'] ?? 0.00);
    $date = trim($_POST['date'] ?? '');
    $status = $_POST['status'] ?? 'PENDING';
    $supplier_id = intval($_POST['supplier_id'] ?? 0);

    if ($concept && $amount > 0 && $date) {
        $supplier_val = $supplier_id > 0 ? $supplier_id : null;
        try {
            $stmt = $conn->prepare("INSERT INTO bills (concept, amount, date, status, supplier_id) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([$concept, $amount, $date, $status, $supplier_val]);
            $message = 'Gasto registrado correctamente.';
        } catch (PDOException $e) {
            error_log('admin_bills create error: ' . $e->getMessage());
            $error = 'Error al registrar el gasto.';
        }
    } else {
        $error = 'Por favor completa todos los campos requeridos correctamente.';
    }
    }
}

// Handle toggling bill status (PAID/PENDING)
if (isset($_GET['status_id']) && isset($_GET['new_status'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $id = intval($_GET['status_id']);
    $new_status = $_GET['new_status'];

    if (in_array($new_status, ['PAID', 'PENDING'])) {
        try {
            $stmt = $conn->prepare("UPDATE bills SET status = ? WHERE id = ?");
            $stmt->execute([$new_status, $id]);
            $message = 'Estado de pago del gasto actualizado.';
        } catch (PDOException $e) {
            error_log('admin_bills status error: ' . $e->getMessage());
            $error = 'Error al actualizar el estado.';
        }
    }
    }
}

// Handle deleting a bill
if (isset($_GET['delete_id'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $id = intval($_GET['delete_id']);
    try {
        $stmt = $conn->prepare("DELETE FROM bills WHERE id = ?");
        $stmt->execute([$id]);
        $message = 'Registro de gasto eliminado.';
    } catch (PDOException $e) {
        error_log('admin_bills delete error: ' . $e->getMessage());
        $error = 'Error al eliminar el gasto.';
    }
    }
}

// Fetch bills and suppliers lists
try {
    $suppliers_stmt = $conn->query("SELECT id, name FROM suppliers ORDER BY name ASC");
    $suppliers = $suppliers_stmt->fetchAll();

    $bills_stmt = $conn->query("SELECT b.*, s.name as supplier_name FROM bills b LEFT JOIN suppliers s ON b.supplier_id = s.id ORDER BY b.date DESC");
    $bills = $bills_stmt->fetchAll();
} catch (PDOException $e) {
    $suppliers = [];
    $bills = [];
}
?>

<div class="space-y-8">
    
    <div class="flex justify-between items-center">
        <div>
            <h1 class="text-3xl font-extrabold text-stone-900 tracking-tight">Egresos y Gastos</h1>
            <p class="text-stone-500 text-sm mt-1">Registra y administra las facturas y costes operativos.</p>
        </div>
        <button onclick="document.getElementById('add-bill-modal').classList.remove('hidden')" class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-xl text-xs uppercase tracking-wider transition-colors">
            <i class="fa-solid fa-plus mr-1"></i> Registrar Gasto
        </button>
    </div>

    <!-- Alerts -->
    <?php if ($message): ?>
        <div class="bg-green-50 text-green-700 p-4 rounded-xl text-sm border border-green-200"><?php echo $message; ?></div>
    <?php endif; ?>
    <?php if ($error): ?>
        <div class="bg-red-50 text-red-700 p-4 rounded-xl text-sm border border-red-200"><?php echo $error; ?></div>
    <?php endif; ?>

    <!-- Bills list table -->
    <div class="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div class="px-6 py-5 border-b border-stone-100">
            <h3 class="font-bold text-lg text-stone-900">Egresos Registrados</h3>
        </div>
        <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
                <thead>
                    <tr class="bg-stone-50 text-stone-400 text-xs font-semibold uppercase tracking-wider border-b border-stone-100">
                        <th class="px-6 py-4">Concepto / Factura</th>
                        <th class="px-6 py-4">Proveedor</th>
                        <th class="px-6 py-4">Fecha</th>
                        <th class="px-6 py-4 font-bold text-right">Importe</th>
                        <th class="px-6 py-4">Estado</th>
                        <th class="px-6 py-4 text-right">Acciones</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-stone-100">
                    <?php if (empty($bills)): ?>
                        <tr>
                            <td colspan="6" class="px-6 py-8 text-center text-stone-400">No hay egresos registrados.</td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($bills as $b): ?>
                            <tr class="hover:bg-stone-50/50 transition-colors">
                                <td class="px-6 py-4 font-bold text-stone-900"><?php echo htmlspecialchars($b['concept']); ?></td>
                                <td class="px-6 py-4"><?php echo htmlspecialchars($b['supplier_name'] ?: 'Gasto general'); ?></td>
                                <td class="px-6 py-4"><?php echo date('d-m-Y', strtotime($b['date'])); ?></td>
                                <td class="px-6 py-4 text-right font-bold text-stone-900">$<?php echo number_format($b['amount'], 2); ?></td>
                                <td class="px-6 py-4">
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider <?php
                                        echo $b['status'] === 'PAID' ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700';
                                    ?>">
                                        <?php echo htmlspecialchars($b['status'] === 'PAID' ? 'Pagado' : 'Pendiente'); ?>
                                    </span>
                                </td>
                                <td class="px-6 py-4 text-right flex items-center justify-end gap-1.5 mt-2">
                                    <?php if ($b['status'] === 'PENDING'): ?>
                                        <a href="admin_bills.php?status_id=<?php echo $b['id']; ?>&new_status=PAID&<?php echo csrf_query(); ?>" class="bg-green-50 text-green-600 hover:bg-green-100 px-2 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors">Pagar</a>
                                    <?php else: ?>
                                        <a href="admin_bills.php?status_id=<?php echo $b['id']; ?>&new_status=PENDING&<?php echo csrf_query(); ?>" class="bg-blue-50 text-blue-600 hover:bg-blue-100 px-2 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors">Pendiente</a>
                                    <?php endif; ?>
                                    <a href="admin_bills.php?delete_id=<?php echo $b['id']; ?>&<?php echo csrf_query(); ?>" onclick="return confirm('¿Eliminar este registro de gasto?')" class="text-stone-400 hover:text-red-500 transition-colors p-1" title="Eliminar Gasto">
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

<!-- Add Bill Modal -->
<div id="add-bill-modal" class="fixed inset-0 bg-stone-900/40 backdrop-blur-sm z-50 flex items-center justify-center hidden">
    <div class="bg-white rounded-3xl p-8 max-w-md w-full border border-stone-200 shadow-xl space-y-6">
        <div class="flex justify-between items-center">
            <h3 class="text-lg font-bold text-stone-900">Registrar Nuevo Gasto</h3>
            <button onclick="document.getElementById('add-bill-modal').classList.add('hidden')" class="text-stone-400 hover:text-stone-600 transition-colors">
                <i class="fa-solid fa-xmark text-lg"></i>
            </button>
        </div>

        <form action="admin_bills.php" method="POST" class="space-y-4">
            <?php echo csrf_field(); ?>
            <input type="hidden" name="action" value="create">
            
            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Concepto / Factura</label>
                <input type="text" name="concept" required placeholder="Ej: Compra de Verduras, Factura Luz" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Importe ($)</label>
                    <input type="number" name="amount" step="0.01" required placeholder="150.00" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                </div>
                <div>
                    <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Fecha</label>
                    <input type="date" name="date" required value="<?php echo date('Y-m-d'); ?>" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                </div>
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Proveedor (Opcional)</label>
                <select name="supplier_id" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none bg-white">
                    <option value="">Gasto General / Sin Proveedor</option>
                    <?php foreach ($suppliers as $sup): ?>
                        <option value="<?php echo $sup['id']; ?>"><?php echo htmlspecialchars($sup['name']); ?></option>
                    <?php endforeach; ?>
                </select>
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Estado de Pago</label>
                <select name="status" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none bg-white">
                    <option value="PAID" selected>Pagado</option>
                    <option value="PENDING">Pendiente</option>
                </select>
            </div>

            <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl text-xs uppercase tracking-wider transition-colors mt-6">
                Guardar Gasto
            </button>
        </form>
    </div>
</div>

<?php
require_once 'layout/footer.php';
?>
