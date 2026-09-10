<?php
require_once 'layout/header.php';

$message = '';
$error = '';

// Handle booking confirmation or cancellation
if (isset($_GET['status_id']) && isset($_GET['new_status'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $id = intval($_GET['status_id']);
    $new_status = $_GET['new_status'];

    if (in_array($new_status, ['PENDING', 'CONFIRMED', 'CANCELLED'])) {
        try {
            $stmt = $conn->prepare("UPDATE bookings SET status = ? WHERE id = ?");
            $stmt->execute([$new_status, $id]);
            $message = 'El estado de la reserva se ha actualizado.';
        } catch (PDOException $e) {
            error_log('admin_bookings status error: ' . $e->getMessage());
            $error = 'Error al actualizar el estado.';
        }
    }
    }
}

// Handle deleting a booking
if (isset($_GET['delete_id'])) {
    if (!csrf_valid()) {
        $error = 'Solicitud inválida. Intenta de nuevo.';
    } else {
    $id = intval($_GET['delete_id']);
    try {
        $stmt = $conn->prepare("DELETE FROM bookings WHERE id = ?");
        $stmt->execute([$id]);
        $message = 'Reserva eliminada.';
    } catch (PDOException $e) {
        error_log('admin_bookings delete error: ' . $e->getMessage());
        $error = 'Error al eliminar la reserva.';
    }
    }
}

// Fetch all bookings
try {
    $bookings_stmt = $conn->query("SELECT * FROM bookings ORDER BY date DESC, time DESC");
    $bookings = $bookings_stmt->fetchAll();
} catch (PDOException $e) {
    $bookings = [];
}
?>

<div class="space-y-8">
    
    <!-- Title -->
    <div>
        <h1 class="text-3xl font-extrabold text-stone-900 tracking-tight">Gestión de Reservas</h1>
        <p class="text-stone-500 text-sm mt-1">Supervisa y valida las solicitudes de mesas recibidas online.</p>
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

    <!-- Table List -->
    <div class="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div class="px-6 py-5 border-b border-stone-100">
            <h3 class="font-bold text-lg text-stone-900">Reservas Solicitadas</h3>
        </div>
        <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
                <thead>
                    <tr class="bg-stone-50 text-stone-400 text-xs font-semibold uppercase tracking-wider border-b border-stone-100">
                        <th class="px-6 py-4">Cliente</th>
                        <th class="px-6 py-4">Contacto</th>
                        <th class="px-6 py-4">Fecha y Hora</th>
                        <th class="px-6 py-4">Comensales</th>
                        <th class="px-6 py-4">Estado</th>
                        <th class="px-6 py-4 text-right">Acciones</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-stone-100">
                    <?php if (empty($bookings)): ?>
                        <tr>
                            <td colspan="6" class="px-6 py-8 text-center text-stone-400">No hay reservas registradas.</td>
                        </tr>
                    <?php else: ?>
                        <?php foreach ($bookings as $b): ?>
                            <tr class="hover:bg-stone-50/50 transition-colors">
                                <td class="px-6 py-4 font-bold text-stone-900"><?php echo htmlspecialchars($b['name']); ?></td>
                                <td class="px-6 py-4">
                                    <p class="text-stone-700 font-medium"><?php echo htmlspecialchars($b['phone']); ?></p>
                                    <p class="text-xs text-stone-400"><?php echo htmlspecialchars($b['email']); ?></p>
                                </td>
                                <td class="px-6 py-4">
                                    <p class="text-stone-700 font-medium"><?php echo date('d-m-Y', strtotime($b['date'])); ?></p>
                                    <p class="text-xs text-stone-400"><?php echo date('H:i', strtotime($b['time'])); ?></p>
                                </td>
                                <td class="px-6 py-4 font-bold text-stone-850"><?php echo $b['people']; ?> pax</td>
                                <td class="px-6 py-4">
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider <?php
                                        echo $b['status'] === 'CONFIRMED' ? 'bg-green-50 text-green-700' : ($b['status'] === 'PENDING' ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700');
                                    ?>">
                                        <?php echo htmlspecialchars($b['status']); ?>
                                    </span>
                                </td>
                                <td class="px-6 py-4 text-right flex items-center justify-end gap-1.5 mt-2.5">
                                    <?php if ($b['status'] === 'PENDING'): ?>
                                        <a href="admin_bookings.php?status_id=<?php echo $b['id']; ?>&new_status=CONFIRMED&<?php echo csrf_query(); ?>" class="bg-green-50 text-green-600 hover:bg-green-100 h-8 w-8 rounded-lg flex items-center justify-center" title="Confirmar Reserva">
                                            <i class="fa-solid fa-check text-sm"></i>
                                        </a>
                                        <a href="admin_bookings.php?status_id=<?php echo $b['id']; ?>&new_status=CANCELLED&<?php echo csrf_query(); ?>" class="bg-red-50 text-red-600 hover:bg-red-100 h-8 w-8 rounded-lg flex items-center justify-center" title="Cancelar Reserva">
                                            <i class="fa-solid fa-xmark text-sm"></i>
                                        </a>
                                    <?php endif; ?>
                                    <a href="admin_bookings.php?delete_id=<?php echo $b['id']; ?>&<?php echo csrf_query(); ?>" onclick="return confirm('¿Eliminar esta reserva?')" class="text-stone-400 hover:text-red-500 transition-colors p-1" title="Eliminar Registro">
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

<?php
require_once 'layout/footer.php';
?>
