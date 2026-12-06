# TaskCardFlow Frontend

Base de Angular para KAN-21 (FE-01). Usa TypeScript, componentes standalone, Angular Router y CSS.

## Requisitos

- Node.js 26 LTS. Entorno verificado con Node.js 26.14.0 y npm 11.21.3.

## Instalación y ejecución

Desde la raíz de TaskCardFlow:

```powershell
cd frontend
npm.cmd ci
npm.cmd start
```

Abre [http://localhost:4200](http://localhost:4200). En macOS y Linux, usa `npm` en lugar de `npm.cmd`.

Para compilar en modo producción:

```powershell
npm.cmd run build
```

La salida se genera en `dist/taskcardflow/browser/`.

## Estructura

| Carpeta en `src/app/` | Propósito |
| --- | --- |
| `core/` | Servicios y configuración global de la aplicación |
| `shared/` | Componentes y utilidades reutilizables |
| `features/home/` | Componente standalone de inicio |
| `models/` | Tipos e interfaces compartidos |
| `mocks/` | Datos simulados |

La ruta inicial `/` muestra el componente de inicio. Las rutas sin coincidencia redirigen a `/`. `app.config.ts` registra `provideHttpClient()` para la futura integración con NestJS.
