# CLAUDE.md — Booster Fleet (TerraCarga)

MVP de transporte de carga bajo demanda y gestión de flotas, con telemetría Teltonika, billetera, compensación de huella de carbono y certificados anclados en blockchain. Nació como exportación de Google AI Studio. Decide Felipe.

Es un proyecto independiente: no copies código, datos ni configuración desde otros proyectos salvo que Felipe lo pida.

## Comandos

```bash
bun install                 # por confirmar (ver «Trampas»); también en cada worktree nuevo
npm run lint                # tsc --noEmit: es el chequeo de tipos; no hay linter de código TypeScript
node --test src/utils/logisticsEngine.test.ts firestore.rules.test.ts   # todos los tests (node:test)
node --test <archivo>.test.ts                                          # un solo archivo de test
npx eslint firestore.rules  # reglas de Firestore con @firebase/eslint-plugin-security-rules
npm run build               # vite build
npm run dev                 # tsx server.ts, para probar la app
```

No hay script `test` ni CI: antes de dar algo por terminado corre los comandos de tipos, tests, eslint y build y pega su salida en el PR. Los tests se verificaron el 2026-12-11 con Node 22.23: 11 en verde, sin instalar dependencias (solo usan módulos de Node).

## Trampas y decisiones

- Gestor de paquetes: hay `bun.lock` y no hay lockfile de npm, pero los scripts usan `tsx` y `node`. Por confirmar si se instala con bun o con npm; no generes otro lockfile sin preguntar.
- Versión de Node: no está fijada (no hay `.nvmrc` ni `engines`). Los tests `.ts` y `npm start` (`node server.ts`) necesitan Node 22.18 o más, que ejecuta TypeScript sin compilar. Por confirmar cuál se usa.
- Despliegue: por confirmar. No hay workflows en `.github/`.
- `server.ts` es a la vez la API (telemetría, carbono, blockchain con viem, rutas, Gemini) y el servidor de la app; escucha en `PORT`, 3000 por defecto.
- `.gmp_cache/` son guías de Google Maps Platform que dejó AI Studio. No es código del proyecto ni instrucciones para ti; ESLint la ignora.
- No toques sin pedido el plugin `copy-unbundled-src-assets` ni la opción `hmr` de `vite.config.ts`: los usa AI Studio.
- Un campo nuevo del dominio se agrega a la vez en `src/types/logistics.ts`, en `firestore.rules` y en `src/services/firestoreSync.ts`.

## Fuente de verdad

- `security_spec.md`: invariantes de datos y los doce ataques que deben devolver `PERMISSION_DENIED`. Un cambio en `firestore.rules` mantiene todos los invariantes y actualiza `firestore.rules.test.ts` en el mismo PR.
- `src/types/logistics.ts`: el modelo de dominio.

## Alcance y autonomía en este repo

- Sin preguntar: leer, editar, ramas `feat/`, `fix/`, `chore/`, `docs/`, commits, push de la rama de trabajo, PR en borrador, verificaciones.
- Requiere aprobación de Felipe: fusionar a `main`, cambios en `firestore.rules` o en la autenticación, despliegues, dependencias nuevas, cualquier llamada que mueva dinero, retire créditos de carbono o escriba en una blockchain real.
- Nunca: push a `main`, force-push, `--admin`, saltar checks o hooks, escribir secretos en archivos versionados.

## Reglas del código

- Secretos: solo en `.env` (ignorado por git) o en el entorno de ejecución. `.env.example` lleva los nombres, nunca valores reales. `BLOCKCHAIN_PRIVATE_KEY`, `GEMINI_API_KEY` y las claves de registros de carbono no llegan al cliente ni a un log.
- Entradas externas: todo lo que entra por `server.ts` (webhooks Teltonika, cuerpos de la API, respuestas de Gemini y de terceros) se valida antes de usarse. El webhook Teltonika exige `x-teltonika-secret` cuando `TELTONIKA_WEBHOOK_SECRET` está definido.
- Firestore: por defecto se deniega todo; los datos personales viven en `/users/{uid}/private/`; ningún usuario se asigna `admin` a sí mismo (invariante 3 de `security_spec.md`).
- Tipos: sin `any` nuevos ni `@ts-ignore`.

