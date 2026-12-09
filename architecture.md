# Docker Deployment Architecture

The repository contains two separate application paths:

- **Cloud deployment:** PHP application deployed to Vercel and configured for PostgreSQL/Neon.
- **Local container deployment:** Flask application served by Gunicorn and connected to a PostgreSQL container through Docker Compose.

The Docker setup uses the companion Flask interface at `/templates/docker_index.html`. It is intentionally separate from the PHP application's `/templates/index.html`, so restoring the Docker workflow does not replace the current Vercel interface.

```mermaid
flowchart TD
    A["User / Web Browser"] -->|"http://localhost:5001"| B["Docker Host Port 5001"]
    B -->|"Maps to container port 5000"| C["Web Container: Flask + Gunicorn"]
    C -->|"SQL queries via internal Docker network"| D["PostgreSQL Container: Port 5432"]
    D --> E[("Persistent Volume: postgres_data")]
```
