---
name: react
description: react
---

---
name: frontend
description: Conventions frontend React + Vite pour ce projet. Utiliser quand on crée ou modifie un domaine, des pages, composants, stores, API calls, ou types. Invocable pour initialiser un nouveau projet.
user-invocable: true
---

# Conventions Frontend React + Vite

## Stack

- **Runtime** : Node.js, ESM (`"type": "module"`)
- **Framework** : React, Vite
- **Routing** : `react-router-dom`
- **Formulaires** : `react-hook-form`
- **State management** : `zustand`
- **CSS-in-JS** : `@emotion/css`
- **Langage** : TypeScript strict
- **Linting** : ESLint avec `eslint-plugin-react-hooks` et `eslint-plugin-react-refresh`

## Initialisation d'un projet

Quand l'utilisateur demande d'initialiser le projet, créer la structure suivante :

```bash
npm create vite@latest . -- --template react-ts
npm install react-router-dom react-hook-form zustand @emotion/css
```

Puis créer l'arborescence :

```
src/
  main.tsx                         — Point d'entrée (BrowserRouter + StrictMode)
  App.tsx                          — Routes principales
  shared/
    components/                    — Composants réutilisables (Button, Card, Modal…)
    design/
      colors.ts                    — Palette de couleurs
      typo.ts                      — Typographie (fonts, sizes, weights)
      global.ts                    — Tokens globaux (spacing, radius, shadows, transitions)
      index.ts                     — Réexporte tout
    hooks/                         — Hooks partagés (usePolling, useDebounce…)
```

### `src/main.tsx`

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
```

### `src/App.tsx`

```tsx
import { Routes, Route } from "react-router-dom";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<div>Home</div>} />
    </Routes>
  );
}
```

## Organisation par domaine

Chaque domaine métier vit dans `src/<domaine>/` et contient tout ce qui lui est propre :

```
src/<domaine>/
  <Domaine>Page.tsx            — Page principale du domaine
  <Composant>.tsx              — Composants spécifiques au domaine
  <domaine>.api.ts             — Appels API (fetch vers le backend)
  <domaine>.types.ts           — Interfaces et types
  use<Domaine>Store.ts         — Store zustand du domaine
```

Exemple concret :

```
src/repositories/
  RepositoriesPage.tsx
  AddRepoModal.tsx
  repositories.api.ts
  repositories.types.ts
  useRepositoriesStore.ts
```

## Composants réutilisables (`src/shared/components/`)

- Un fichier par composant, export default
- Stylés avec `@emotion/css` (function `css()`)
- Utiliser les tokens de `src/shared/design/` pour couleurs, typo, spacing
- Barrel export dans `src/shared/components/index.ts` si nécessaire

```tsx
import { css } from "@emotion/css";
import { colors, radius } from "../design";

export default function Card({ children }: { children: React.ReactNode }) {
  return <div className={cardStyle}>{children}</div>;
}

const cardStyle = css({
  background: colors.bgSurface,
  borderRadius: radius.md,
  border: `1px solid ${colors.border}`,
});
```

## Design tokens (`src/shared/design/`)

Trois fichiers de tokens + un barrel :

- **`colors.ts`** — Palette complète (backgrounds, text, borders, accent, semantic, etc.)
- **`typo.ts`** — Fonts, tailles, poids, line-heights, letter-spacing
- **`global.ts`** — Spacing, border-radius, shadows, transitions
- **`index.ts`** — `export * from "./colors"; export * from "./typo"; export * from "./global";`

Tous les tokens sont exportés comme `const` objets avec `as const`.

## Hooks partagés (`src/shared/hooks/`)

- Un fichier par hook : `usePolling.ts`, `useDebounce.ts`, etc.
- Préfixe `use` obligatoire

## Fichiers API (`*.api.ts`)

- Appels HTTP vers le backend via un client partagé (`src/shared/api/client.ts`)
- Fonctions async nommées explicitement : `fetchRepositories()`, `createRepository()`, `deleteRepository()`

```typescript
import { apiClient } from "../shared/api/client";
import type { RepositoryRow } from "./repositories.types";

export async function fetchRepositories(): Promise<RepositoryRow[]> {
  return apiClient.get("/repositories/all");
}

export async function createRepository(name: string): Promise<void> {
  return apiClient.post("/repositories/create", { name });
}
```

## Stores zustand (`use*Store.ts`)

- Un store par domaine
- Convention `use<Domaine>Store`
- Actions et state dans le même store

```typescript
import { create } from "zustand";
import type { RepositoryRow } from "./repositories.types";

interface RepositoriesState {
  repositories: RepositoryRow[];
  loading: boolean;
  setRepositories: (repos: RepositoryRow[]) => void;
  setLoading: (loading: boolean) => void;
}

export const useRepositoriesStore = create<RepositoriesState>((set) => ({
  repositories: [],
  loading: false,
  setRepositories: (repositories) => set({ repositories }),
  setLoading: (loading) => set({ loading }),
}));
```

## Formulaires (`react-hook-form`)

- Utiliser `useForm` avec un type générique pour les valeurs
- Valider avec les règles inline ou un resolver

```tsx
import { useForm } from "react-hook-form";

interface TaskInput {
  title: string;
  description?: string;
}

export default function NewTaskForm() {
  const { register, handleSubmit } = useForm<TaskInput>();

  const onSubmit = async (data: TaskInput) => {
    await createTask(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register("title", { required: true })} />
      <button type="submit">Créer</button>
    </form>
  );
}
```

## Routing (`react-router-dom`)

- Routes définies dans `App.tsx`
- Routes protégées via un composant `ProtectedRoute` avec `<Outlet />`
- Navigation avec `<Link>` ou `useNavigate()`

## Styles (`@emotion/css`)

- Utiliser la fonction `css()` d'`@emotion/css` (pas le prop `css`)
- Déclarer les styles en bas du fichier comme des `const`
- Styles globaux via `injectGlobal` dans `App.tsx`
- Toujours utiliser les tokens du design system, jamais de valeurs en dur

## ESLint

- Config flat (`eslint.config.js`)
- Plugins : `react-hooks`, `react-refresh`
- Lancer avec `npm run lint`

