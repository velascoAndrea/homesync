# Evidencia: skill de Amplify del AWS Agent Toolkit

Las bases del hackathon piden "Proof that the Amplify skill was installed in the AWS Agent Toolkit, and used to build your app". Este archivo registra cómo se instaló la skill `aws-amplify` y en qué pasos de la construcción se usó.

## Entorno

| | |
|---|---|
| Sistema | Ubuntu 24.04.5 LTS |
| Agente | Claude Code 2.1.339 (extensión de VS Code) |
| Node.js | 24.24.0 (instalado con nvm; Gen 3 pide Node 24) |
| Docker | 29.10.1 (para el backend local de Amplify) |
| AWS CLI | 2.26.1 al empezar; actualizada a 2.44.5 (el Agent Toolkit pide 2.35.0 o más nueva) |

## Registro

En orden. Las horas, cuando aparecen, son de Guatemala (CST, UTC-6) y salen de la salida de los comandos.

### 2026-12-20

1. Revisión de las bases del hackathon y de la documentación de Amplify. Decisión: construir con **Amplify Gen 3** (el "new AWS Amplify" que piden las bases). La skill `aws-amplify` recomienda Gen 3 para apps web nuevas.
2. La AWS CLI instalada (2.26.1) no tiene `aws agent-toolkit` ni `aws amplifygen3`. Comando para actualizarla:

  ```bash
  cd /tmp && curl -sS "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o awscliv2.zip \
    && unzip -qo awscliv2.zip && sudo ./aws/install --update && aws --version
  ```

3. Node 24.24.0 instalado con nvm (`nvm install 24`) y `.nvmrc` en el repositorio.
4. Proyecto Vue 3 + Vite + TypeScript creado con `npm create vue@latest` y cliente de Gen 3 `@aws-amplifygen3/backend-client-js@1.0.0` instalado.

5. **14:11** — AWS CLI actualizada a 2.44.5. Ya trae `aws agent-toolkit` y `aws amplifygen3`.
6. **14:11:57** — Instalación de la skill: `aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code` → `Installed aws-amplify (v3) to Claude Code — ~/.claude/skills.` Salida completa: [evidence/2026-12-20-add-skill.txt](evidence/2026-12-20-add-skill.txt).
7. Comprobación: `aws agent-toolkit list-installed-skills` muestra `aws-amplify` para Claude Code en `~/.claude/skills/aws-amplify/SKILL.md`, con 109 archivos de referencia. Salida: [evidence/2026-12-20-list-installed-skills.txt](evidence/2026-12-20-list-installed-skills.txt).
8. **Skill cargada en Claude Code** (`Launching skill: aws-amplify`) con la tarea: agregar un backend Amplify Gen 3 (Postgres y entrada con código por correo) a la app Vue y correrlo en local. La skill revisó el proyecto: sin `amplify.jsonc` ni archivos de Gen 2, así que corresponde Gen 3.
9. **14:12:34** — Siguiendo la skill: `aws amplifygen3 local init --type fullstack --app homesync`. Creó `amplify.jsonc` y agregó `@aws-amplifygen3/auth-js`, `postgrest-js` y `db-js`. Salida: [evidence/2026-12-20-local-init.txt](evidence/2026-12-20-local-init.txt).
10. Configuración de `amplify.jsonc` según las referencias de la skill:
    - `backend.auth` con `appName: "HomeSync"`, contraseñas apagadas (`emailAndPassword.enabled: false`) y el plugin `emailOtp` (6 números, 5 minutos);
    - `spa_fallback: "/index.html"` para los enlaces directos de Vue Router.
11. **14:13** — `aws amplifygen3 local run`: imagen local 1.2.1 verificada, backend en `http://localhost:3001`, Mailpit para los correos y Vite en el puerto 5173 con `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Salida: [evidence/2026-12-20-local-run.txt](evidence/2026-12-20-local-run.txt).
12. Comprobación que pide la skill antes de decir que la app funciona: un preflight CORS desde `http://localhost:5173` devuelve `access-control-allow-origin: http://localhost:5173`. `/auth/methods` confirma `emailOtp: true` y las contraseñas apagadas.
13. **14:14** — Prueba de punta a punta en el navegador:
    - Bienvenida → correo → llega a Mailpit en español ("Tu código de inicio de sesión", enviado por "HomeSync");
    - el código, pegado con un espacio, entra y regresa a la página pedida (`/mascotas`);
    - la sesión sigue después de recargar;
    - "Cerrar sesión" funciona;
    - un código equivocado muestra "Ese código no es correcto" (el backend responde `INVALID_OTP`).

