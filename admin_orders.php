<?php
require_once 'layout/header.php';

$message = '';
$error = '';

// Handle creating a new order
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'new_order') {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Recarga la página e intenta de nuevo.';
    } else {
    $table_id = intval($_POST['table_id'] ?? 0);
    $people = intval($_POST['people'] ?? 1);
    $notes = trim($_POST['notes'] ?? '');
    $cart_data = json_decode($_POST['cart_data'] ?? '[]', true);

    if ($table_id > 0 && !empty($cart_data)) {
        try {
            $conn->beginTransaction();

            // Look up real prices server-side; never trust the price submitted by the client.
            $price_stmt = $conn->prepare("SELECT price FROM products WHERE id = ? AND is_active = 1");
            $priced_items = [];
            $total_price = 0.00;
            foreach ($cart_data as $item) {
                $product_id = intval($item['id'] ?? 0);
                $quantity = intval($item['quantity'] ?? 0);
                if ($product_id <= 0 || $quantity <= 0) {
                    continue;
                }
                $price_stmt->execute([$product_id]);
                $real_price = $price_stmt->fetch();
                if ($real_price === false) {
                    continue;
                }
                $line_price = floatval($real_price['price']);
                $total_price += $line_price * $quantity;
                $priced_items[] = ['id' => $product_id, 'quantity' => $quantity, 'price' => $line_price];
            }

            if (empty($priced_items)) {
                throw new Exception('Ningún producto del carrito es válido.');
            }

            // Create order record
            $stmt = $conn->prepare("INSERT INTO orders (table_id, people, status, notes, total_price) VALUES (?, ?, 'PENDING', ?, ?)");
            $stmt->execute([$table_id, $people, $notes, $total_price]);
            $order_id = $conn->lastInsertId();

            // Insert details using the server-verified prices
            $stmt_detail = $conn->prepare("INSERT INTO order_details (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");
            foreach ($priced_items as $item) {
                $stmt_detail->execute([$order_id, $item['id'], $item['quantity'], $item['price']]);
            }

            // Mark table as Occupied
            $stmt_table = $conn->prepare("UPDATE restaurant_tables SET status = 'OCCUPIED' WHERE id = ?");
            $stmt_table->execute([$table_id]);

            $conn->commit();
            $message = "Pedido #$order_id creado correctamente.";
        } catch (Exception $e) {
            if ($conn->inTransaction()) {
                $conn->rollBack();
            }
            error_log('admin_orders create error: ' . $e->getMessage());
            $error = 'Error al procesar el pedido.';
        }
    } else {
        $error = 'Por favor selecciona una mesa y añade productos al carrito.';
    }
    }
}

