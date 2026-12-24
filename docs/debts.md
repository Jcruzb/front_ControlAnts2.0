# Deudas
Financiaciones (`/financing`) incorpora un panel de deudas encima del flujo existente de compras financiadas. Las tarjetas distinguen saldo confirmado/estimado/desconocido, muestran entidad, cuota, TIN/TAE, vencimiento, cuotas de presupuesto, historial y una simulación no vinculante. En Gastos fijos, el detalle de una cuota vinculada enlaza a su deuda.

El panel no inventa saldos ni crea gastos. Los pagos anotados reducen capital en la deuda, y los gastos de caja se mantienen por separado en Presupuesto. El formulario puede vincular varias cuotas existentes, sin duplicarlas. Los reintentos de POST usan la misma clave si se perdió la respuesta.

Desplegar primero el backend con la migración `core.0025_debt_ledger`. Después compilar/actualizar el frontend. No se incluyen datos financieros reales ni semillas de producción.
