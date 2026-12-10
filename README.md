# automation-ahh

A Next.js application built with TypeScript, Prisma (PostgreSQL), Better Auth, tRPC, TanStack React Query, and Tailwind CSS.

## Prerequisites

- **Node.js** 20 or later
- **npm**
- **PostgreSQL** database

## Running Locally

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and fill in your values:

   ```bash
   cp .env.example .env
   ```

   Update `.env` with your PostgreSQL connection string and Better Auth settings:

   ```env
   # database
   DATABASE_URL=postgresql://user:password@localhost:5432/mydb

   # better auth
   BETTER_AUTH_SECRET=some_secret_key
   BETTER_AUTH_URL=http://localhost:3000
   ```

3. **Run database migrations**

   Apply the Prisma migrations to your database:

   ```bash
   npx prisma migrate dev
   ```

4. **Start the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Running with Docker

1. **Start the containers**

   ```bash
   docker compose up --build
   ```

   This starts a PostgreSQL 16 database (`db`) and the Next.js application (`app`), automatically runs `prisma migrate deploy`, and serves the app at [http://localhost:3000](http://localhost:3000).

2. **Stop the containers**

   ```bash
   docker compose down
   ```

## Available Scripts

- `npm run dev` — Start the Next.js development server with Turbopack
- `npm run build` — Build the application for production
- `npm run start` — Start the production server
- `npm run lint` — Run Biome checks
- `npm run format` — Format code with Biome
