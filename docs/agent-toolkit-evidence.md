# Evidencia: skill de Amplify del AWS Agent Toolkit

Las bases del hackathon piden "Proof that the Amplify skill was installed in the AWS Agent Toolkit, and used to build your app". Este archivo registra cómo se instaló la skill `aws-amplify` y en qué pasos de la construcción se usó.

## Entorno

| | |
|---|---|
| Sistema | Ubuntu 24.04.5 LTS |
| Agente | Claude Code 2.1.339 (extensión de VS Code) |
| Node.js | 24.24.0 (instalado con nvm; Gen 3 pide Node 24) |
| Docker | 29.10.1 (para el backend local de Amplify) |
| AWS CLI | 2.26.1 al empezar; el Agent Toolkit pide 2.35.0 o más nueva |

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

<!-- Pendiente: completar con la salida real de cada comando y capturas. -->

## Instalación de la skill

Comando de la guía oficial ["Deploy with AI coding agents"](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md):

```bash
aws agent-toolkit add-skill --skill-name aws-amplify
aws agent-toolkit list-installed-skills
```

- [ ] Salida de `aws --version` después de actualizar
- [ ] Salida de `add-skill`
- [ ] Salida de `list-installed-skills`, con la ruta de la skill
- [ ] Captura: Claude Code mostrando que cargó la skill `aws-amplify`

## Uso de la skill durante la construcción

| Fecha | Paso | Qué hizo la skill | Evidencia |
|---|---|---|---|
| | Agregar el backend Gen 3 al proyecto Vue | | |
| | Configurar el inicio de sesión (código por correo y Google) | | |
| | Primer despliegue a `preview` | | |

## Capturas

Guárdalas en `docs/evidence/` con nombres que empiecen por la fecha, por ejemplo `2026-12-20-add-skill.png`.
