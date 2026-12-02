-- Una transferencia se puede registrar sin verificar (la clienta transfiere
-- más tarde): queda pendiente y se marca como recibida cuando llega.
-- Se reemplaza la restricción que la exigía verificada por una que solo
-- impide marcar como "verificado" un cobro en efectivo.
ALTER TABLE "cobro" DROP CONSTRAINT "cobro_transferencia_verificada";

ALTER TABLE "cobro"
  ADD CONSTRAINT "cobro_verificada_solo_transferencia" CHECK ("medio_pago" = 'TRANSFERENCIA' OR "transferencia_verificada" = false);
