# Docker and Python Setup (Local Class Presentation)

This is the local Docker-based companion setup for the Coffee Batch Inspection Log repository. It is kept separate from the PHP/Vercel deployment.

## Requirements

- Docker Desktop
- Git

## Configure administrator login

Copy `.env.example` to `.env` in the repository root. Set `AUTH_USERNAME`, `AUTH_PASSWORD`, and `AUTH_SESSION_SECRET` to your chosen values. Use the same administrator username and password in the Vercel environment variables. Keep `.env` private; it is ignored by Git.

`AUTH_SESSION_SECRET` must be a long random secret (at least 32 characters). Do not commit real credentials.

## Start the containers

From the repository root:

```bash
docker compose up -d --build
```

Open the Flask application at:

http://localhost:5001

## Check application and database health

http://localhost:5001/health

A healthy response reports that the Flask application is connected to PostgreSQL.

## Useful Docker commands

View running containers:

```bash
docker compose ps
```

View application and database logs:

```bash
docker compose logs -f
```

Stop the containers:

```bash
docker compose down
```

The PostgreSQL data is stored in the `postgres_data` named volume. Do not run `docker compose down -v` unless you intentionally want to delete the stored database volume.

## Separation from the Vercel application

- `app.py` and `templates/docker_index.html` are used by the local Flask/Docker setup.
- `api/index.php`, `config/`, `controllers/`, and `templates/index.html` remain part of the PHP/Vercel application.
- Docker Compose uses its own PostgreSQL container; it does not connect to or overwrite the Neon database.
