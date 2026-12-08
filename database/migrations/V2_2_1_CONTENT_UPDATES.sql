-- Bien Amargos V2.2.1 — actualización de contacto de Bien Yerbados
-- Es reejecutable y solo modifica el correo de la marca existente.
-- Antes de ejecutar, realizar respaldo de la tabla brands.
UPDATE brands
SET email = 'bien.yerbados@gmail.com'
WHERE id = 'enyerbados';
