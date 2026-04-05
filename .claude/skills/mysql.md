---
name: mysql
description: mysql
---

---
name: mysql
description: Conventions MySQL (Knex) pour ce projet. Utiliser quand on crée ou modifie des DAL, migrations, ou la configuration base de données.
user-invocable: false
---

# Conventions MySQL (Knex)

## Stack

- **DB** : MySQL via `knex` + `mysql2`
- **Migrations** : Knex CLI via `tsx`
- **Langage** : TypeScript strict

## Base de donnees (`src/shared/db/`)

### `src/shared/db/db.ts` — Instance Knex

La config est inline (le `knexfile.ts` a la racine sert uniquement au CLI Knex pour les migrations). Cela evite un import hors du `rootDir` de TypeScript.

```typescript
import knex, { type Knex } from "knex";

const config: Knex.Config = {
  client: "mysql2",
  connection: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  },
  pool: { min: 2, max: 10 },
};

export const db: Knex = knex(config);
```

### `src/shared/db/db.helpers.ts` — Helpers generiques

Fonctions utilitaires pour les operations CRUD courantes. Chaque helper accepte un `trx` optionnel pour s'inscrire dans une transaction existante.

```typescript
import { db } from "./db.js";
import type { Knex } from "knex";

export async function insertOne<T extends Record<string, any>>(
  table: string,
  data: T,
  trx?: Knex.Transaction,
): Promise<number> {
  const client = trx ?? db;
  const [id] = await client(table).insert(data);
  return id;
}

export async function updateOne<T extends Record<string, any>>(
  table: string,
  id: number,
  data: T,
  trx?: Knex.Transaction,
): Promise<void> {
  const client = trx ?? db;
  await client(table).where("id", id).update({
    ...data,
    updated_at: new Date(),
  });
}

export async function readOne<T extends Record<string, any>>(
  table: string,
  id: number,
  projection?: (keyof T)[],
  trx?: Knex.Transaction,
): Promise<T | undefined> {
  const client = trx ?? db;
  const row = await client(table)
    .select(projection ?? "*")
    .where("id", id)
    .first();
  return row as T | undefined;
}

export async function deleteOne(
  table: string,
  id: number,
  trx?: Knex.Transaction,
): Promise<void> {
  const client = trx ?? db;
  await client(table).where("id", id).delete();
}

export function transaction<T>(
  scope: (trx: Knex.Transaction) => Promise<T>,
  existingTrx?: Knex.Transaction,
): Promise<T> {
  if (existingTrx) return scope(existingTrx);
  return db.transaction((trx) => scope(trx));
}
```

### `src/shared/db/db.history.ts` — Historique generique

Permet de tracer les modifications sur n'importe quelle entite dans une table d'historique dediee.

```typescript
import type { Knex } from "knex";
import { db } from "./db.js";
import { insertOne } from "./db.helpers.js";

export async function createHistory(
  table: string,
  parentId: number,
  action: string,
  data: Record<string, any>,
  authorId?: number,
  trx?: Knex.Transaction,
): Promise<void> {
  await insertOne(
    table,
    {
      parent_id: parentId,
      action,
      author_id: authorId ?? null,
      data: JSON.stringify(data),
      created_at: new Date(),
    },
    trx,
  );
}

export async function createMultipleHistory(
  table: string,
  entries: { parentId: number; action: string; data: Record<string, any> }[],
  authorId?: number,
  trx?: Knex.Transaction,
): Promise<void> {
  if (entries.length === 0) return;

  const client = trx ?? db;
  const rows = entries.map((entry) => ({
    parent_id: entry.parentId,
    action: entry.action,
    author_id: authorId ?? null,
    data: JSON.stringify(entry.data),
    created_at: new Date(),
  }));

  const BATCH_SIZE = 500;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    await client(table).insert(rows.slice(i, i + BATCH_SIZE));
  }
}
```

Convention pour la table d'historique associee (migration) :

```typescript
await knex.schema.createTable("items_history", (t) => {
  t.increments("id").primary();
  t.integer("parent_id").unsigned().notNullable().references("id").inTable("items");
  t.string("action").notNullable();
  t.integer("author_id").unsigned().nullable();
  t.json("data").notNullable();
  t.timestamp("created_at").defaultTo(knex.fn.now());
});
```

### `src/shared/db/index.ts` — Re-export

```typescript
export { db } from "./db.js";
export { insertOne, updateOne, readOne, deleteOne, transaction } from "./db.helpers.js";
export { createHistory, createMultipleHistory } from "./db.history.js";
```

## knexfile.ts (racine du projet)

```typescript
import type { Knex } from "knex";

const config: Knex.Config = {
  client: "mysql2",
  connection: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  },
  pool: { min: 2, max: 10 },
  migrations: {
    directory: "./migrations",
    extension: "ts",
  },
};

export default config;
```

## Variables d'env requises

Ajouter dans `.env` et dans `src/env.ts` :

```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=mon_projet
```

## Scripts package.json

```json
{
  "migrate": "node --env-file=.env --import tsx ./node_modules/knex/bin/cli.js migrate:latest --knexfile knexfile.ts",
  "migrate:make": "node --import tsx ./node_modules/knex/bin/cli.js migrate:make --knexfile knexfile.ts -x ts",
  "migrate:rollback": "node --env-file=.env --import tsx ./node_modules/knex/bin/cli.js migrate:rollback --knexfile knexfile.ts"
}
```

## Dependances

```bash
npm install knex mysql2
npm install -D tsx
```

## Fichiers DAL (`*.dal.ts`)

- Acces base de donnees **uniquement** -- pas de logique metier
- **Toutes les fonctions sont async** et utilisent le query builder Knex
- **Chaque fonction doit etre explicite et finir par `Dal`**, avec le nom de l'entite :
  - `findAllRepositoriesDal()`
  - `findRepositoryByIdDal(id)`
  - `insertRepositoryDal(repo)`
  - `updateRepositoryDal(id, fields)`
  - `deleteRepositoryDal(id)`
- Importer `db` depuis `../../shared/db/index.js` (adapter la profondeur)
- Pour les operations CRUD simples, utiliser les helpers (`insertOne`, `updateOne`, `readOne`, `deleteOne`)
- Pour les requetes complexes (joins, filtres, aggregats), utiliser directement le query builder Knex

```typescript
import { db, insertOne, readOne } from "../../shared/db/index.js";
import type { ItemRow } from "./items.types.js";

export async function findAllItemsDal(): Promise<ItemRow[]> {
  return db("items").orderBy("created_at", "desc");
}

export async function findItemByIdDal(id: number): Promise<ItemRow | undefined> {
  return readOne<ItemRow>("items", id);
}

export async function insertItemDal(item: Omit<ItemRow, "id">): Promise<number> {
  return insertOne("items", item);
}
```

### Transactions

Utiliser le helper `transaction` pour grouper des operations. Le `trx` peut etre passe aux helpers et aux fonctions DAL :

```typescript
import { transaction, insertOne } from "../../shared/db/index.js";

export async function createOrderWithItemsDal(order: OrderDto, items: ItemDto[]) {
  return transaction(async (trx) => {
    const orderId = await insertOne("orders", order, trx);
    for (const item of items) {
      await insertOne("order_items", { ...item, order_id: orderId }, trx);
    }
    return orderId;
  });
}
```

## Migrations

- Fichiers dans `migrations/` a la racine
- Nommage automatique par Knex : `YYYYMMDDHHMMSS_nom.ts`
- Toujours definir `up` et `down`

```typescript
import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("items", (t) => {
    t.increments("id").primary();
    t.string("name").notNullable();
    t.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable("items");
}
```

