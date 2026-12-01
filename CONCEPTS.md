# Concept answers

### 1. Authentication vs authorization

Authentication checks who the user is. In my app the user logs in with email and password, and the server checks the password with bcrypt and gives a JWT token. Authorization checks what the user is allowed to do. For example, a customer cannot open the admin APIs, and can only see their own orders. If the user is not logged in, the server returns 401. If they are logged in but not allowed, it returns 403. The React protected route only hides pages; the real check happens on the server.

### 2. How a JWT works, and where to store it

A JWT has three parts: header, payload (user id, role, expiry) and a signature made with a secret key that only the server knows. If someone changes the token, the signature does not match, so the server rejects it. localStorage is easy but any script can read it, so an XSS bug can steal the token. Memory is safe but the token is lost on refresh. I used an httpOnly cookie, which JavaScript cannot read. To protect against CSRF I used SameSite=Lax and CORS that allows only my frontend.

### 3. Why WebSocket instead of polling

With polling, the browser asks the server again and again for the new location. Most requests return nothing new, and updates come late. With a WebSocket, one connection stays open and the server pushes the location every 3 seconds as soon as it has it. This means fewer requests and smoother movement on the map. Socket.IO also reconnects automatically and uses rooms, so each update goes only to the people watching that order.

### 4. SQL vs MongoDB vs SQLite

Users, restaurants, orders and payments are connected to each other, so a relational SQL database is a good fit. It gives foreign keys and transactions. For example, at checkout the order is saved and the cart is emptied together, or nothing is saved. MongoDB is good for lots of simple data written fast, like location pings. SQLite is a small database stored in one file, with no separate server, so it is good for demos, testing and small apps like this one.

### 5. Making sure a payment is real

I never trust the browser. The browser does not send the amount; the server calculates the total itself from menu prices and the delivery fee. After payment, the server checks with the payment provider that the order id matches, the amount matches and the status is "paid". Only then is the order marked PAID. The same payment is never counted twice. In my demo the payment is in mock mode, so no real money is used.

### 6. Three security risks and how I prevented them

- Broken access control: the server checks the role on every request. Users can only see their own orders, cart and addresses.
- XSS and token theft: React escapes text before showing it, and the token is in an httpOnly cookie that scripts cannot read. Helmet adds secure headers.
- Bad input and SQL injection: every input is validated with Zod, and all SQL queries use parameters, so user input cannot change a query. Passwords are stored as bcrypt hashes.

### 7. Microservices

Microservices means splitting one big app into small services, each with its own job and its own data, for example an Auth service and an Order service. The advantage is that each service can be scaled and deployed on its own. For example, the tracking service can run more copies because it gets more traffic. The disadvantage is more complexity: services talk over the network, calls can fail, and deployment and debugging become harder. For a small team, one app (a monolith) is simpler.

### 8. Three AWS services for Shramii

- S3 + CloudFront: host the React build files and serve them fast through a CDN.
- ECS or EC2 with a Load Balancer: run the Node.js API and WebSocket server.
- RDS (PostgreSQL): a managed database with backups.

I would also keep secrets like the JWT secret in AWS Secrets Manager.

### 9. Unit test vs integration test

A unit test checks one small part alone. For example, my OrderList test checks that the order list shows the right rows, statuses and prices, without a server. An integration test checks many parts working together. For example, my API test sends real requests through Express, login, role checks and the database, and checks the full order flow from CREATED to DELIVERED. My Playwright test is end-to-end: a real browser logs in and creates an order.

### 10. An unnecessary React re-render and how I avoided it

The location comes every 3 seconds. If I saved it in state and passed it to the map, the whole map would re-render each time. Instead, I created the marker once and only move it with marker.setLatLng(), and I wrapped the map in React.memo. I measured it: with 10 location updates, the map rendered only 1 time instead of 11.

### 11. AI-generated code that I changed

The AI-generated server shutdown used httpServer.close(). When I stopped the server while testing, the map still showed "Live", because the old WebSocket connections stayed open. I changed it to io.close(), which closes all sockets, and made the heartbeat shorter so a lost connection is noticed in about 15 seconds. Now the app shows "Connection lost, reconnecting…" and goes back to Live when the server returns.
