<?php
require_once 'layout/header.php';

$message = '';
$error = '';

// Handle stock adjustment
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'adjust_stock') {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Recarga la página e intenta de nuevo.';
    } else {
    $product_id = intval($_POST['product_id'] ?? 0);
    $new_stock = intval($_POST['stock'] ?? 0);

    if ($product_id > 0 && $new_stock >= 0) {
        try {
            $stmt = $conn->prepare("UPDATE products SET stock = ? WHERE id = ?");
            $stmt->execute([$new_stock, $product_id]);
            $message = 'Stock actualizado con éxito.';
        } catch (PDOException $e) {
            error_log('admin_inventory adjust error: ' . $e->getMessage());
            $error = 'Error al actualizar el inventario.';
        }
    } else {
        $error = 'Valores incorrectos.';
    }
    }
}

// Fetch products with stock details
try {
    $products_stmt = $conn->query("SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id ORDER BY p.stock ASC");
    $products = $products_stmt->fetchAll();
} catch (PDOException $e) {
    $products = [];
}
?>

<div class="space-y-8">
    
    <div>
        <h1 class="text-3xl font-extrabold text-stone-900 tracking-tight">Inventario de Cocina</h1>
        <p class="text-stone-500 text-sm mt-1">Monitorea los niveles de ingredientes y platos de la carta.</p>
    </div>

    <!-- Alerts -->
    <?php if ($message): ?>
        <div class="bg-green-50 text-green-700 p-4 rounded-xl text-sm border border-green-200"><?php echo $message; ?></div>
    <?php endif; ?>
    <?php if ($error): ?>
        <div class="bg-red-50 text-red-700 p-4 rounded-xl text-sm border border-red-200"><?php echo $error; ?></div>
    <?php endif; ?>

    <!-- Inventory table -->
    <div class="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div class="px-6 py-5 border-b border-stone-100">
            <h3 class="font-bold text-lg text-stone-900">Niveles de Stock</h3>
        </div>
        <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
                <thead>
                    <tr class="bg-stone-50 text-stone-400 text-xs font-semibold uppercase tracking-wider border-b border-stone-100">
                        <th class="px-6 py-4">Plato</th>
                        <th class="px-6 py-4">Categoría</th>
                        <th class="px-6 py-4">Stock Actual</th>
                        <th class="px-6 py-4">Estado Alerta</th>
                        <th class="px-6 py-4 text-right">Ajuste de Stock</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-stone-100">
                    <?php foreach ($products as $p): ?>
                        <tr class="hover:bg-stone-50/50 transition-colors">
                            <td class="px-6 py-4 font-bold text-stone-900"><?php echo htmlspecialchars($p['name']); ?></td>
                            <td class="px-6 py-4">
                                <span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-stone-100 text-stone-600"><?php echo htmlspecialchars($p['category_name']); ?></span>
                            </td>
                            <td class="px-6 py-4 font-semibold"><?php echo $p['stock']; ?> unidades</td>
                            <td class="px-6 py-4">
                                <?php if ($p['stock'] <= $p['min_stock']): ?>
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-700">Stock Crítico</span>
                                <?php else: ?>
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-green-50 text-green-700">Normal</span>
                                <?php endif; ?>
                            </td>
                            <td class="px-6 py-4 text-right">
                                <form action="admin_inventory.php" method="POST" class="inline-flex items-center gap-2 justify-end">
                                    <?php echo csrf_field(); ?>
                                    <input type="hidden" name="action" value="adjust_stock">
                                    <input type="hidden" name="product_id" value="<?php echo $p['id']; ?>">
                                    <input type="number" name="stock" value="<?php echo $p['stock']; ?>" min="0" class="w-20 border border-stone-200 rounded-lg px-2 py-1 text-xs text-center focus:border-blue-600 focus:outline-none bg-stone-50">
                                    <button type="submit" class="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3 py-1 rounded-lg text-xs transition-colors">Ajustar</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>
    </div>

</div>

<?php
require_once 'layout/footer.php';
?>
