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

## Background Jobs (Inngest)

This project uses **Inngest** for background jobs. Run the Inngest dev server in a Docker container rather than installing/running the CLI locally:

```bash
docker run --rm -p 8288:8288 inngest/inngest \
  inngest dev -u http://host.docker.internal:3000/api/inngest
```

Then open the Inngest Dev Server UI at [http://localhost:8288](http://localhost:8288).

## Available Scripts

- `npm run dev` — Start the Next.js development server with Turbopack
- `npm run build` — Build the application for production
- `npm run start` — Start the production server
- `npm run lint` — Run Biome checks
- `npm run format` — Format code with Biome
