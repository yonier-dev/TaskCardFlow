# Seguridad defensiva

Se inspeccionaron guards, acceso por IDs, sanitización, almacenamiento y reportes de dependencias. El escaneo estático de la fuente buscó usos explícitos de innerHTML, bypass de sanitización y almacenamiento persistente. Los datos de usuario se presentan mediante enlaces y bindings Angular. AuthMock guarda una huella de demostración y sesión en memoria. No hay garantía de autorización desde un navegador controlado por el usuario.

A12 y M01 cubren roles, acceso ajeno y revocación en los servicios. BoardsMock valida la consulta de historial. HistoryMock conserva un almacén interno que presupone llamadas desde servicios autorizados y no constituye un límite de seguridad. El backend tendrá que autorizar cada consulta y mutación. La foto usa metadatos MIME y límite de 2 MiB. Verificar contenido real y límites adicionales corresponde al servidor. El flujo de carga del navegador sigue pendiente.

npm audit --json devolvió 0 avisos. El cierre de sesión durante un acceso pendiente podía dejar una sesión activa en el mock. V2-01 y V2-02 reproducen la condición de carrera y pasan tras invalidar el intento anterior. No se ejecutaron pruebas ofensivas.
