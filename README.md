# Nanoclaw — Restaurant Management Platform

Nanoclaw is a self-hosted restaurant management system built with plain PHP and MySQL: a public-facing site for browsing the menu and booking a table, plus a full back-office ("intranet") for running the floor — POS, table map, kitchen display, inventory, bookings, suppliers, expenses, and whitelabel branding.

No framework, no build step, no Node dependency. Clone it, point it at a MySQL database, and it runs.

## Screenshots

| Public site | Admin login |
|---|---|
| ![Public homepage](docs/screenshots/homepage.png) | ![Admin login](docs/screenshots/login.png) |

| Dashboard | Orders / POS |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Orders / POS](docs/screenshots/orders-pos.png) |

| Table map | Kitchen display (KDS) |
|---|---|
| ![Tables](docs/screenshots/tables.png) | ![Kitchen display](docs/screenshots/kds.png) |

| Whitelabel settings |
|---|
| ![Settings](docs/screenshots/settings.png) |

## Features

**Public site**
- Menu by category, pulled live from the database
- Table booking form
- Whitelabel branding (app name, logo, theme colors) applied across every page

**Back office (role-restricted)**
- Dashboard with sales, active orders, table occupancy, bookings, low-stock alerts
- POS / order entry with a live cart, tied to a table
- Table map with status (available / occupied / reserved)
- Kitchen Display System (KDS) that auto-refreshes and marks orders ready
- Bookings management (confirm / cancel)
- Menu & category management
- Inventory with stock adjustment and low-stock flags
- Clients and suppliers directory
- Expense tracking (bills)
- Whitelabel settings: app name, brand colors, logo upload

**Security**
- Role-based access control — `ADMIN`, `WAITER`, `COOK` each only see and can open the pages relevant to their job, enforced server-side (not just hidden in the UI)
- CSRF tokens on every state-changing form and action link
- Brute-force lockout on the login form (5 failed attempts locks the IP for 15 minutes)
- Hardened session cookies (`HttpOnly`, `SameSite=Lax`, secure over HTTPS), session ID regeneration on login, and an automatic idle timeout
- Server-side price verification on every order (the client can never dictate what a line item costs)
- Generic error messages to the browser; real exception details go to the server log instead

## Tech stack

- PHP 8+ (procedural, PDO for MySQL, no framework)
- MySQL 5.7+ / MariaDB 10.1+
- Tailwind CSS via CDN + Font Awesome (no build step)
- Chart.js (CDN) for the dashboard chart

## Requirements

- PHP 8.0 or newer with the `pdo_mysql` extension
- MySQL or MariaDB, running locally or reachable over the network
- A `mysql` client to run the schema import

## Quick start (copy, paste, run)

```bash
git clone https://github.com/isai-cyber/nanoclaw-restaurant-app.git
cd nanoclaw-restaurant-app
```

Import the schema. This single file creates the `nanoclaw` database, a dedicated `cla_app` MySQL user matching `config.php`, all tables, and demo seed data (menu items, tables, a sample booking and order):

```bash
mysql -u root -p < database.sql
```

Start the app with PHP's built-in server — no web server configuration needed:

```bash
php -S localhost:8000
```

Open **http://localhost:8000** for the public site, or **http://localhost:8000/login.php** for the admin intranet.

### Default admin login

```
Username: admin
Password: ChangeMe123!
```

**Change this password immediately after your first login.** There is currently no in-app "change password" screen, so update it directly in MySQL:

```bash
php -r "echo password_hash('YourNewPassword', PASSWORD_BCRYPT), PHP_EOL;"
```

```sql
UPDATE users SET password = '<paste the hash above>' WHERE username = 'admin';
```

### Using your own MySQL credentials

`database.sql` provisions a `cla_app` MySQL user with the password already hardcoded in [`config.php`](config.php). That's convenient for local development but **you should change it** for anything beyond your own machine: edit the `CREATE USER` / password in `database.sql` (or run `ALTER USER` yourself) and update the matching `$db_user` / `$db_pass` values in `config.php`.

## User roles

| Role | Can access |
|---|---|
| `ADMIN` | Everything |
| `WAITER` | Dashboard, Orders/POS, Tables, Bookings, Clients |
| `COOK` | Dashboard, Inventory, Kitchen Display (KDS) |

Create additional users directly in the `users` table (there's no self-service signup by design — this is staff-only software):

```sql
INSERT INTO users (username, password, name, email, role)
VALUES ('waiter1', '<bcrypt hash>', 'Staff Name', 'staff@example.com', 'WAITER');
```

## Project structure

```
index.php              Public site (menu + booking)
login.php / logout.php Admin authentication
admin_*.php             One file per back-office module (orders, tables, menu, ...)
layout/                 Shared header/footer + sidebar navigation for the admin area
config.php              DB connection, session hardening, CSRF/RBAC/session helpers
database.sql            Full schema + seed data + DB user provisioning
```

## License

Licensed under the [GNU General Public License v3.0](LICENSE). You're free to use, study, modify, and redistribute this software, provided derivative works stay under the same license.
