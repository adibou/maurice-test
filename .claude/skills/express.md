---
name: express
description: express
---

---
name: express
description: Conventions Express 5 pour ce projet. Utiliser quand on crée ou modifie des routes, services, types, ou l'organisation par domaine. Invocable pour initialiser un nouveau projet.
user-invocable: true
---

# Conventions Express 5

## Initialisation du projet

Quand l'utilisateur demande d'initialiser un projet Express, exécuter ces étapes dans l'ordre :

### 1. package.json

```bash
npm init -y
```

Puis modifier le `package.json` généré :

```json
{
  "type": "module",
  "main": "dist/index.js",
  "scripts": {
    "dev": "node scripts/dev.js",
    "build": "node scripts/build.js",
    "start": "node --env-file=.env dist/index.js",
    "check": "tsc --noEmit"
  }
}
```

### 2. Dépendances

```bash
npm install express cors express5-valid morgan
npm install -D typescript esbuild tsx @types/node @types/express @types/cors @types/morgan
```

### 3. tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true,
    "resolveJsonModule": true,
    "isolatedModules": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

### 4. .gitignore

```
node_modules/
dist/
.env
```

### 5. .env

```
PORT=3001
```

### 6. scripts/build.js

```javascript
import esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  outdir: "dist",
  packages: "external",
});

console.log("Build done");
```

### 7. scripts/dev.js

```javascript
import { spawn } from "node:child_process";
import esbuild from "esbuild";

let server;

function startServer() {
  if (server) server.kill();
  server = spawn("node", ["--env-file=.env", "dist/index.js"], {
    stdio: "inherit",
  });
}

const ctx = await esbuild.context({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  outdir: "dist",
  packages: "external",
  plugins: [
    {
      name: "restart",
      setup(build) {
        build.onEnd((result) => {
          if (result.errors.length === 0) {
            console.log("[dev] Rebuilt — restarting server...");
            startServer();
          }
        });
      },
    },
  ],
});

await ctx.watch();
console.log("[dev] Watching src/ for changes...");

process.on("SIGINT", () => {
  if (server) server.kill();
  ctx.dispose();
  process.exit(0);
});

process.on("SIGTERM", () => {
  if (server) server.kill();
  ctx.dispose();
  process.exit(0);
});
```

### 8. src/env.ts

```typescript
function requireEnv(key: string): string {
  const value = process.env[key];
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function optionalEnv(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const env = {
  PORT: Number(optionalEnv("PORT", "3001")),
} as const;
```

### 9. src/shared/logs/logger.ts

```typescript
export function logError(module: string, message: string, error?: any): void {
  console.error(`Error [${module}]: ${message}`, error);
}

export function logWarn(module: string, message: string): void {
  console.warn(`Warning [${module}]: ${message}`);
}

export function logInfo(module: string, message: string): void {
  console.log(`Info [${module}]: ${message}`);
}

export function logVerbose(module: string, message: string): void {
  console.log(`Verbose [${module}]: ${message}`);
}
```

### 10. src/shared/logs/httpLogger.ts

```typescript
import type { Request } from "express";
import morgan from "morgan";

morgan.token("authorId", (req: Request) => {
  return (req as any).user?.id?.toString() ?? "-";
});

const httpLogger = morgan(
  "[http] :authorId :method :url :status :response-time ms",
  {
    stream: process.stdout,
    skip: (req: Request) => req.method === "OPTIONS",
  },
);

export default httpLogger;
```

### 11. src/index.ts

```typescript
import express from "express";
import cors from "cors";
import { env } from "./env.js";
import routes from "./routes.js";
import httpLogger from "./shared/logs/httpLogger.js";

const app = express();
const { PORT } = env;

app.use(cors());
app.use(express.json());
app.use(httpLogger);

app.use("/api", routes);

app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
```

### 12. src/routes.ts

```typescript
import { Router } from "express";

const router = Router();

router.get("/", (req, res) => {
  res.json({ message: "API is running" });
});

export default router;
```

### 13. Verification

Après avoir créé tous les fichiers, lancer :

```bash
npm run check
npm run build
```

Vérifier que le build passe sans erreur. Ne **pas** lancer `npm run dev` automatiquement.

---

## Stack

