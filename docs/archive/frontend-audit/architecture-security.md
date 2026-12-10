# Arquitectura y seguridad

La revisión cubrió la configuración y las rutas, los guards, la navegación y el diálogo compartidos, los formularios, los servicios en memoria y el sistema de diseño. El inventario V2.0 registró 105 archivos versionados bajo frontend. La estructura actual se describe en [arquitectura](../../architecture/frontend.md). [Inventario histórico por archivo](https://github.com/yonier-dev/TaskCardFlow/blob/d67a3037b31627f4f3c2300e439dcc39e8e5c674/frontend/docs/audit/v2.0/02-project-inventory.md)

Los mocks dependen de la identidad y del tablero activo. CardsMock limpia referencias de etiquetas y responsables mediante suscripciones liberadas con `takeUntilDestroyed`. Las lecturas derivadas de búsqueda y métricas evitan cambiar la colección del tablero. La revisión de imports no identificó ciclos en las dependencias inspeccionadas. La acumulación de responsabilidades en Kanban queda registrada en [H04](findings.md).

## Seguridad defensiva

- La búsqueda estática no encontró usos explícitos de `innerHTML`, `bypassSecurityTrust`, `localStorage` o `sessionStorage` en el frontend revisado. Los diálogos y campos inspeccionados usan bindings de Angular.
- Los guards controlan navegación y los servicios simulan autorización y aislamiento. A12 y M01 verifican roles, tableros ajenos y revocación. La lectura pública de historial pasa por `BoardsMock.historyFor`; el almacén interno comparte el proceso de navegador.
- La huella de la demostración y la identidad permanecen en memoria. V2-01 y V2-02 prueban que una respuesta de acceso tardía no restaura la sesión. El tratamiento de credenciales y la autorización real corresponden al servidor.
- El perfil comprueba metadatos MIME y tamaño antes de leer la fotografía. La validación de contenido y persistencia se trata en [integración REST](../../integration/rest-integration.md).

La ejecución documentada de `npm audit --json` devolvió 0 avisos. La consola observada durante V2.0 no mostró avisos ni errores. Estas observaciones se limitan a la versión, dependencias y rutas verificadas y no constituyen una certificación de seguridad.
