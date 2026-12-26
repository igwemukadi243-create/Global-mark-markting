# Global Mark — Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Identity Isolation (`users/{userId}`)**: A user can only read, create, update, or delete their own profile document (`uid == request.auth.uid`). No client can read another user's email or WhatsApp number. Only the verified Admin can list all users.
2. **No Self-Assigned Privileges**: Users cannot set `role`, `isAdmin`, or write to `/admins/{userId}`. Admin identity is verified exclusively via `request.auth.token.email == 'wumbacarine8@gmail.com' && request.auth.token.email_verified == true` or server-managed `/admins/{uid}` marker doc.
3. **Order Integrity (`orders/{orderId}`)**:
   - Every order must start with `status: 'En attente'` and `userId == request.auth.uid`.
   - Clients can only list orders where `resource.data.userId == request.auth.uid`.
   - Clients cannot modify an order's `status`, `adminNote`, `adLink`, `prix`, or `userId` after creation. Only the verified Admin can verify payment or advance status (`En attente` -> `Paiement vérifié` -> `En cours` -> `Publiée`).
   - Network list (`nets`) is strictly bounded to `1..4` string elements.
4. **Private Conversation Gate (`conversations/{conversationId}` & `/messages/{messageId}`)**:
   - `conversationId` matches the client's UID.
   - Messages require the parent conversation document to exist (`exists(...)`).
   - Only the owning client (`senderRole == 'client'`) or verified Admin (`senderRole == 'admin'`) can read, list, or create messages.
   - Messages are immutable (`allow update: if false`).
5. **Strict Timestamps & Schema Enforcement**:
   - Every `create` enforces `createdAt == request.time`.
   - Every `update` enforces `updatedAt == request.time` and `createdAt == existing().createdAt`.
   - Every string enforces explicit `.size()` bounds. Strict `hasAll` / `hasOnly` blocks shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/u1` or `/orders/GM-1234`.
2. Client A attempting `get` on `/users/clientB` (PII theft).
3. Client A attempting blanket `list` on `/orders` without `where('userId', '==', clientA)`.
4. Client A creating `/orders/GM-1001` with `userId: 'clientB'` (identity spoofing).
5. Client A creating `/orders/GM-1002` with `status: 'Publiée'` (payment bypass).
6. Client A updating their own order to set `status: 'Paiement vérifié'` (privilege escalation).
7. Shadow field injection on `/users/u1` (`{ ...validUser, isAdmin: true }`).
8. Unverified email claim spoofing (`email: 'wumbacarine8@gmail.com', email_verified: false`).
9. Client A injecting a message into `/conversations/clientB/messages/m1` (cross-tenant chat injection).
10. Client A forging `senderRole: 'admin'` in their own conversation message.
11. Resource poisoning with a 2000-character document ID or 5000-character `prod` string.
12. Creating an order with client-forged `createdAt` timestamp instead of `request.time`.
