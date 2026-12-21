# Datos y seguridad

HomeSync guarda sus datos en el PostgreSQL de Amplify Gen 3. Cada tabla se crea en una migración de `migrations/`, junto con sus permisos y sus reglas de acceso por fila (RLS). La regla principal es que **los datos de una casa solo los ven sus integrantes activos**. Esa regla vive en la base de datos, no en la app.

## Fase 2: casas, integrantes e invitaciones

| Tabla | Qué guarda |
|---|---|
| `households` | Nombre de la casa, zona horaria (`America/Guatemala`), quién la creó |
| `members` | Persona (`user_id`), nombre en la casa, color, papel (`creator` o `member`), cuándo entró y cuándo salió (`left_at`) |
| `invites` | Código de 6 caracteres, casa, vencimiento (7 días), revocación |

### Quién ve qué

- **Una casa y sus integrantes** solo los ven sus integrantes activos. Alguien de otra casa, o sin sesión, recibe una lista vacía o un error de permisos.
- Para que los integrantes se vean entre sí sin que la regla se consulte a sí misma, las políticas usan `private.my_household_ids()`. Es una función con privilegios en un esquema que la API de datos no expone. Es el patrón que recomienda la skill de Amplify.
- **Cada quien cambia solo su propio nombre.** Ninguna persona puede cambiar su papel ni el de otra: el permiso de escritura se da solo para la columna `display_name`.
- **Cualquier integrante puede cambiarle el nombre a la casa.**
- Nadie puede insertar casas, integrantes ni invitaciones directamente. Eso pasa solo por las funciones de abajo.

### Funciones (lógica que se resuelve en el servidor)

| Función | Qué hace | Errores |
|---|---|---|
| `create_household(nombre, tu_nombre)` | Crea la casa con quien la llama como creadora | `HS_ALREADY_IN_HOUSEHOLD`, `HS_INVALID_*` |
| `create_invite()` | Devuelve la invitación de la casa. Reutiliza la actual mientras le quede más de un día; si no, crea una de 7 días | `HS_NO_HOUSEHOLD` |
| `invite_preview(código)` | Para la pantalla "Te invitaron": `ok`, `not_found`, `expired`, `already_member` u `other_household`. Muestra la casa y las iniciales solo con un código válido | — |
| `join_household(código, tu_nombre)` | Se une con el código y recibe un color que nadie más tiene | `HS_INVITE_NOT_FOUND`, `HS_INVITE_EXPIRED`, `HS_ALREADY_IN_HOUSEHOLD` |
| `leave_household()` | Sale de la casa. Si es la última persona, la casa se borra. Si sale quien la creó, el papel pasa a quien lleva más tiempo | `HS_NO_HOUSEHOLD` |
| `remove_member(id)` | Quien creó la casa quita a alguien | `HS_NOT_CREATOR`, `HS_CANNOT_REMOVE_SELF` |

La app traduce cada `HS_*` a un mensaje en español en `src/domain/dataErrors.ts`.

### Decisiones

- **Nadie se borra al salir.** Al salir o ser quitada, la fila de la persona se marca con `left_at`. Pierde el acceso, pero su nombre se queda en el historial ("Luis dio la dosis de las 8:05"). Así se cumple "lo que agregó se queda".
- **Una persona, una casa (v1):** lo garantiza un índice único sobre los integrantes activos, también cuando dos pedidos llegan al mismo tiempo.
- **Códigos sin caracteres que se confunden:** el alfabeto no incluye 0, O, 1, I ni L. Los códigos se generan en la base sin sesgo estadístico.

## Cómo se prueba

- `npm run test:integration` corre contra el backend local (`aws amplifygen3 local run`) como usuarios reales: cada prueba entra con un código de Mailpit. Comprueba la privacidad entre casas, unirse, los códigos vencidos, una casa por persona, quitar, salir, editar y la concurrencia. Los usuarios de prueba (`@pruebas.homesync.test`) se borran al terminar.
- `aws amplifygen3 local db lint --schema public,private` no reporta problemas, y RLS está activo en todas las tablas.
