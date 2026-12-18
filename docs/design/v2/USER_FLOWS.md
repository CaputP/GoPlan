# Flujos de usuario · Bloque A
- Bienvenida → selector Google nativo (en HTML: diálogo ficticio) → éxito → GET /v1/me → perfil incompleto: A02 → A03 → PATCH → MeDto completo: A04. Si ya completo, A04 o destino autorizado según permisos. Si sesión no válida, retorno a bienvenida.
- Cancelación Google → bienvenida sin sesión; red/servicio/error → aviso y acción de reintentar respetando Retry-After, nunca repetir intercambio ambiguo con mismo desafío. Mantener protocolo ADR-0011/0012.
- Falta foto → perfil incompleto, no enviar referencia arbitraria. Universidad inválida → selección de catálogo. Error de guardado → preservar datos y reintentar explícitamente.
- Perfil completo → mostrar dos verificaciones distintas → pasos informativos/solicitud futura → pendiente; rechazo → motivo y nueva solicitud. Aprobación no es una acción del usuario y no se simula como permiso real. API decide socialEligible.
- Cerrar sesión → limpiar/revocar conforme contrato; demo solo reinicia estado en memoria. No navegador real, ni almacenamiento, ni llamadas a APIs.
