# Engineering Rules

This is a large-scale production application.

Never place business logic inside:

- page.tsx
- layout.tsx
- route.ts
- component.tsx

These files should remain as thin as possible.

---

Every feature must have its own directory.

Bad

app/dashboard/page.tsx
    - API calls
    - business logic
    - validation
    - forms
    - UI
    - state

Good

features/
    dashboard/
        components/
        hooks/
        services/
        actions/
        schemas/
        types/
        utils/
        constants/

app/dashboard/page.tsx

Only imports the Dashboard feature.

---

Each file should have a single responsibility.

Maximum file length:

- Components: 200 lines
- Services: 250 lines
- Hooks: 150 lines
- Utilities: 150 lines

If a file exceeds the limit,
automatically refactor it into smaller files.

---

Never create "god files".

Never generate files larger than 300 lines unless explicitly requested.

---

Always split code into:

- components
- hooks
- services
- repositories
- validators
- schemas
- constants
- types
- utilities

---

Use barrel exports (index.ts) for every folder.

Example

features/
    projects/
        components/
        hooks/
        services/
        types/
        schemas/
        index.ts

---

Every page.tsx should look like this:

export default function Page() {
    return <ProjectsPage />;
}

Nothing else.

---

Every feature should be independently maintainable.

Do not tightly couple features together.

Communication between features should happen through services or shared packages.

---

Follow Feature-Sliced Design (FSD) principles where appropriate.

---

Prioritize readability over cleverness.

Avoid deeply nested components.

Avoid duplicated logic.

Extract reusable code immediately.

---

When generating code, think like a senior engineer reviewing a production pull request.