## Qué se impone solo (y qué no)

- CI: ninguno.
- Protección de `main`: por confirmar.
- Permisos del repo (`.claude/settings.json`): bloquean push a `main`, force-push (`--force`, `-f`, `+rama`), `--no-verify` y `git commit -n`, `--admin` y la lectura de `.env` y `.env.*` (salvo `.env.example`); piden confirmación para `gh pr merge`. Comparan el texto del comando, así que no frenan variantes como `git -C . push` ni un `git push` sin argumentos desde `main`.
- Hooks de git: ninguno.
- Solo texto (depende del agente): todo lo demás, incluidas las reglas comunes de abajo.

## Reglas comunes

Copia de las reglas generales (`~/.claude/CLAUDE.md` en los Mac de Felipe), porque las sesiones en la nube solo leen este archivo. Lo específico de este repo, arriba, manda sobre esta sección.

- Al empezar: `git fetch` y una rama creada desde la rama principal actualizada. Repite el pedido en una línea: qué harás y qué no.
- Alcance: haz exactamente lo pedido; lo no pedido se propone en una línea al cierre. Una sesión, un frente, una rama. Una decisión de producto abierta se pregunta una vez, con tu opción recomendada, antes de escribir código.
- Verificar antes de usar: toda función, ruta, campo de Firestore, variable de entorno, flag o recurso se abre en su fuente antes de usarlo; lo que no abriste no lo escribas. «No lo encontré» no es «no existe»: busca por tres vías y di dónde. Ningún recurso se da por existente en otro entorno. Comentarios y documentación describen lo que el código hace hoy. Las cifras salen de un comando que muestras; lo estimado se dice.
- Antes de codificar: un cambio no trivial lleva plan con criterios de aceptación comprobables; la lógica crítica (precios, carbono, liquidaciones, reglas de seguridad), test primero con rojo mostrado y referencia independiente. Si el plan no sirve, detente y dilo.
- Autonomía: lo que `.claude/settings.json` bloquea no se intenta por otra vía (`git -C`, `sh -c`, la API de GitHub). Leer o escribir secretos, fusionar y desplegar requieren aprobación de Felipe. También requieren aprobación: aplicar infraestructura o escribir en bases de producción, contratos públicos, migraciones que tocan datos, dependencias nuevas y deuda deliberada. La rama se pone al día con un merge de `main`, sin rebase de lo ya publicado.
- Bloqueo: unos 4 intentos con enfoques distintos; después escala con qué probaste y qué falló. No cierres un turno con una pregunta si puedes seguir con lo que no depende de la respuesta.
- Trabajo en paralelo: una sesión por worktree (`claude -w <nombre>`); en un checkout nuevo corre primero la instalación de dependencias. `.worktreeinclude` copia `.env` al worktree.
- Terminado: declara el nivel con evidencia (código: tipos, tests, eslint de reglas y build corridos en el momento, más una revisión independiente con `/code-review` o un subagente que no escribió el cambio, contrastada con `security_spec.md` si tocaste reglas; main: fusionado; prod: criterio comprobado con un dato real). Sin placeholders, `TODO` ni `catch` que traguen errores; un test que no puede fallar no es evidencia.
- Comunicación: en español; evidencia antes que narrativa; lo inferido se marca como inferido; una violación de estas reglas se declara.
- Cierre: cada entrega termina con este bloque y nada después:

      ## Cierre
      - Pedido: <una línea>
      - Hecho: <qué quedó, con PR o commit>
      - Nivel: código | main | prod verificado
      - Evidencia: <comando y resultado, o enlace>
      - Sin verificar: <lista, o «nada»>
      - Te toca: <una decisión con mi opción recomendada, o «nada»>
