# AutoCaja — Sistema Multi-Usuario en Tiempo Real para Compraventa de Vehículos

Aplicación multiplataforma con **base de datos SQLite centralizada** y sincronización en **tiempo real (Server-Sent Events)** para **Android**, **iPhone (Apple)** y **Notebook Windows**.

## Usuarios y funciones

- **2 usuarios con acceso total y trazabilidad**: **Alfredo Rau** (`AR`) y **Agustín Moggia** (`AM`). Cada operación queda identificada con quién la realizó, más historial de actividad en vivo y PIN opcional.
- **Tiempo real**: al cargar un gasto, subir fotos o registrar una venta desde un dispositivo, los demás se actualizan al instante.
- **Stock separado**: **Disponibles** / **Vendidos** / **Todos**, ficha técnica completa, documentación, **fotos de vehículos**, **categorías de gastos personalizables**, **Costo Total** y **Ganancia Neta**.
- **Cajas separadas**: `Efectivo`, `MP Agustín`, `MP Alfredo`, `Aporte Alfredo`, `Aporte Agustín`, más nuevas cajas, pagos divididos y transferencias.

---

## Cómo instalar en cada dispositivo

### 1. Servidor centralizado (base de datos compartida)
Subí `/home/antigravity/autocaja` a Render (`render.yaml` incluido), Railway o un VPS con `Dockerfile` y disco persistente en `/app/data` (o `/var/data/autocaja`). Eso te dará una URL HTTPS única, por ejemplo `https://tu-autocaja.onrender.com`.

Una vez publicado, abrí `https://tu-autocaja.onrender.com/descargar` desde cualquier celular o notebook.

### 2. Android (`.apk` instalable)
- Ya está compilado y firmado el instalador en [`public/downloads/AutoCaja.apk`](public/downloads/AutoCaja.apk) (y disponible en `/downloads/AutoCaja.apk`).
- Al abrir la app por primera vez en el celular Android, ingresá la URL de tu servidor (`https://tu-autocaja.onrender.com`).
- Para recompilarlo manualmente en cualquier Linux/Mac/CI con Android SDK 35: `node android-app/build-apk.js`.

### 3. iPhone / Apple (sin Mac ni App Store)
- Abrí la URL del servidor en **Safari** → botón **Compartir** → **Agregar a inicio**.
- Se instala con su ícono en la pantalla principal, en pantalla completa y conectado en tiempo real.

### 4. Notebook Windows (`.exe` / acceso directo)
- **Opción rápida (1 clic):** descargá [`desktop-windows/Instalar-AutoCaja-Windows.bat`](desktop-windows/Instalar-AutoCaja-Windows.bat) (o desde `/downloads/Instalar-AutoCaja-Windows.bat`), ejecutalo y pegá la URL del servidor para crear la app de escritorio en tu Escritorio.
- **Instalador `.exe` nativo (`AutoCaja Setup.exe`):** en `desktop-windows/` ejecutá `npm install && npm run dist:win` en una PC con Windows, **o** subí el proyecto a GitHub y ejecutá el workflow incluido [`.github/workflows/build-installers.yml`](.github/workflows/build-installers.yml), que genera automáticamente el `.exe` de Windows y el `.apk` de Android para descargar desde GitHub Actions.
