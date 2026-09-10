<?php
require_once 'layout/header.php';

$message = '';
$error = '';

// Handle creating a product
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'create') {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Recarga la página e intenta de nuevo.';
    } else {
    $name = trim($_POST['name'] ?? '');
    $description = trim($_POST['description'] ?? '');
    $price = floatval($_POST['price'] ?? 0.00);
    $category_id = intval($_POST['category_id'] ?? 0);
    $image_url = trim($_POST['image_url'] ?? '');

    if ($name && $price > 0 && $category_id > 0) {
        if (empty($image_url)) {
            $image_url = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=600&auto=format&fit=crop';
        }
        try {
            $stmt = $conn->prepare("INSERT INTO products (name, description, price, category_id, image_url, is_active) VALUES (?, ?, ?, ?, ?, 1)");
            $stmt->execute([$name, $description, $price, $category_id, $image_url]);
            $message = 'Producto añadido a la carta.';
        } catch (PDOException $e) {
            error_log('admin_menu create error: ' . $e->getMessage());
            $error = 'Error al registrar el producto.';
        }
    } else {
        $error = 'Por favor completa todos los campos requeridos correctamente.';
    }
    }
}

// Handle deleting a product
if (isset($_GET['delete_id'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $id = intval($_GET['delete_id']);
    try {
        $stmt = $conn->prepare("DELETE FROM products WHERE id = ?");
        $stmt->execute([$id]);
        $message = 'Producto eliminado de la carta.';
    } catch (PDOException $e) {
        error_log('admin_menu delete error: ' . $e->getMessage());
        $error = 'Error al eliminar el producto.';
    }
    }
}

// Fetch categories and products for lists
try {
    $categories_stmt = $conn->query("SELECT * FROM categories ORDER BY name ASC");
    $categories = $categories_stmt->fetchAll();

    $products_stmt = $conn->query("SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id ORDER BY p.name ASC");
    $products = $products_stmt->fetchAll();
} catch (PDOException $e) {
    $categories = [];
    $products = [];
}
?>

<div class="space-y-8">
    
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
            <h1 class="text-3xl font-extrabold text-stone-900 tracking-tight">Gestión del Menú</h1>
            <p class="text-stone-500 text-sm mt-1">Administra los platos, precios y categorías de la carta.</p>
        </div>
        <button onclick="document.getElementById('add-product-modal').classList.remove('hidden')" class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-xl text-xs uppercase tracking-wider transition-colors">
            <i class="fa-solid fa-plus mr-1"></i> Nuevo Plato
        </button>
    </div>

    <!-- Alerts -->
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

    <!-- Product list table -->
    <div class="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div class="px-6 py-5 border-b border-stone-100">
            <h3 class="font-bold text-lg text-stone-900">Carta de Platos</h3>
        </div>
        <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
                <thead>
                    <tr class="bg-stone-50 text-stone-400 text-xs font-semibold uppercase tracking-wider border-b border-stone-100">
                        <th class="px-6 py-4">Plato</th>
                        <th class="px-6 py-4">Categoría</th>
                        <th class="px-6 py-4">Precio</th>
                        <th class="px-6 py-4 text-right">Acciones</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-stone-100">
                    <?php if (empty($products)): ?>
                        <tr>
                            <td colspan="4" class="px-6 py-8 text-center text-stone-400">No hay platos registrados en la carta.</td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($products as $p): ?>
                            <tr class="hover:bg-stone-50/50 transition-colors">
                                <td class="px-6 py-4">
                                    <div class="flex items-center gap-4">
                                        <img src="<?php echo htmlspecialchars($p['image_url']); ?>" alt="Foto" class="h-10 w-14 object-cover rounded-lg bg-stone-100">
                                        <div>
                                            <p class="font-bold text-stone-900"><?php echo htmlspecialchars($p['name']); ?></p>
                                            <p class="text-xs text-stone-400 line-clamp-1 max-w-sm"><?php echo htmlspecialchars($p['description']); ?></p>
                                        </div>
                                    </div>
                                </td>
                                <td class="px-6 py-4">
                                    <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-stone-100 text-stone-600">
                                        <?php echo htmlspecialchars($p['category_name'] ?? 'Sin categoría'); ?>
                                    </span>
                                </td>
                                <td class="px-6 py-4 font-bold text-stone-900">$<?php echo number_format($p['price'], 2); ?></td>
                                <td class="px-6 py-4 text-right">
                                    <a href="admin_menu.php?delete_id=<?php echo $p['id']; ?>&<?php echo csrf_query(); ?>" onclick="return confirm('¿Eliminar este plato de la carta?')" class="text-stone-400 hover:text-red-500 transition-colors p-1" title="Eliminar Producto">
                                        <i class="fa-solid fa-trash-can text-base"></i>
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

<!-- Add Product Modal -->
<div id="add-product-modal" class="fixed inset-0 bg-stone-900/40 backdrop-blur-sm z-50 flex items-center justify-center hidden">
    <div class="bg-white rounded-3xl p-8 max-w-lg w-full border border-stone-200 shadow-xl space-y-6">
        <div class="flex justify-between items-center">
            <h3 class="text-lg font-bold text-stone-900">Agregar Nuevo Plato</h3>
            <button onclick="document.getElementById('add-product-modal').classList.add('hidden')" class="text-stone-400 hover:text-stone-600 transition-colors">
                <i class="fa-solid fa-xmark text-lg"></i>
            </button>
        </div>

        <form action="admin_menu.php" method="POST" class="space-y-4">
            <?php echo csrf_field(); ?>
            <input type="hidden" name="action" value="create">
            
            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Nombre del Plato</label>
                <input type="text" name="name" required placeholder="Ej: Pasta Carbonara" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Categoría</label>
                    <select name="category_id" required class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none bg-white">
                        <option value="">Seleccionar...</option>
                        <?php foreach ($categories as $cat): ?>
                            <option value="<?php echo $cat['id']; ?>"><?php echo htmlspecialchars($cat['name']); ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div>
                    <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Precio ($)</label>
                    <input type="number" name="price" step="0.01" required placeholder="18.50" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                </div>
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">URL de la Imagen (Opcional)</label>
                <input type="url" name="image_url" placeholder="https://..." class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
            </div>

            <div>
                <label class="block text-xs font-semibold text-stone-500 uppercase mb-2">Descripción / Ingredientes</label>
                <textarea name="description" placeholder="Ingredientes o notas del plato..." rows="3" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none"></textarea>
            </div>

            <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl text-xs uppercase tracking-wider transition-colors mt-6">
                Añadir Plato
            </button>
        </form>
    </div>
</div>

<?php
require_once 'layout/footer.php';
?>
