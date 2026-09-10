<?php
require_once __DIR__ . '/../config.php';

if (!isset($_SESSION['user_id'])) {
    header('Location: login.php');
    exit;
}

enforce_session_timeout();

$current_page = basename($_SERVER['PHP_SELF']);

// Role-based access control: pages not listed default to ADMIN-only.
$page_roles = [
    'admin_dashboard.php'  => ['ADMIN', 'WAITER', 'COOK'], // universal landing page after login
    'admin_orders.php'     => ['ADMIN', 'WAITER'],
    'admin_tables.php'     => ['ADMIN', 'WAITER'],
    'admin_bookings.php'   => ['ADMIN', 'WAITER'],
    'admin_clients.php'    => ['ADMIN', 'WAITER'],
    'admin_inventory.php'  => ['ADMIN', 'COOK'],
    'admin_menu.php'       => ['ADMIN'],
    'admin_suppliers.php'  => ['ADMIN'],
    'admin_bills.php'      => ['ADMIN'],
    'admin_settings.php'   => ['ADMIN'],
];
require_role($conn, $page_roles[$current_page] ?? ['ADMIN']);
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo htmlspecialchars(APP_NAME); ?> - Admin</title>
    <!-- Tailwind CSS CDN -->
    <script src="https://cdn.tailwindcss.com"></script>
    <!-- FontAwesome for Icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <!-- Google Fonts -->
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
        .bg-blue-50 {
            background-color: color-mix(in srgb, var(--primary-color) 8%, white) !important;
        }
        .text-blue-700 {
            color: var(--primary-hover) !important;
        }
        .text-blue-800 {
            color: var(--primary-hover) !important;
        }
        .bg-blue-100 {
            background-color: color-mix(in srgb, var(--primary-color) 15%, white) !important;
        }
    </style>
</head>
<body class="bg-stone-50 font-sans flex min-h-screen text-stone-700" style="font-family: 'Rubik', sans-serif;">

    <!-- Sidebar -->
    <aside class="w-64 bg-white border-r border-stone-200 flex flex-col justify-between hidden md:flex">
        <div>
            <!-- Sidebar Header / Branding -->
            <div class="px-6 py-6 border-b border-stone-100 flex flex-col items-center justify-center min-h-[90px]">
                <a href="../index.php" class="flex flex-col items-center gap-2">
                    <?php if (LOGO_PATH && file_exists(__DIR__ . '/../' . LOGO_PATH)): ?>
                        <img src="../<?php echo htmlspecialchars(LOGO_PATH); ?>" alt="Logo" class="max-h-10 object-contain">
                    <?php else: ?>
                        <span class="text-2xl font-bold tracking-tight text-blue-600 uppercase">
                            <?php echo htmlspecialchars(APP_NAME); ?>
                        </span>
                    <?php endif; ?>
                </a>
                <p class="text-[10px] text-stone-400 font-medium uppercase tracking-widest mt-1">Administración</p>
            </div>

            <!-- Navigation Links (only pages the current role is allowed to open) -->
            <?php
            $nav_role = $_SESSION['user_role'] ?? '';
            $nav_items = [
                ['admin_dashboard.php', 'fa-chart-pie', 'Dashboard', ['ADMIN', 'WAITER', 'COOK']],
                ['admin_orders.php', 'fa-cash-register', 'Pedidos / POS', ['ADMIN', 'WAITER']],
                ['admin_tables.php', 'fa-chair', 'Mesas', ['ADMIN', 'WAITER']],
                ['admin_menu.php', 'fa-utensils', 'Carta / Menú', ['ADMIN']],
                ['admin_bookings.php', 'fa-calendar-check', 'Reservas', ['ADMIN', 'WAITER']],
                ['admin_inventory.php', 'fa-boxes-stacked', 'Inventario', ['ADMIN', 'COOK']],
                ['admin_clients.php', 'fa-users', 'Clientes', ['ADMIN', 'WAITER']],
                ['admin_suppliers.php', 'fa-truck-field', 'Proveedores', ['ADMIN']],
                ['admin_bills.php', 'fa-file-invoice-dollar', 'Gastos', ['ADMIN']],
                ['admin_kds.php', 'fa-kitchen-set', 'Cocina', ['ADMIN', 'COOK']],
                ['admin_settings.php', 'fa-sliders', 'Ajustes / Logo', ['ADMIN']],
            ];
            ?>
            <nav class="p-4 space-y-1">
                <?php foreach ($nav_items as [$href, $icon, $label, $roles]): ?>
                    <?php if (in_array($nav_role, $roles, true)): ?>
                        <a href="<?php echo $href; ?>" class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors <?php echo $current_page === $href ? 'bg-blue-600 text-white shadow-sm' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'; ?>">
                            <i class="fa-solid <?php echo $icon; ?> w-5"></i> <?php echo $label; ?>
                        </a>
                    <?php endif; ?>
                <?php endforeach; ?>
            </nav>
        </div>

        <!-- Sidebar Footer / User box -->
        <div class="p-4 border-t border-stone-100 flex items-center justify-between">
            <div class="flex items-center gap-3">
                <div class="h-9 w-9 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center font-bold text-sm">
                    <?php echo strtoupper(substr($_SESSION['user_name'], 0, 2)); ?>
                </div>
                <div class="truncate w-32">
                    <p class="text-xs font-semibold text-stone-800 leading-tight"><?php echo htmlspecialchars($_SESSION['user_name']); ?></p>
                    <p class="text-[10px] text-stone-400 uppercase tracking-wider"><?php echo htmlspecialchars($_SESSION['user_role']); ?></p>
                </div>
            </div>
            <a href="logout.php" class="text-stone-400 hover:text-red-500 transition-colors" title="Cerrar Sesión">
                <i class="fa-solid fa-arrow-right-from-bracket"></i>
            </a>
        </div>
    </aside>

    <!-- Main Content Area Wrapper -->
    <div class="flex-1 flex flex-col min-w-0">
        
        <!-- Header bar (mobile view toggle / responsive header) -->
        <header class="bg-white border-b border-stone-200 py-4 px-6 flex items-center justify-between md:justify-end">
            <a href="../index.php" class="text-xl font-bold tracking-tight text-blue-600 md:hidden flex items-center gap-2">
                <?php if (LOGO_PATH && file_exists(__DIR__ . '/../' . LOGO_PATH)): ?>
                    <img src="../<?php echo htmlspecialchars(LOGO_PATH); ?>" alt="Logo" class="max-h-8 object-contain">
                <?php else: ?>
                    <?php echo htmlspecialchars(APP_NAME); ?>
                <?php endif; ?>
            </a>
            
            <div class="flex items-center gap-4">
                <div class="text-right hidden sm:block">
                    <p class="text-xs font-semibold text-stone-800"><?php echo htmlspecialchars($_SESSION['user_name']); ?></p>
                    <p class="text-[10px] text-stone-400 uppercase tracking-widest"><?php echo htmlspecialchars($_SESSION['user_role']); ?></p>
                </div>
                <a href="logout.php" class="text-stone-400 hover:text-red-500 transition-colors md:hidden" title="Cerrar Sesión">
                    <i class="fa-solid fa-arrow-right-from-bracket"></i>
                </a>
            </div>
        </header>

        <!-- Dynamic Page Content -->
        <main class="flex-1 p-6 md:p-8 overflow-y-auto">
