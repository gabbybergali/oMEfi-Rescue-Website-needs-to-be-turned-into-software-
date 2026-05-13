# oMEfi Backend Server

The backend service for the oMEfi Emergency Command Center, providing a real-time API for managing victims, alerts, and user data.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- [PostgreSQL](https://www.postgresql.org/) database

## Getting Started

### 1. Install Dependencies

Navigate to the server directory and install the necessary packages:

```bash
npm install
```

### 2. Environment Setup

Create a `.env` file in the `server/` directory and add your database connection string and desired port:

```env
DATABASE_URL=postgres://username:password@localhost:5432/omefi_db
PORT=3000
```

### 3. Database Schema

Ensure your database schema is up-to-date using Drizzle ORM. If you have migrations set up:

```bash
npx drizzle-kit push:pg
```

### 4. Seed the Database

Populate the database with initial victim data and admin users:

```bash
npx ts-node db/seed.ts
```

### 5. Start the Server

Run the server in development mode:

```bash
npm run dev
# OR manually
npx ts-node index.ts
```

The server will be available at `http://localhost:3000`.

## API Endpoints

- `GET /health` - Server status check
- `GET /victims` - Retrieve all victim records
- `POST /victims` - Create a new victim alert
- `PUT /victims/:id` - Update victim status/details
- `DELETE /victims/:id` - Remove a victim record
- `GET /users` - Manage registered users

## Real-time Updates

This server uses **Socket.io** for real-time notifications. Clients connected to the server will receive the following events:
- `victim:created`
- `victim:updated`
- `victim:deleted`
