# CLAUDE.md — Booster-Fleet

Aplicación web de transporte de carga y gestión de flotas (mapa, telemetría GPS Teltonika, huella de carbono y certificados), generada como applet de AI Studio; `metadata.json` la nombra «TerraCarga». Decide Felipe Vicencio.

## Comandos

```bash
bun install            # inferido de bun.lock (único lockfile); gestor de paquetes «por confirmar»
bun run lint           # es `tsc --noEmit`: hace de typecheck; no hay otro script de typecheck
bun run build          # vite build
bun run dev            # tsx server.ts: Express + Vite en modo middleware, puerto 3000 por defecto
bun run start          # node server.ts; sirve dist/ solo con NODE_ENV=production
```

- Tests: no hay script. Existen `firestore.rules.test.ts` y `src/utils/logisticsEngine.test.ts`, escritos con `node:test` e importando archivos `.ts`; el comando para correrlos (todos o uno solo) queda «por confirmar».
- ESLint: hay `eslint.config.mjs` (solo aplica el plugin de reglas de Firebase a `**/*.rules`) pero ningún script lo invoca; comando «por confirmar».
- CI: no hay (`.github/workflows/` no existe). Antes de dar algo por terminado, `lint` y `build` terminan sin errores y su salida va en el PR.

## Trampas y decisiones

- `lint` no es un linter: es el compilador de TypeScript.
- `firestore.rules.test.ts` no ejecuta las reglas contra un emulador: lee `firestore.rules` como texto y compara con expresiones regulares. Que pase no prueba que una regla permita o deniegue lo esperado.
- El servidor guarda la última telemetría por IMEI en memoria (`Map` en `server.ts`); se pierde al reiniciar.
- `TELTONIKA_WEBHOOK_SECRET` debe estar definida en todo despliegue del webhook de telemetría (`POST /api/telemetry/teltonika`).
- Sin `BLOCKCHAIN_PRIVATE_KEY` válida, el servidor genera una clave de firma nueva en cada arranque; las atestaciones firmadas así no son verificables entre reinicios. El anclaje on-chain real solo ocurre con `BLOCKCHAIN_RPC_URL` y `BLOCKCHAIN_PRIVATE_KEY` definidas.
- `server.ts` lee variables que `.env.example` no documenta: `PORT`, `VITE_GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_API_KEY`, `BLOCKCHAIN_NETWORK_NAME`, `NODE_ENV`.
- `firebase-applet-config.json` está versionado y lo importa `src/firebase.ts`: fija el proyecto de Firebase y la base Firestore a la que se conecta el cliente. Cambiarlo cambia de entorno; si ese proyecto es de prueba o productivo queda «por confirmar».
- Quién es administrador lo define `firestore.rules`. Cambiarlo es una decisión de Felipe Vicencio.
- `vite.config.ts`: el plugin que copia `src/assets` a `dist/` y el bloque `DISABLE_HMR` están marcados «no modificar» por el entorno de AI Studio.
- `.gmp_cache/` es documentación de Google Maps Platform en caché, no código del proyecto.
- Versión de runtime: no está fijada (no hay `.nvmrc` ni `engines`); `start` ejecuta un `.ts` directamente con `node`, así que la versión mínima queda «por confirmar».
- Dónde y cómo se despliega (la aplicación y las reglas de Firestore): «por confirmar»; no hay `firebase.json` ni configuración de deploy en el repo.

## Fuente de verdad

`security_spec.md` fija los invariantes de datos y los doce casos de ataque que `firestore.rules` debe denegar; `firebase-blueprint.json` describe las entidades. Nada de eso se reabre desde código; si una implementación lo contradice, detente y escala.

## Alcance y autonomía en este repo

