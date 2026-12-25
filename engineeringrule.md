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

## Clean code

- Do the task that was asked, and nothing extra.
- One function does one thing. Its name says what.
- Return early instead of nesting conditions.
- Give fixed values a name. No unexplained numbers or texts.
- Delete unused code. Do not comment it out.

---

## Clean logic

- Each rule lives in one place, and everything else asks that place.
- Check input where it enters the system.
- Handle the empty, the missing and the failed case.
- Never hide an error. Report it, or let it fail.

---

## Comments

- Every part has a short comment: each class, function, component and larger block of logic.
- The comment says what the part does, and why if that is not clear.
- Do not repeat the code word by word.
- Change the comment together with the code.
- Use simple English and full sentences.

---

## Clean architecture

- Presentation: controllers, pages and components. They receive and show, and hold no business rules.
- Application: services. They run the steps of a task.
- Domain: entities and rules. They do not know the framework, the database or other companies.
- Infrastructure: the database, email and the APIs of other companies.

Outer layers may use inner ones, never the other way around.

The API of another company gets its own client file. Services call that client, not the network.
