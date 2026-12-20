# Costos de HomeSync

HomeSync corre en el **plan Basic de AWS Amplify (Gen 3)**, que cuesta US$0 al mes y nunca cobra: si se pasa de lo incluido, el backend se pausa en lugar de facturar.

## Lo que incluye el plan Basic

| Recurso | Incluido por mes |
|---|---|
| Hosting | 5 vCPU-horas de cómputo y 400 GB-horas de memoria |
| Backend (base de datos, autenticación y API de datos) | 100 BCU-horas por backend, 2 backends como máximo |
| Base de datos | 1 GB por rama, 2 GB-mes por cuenta |
| Transferencia | 100 GB y 1 millón de solicitudes |
| Correos de inicio de sesión | 100 al día con el remitente compartido |

Fuente: [precios de Amplify](https://aws.amazon.com/amplify/pricing/) y [capacidad del backend](https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md).

## Cómo cuidamos el plan

- **El backend duerme** tras 5 minutos sin tráfico y despierta en segundos con la siguiente solicitud. Por eso no hay una tarea que corra cada 5 minutos: los eventos del día se crean al abrir Hoy y cada recordatorio se programa a su hora exacta.
- **Pausa por inactividad:** en el plan Basic, un backend que no se usa en 7 días se pausa y una visita no lo despierta. Durante el juzgamiento (del 18 de enero al 22 de febrero de 2027) una tarea visita la app cada 3 días. Si aun así se pausa: `aws amplifygen3 backend resume --app homesync`.
- **Actualización casi en vivo:** las pantallas consultan cada 3 segundos solo mientras están visibles.

## Lo que se cobra aparte

El plan de Amplify no cubre otros servicios de AWS:

| Servicio | Para qué | Costo esperado en la demo |
|---|---|---|
| Amazon Bedrock | Recetas, resumen semanal y "Anotar con el asistente" | Centavos: máximo 3 ideas de recetas y 20 notas por casa al día |
| AWS Lambda | Llamar a Bedrock, avisos y recordatorios | Dentro de la capa gratuita de Lambda |
| Amazon EventBridge Scheduler | Recordatorios a la hora exacta | Dentro de su capa gratuita |

El costo real de Bedrock se completa en este archivo en la Fase 6, cuando esté medido.

## Alarma de AWS Budgets (US$5 al mes)

Configúrala apenas tengas la cuenta, antes de usar Bedrock.

### Desde la consola

1. Abre **Billing and Cost Management → Budgets → Create budget**.
2. Elige **Use a template** y luego **Monthly cost budget**.
3. Nombre: `homesync-mensual`. Monto: `5.00` USD.
4. En los correos, escribe el tuyo. La plantilla avisa al 85 % del gasto real, al 100 % del gasto real y al 100 % del pronóstico.
5. Toca **Create budget**.

### Desde la terminal

Cambia `TU_CORREO` por tu correo y corre esto con el perfil de la cuenta del hackathon:

```bash
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text --profile homesync)

aws budgets create-budget --profile homesync --account-id "$ACCOUNT_ID" \
  --budget '{"BudgetName":"homesync-mensual","BudgetLimit":{"Amount":"5","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST"}' \
  --notifications-with-subscribers '[
    {"Notification":{"NotificationType":"ACTUAL","ComparisonOperator":"GREATER_THAN","Threshold":80,"ThresholdType":"PERCENTAGE"},
     "Subscribers":[{"SubscriptionType":"EMAIL","Address":"TU_CORREO"}]},
    {"Notification":{"NotificationType":"FORECASTED","ComparisonOperator":"GREATER_THAN","Threshold":100,"ThresholdType":"PERCENTAGE"},
     "Subscribers":[{"SubscriptionType":"EMAIL","Address":"TU_CORREO"}]}
  ]'
```

Comprueba que quedó creada:

```bash
aws budgets describe-budgets --profile homesync --account-id "$ACCOUNT_ID" --query 'Budgets[].BudgetName'
```

Una alarma avisa, pero no detiene el gasto. El límite diario de IA en el código es lo que mantiene acotado el costo de Bedrock.