- Sin preguntar: leer, editar, ramas, commits, push de la rama de trabajo, PR en borrador, verificaciones. Prefijos de rama: «por confirmar».
- Requiere aprobación de Felipe Vicencio: fusionar a `main`, despliegues, cambios a `firestore.rules` y a `firebase-applet-config.json`, secretos y proveedores externos (Gemini, Google Maps, RPC de blockchain, registros de créditos de carbono), dependencias nuevas.
- Nunca: push a `main`, force-push, `--admin`, saltar checks o hooks, leer o crear archivos `.env` con valores reales, ejecutar anclajes on-chain o retiros de créditos de carbono reales como prueba.

## Qué se impone solo (y qué no)

- CI: no hay.
- Protección de la rama principal: «por confirmar».
- Permisos del repo (`.claude/settings.json`): no existe.
- Hooks locales: ninguno versionado.
- `.gitignore` excluye `.env*` salvo `.env.example`.
- Solo texto (depende del agente): alcance, verificar antes de usar, nivel de terminado y cierre.

## Reglas comunes

Copia de las reglas generales (`~/.claude/CLAUDE.md` en los Mac de Felipe), porque las sesiones en la nube solo leen este archivo. Lo específico de este repo, arriba, manda sobre esta sección.

- Al empezar: `git fetch` y una rama creada desde la rama principal actualizada. Repite el pedido en una línea: qué harás y qué no, y con qué motivo si harás algo distinto.
- Alcance: haz exactamente lo pedido; lo no pedido se propone en una línea al cierre. Una sesión, un frente, una rama. Una decisión de producto abierta se pregunta una vez, con tu opción recomendada, antes de escribir código.
- Verificar antes de usar: toda función, ruta, columna, variable de entorno, flag o recurso se abre en su fuente antes de usarlo; lo que no abriste no lo escribas. «No lo encontré» no es «no existe»: busca por tres vías y di dónde. Ningún recurso se da por existente en otro entorno. Comentarios y documentación describen lo que el código hace hoy. Las cifras salen de un comando que muestras; lo estimado se dice.
- Antes de codificar: un cambio no trivial lleva plan con criterios de aceptación comprobables; la lógica crítica, test primero con rojo mostrado y referencia independiente de la implementación. Si el plan no sirve, detente y dilo.
- Autonomía: sin preguntar, leer, editar, ramas, commits, push de tu rama, PR en borrador y poner la rama al día con un merge de la principal. Pregunta una vez, con tu opción recomendada, por contratos públicos, migraciones que tocan datos, dependencias nuevas y deuda deliberada. Nunca, salvo que este archivo lo autorice: push a la rama principal, force-push, `--admin`, `--no-verify` u otra forma de saltar checks, fusionar, desplegar a producción, aplicar infraestructura o escribir en bases de producción, leer o escribir secretos. Lo que `.claude/settings.json` bloquea no se intenta por otra vía (`git -C`, `sh -c`, la API de GitHub).
- Bloqueo: unos 4 intentos con enfoques distintos; después detente y escala con qué probaste y qué falló. No cierres un turno con una pregunta si puedes seguir con lo que no depende de la respuesta.
- Trabajo en paralelo: una sesión por worktree (`claude -w <nombre>`); en un checkout nuevo corre primero el comando de instalación.
- Terminado: declara el nivel con evidencia (código: los comandos de verificación de arriba corridos en el momento; main: fusionado con los checks en verde; staging, si existe; prod: criterio comprobado con un dato real). Antes de declarar código, pide una revisión independiente (`/code-review` o un subagente que no escribió el cambio), contrastada con la spec si existe. Sin placeholders, `TODO` ni `catch` que traguen errores; un test que no puede fallar no es evidencia.
- Comunicación: en español; evidencia antes que narrativa; lo inferido se marca como inferido; una violación de estas reglas se declara.
- Cierre: cada entrega termina con este bloque y nada después:

      ## Cierre
      - Pedido: <una línea>
      - Hecho: <qué quedó, con PR o commit>
      - Nivel: código | main | staging | prod verificado
      - Evidencia: <comando y resultado, o enlace>
      - Sin verificar: <lista, o «nada»>
      - Te toca: <una decisión con mi opción recomendada, o «nada»>