- **Runtime** : Node.js, ESM (`"type": "module"`)
- **Framework** : Express 5 avec `express5-valid`
- **Langage** : TypeScript strict
- **Build** : esbuild (bundle + watch/restart en dev)
- **Dev** : `scripts/dev.js` — esbuild watch qui rebuild et restart le serveur automatiquement
- **Prod** : `scripts/build.js` — build one-shot, puis `node --env-file=.env dist/index.js`

## Organisation par domaine

Chaque domaine metier vit dans `src/<domaine>/` avec des sous-dossiers si necessaire.

```
src/<domaine>/
  <domaine>.types.ts       -- Interfaces (Row, Input)
  <domaine>.dal.ts          -- Acces base de donnees uniquement
  <domaine>.services.ts     -- Logique metier, appelle le DAL
  <domaine>.routes.ts       -- Routes Express, appelle le service
```

Si un domaine a des sous-domaines, les isoler dans des sous-dossiers :

```
src/repositories/
  repositories.routes.ts           -- Combinateur Router qui monte les sous-routes
  crud/
    repositories.types.ts
    repositories.dal.ts
    repositories.services.ts
    repositories.routes.ts
  github/
    github.types.ts
    github.dal.ts
    github.services.ts
    github.routes.ts
```

## Fichiers routes (`*.routes.ts`)

- Utiliser `createJsonRouter` de `express5-valid` -- le handler retourne directement la valeur (pas de `res.json()`)
- Les handlers sont **async** (toutes les operations DB sont asynchrones avec Knex)
- Valider les inputs avec `body()` et `params()` de `express5-valid`
  - Champs requis : `.string.required.value`
  - Champs optionnels : `.string.value` (retourne `string | undefined`)
  - Tableaux : `.array.ofStrings().value`
- **Qualifier toutes les routes** avec un verbe explicite : `/all`, `/create`, `/:id/update`, `/:id/delete`
- **Pas de gestion d'erreur dans les routes** -- le service lance les erreurs, le error handler les attrape
- **Imports nommes** -- pas de `import *`, toujours `import { fn1, fn2 } from`

```typescript
import { createJsonRouter, body, params } from "express5-valid";
import { listItems, createItem } from "./items.services.js";

const api = createJsonRouter();

api.get("/all", async () => {
    return listItems();
});

api.post("/create", async () => {
    const name = body("name").string.required.value;
    return createItem({ name });
});

api.delete("/:id/delete", async () => {
    const id = params("id").string.required.value;
    return deleteItem(id);
});

export default api.router;
```

## Fichiers service (`*.services.ts`)

- Contiennent la logique metier
- Appellent le DAL pour l'acces DB
- **Toutes les fonctions sont async** (car le DAL est async avec Knex)
- **Gerent les erreurs** avec `ArgError` de `express5-valid` :

```typescript
import { ArgError } from "express5-valid";

export async function getItem(id: string) {
    const item = await findItemByIdDal(id);
    if (!item) throw new ArgError("id", "not_found", "Item introuvable");
    return item;
}
```

## Fichiers types (`*.types.ts`)

- `*Row` : represente une ligne en base (tous les champs, y compris ceux non exposes comme `token`)
- `*Dto` : represente les donnees d'entree pour la creation/modification

## Utilitaires partages

### Logs (`src/shared/logs/`)

- `logger.ts` -- fonctions `logError`, `logWarn`, `logInfo`, `logVerbose` avec prefixe module
- `httpLogger.ts` -- middleware morgan pour logger les requetes HTTP (monte dans `index.ts`)

Utiliser `logError`/`logInfo`/etc. dans les services et DAL pour les logs applicatifs :

```typescript
import { logError, logInfo } from "../shared/logs/logger.js";

export async function syncRepo(id: number) {
  logInfo("repositories", `Syncing repo ${id}`);
  // ...
  if (error) logError("repositories", "Sync failed", error);
}
```

## Middlewares

Les middlewares lies a un domaine vivent dans le dossier du domaine :

```
src/auth/
  auth.middleware.ts    -- requireAuth, requireInternalSecret
  login.routes.ts
  totp.routes.ts
  totp.service.ts
  index.ts
```

## Combinateur de routes principal (`src/routes.ts`)

Monte chaque domaine sur son prefixe avec le middleware approprie :

```typescript
router.use("/auth", authRoutes);
router.use("/repositories", requireAuth, repositoriesRoutes);
```

## Collections Bruno (`_bruno/`)

Chaque domaine a son dossier miroir dans `_bruno/` avec des fichiers `.bru` par endpoint.

