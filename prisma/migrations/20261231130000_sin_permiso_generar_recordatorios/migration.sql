-- Los recordatorios los genera el sistema solo (cada hora y al abrir Notificaciones):
-- ninguna persona realiza esa acción, así que "Generar recordatorios" deja de ser
-- un permiso. Sus asignaciones a grupos y usuarios se borran en cascada.
DELETE FROM "permiso" WHERE "codigo" = 'NOT_GENERAR';