## Instalación de la skill

Comando de la guía oficial ["Deploy with AI coding agents"](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md):

```bash
aws agent-toolkit add-skill --skill-name aws-amplify
aws agent-toolkit list-installed-skills
```

- [x] Salida de `aws --version` después de actualizar (en `evidence/2026-12-20-add-skill.txt`)
- [x] Salida de `add-skill`
- [x] Salida de `list-installed-skills`, con la ruta de la skill
- [ ] Captura: Claude Code mostrando que cargó la skill `aws-amplify`

## Uso de la skill durante la construcción

| Fecha | Paso | Qué hizo la skill | Evidencia |
|---|---|---|---|
| 2026-12-20 | Agregar el backend Gen 3 al proyecto Vue | Revisó el proyecto (Gen 3) y dio la secuencia `local init --type fullstack` → `local run` con Docker, sin cuenta de AWS | `evidence/2026-12-20-local-init.txt` |
| 2026-12-20 | Exponer el backend al navegador | Receta de Vite `define` solo para `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, y el cliente creado al arrancar la app (necesario en modo token) | `vite.config.ts`, `src/services/backend.ts` |
| 2026-12-20 | Configurar la entrada sin contraseña | Reglas de `backend.auth`: el bloque reemplaza los valores por defecto, `appName` y el plugin `emailOtp`. Los correos salen en español con `locale: 'es'` | `amplify.jsonc` |
| 2026-12-20 | Enlaces directos de la SPA | `spa_fallback` en lugar de una ruta `/*`, que también respondería los scripts | `amplify.jsonc` |
| 2026-12-20 | Verificar antes de decir "funciona" | Preflight CORS desde el origen del servidor de Vite y lectura del registro de `local run` | `evidence/2026-12-20-local-run.txt` |
| 2026-12-20 | Fase 2: tablas compartidas con privacidad por casa | Patrón "Members who see each other": función `SECURITY DEFINER` en un esquema `private` que la API no sirve, para evitar la recursión `42P17`. Permisos, RLS y políticas en la misma migración, con `(select auth.uid())` | `migrations/20261221030931_households_members_invites.sql` |
| 2026-12-20 | Crear y aplicar la migración | `local migration create --description` → SQL → `local migration apply` | salida en la terminal (`applied: 1`) |
| 2026-12-20 | Revisar la seguridad del esquema | `local db lint --schema public,private` sin hallazgos; `relrowsecurity = t` en las 3 tablas | [datos.md](datos.md) |
| 2026-12-20 | Tipos de TypeScript desde la base | `local gen-types --output-file src/services/db.types.ts` | `src/services/db.types.ts` |
| 2026-12-20 | Probar el acceso como personas reales | "Testing policies": la API de datos como dos usuarios y sin sesión, nunca con SQL de administrador; usuarios de prueba borrados al final | `tests/integration/households.spec.ts` (20 pruebas) |
| 2026-12-20 | Datos de demo | `createServerAdmin` para crear usuarios sin contraseña y un cliente `service_role` solo en local | `scripts/seed.ts` (`npm run seed`) |
| 2026-12-21 | Fase 3: mascotas, tratamientos y dosis | Mismo patrón de RLS por casa. Funciones `SECURITY DEFINER` con `search_path = ''` y `auth.uid()` revisado en el cuerpo; `grant execute` solo a `authenticated` | `migrations/20261222031211_pets_care_schedules_events.sql` |
| 2026-12-21 | Corregir sin editar una migración aplicada | Regla de la skill: nunca editar una migración aplicada (`checksum_mismatch`). El permiso que faltaba para `service_role` va en una migración nueva con `local migration apply --sql --migration-name` | `migrations/20261222031504_service_role_reads_care_slot_check.sql` |
| 2026-12-21 | "Tiempo real" sin suscripciones | Gen 3 no tiene suscripciones; la documentación indica consultar periódicamente. Cada pantalla visible vuelve a consultar cada 3 s | `src/composables/useLiveRefresh.ts` |
| | Primer despliegue a `preview` | | |

## Capturas

Guárdalas en `docs/evidence/` con nombres que empiecen por la fecha, por ejemplo `2026-12-20-add-skill.png`.