// Handle settling/paying an order
if (isset($_GET['pay_order_id'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $order_id = intval($_GET['pay_order_id']);
    try {
        $conn->beginTransaction();

        // Mark order as Paid
        $stmt = $conn->prepare("UPDATE orders SET status = 'PAID' WHERE id = ?");
        $stmt->execute([$order_id]);

        // Get table ID associated with the order
        $stmt_get_table = $conn->prepare("SELECT table_id FROM orders WHERE id = ?");
        $stmt_get_table->execute([$order_id]);
        $table_id = intval($stmt_get_table->fetch()['table_id'] ?? 0);

        // Mark table as Available
        if ($table_id > 0) {
            $stmt_table = $conn->prepare("UPDATE restaurant_tables SET status = 'AVAILABLE' WHERE id = ?");
            $stmt_table->execute([$table_id]);
        }

        $conn->commit();
        $message = "Pedido #$order_id cobrado con éxito. La mesa ha quedado libre.";
    } catch (PDOException $e) {
        $conn->rollBack();
        error_log('admin_orders pay error: ' . $e->getMessage());
        $error = 'Error al procesar el pago.';
    }
    }
}

// Fetch lists for the order screen
try {
    // Available tables
    $tables_stmt = $conn->query("SELECT * FROM restaurant_tables WHERE status = 'AVAILABLE' ORDER BY number ASC");
    $available_tables = $tables_stmt->fetchAll();

    // Active products
    $products_stmt = $conn->query("SELECT * FROM products WHERE is_active = 1 ORDER BY name ASC");
    $products = $products_stmt->fetchAll();

    // Active orders list (Pending or Preparing)
    $active_orders_stmt = $conn->query("SELECT o.*, t.name as table_name FROM orders o LEFT JOIN restaurant_tables t ON o.table_id = t.id WHERE o.status IN ('PENDING', 'PREPARING') ORDER BY o.created_at DESC");
    $active_orders = $active_orders_stmt->fetchAll();

} catch (PDOException $e) {
    $available_tables = [];
    $products = [];
    $active_orders = [];
}
?>

<div class="space-y-8">

    <!-- Title -->
    <div>
        <h1 class="text-3xl font-extrabold text-stone-900 tracking-tight">Pedidos y POS</h1>
        <p class="text-stone-500 text-sm mt-1">Registra nuevos pedidos y administra las cuentas activas.</p>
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

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        <!-- POS Column (Product Grid & Table Selector) - Takes 2 cols on desktop -->
        <div class="lg:col-span-2 space-y-6">
            
            <!-- Table and Notes configuration -->
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <h3 class="font-bold text-base text-stone-900"><i class="fa-solid fa-chair text-blue-600 mr-2"></i>Nueva Comanda</h3>
                
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="block text-xs font-semibold uppercase text-stone-400 mb-2">Seleccionar Mesa</label>
                        <select id="pos-table-id" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none bg-white">
                            <option value="">Selecciona una mesa disponible...</option>
                            <?php foreach ($available_tables as $t): ?>
                                <option value="<?php echo $t['id']; ?>"><?php echo htmlspecialchars($t['name']); ?> (Capacidad: <?php echo $t['capacity']; ?> pax)</option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div>
                        <label class="block text-xs font-semibold uppercase text-stone-400 mb-2">Comensales</label>
                        <input type="number" id="pos-people" value="1" min="1" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                    </div>
                </div>

                <div>
                    <label class="block text-xs font-semibold uppercase text-stone-400 mb-2">Notas Especiales / Alergias</label>
                    <input type="text" id="pos-notes" placeholder="Ej: Sin cebolla, etc." class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                </div>
            </div>

            <!-- Product Menu Selection -->
            <div class="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-6">
                <h3 class="font-bold text-base text-stone-900"><i class="fa-solid fa-utensils text-blue-600 mr-2"></i>Añadir Productos</h3>
                
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <?php foreach ($products as $p): ?>
                        <button onclick="addToCart(<?php echo $p['id']; ?>, '<?php echo htmlspecialchars($p['name']); ?>', <?php echo $p['price']; ?>)" class="text-left bg-stone-50 border border-stone-100 rounded-2xl p-4 flex flex-col justify-between hover:bg-blue-50 hover:border-blue-200 transition-all group">
                            <p class="font-bold text-stone-900 group-hover:text-blue-600 transition-colors"><?php echo htmlspecialchars($p['name']); ?></p>
                            <p class="text-xs font-bold text-stone-500 mt-2">$<?php echo number_format($p['price'], 2); ?></p>
                        </button>
                    <?php endforeach; ?>
                </div>
            </div>

        </div>

        <!-- POS Cart / Current Active Accounts - Takes 1 col -->
        <div class="space-y-6">
            
            <!-- Cart Preview & Checkout -->
            <div class="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 space-y-6">
                <h3 class="font-bold text-base text-stone-900 flex justify-between">
                    <span>Carrito Comanda</span>
                    <span id="cart-count" class="bg-blue-100 text-blue-600 text-xs px-2.5 py-0.5 rounded-full font-bold">0</span>
                </h3>
                
                <div class="divide-y divide-stone-100 max-h-56 overflow-y-auto" id="cart-items">
                    <p class="text-stone-400 text-center text-xs py-6">Selecciona productos para iniciar el pedido.</p>
                </div>

                <div class="border-t border-stone-100 pt-4 flex justify-between items-center font-bold text-stone-900">
                    <span>Total:</span>
                    <span id="cart-total">$0.00</span>
                </div>

                <form action="admin_orders.php" method="POST" onsubmit="return prepareCheckout(this)">
                    <?php echo csrf_field(); ?>
                    <input type="hidden" name="action" value="new_order">
                    <input type="hidden" id="form-table-id" name="table_id">
                    <input type="hidden" id="form-people" name="people">
                    <input type="hidden" id="form-notes" name="notes">
                    <input type="hidden" id="form-cart-data" name="cart_data">
                    
                    <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl text-xs uppercase tracking-wider transition-colors">
                        Enviar Pedido
                    </button>
                </form>
            </div>

            <!-- Active / Preparing Accounts -->
            <div class="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 space-y-6">
                <h3 class="font-bold text-base text-stone-900">Cuentas Activas</h3>
                <div class="divide-y divide-stone-100 max-h-72 overflow-y-auto">
                    <?php if (empty($active_orders)): ?>
                        <p class="text-stone-400 text-center text-xs py-6">No hay mesas ocupadas.</p>
                    <?php else: ?>
                        <?php foreach ($active_orders as $o): ?>
                            <div class="py-4 flex justify-between items-start gap-4">
                                <div class="space-y-1">
                                    <p class="font-bold text-stone-800 text-sm">
                                        Pedido #<?php echo $o['id']; ?> &mdash; <?php echo htmlspecialchars($o['table_name']); ?>
                                    </p>
                                    <p class="text-xs text-stone-400">Total: $<?php echo number_format($o['total_price'], 2); ?></p>
                                </div>
                                <a href="admin_orders.php?pay_order_id=<?php echo $o['id']; ?>&<?php echo csrf_query(); ?>" class="bg-green-50 text-green-600 hover:bg-green-100 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-colors">
                                    Cobrar
                                </a>
                            </div>
                        <?php endforeach; ?>
                    <?php endif; ?>
                </div>
            </div>

        </div>

    </div>

</div>

<!-- Cart Controller JS -->
<script>
    let cart = [];

    function addToCart(id, name, price) {
        const index = cart.findIndex(item => item.id === id);
        if (index !== -1) {
            cart[index].quantity++;
        } else {
            cart.push({ id, name, price, quantity: 1 });
        }
        renderCart();
    }

    function removeFromCart(id) {
        cart = cart.filter(item => item.id !== id);
        renderCart();
    }

    function changeQuantity(id, change) {
        const index = cart.findIndex(item => item.id === id);
        if (index !== -1) {
            cart[index].quantity += change;
            if (cart[index].quantity <= 0) {
                removeFromCart(id);
                return;
            }
        }
        renderCart();
    }

    function renderCart() {
        const container = document.getElementById('cart-items');
        const countBadge = document.getElementById('cart-count');
        const totalSpan = document.getElementById('cart-total');

        if (cart.length === 0) {
            container.innerHTML = '<p class="text-stone-400 text-center text-xs py-6">Selecciona productos para iniciar el pedido.</p>';
            countBadge.textContent = '0';
            totalSpan.textContent = '$0.00';
            return;
        }

        let html = '';
        let total = 0.00;
        let count = 0;

        cart.forEach(item => {
            const subtotal = item.price * item.quantity;
            total += subtotal;
            count += item.quantity;
            html += `
                <div class="py-3 flex justify-between items-center text-stone-700">
                    <div>
                        <p class="font-bold text-xs">${item.name}</p>
                        <p class="text-[10px] text-stone-400">$${item.price.toFixed(2)} c/u</p>
                    </div>
                    <div class="flex items-center gap-3">
                        <div class="flex items-center border border-stone-200 rounded-lg">
                            <button onclick="changeQuantity(${item.id}, -1)" class="px-2 py-0.5 text-stone-500 hover:text-blue-600">-</button>
                            <span class="text-xs font-semibold px-2">${item.quantity}</span>
                            <button onclick="changeQuantity(${item.id}, 1)" class="px-2 py-0.5 text-stone-500 hover:text-blue-600">+</button>
                        </div>
                        <button onclick="removeFromCart(${item.id})" class="text-stone-300 hover:text-red-500 transition-colors">
                            <i class="fa-solid fa-xmark text-xs"></i>
                        </button>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
        countBadge.textContent = count;
        totalSpan.textContent = '$' + total.toFixed(2);
    }

    function prepareCheckout(form) {
        const tableSelect = document.getElementById('pos-table-id');
        const peopleInput = document.getElementById('pos-people');
        const notesInput = document.getElementById('pos-notes');

        if (!tableSelect.value) {
            alert('Por favor selecciona una mesa.');
            return false;
        }

        if (cart.length === 0) {
            alert('El carrito está vacío.');
            return false;
        }

        document.getElementById('form-table-id').value = tableSelect.value;
        document.getElementById('form-people').value = peopleInput.value;
        document.getElementById('form-notes').value = notesInput.value;
        document.getElementById('form-cart-data').value = JSON.stringify(cart);

        return true;
    }
</script>

<?php
require_once 'layout/footer.php';
?>
