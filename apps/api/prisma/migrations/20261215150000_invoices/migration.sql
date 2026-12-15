-- Invoice numbers are given out in order of payment, without reuse.
CREATE SEQUENCE "invoice_no_seq" START 1;
ALTER TABLE "Order" ADD COLUMN "invoiceNo" INTEGER;
CREATE UNIQUE INDEX "Order_invoiceNo_key" ON "Order"("invoiceNo");
