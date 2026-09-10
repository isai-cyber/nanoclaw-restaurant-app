-- Database initialization for Nanoclaw
-- Run this whole file as a MySQL/MariaDB user that can create databases and users, e.g.:
--   mysql -u root -p < database.sql

CREATE DATABASE IF NOT EXISTS `nanoclaw` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- App database user matching the credentials in config.php. Change the password
-- here (and in config.php) before using this anywhere other than local development.
CREATE USER IF NOT EXISTS 'cla_app'@'localhost' IDENTIFIED BY 'cla_app_local_pw';
CREATE USER IF NOT EXISTS 'cla_app'@'127.0.0.1' IDENTIFIED BY 'cla_app_local_pw';
GRANT ALL PRIVILEGES ON `nanoclaw`.* TO 'cla_app'@'localhost';
GRANT ALL PRIVILEGES ON `nanoclaw`.* TO 'cla_app'@'127.0.0.1';
FLUSH PRIVILEGES;

USE `nanoclaw`;

-- USERS Table
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(100) NOT NULL,
  `role` VARCHAR(20) DEFAULT 'WAITER' -- ADMIN, WAITER, COOK
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- LOGIN_ATTEMPTS Table (brute-force lockout for the intranet login)
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `identifier` VARCHAR(150) NOT NULL,
  `attempts` INT NOT NULL DEFAULT 1,
  `last_attempt` DATETIME NOT NULL,
  `locked_until` DATETIME NULL,
  UNIQUE KEY `identifier_unique` (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- SECTIONS Table
CREATE TABLE IF NOT EXISTS `sections` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `is_active` TINYINT(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- CATEGORIES Table
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `section_id` INT NOT NULL,
  `is_active` TINYINT(1) DEFAULT 1,
  FOREIGN KEY (`section_id`) REFERENCES `sections`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PRODUCTS Table
CREATE TABLE IF NOT EXISTS `products` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `description` TEXT,
  `price` DECIMAL(10, 2) NOT NULL,
  `category_id` INT NOT NULL,
  `image_url` VARCHAR(255) DEFAULT '',
  `is_active` TINYINT(1) DEFAULT 1,
  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- TABLES Table
CREATE TABLE IF NOT EXISTS `restaurant_tables` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `number` INT NOT NULL UNIQUE,
  `name` VARCHAR(50) NOT NULL,
  `capacity` INT NOT NULL,
  `status` VARCHAR(20) DEFAULT 'AVAILABLE' -- AVAILABLE, OCCUPIED, RESERVED
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- BOOKINGS Table
CREATE TABLE IF NOT EXISTS `bookings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `date` DATE NOT NULL,
  `time` TIME NOT NULL,
  `people` INT NOT NULL,
  `status` VARCHAR(20) DEFAULT 'PENDING', -- PENDING, CONFIRMED, CANCELLED
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ORDERS Table
CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `table_id` INT DEFAULT NULL,
  `people` INT DEFAULT 1,
  `status` VARCHAR(20) DEFAULT 'PENDING', -- PENDING, PREPARING, DELIVERED, PAID
  `notes` TEXT,
  `total_price` DECIMAL(10, 2) DEFAULT 0.00,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`table_id`) REFERENCES `restaurant_tables`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ORDER DETAILS Table
CREATE TABLE IF NOT EXISTS `order_details` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_id` INT NOT NULL,
  `product_id` INT NOT NULL,
  `quantity` INT NOT NULL,
  `price` DECIMAL(10, 2) NOT NULL,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- SEED MOCK DATA
-- Default admin login: username "admin", password "ChangeMe123!" — change it
-- immediately after first login (Ajustes/Settings has no password-change screen
-- yet, so update the `password` column with a fresh password_hash() value).
INSERT INTO `users` (`id`, `username`, `password`, `name`, `email`, `role`) VALUES
(1, 'admin', '$2y$12$U3FczHd1MxcxHMVIVWujKeSUblM2KNcCKgZQp7zpkItjsA8V6jhD.', 'Administrador Nanoclaw', 'admin@nanoclaw.com', 'ADMIN')
ON DUPLICATE KEY UPDATE `id`=`id`;

-- Sections
INSERT INTO `sections` (`id`, `name`, `is_active`) VALUES
(1, 'Menú Principal', 1)
ON DUPLICATE KEY UPDATE `id`=`id`;

-- Categories
INSERT INTO `categories` (`id`, `name`, `section_id`, `is_active`) VALUES
(1, 'Entrantes', 1, 1),
(2, 'Principales', 1, 1),
(3, 'Postres', 1, 1)
ON DUPLICATE KEY UPDATE `id`=`id`;

-- Products
INSERT INTO `products` (`id`, `name`, `description`, `price`, `category_id`, `image_url`, `is_active`) VALUES
(1, 'Ceviche de Temporada', 'Pescado de lonja, leche de tigre cítrica, aire de cilantro.', 24.00, 1, 'https://images.unsplash.com/photo-1559339352-11d035aa65de?q=80&w=600&auto=format&fit=crop', 1),
(2, 'Tartar de Res', 'Corte a cuchillo, yema curada, alcaparras, aceite de oliva ahumado.', 22.00, 1, 'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=600&auto=format&fit=crop', 1),
(3, 'Hamburguesa Premium', 'Carne premium de res, queso cheddar fundido, pan brioche, patatas.', 18.00, 2, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?q=80&w=600&auto=format&fit=crop', 1),
(4, 'Risotto de Hongos', 'Arroz Carnaroli, setas silvestres, parmesano, aceite de trufa.', 32.00, 2, 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?q=80&w=600&auto=format&fit=crop', 1),
(5, 'Volcán de Chocolate', 'Bizcocho fluido de chocolate negro, helado de vainilla.', 12.00, 3, 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?q=80&w=600&auto=format&fit=crop', 1)
ON DUPLICATE KEY UPDATE `id`=`id`;

-- Restaurant Tables
INSERT INTO `restaurant_tables` (`id`, `number`, `name`, `capacity`, `status`) VALUES
(1, 1, 'Mesa 1', 2, 'AVAILABLE'),
(2, 2, 'Mesa 2', 4, 'OCCUPIED'),
(3, 3, 'Mesa 3', 6, 'AVAILABLE'),
(4, 4, 'Mesa 4', 2, 'AVAILABLE')
ON DUPLICATE KEY UPDATE `id`=`id`;

-- Bookings
INSERT INTO `bookings` (`id`, `name`, `email`, `phone`, `date`, `time`, `people`, `status`) VALUES
(1, 'Armando Isai', 'isai@example.com', '555-0199', '2026-08-25', '20:00:00', 4, 'CONFIRMED'),
(2, 'Santiago Quirumbay', 'santiago@example.com', '555-0245', '2026-08-26', '21:30:00', 2, 'PENDING')
ON DUPLICATE KEY UPDATE `id`=`id`;

-- Orders
INSERT INTO `orders` (`id`, `table_id`, `people`, `status`, `notes`, `total_price`) VALUES
(1, 2, 2, 'PREPARING', 'Sin cebolla', 24.00)
ON DUPLICATE KEY UPDATE `id`=`id`;

-- Order Details
INSERT INTO `order_details` (`id`, `order_id`, `product_id`, `quantity`, `price`) VALUES
(1, 1, 1, 1, 24.00)
ON DUPLICATE KEY UPDATE `id`=`id`;

-- System Settings
CREATE TABLE IF NOT EXISTS `system_settings` (
  `key` VARCHAR(50) PRIMARY KEY,
  `value` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `system_settings` (`key`, `value`) VALUES
('app_name', 'Nanoclaw'),
('logo_path', '')
ON DUPLICATE KEY UPDATE `key`=`key`;
