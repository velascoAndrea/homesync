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

## Fase 3: mascotas y cuidados

| Tabla | Qué guarda |
|---|---|
| `pets` | Nombre, tipo, raza, sexo, fecha de nacimiento exacta o aproximada, esterilización, cuidados especiales, veterinario, notas, color |
| `pet_weights` | Historial de peso: valor, unidad (kg o lb), quién lo anotó y cuándo |
| `care_schedules` | Medicinas y otros cuidados: nombre, instrucciones **tal como las escribió la casa**, horas (cada una con quién se encarga), días, fechas, a quién avisar |
| `care_events` | Lo que toca cada día: hora, estado (`pending` o `done`), quién lo hizo, cuándo y una nota opcional |

- **Las instrucciones son texto libre.** Ninguna parte de la app ni de la base las interpreta, ni calcula dosis con el peso o la edad.
- **Los eventos se generan al abrir la app** con `ensure_care_events()`: crea lo que falte desde el último día generado (máximo 30 días atrás) hasta hoy, en la zona horaria de la casa. No hace falta una tarea programada que despierte el backend cada 5 minutos.
- **Confirmar una dosis** (`confirm_care_event`) es un `UPDATE … WHERE status = 'pending'`. Si dos personas confirman a la vez, la base deja pasar solo a una. La otra recibe `already_done`, con quién la dio y a qué hora: "Luis ya se la dio a las 8:05. No hace falta darla otra vez."
- **Deshacer** (`undo_care_event`) solo lo puede hacer quien confirmó, y solo durante un minuto. La app ofrece 10 segundos.
- **Terminar un tratamiento** (`end_care_schedule`) borra los recordatorios pendientes que vienen y conserva el historial.
- **Nadie puede cambiar un evento directamente.** La API de datos solo permite leerlos.
- **"Sin confirmar"** se calcula al leer: una dosis pendiente 3 horas después de su hora. Significa que nadie la registró, no necesariamente que no se dio.
- Los pesos y los tratamientos toman la casa de la mascota (un trigger), así que no pueden apuntar a otra casa.

## Cómo se prueba

- `npm run test:integration` corre contra el backend local (`aws amplifygen3 local run`) como usuarios reales: cada prueba entra con un código de Mailpit. Comprueba la privacidad entre casas, unirse, los códigos vencidos, una casa por persona, quitar, salir, editar y la concurrencia. También el criterio de aceptación de las dosis dobles: dos personas confirman la misma dosis al mismo tiempo, solo una queda registrada y la otra ve quién la dio. Los usuarios de prueba (`@pruebas.homesync.test`) se borran al terminar.
- `aws amplifygen3 local db lint --schema public,private` no reporta problemas, y RLS está activo en todas las tablas.
