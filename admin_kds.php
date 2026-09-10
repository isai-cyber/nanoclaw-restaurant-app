<?php
require_once __DIR__ . '/config.php';

if (!isset($_SESSION['user_id'])) {
    header('Location: login.php');
    exit;
}

enforce_session_timeout();
require_role($conn, ['ADMIN', 'COOK']);

$message = '';
$error = '';

// Handle cooking completion
if (isset($_GET['complete_id'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
        $order_id = intval($_GET['complete_id']);
        try {
            $stmt = $conn->prepare("UPDATE orders SET status = 'DELIVERED' WHERE id = ?");
            $stmt->execute([$order_id]);
            $message = 'Pedido completado y enviado a sala.';
        } catch (PDOException $e) {
            error_log('KDS error: ' . $e->getMessage());
            $error = 'Error al completar el pedido.';
        }
    }
}

// Fetch active orders (Pending or Preparing) with their detailed items
try {
    $active_orders_stmt = $conn->query("
        SELECT o.*, t.name as table_name 
        FROM orders o 
        LEFT JOIN restaurant_tables t ON o.table_id = t.id 
        WHERE o.status IN ('PENDING', 'PREPARING') 
        ORDER BY o.created_at ASC
    ");
    $orders = $active_orders_stmt->fetchAll();

    // Map details to orders
    $orders_with_details = [];
    foreach ($orders as $o) {
        $details_stmt = $conn->prepare("
            SELECT od.*, p.name as product_name 
            FROM order_details od 
            LEFT JOIN products p ON od.product_id = p.id 
            WHERE od.order_id = ?
        ");
        $details_stmt->execute([$o['id']]);
        $o['details'] = $details_stmt->fetchAll();
        $orders_with_details[] = $o;
    }
} catch (PDOException $e) {
    $orders_with_details = [];
}
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="refresh" content="10"> <!-- Auto-refresh every 10 seconds -->
    <title><?php echo htmlspecialchars(APP_NAME); ?> - Monitor de Cocina</title>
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
        .bg-blue-500 {
            background-color: var(--primary-color) !important;
        }
        .hover\:bg-blue-600:hover {
            background-color: var(--primary-hover) !important;
        }
        .text-blue-500 {
            color: var(--primary-color) !important;
        }
        .text-blue-400 {
            color: var(--primary-color) !important;
        }
        .border-blue-500\/20 {
            border-color: color-mix(in srgb, var(--primary-color) 20%, transparent) !important;
        }
        .bg-blue-500\/10 {
            background-color: color-mix(in srgb, var(--primary-color) 10%, transparent) !important;
        }
        .text-amber-500 {
            color: var(--primary-color) !important;
        }
        .text-amber-300\/95 {
            color: color-mix(in srgb, var(--primary-color) 80%, white) !important;
        }
    </style>
</head>
<body class="bg-stone-900 text-stone-100 font-sans p-6" style="font-family: 'Rubik', sans-serif;">

    <!-- Top Navigation Header -->
    <header class="flex justify-between items-center border-b border-stone-800 pb-6 mb-8">
        <div>
            <h1 class="text-2xl font-bold tracking-tight text-blue-500">MONITOR DE COCINA (KDS)</h1>
            <p class="text-xs text-stone-400 mt-1">El monitor se actualiza automáticamente cada 10 segundos.</p>
        </div>
        <div class="flex items-center gap-4">
            <span class="text-xs bg-stone-800 text-stone-300 px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                <i class="fa-solid fa-circle text-green-500 mr-1.5 animate-pulse"></i>En Línea
            </span>
            <a href="admin_dashboard.php" class="bg-stone-850 hover:bg-stone-800 border border-stone-800 text-stone-300 font-bold px-4 py-2 rounded-xl text-xs uppercase tracking-wider transition-all">
                Volver a Dashboard
            </a>
        </div>
    </header>

    <!-- Alerts -->
    <?php if ($message): ?>
        <div class="bg-green-900/40 text-green-300 p-4 rounded-xl text-sm border border-green-800/40 mb-6"><?php echo $message; ?></div>
    <?php endif; ?>

    <!-- Orders Grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        <?php if (empty($orders_with_details)): ?>
            <div class="col-span-full text-center text-stone-500 text-lg py-20">
                <i class="fa-solid fa-utensils text-5xl mb-4 block"></i>
                Sin comandas activas en cocina.
            </div>
        <?php else: ?>
            <?php foreach ($orders_with_details as $o): ?>
                <div class="bg-stone-850 rounded-2xl border border-stone-800 overflow-hidden flex flex-col justify-between shadow-lg">
                    <!-- Ticket Header -->
                    <div class="p-5 border-b border-stone-800 bg-stone-800/40 flex justify-between items-center">
                        <div>
                            <h3 class="font-bold text-lg text-white">#<?php echo $o['id']; ?> &mdash; <?php echo htmlspecialchars($o['table_name'] ?? 'Para llevar'); ?></h3>
                            <p class="text-[10px] text-stone-400 mt-1"><?php echo date('h:i:s A', strtotime($o['created_at'])); ?></p>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            Pendiente
                        </span>
                    </div>

                    <!-- Ticket Details -->
                    <div class="p-5 flex-1 space-y-4">
                        <ul class="divide-y divide-stone-800 text-sm">
                            <?php foreach ($o['details'] as $d): ?>
                                <li class="py-2.5 flex justify-between items-start gap-4">
                                    <span class="font-bold text-blue-500 text-base"><?php echo $d['quantity']; ?>x</span>
                                    <span class="flex-1 font-semibold text-stone-200"><?php echo htmlspecialchars($d['product_name']); ?></span>
                                </li>
                            <?php endforeach; ?>
                        </ul>

                        <?php if ($o['notes']): ?>
                            <div class="bg-stone-800/60 p-3 rounded-lg border border-stone-800 text-xs text-blue-300/95 leading-relaxed">
                                <span class="font-bold block uppercase text-[9px] tracking-wider text-stone-500 mb-1">Notas del Pedido:</span>
                                "<?php echo htmlspecialchars($o['notes']); ?>"
                            </div>
                        <?php endif; ?>
                    </div>

                    <!-- Ticket Action -->
                    <div class="p-5 border-t border-stone-800">
                        <a href="admin_kds.php?complete_id=<?php echo $o['id']; ?>&<?php echo csrf_query(); ?>" class="w-full text-center block bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 rounded-xl text-xs uppercase tracking-wider transition-colors">
                            Listo para Entregar
                        </a>
                    </div>
                </div>
            <?php endforeach; ?>
        <?php endif; ?>
    </div>

</body>
</html>
