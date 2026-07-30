# Three Bugs Workspace - Project Backlog & Task Issues

This backlog tracks the complete list of task issues required to bring Three Bugs Workspace from a scaffold to a production-ready system.

---

## 🔴 High Priority Tasks

### 1. Authentication & Security Bounded Context
- **Issue-1: Multi-Tenant JWT Strategy & Cookie Implementation**
  - *Description*: Set up secure, HTTP-only, SameSite cookies for JWT access and refresh tokens. Implement passport-jwt strategy in NestJS.
  - *Module*: `Auth`
- **Issue-2: Role-Based Access Control (RBAC) Guard**
  - *Description*: Implement a dynamic `@Roles()` decorator and dynamic routing guard in NestJS to validate permissions against `UserRole` (`OWNER`, `ADMIN`, `MEMBER`, `CLIENT`).
  - *Module*: `Auth`, `Users`
- **Issue-3: Google & GitHub OAuth Integration**
  - *Description*: Integrate Passport OAuth strategies on the NestJS backend and configure callback endpoints redirecting to Next.js routes.
  - *Module*: `Auth`
- **Issue-4: Rate Limiting & API Protection**
  - *Description*: Configure NestJS `ThrottlerModule` with Redis storage provider to prevent brute force attacks on authentication and public routes.
  - *Module*: `Auth`, `Shared`

### 2. Workspace & Organization Management Bounded Context
- **Issue-5: Multi-Tenant Tenant Isolation Middleware**
  - *Description*: Create a middleware/interceptor in NestJS that automatically extracts the current `organizationId` or `workspaceId` from subdomains/headers and scopes database queries.
  - *Module*: `Organizations`, `Workspaces`
- **Issue-6: Organization Member Invitations Service**
  - *Description*: Develop invitation generation (secure tokens) with expiration limits and dynamic mail dispatcher using BullMQ.
  - *Module*: `Invitations`, `Mail`

### 3. File Sharing & Attachment Bounded Context
- **Issue-7: Cloudflare R2 / S3 Multipart File Upload Service**
  - *Description*: Create a pre-signed URL generator in the `Attachments` module for client-side uploads directly to Cloudflare R2.
  - *Module*: `Attachments`, `Storage`

---

## 🟡 Medium Priority Tasks

### 4. Project & Task Management Bounded Context
- **Issue-8: Kanban Board Task Board Frontend**
  - *Description*: Build a drag-and-drop Kanban board layout using `@hello-pangea/dnd` for status columns (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`).
  - *Module*: `Tasks` (Frontend)
- **Issue-9: Real-time Collaboration via WebSockets Gateway**
  - *Description*: Create a Socket.io gateway in NestJS to sync user typing indicators and real-time task card movements across the team.
  - *Module*: `Collaboration`, `WebSocket`
- **Issue-10: Task Dependencies Engine**
  - *Description*: Create backend models and validators to prevent cycle dependencies between parent and child tasks.
  - *Module*: `Tasks`
- **Issue-11: Comments Thread Component with Editor**
  - *Description*: Build a rich-text comment box with user tagging (`@mention`) and attachment previews.
  - *Module*: `Comments`
- **Issue-12: Activity Timeline Generator**
  - *Description*: Develop a repository event listener that logs audits of task state changes, descriptions, and assignees into a timeline feed.
  - *Module*: `Activity Timeline`

### 5. Client Portal & Feedback Context
- **Issue-13: Client Portal Authentication Isolation**
  - *Description*: Create a restricted route guard matching the `CLIENT` role that encapsulates client access exclusively to shared client portal workspace folders.
  - *Module*: `Client Portal`
- **Issue-14: High-Resolution Visual Feedback Tool**
  - *Description*: Create a client portal component that captures screenshots of the current workspace view and matches them to a feedback ticket.
  - *Module*: `Feedback`

### 6. Billing & Subscription Context
- **Issue-15: Stripe Webhook Integration**
  - *Description*: Implement Stripe checkout sessions, portal redirection, and secure webhook handler to sync organization subscription status.
  - *Module*: `Billing`
- **Issue-16: Usage-Based Seat Billing Engine**
  - *Description*: Build an automated cron job utilizing BullMQ that counts active users per organization and reports usage metrics to Stripe.
  - *Module*: `Billing`, `Queue`

---

## 🟢 Low Priority Tasks

### 7. Notifications & Integration Context
- **Issue-17: Customizable Notification Preferences**
  - *Description*: Create a user preferences settings panel controlling push, email, and slack notifications per event type.
  - *Module*: `Notifications`, `Settings`
- **Issue-18: Outgoing Slack Webhooks Integration**
  - *Description*: Enable workspace integration settings where teams can define webhooks to receive project alerts.
  - *Module*: `Integrations`

### 8. Support Bounded Context
- **Issue-19: Support Ticket Queue Dashboard**
  - *Description*: Create an admin support panel for workspace owners to filter, assign, and reply to client inquiries.
  - *Module*: `Support`

### 9. Auditing & Diagnostics
- **Issue-20: Enterprise Audit Logging Interceptor**
  - *Description*: Build a NestJS global interceptor that logs write operations, IP addresses, and user agents to `tb_audit_logs`.
  - *Module*: `Audit Logs`
