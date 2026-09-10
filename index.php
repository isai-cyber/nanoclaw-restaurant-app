<?php
require_once 'config.php';

$booking_message = '';
$booking_error = '';

// Handle reservation booking submission
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'book') {
    $name = trim($_POST['name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $date = trim($_POST['date'] ?? '');
    $time = trim($_POST['time'] ?? '');
    $people = intval($_POST['people'] ?? 2);

    if ($name && $email && $phone && $date && $time) {
        try {
            $stmt = $conn->prepare("INSERT INTO bookings (name, email, phone, date, time, people, status) VALUES (?, ?, ?, ?, ?, ?, 'PENDING')");
            $stmt->execute([$name, $email, $phone, $date, $time, $people]);
            $booking_message = '¡Reserva recibida! Nos pondremos en contacto contigo para confirmarla.';
        } catch (PDOException $e) {
            $booking_error = 'Error al registrar la reserva: ' . $e->getMessage();
        }
    } else {
        $booking_error = 'Por favor completa todos los campos requeridos.';
    }
}

// Fetch categories and products for the menu
try {
    $categories_stmt = $conn->query("SELECT * FROM categories WHERE is_active = 1");
    $categories = $categories_stmt->fetchAll();

    $products_stmt = $conn->query("SELECT * FROM products WHERE is_active = 1");
    $products = $products_stmt->fetchAll();
} catch (PDOException $e) {
    $categories = [];
    $products = [];
}
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo htmlspecialchars(APP_NAME); ?> - Sabor y Elegancia</title>
    <!-- Tailwind CSS CDN -->
    <script src="https://cdn.tailwindcss.com"></script>
    <!-- FontAwesome for Icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <!-- Google Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Rubik:wght@300;400;500;600;700&family=Shadows+Into+Light&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Rubik', sans-serif;
        }
        .cursive {
            font-family: 'Shadows Into Light', cursive;
        }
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
        .bg-blue-100 {
            background-color: color-mix(in srgb, var(--primary-color) 15%, white) !important;
        }
    </style>
</head>
<body class="bg-stone-50 text-stone-800">

    <!-- Header / Navbar -->
    <header class="sticky top-0 bg-white/95 backdrop-blur-md shadow-sm z-50 transition-all">
        <div class="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
            <a href="#" class="flex items-center gap-2">
                <?php if (LOGO_PATH && file_exists(__DIR__ . '/' . LOGO_PATH)): ?>
                    <img src="<?php echo htmlspecialchars(LOGO_PATH); ?>" alt="Logo" class="max-h-10 object-contain">
                <?php else: ?>
                    <span class="text-2xl font-bold tracking-tight text-blue-600 uppercase">
                        <?php echo htmlspecialchars(APP_NAME); ?>
                    </span>
                <?php endif; ?>
            </a>
            
            <nav class="hidden md:flex space-x-8 text-sm font-medium">
                <a href="#inicio" class="hover:text-blue-600 transition-colors">Inicio</a>
                <a href="#menu" class="hover:text-blue-600 transition-colors">Carta</a>
                <a href="#reservar" class="hover:text-blue-600 transition-colors">Reservar</a>
            </nav>

            <div class="flex items-center space-x-4">
                <a href="login.php" class="text-sm font-medium hover:text-blue-600 transition-colors">
                    <i class="fa-solid fa-user-tie mr-1"></i> Intranet
                </a>
                <a href="#reservar" class="hidden sm:inline-block bg-blue-600 text-white px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider hover:bg-blue-700 transition-colors">
                    Reservar Mesa
                </a>
            </div>
        </div>
    </header>

    <!-- Hero Section -->
    <section id="inicio" class="relative h-[85vh] bg-stone-900 text-white flex items-center justify-center overflow-hidden">
        <div class="absolute inset-0 z-0 opacity-40 bg-[url('https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?q=80&w=1200&auto=format&fit=crop')] bg-cover bg-center"></div>
        
        <div class="relative z-10 text-center px-6 max-w-3xl mx-auto">
            <span class="cursive text-blue-400 text-3xl md:text-4xl mb-4 block">Experiencia Gastronómica Única</span>
            <h1 class="text-4xl md:text-6xl font-bold tracking-tight mb-6 leading-tight">
                El Arte de la Buena Mesa en <?php echo htmlspecialchars(APP_NAME); ?>
            </h1>
            <p class="text-lg text-stone-300 mb-8 max-w-xl mx-auto">
                Disfruta de ingredientes frescos locales preparados con pasión y creatividad por nuestro equipo culinario.
            </p>
            <div class="flex flex-col sm:flex-row justify-center items-center gap-4">
                <a href="#menu" class="w-full sm:w-auto bg-blue-600 text-white px-8 py-3 rounded-full text-sm font-semibold uppercase tracking-wider hover:bg-blue-700 transition-colors">
                    Ver la Carta
                </a>
                <a href="#reservar" class="w-full sm:w-auto border border-white hover:bg-white hover:text-stone-900 text-white px-8 py-3 rounded-full text-sm font-semibold uppercase tracking-wider transition-all">
                    Reservar Mesa
                </a>
            </div>
        </div>
    </section>

    <!-- Menu Section -->
    <section id="menu" class="py-20 max-w-7xl mx-auto px-6">
        <div class="text-center mb-12">
            <span class="cursive text-blue-600 text-2xl block mb-2">Selección Especial</span>
            <h2 class="text-3xl md:text-4xl font-bold tracking-tight">Nuestra Carta</h2>
            <div class="w-12 h-1 bg-blue-600 mx-auto mt-4"></div>
        </div>

        <!-- Category Tabs -->
        <div class="flex justify-center flex-wrap gap-2 mb-12">
            <button onclick="filterMenu('all')" class="category-tab px-6 py-2 rounded-full text-xs font-semibold tracking-wider uppercase border border-blue-600/20 bg-blue-600 text-white transition-all duration-200" id="tab-all">
                Todos
            </button>
            <?php foreach ($categories as $cat): ?>
                <button onclick="filterMenu('<?php echo $cat['id']; ?>')" class="category-tab px-6 py-2 rounded-full text-xs font-semibold tracking-wider uppercase border border-blue-600/20 bg-white hover:bg-blue-600/5 transition-all duration-200" id="tab-<?php echo $cat['id']; ?>">
                    <?php echo htmlspecialchars($cat['name']); ?>
                </button>
            <?php endforeach; ?>
        </div>

        <!-- Product Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8" id="menu-grid">
            <?php foreach ($products as $prod): ?>
                <div class="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow border border-stone-100 flex flex-col product-card" data-category="<?php echo $prod['category_id']; ?>">
                    <div class="h-56 overflow-hidden bg-stone-100 relative">
                        <img src="<?php echo htmlspecialchars($prod['image_url']); ?>" alt="<?php echo htmlspecialchars($prod['name']); ?>" class="w-full h-full object-cover hover:scale-105 transition-transform duration-500">
                        <span class="absolute top-4 right-4 bg-white/90 backdrop-blur-sm text-stone-900 font-bold px-3 py-1 rounded-full text-sm">
                            $<?php echo number_format($prod['price'], 2); ?>
                        </span>
                    </div>
                    <div class="p-6 flex-1 flex flex-col justify-between">
                        <div>
                            <h3 class="font-bold text-lg mb-2"><?php echo htmlspecialchars($prod['name']); ?></h3>
                            <p class="text-sm text-stone-500 line-clamp-3 mb-4"><?php echo htmlspecialchars($prod['description']); ?></p>
                        </div>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>
    </section>

    <!-- Reservation Form Section -->
    <section id="reservar" class="py-20 bg-stone-100">
        <div class="max-w-4xl mx-auto px-6">
            <div class="bg-white rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
                <!-- Info Column -->
                <div class="bg-blue-600 text-white p-12 flex flex-col justify-between">
                    <div>
                        <span class="cursive text-white/90 text-2xl block mb-2">Reserva Online</span>
                        <h3 class="text-3xl font-bold tracking-tight mb-6">Asegura tu Mesa</h3>
                        <p class="text-sm text-white/80 leading-relaxed mb-6">
                            Para reservas de más de 8 personas, te recomendamos ponerte en contacto telefónico con nuestro personal para ofrecerte el mejor servicio personalizado.
                        </p>
                    </div>
                    <div class="space-y-4 text-sm">
                        <div>
                            <i class="fa-solid fa-phone mr-3 text-blue-200"></i> +34 900 000 000
                        </div>
                        <div>
                            <i class="fa-solid fa-envelope mr-3 text-blue-200"></i> reservas@nanoclaw.com
                        </div>
                        <div>
                            <i class="fa-solid fa-location-dot mr-3 text-blue-200"></i> Calle de la Elegancia 123
                        </div>
                    </div>
                </div>

                <!-- Form Column -->
                <div class="p-12">
                    <?php if ($booking_message): ?>
                        <div class="bg-green-50 text-green-700 p-4 rounded-xl text-sm mb-6 flex items-start gap-2">
                            <i class="fa-solid fa-circle-check mt-1"></i>
                            <div><?php echo $booking_message; ?></div>
                        </div>
                    <?php endif; ?>
                    <?php if ($booking_error): ?>
                        <div class="bg-red-50 text-red-700 p-4 rounded-xl text-sm mb-6 flex items-start gap-2">
                            <i class="fa-solid fa-circle-exclamation mt-1"></i>
                            <div><?php echo $booking_error; ?></div>
                        </div>
                    <?php endif; ?>

                    <form action="index.php#reservar" method="POST" class="space-y-4">
                        <input type="hidden" name="action" value="book">
                        
                        <div>
                            <label class="block text-xs font-semibold uppercase text-stone-500 mb-2">Nombre Completo</label>
                            <input type="text" name="name" required class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                        </div>

                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-xs font-semibold uppercase text-stone-500 mb-2">Email</label>
                                <input type="email" name="email" required class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                            </div>
                            <div>
                                <label class="block text-xs font-semibold uppercase text-stone-500 mb-2">Teléfono</label>
                                <input type="tel" name="phone" required class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                            </div>
                        </div>

                        <div class="grid grid-cols-3 gap-4">
                            <div class="col-span-2">
                                <label class="block text-xs font-semibold uppercase text-stone-500 mb-2">Fecha</label>
                                <input type="date" name="date" required class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                            </div>
                            <div>
                                <label class="block text-xs font-semibold uppercase text-stone-500 mb-2">Personas</label>
                                <select name="people" class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none bg-white">
                                    <option value="1">1</option>
                                    <option value="2" selected>2</option>
                                    <option value="3">3</option>
                                    <option value="4">4</option>
                                    <option value="5">5</option>
                                    <option value="6">6</option>
                                    <option value="7">7</option>
                                    <option value="8">8</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label class="block text-xs font-semibold uppercase text-stone-500 mb-2">Hora</label>
                            <input type="time" name="time" required class="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:outline-none">
                        </div>

                        <button type="submit" class="w-full bg-blue-600 text-white font-bold py-4 rounded-xl hover:bg-blue-700 transition-colors uppercase tracking-wider text-xs">
                            Confirmar Reserva
                        </button>
                    </form>
                </div>
            </div>
        </div>
    </section>

    <!-- Footer -->
    <footer class="bg-stone-900 text-stone-400 py-12 border-t border-stone-800">
        <div class="max-w-7xl mx-auto px-6 text-center space-y-4">
            <h4 class="text-white font-bold text-xl tracking-tight uppercase"><?php echo htmlspecialchars(APP_NAME); ?></h4>
            <p class="text-xs">&copy; 2026 <?php echo htmlspecialchars(APP_NAME); ?>. Released under the GNU GPLv3 License.</p>
        </div>
    </footer>

    <!-- JS Menu Filtering -->
    <script>
        function filterMenu(categoryId) {
            // Update tab styles
            const tabs = document.querySelectorAll('.category-tab');
            tabs.forEach(tab => {
                tab.classList.remove('bg-blue-600', 'text-white');
                tab.classList.add('bg-white', 'text-stone-800');
            });

            const activeTab = document.getElementById('tab-' + categoryId);
            if (activeTab) {
                activeTab.classList.remove('bg-white', 'text-stone-800');
                activeTab.classList.add('bg-blue-600', 'text-white');
            }

            // Filter products
            const cards = document.querySelectorAll('.product-card');
            cards.forEach(card => {
                if (categoryId === 'all' || card.getAttribute('data-category') === categoryId) {
                    card.style.display = 'flex';
                } else {
                    card.style.display = 'none';
                }
            });
        }
    </script>
</body>
</html>
