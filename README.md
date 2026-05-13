# RescueOps / oMEfi

A modern emergency response and victim tracking application built with React, Express, and PostgreSQL.

## 🚀 Getting Started

Follow these steps to set up and run the project locally.

### 1. Prerequisites
- **Node.js** (v18 or higher recommended)
- **PostgreSQL** (running locally or accessible via URL)

### 2. Installation
Install the project dependencies using npm:
```bash
npm install
```

### 3. Environment Configuration
Copy the example environment file and update it with your database credentials:
```bash
cp .env.example .env
```
Edit `.env` and set your `DATABASE_URL` (e.g., `postgresql://user:password@localhost:5432/dbname`).

### 4. Database Setup
Initialize the database schema and seed it with initial data:
```bash
# Push the schema to the database
npm run db:push

# Seed the database with initial victim and user data
npm run db:seed
```

### 5. Running the Application
You need to run both the backend server and the frontend client simultaneously.

#### Start the Backend Server
```bash
npm run server
```

#### Start the Frontend Client
```bash
npm run dev
```
The application will be available at [http://localhost:5173](http://localhost:5173).

## 🛠️ Additional Tools

### UI State Management (Undo/Redo)
The project includes a custom script to switch between two UI states: **RescueOps** (original) and **oMEfi** (modified).
- To switch to the original state: `npm run undo`
- To switch to the modified state: `npm run redo`

### Database Management
- **Drizzle Studio**: To view and edit your database data in a GUI:
  ```bash
  npm run db:studio
  ```
