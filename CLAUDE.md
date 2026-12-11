# CLAUDE.md — Booster Fleet (TerraCarga)

MVP de transporte de carga bajo demanda y gestión de flotas: mapa y rutas con Google Maps, telemetría GPS Teltonika, billetera, compensación de huella de carbono y certificados anclados en blockchain (`metadata.json`). Nació como exportación de Google AI Studio. Decide Felipe.

Es un proyecto independiente de `booster-ai`: no copies código, datos ni configuración entre ambos salvo que Felipe lo pida.

## Stack y estructura

- React 19 + Vite 8 + Tailwind 4 en `src/` (`App.tsx`, `components/`, `services/firestoreSync.ts`, `utils/logisticsEngine.ts`, `types/logistics.ts`, `data/seedData.ts`).
- Servidor Express + WebSocket en `server.ts` (puerto `PORT`, 3000 por defecto): API de telemetría, carbono, blockchain (viem), rutas y Gemini (`@google/genai`), y sirve la app.
- Firebase: Auth y Firestore. Reglas en `firestore.rules`; invariantes de seguridad y ataques que deben fallar en `security_spec.md`; configuración del cliente en `firebase-applet-config.json`.
- Gestor de paquetes: hay `bun.lock` y no hay lockfile de npm; los scripts usan `tsx` y `node`. Por confirmar si se instala con bun o con npm: no generes otro lockfile sin preguntar.
- Versión de Node: no está fijada (no hay `.nvmrc` ni `engines`). Por confirmar.
- Despliegue: por confirmar. No hay workflows de CI en `.github/`.

## Comandos de verificación

```bash
bun install                 # por confirmar (ver «Gestor de paquetes»)
npm run lint                # tsc --noEmit: es el chequeo de tipos, no hay linter de código
node --test src/utils/logisticsEngine.test.ts firestore.rules.test.ts   # tests con node:test (Node 22.18 o más)
npx eslint firestore.rules  # reglas de Firestore con @firebase/eslint-plugin-security-rules
npm run build               # vite build
npm run dev                 # tsx server.ts, para probar la app
```

No hay script `test` ni CI: antes de dar algo por terminado corre los cinco primeros comandos y pega su salida en el PR. El comando de tests se verificó el 2026-12-11 con Node 22.23 (11 tests en verde).

## Fuente de verdad

- `security_spec.md`: invariantes de datos y los doce ataques que deben devolver `PERMISSION_DENIED`. Un cambio en `firestore.rules` mantiene todos los invariantes y actualiza `firestore.rules.test.ts` en el mismo PR.
- `src/types/logistics.ts`: el modelo de dominio. Un campo nuevo se agrega aquí, en las reglas de Firestore y en `firestoreSync.ts` a la vez.

## Alcance y autonomía en este repo

- **Sin preguntar**: leer, editar, ramas `feat/`, `fix/`, `chore/`, `docs/`, commits, push de la rama de trabajo, PR en borrador, verificaciones.
- **Requiere aprobación de Felipe**: fusionar a `main`, cambios en `firestore.rules` o en la autenticación, despliegues, dependencias nuevas, cualquier llamada que mueva dinero, retire créditos de carbono o escriba en una blockchain real.
- **Nunca**: push a `main`, force-push, `--admin`, saltar checks o hooks, escribir secretos en archivos versionados.

## Reglas del stack

- **Secretos**: solo en `.env` (ignorado por git) o en el entorno de ejecución. `.env.example` lleva los nombres, nunca valores reales. `BLOCKCHAIN_PRIVATE_KEY`, `GEMINI_API_KEY` y las claves de registros de carbono nunca llegan al cliente ni a un log.
- **Entradas externas**: todo lo que entra por `server.ts` (webhooks Teltonika, cuerpos de la API, respuestas de Gemini y de terceros) se valida antes de usarse. El webhook Teltonika exige `x-teltonika-secret` cuando `TELTONIKA_WEBHOOK_SECRET` está definido.
- **Firestore**: por defecto se deniega todo; los datos personales viven en `/users/{uid}/private/`; ningún usuario se asigna `admin` a sí mismo (invariante 3 de `security_spec.md`).
- **No tocar sin pedido**: el plugin `copy-unbundled-src-assets` y la configuración de HMR de `vite.config.ts` (los usa AI Studio).
- **Tipos**: sin `any` nuevos ni `@ts-ignore`.

## Qué se impone solo (y qué no)

- **CI**: ninguno.
- **Protección de `main`**: por confirmar.
- **Hooks locales**: ninguno.
- **Solo texto** (depende del agente): todo lo anterior, más las reglas comunes de abajo.

## Reglas comunes

Copia de `~/.claude/CLAUDE.md` para las sesiones en la nube, que no leen ese archivo. Lo específico de este repo, arriba, manda sobre esta sección.

- **Alcance**: haz exactamente lo pedido; lo no pedido se propone en una línea al cierre. Una sesión, un frente, una rama. Una decisión de producto abierta se pregunta una vez, con tu opción recomendada, antes de escribir código.
- **Verificar antes de usar**: toda función, ruta, campo de Firestore, variable de entorno, flag o recurso se abre en su fuente antes de usarlo. «No lo encontré» no es «no existe»: busca por tres vías y di dónde. Las cifras salen de un comando que muestras.
- **Antes de codificar**: un cambio no trivial lleva plan con criterios comprobables; la lógica crítica (precios, carbono, liquidaciones, reglas de seguridad), test primero con rojo mostrado y referencia independiente. Si el plan no sirve, detente y dilo.
- **Bloqueo**: unos 4 intentos con enfoques distintos; después escala con el diagnóstico.
- **Terminado**: declara el nivel con evidencia (código: verificación completa corrida; main: fusionado; prod: criterio comprobado con un dato real). Sin placeholders, `TODO` ni `catch` que traguen errores.
- **Comunicación**: en español; evidencia antes que narrativa; lo inferido se marca como inferido; una violación de estas reglas se declara.
- **Cierre**: cada entrega termina con este bloque y nada después:

      ## Cierre
      - Pedido: <una línea>
      - Hecho: <qué quedó, con PR o commit>
      - Nivel: código | main | prod verificado
      - Evidencia: <comando y resultado, o enlace>
      - Sin verificar: <lista, o «nada»>
      - Te toca: <una decisión con mi opción recomendada, o «nada»>
