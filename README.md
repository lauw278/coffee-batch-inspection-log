# Coffee Batch Inspection Log

A web-based application for recording, managing, and monitoring coffee batch inspection results. The project is designed to help coffee businesses organize batch information and quality measurements in one place.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?logo=vercel)](https://coffee-batch-inspection-log-git-version-2-coffeebatchlauw.vercel.app/)
[![PHP](https://img.shields.io/badge/Backend-PHP-777BB4?logo=php&logoColor=white)](https://www.php.net/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Neon](https://img.shields.io/badge/Hosted%20Database-Neon-00E599)](https://neon.tech/)
[![Vercel](https://img.shields.io/badge/Deployment-Vercel-black?logo=vercel)](https://vercel.com/)

**Live application:** [Coffee Batch Inspection Log](https://coffee-batch-inspection-log-git-version-2-coffeebatchlauw.vercel.app/)

**Repository:** [lauw278/coffee-batch-inspection-log](https://github.com/lauw278/coffee-batch-inspection-log)

**Development branch:** `version-2`

---

## Contents

- [Project Overview](#project-overview)
- [Objectives](#objectives)
- [Key Features](#key-features)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Database Design](#database-design)
- [API Endpoints](#api-endpoints)
- [Getting Started](#getting-started)
- [Deployment Configuration](#deployment-configuration)
- [Branding Direction](#branding-direction)
- [Possible Future Improvements](#possible-future-improvements)

## Project Overview

Coffee Batch Inspection Log is a web application for keeping structured records of coffee batches and their inspection results. It provides a central place to create, view, update, and delete batch records, while also presenting quality-related summaries.

The application is intended to support a more organized inspection workflow. Each record can contain information about the coffee's origin and processing method, inspection date, quality status, physical measurements, defect counts, screen size, cupping score, SCA grade, and additional notes.

## Objectives

1. Digitize coffee batch inspection records.
2. Keep batch and inspection information in a structured relational database.
3. Make it easier to review and update stored batch records.
4. Classify inspection outcomes using clear quality statuses.
5. Present summary information through analytics and quality-monitoring endpoints.
6. Demonstrate the integration of a PHP web application with PostgreSQL and cloud deployment services.

## Key Features

- **Batch record management:** Create, view, update, and delete coffee batch records.
- **Batch identification:** Assign each batch a unique batch code.
- **Coffee origin and processing details:** Store origin and processing-method information.
- **Inspection measurements:** Record moisture content, water activity, primary and secondary defects, screen size, and cupping score.
- **Quality classification:** Record a status of `Passed`, `Needs Review`, or `Failed`.
- **Additional inspection notes:** Store SCA grade and written observations.
- **Analytics:** Retrieve summary information about stored inspection records.
- **Quality monitoring:** Retrieve quality-monitoring information through a dedicated API endpoint.
- **Database initialization:** The application initializes the `coffee_batches` table and adds supported columns when the database connection is available.

## Screenshots

### Batch Records

<img width="1900" height="920" alt="Screenshot 2026-12-09 095538" src="https://github.com/user-attachments/assets/28cc2f0b-683d-420f-80c7-c7e9bf1d147a" />

<img width="1911" height="883" alt="Screenshot 2026-12-09 095640" src="https://github.com/user-attachments/assets/2c5ea803-ec5b-42c5-a667-2e671174c855" />

<img width="1917" height="937" alt="Screenshot 2026-12-09 095603" src="https://github.com/user-attachments/assets/4cca60b1-779e-423b-acab-ea4a07bb7af2" />

<img width="1914" height="882" alt="image" src="https://github.com/user-attachments/assets/10f7e5cc-d27f-4187-b980-e893b99869f8" />

<img width="1790" height="803" alt="image" src="https://github.com/user-attachments/assets/f1a6cf5b-6df9-4425-a258-09effb6f7bbb" />


### Dashboard

![Coffee batch dashboard](https://github.com/user-attachments/assets/e8fc6ad1-f80e-4fc4-bbf7-225cbafc1501)

### Quality Monitoring

![Coffee quality monitoring](https://github.com/user-attachments/assets/435f4274-339f-4917-89e4-2cc331dff5eb)

## Technology Stack

| Component | Technology | Purpose |
|---|---|---|
| Frontend | HTML5, CSS3, JavaScript | User interface and browser-side interactions |
| Backend | PHP | Application routing and server-side logic |
| Database access | PDO | Connects PHP to PostgreSQL |
| Database | PostgreSQL | Stores coffee batch and inspection records |
| Hosted database | Neon | Managed cloud PostgreSQL database |
| Application hosting | Vercel | Hosts the web application |
| Version control | Git and GitHub | Source-code management |

## System Architecture

The application uses a simple web-and-database architecture:

1. **User interface:** Users access the application through a web browser.
2. **PHP application:** The PHP entry point receives requests, routes them to the appropriate controller methods, and returns HTML or JSON responses.
3. **Database connection:** PHP uses PDO with the PostgreSQL driver to communicate with the database.
4. **Cloud services:** Vercel hosts the application, while Neon provides the PostgreSQL database.

The database connection is configured through the `DATABASE_URL` environment variable. Separate `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, and `DB_SSL` variables are also supported for configurations that do not use a connection URL.

## Database Design

The main table is named `coffee_batches`. It stores the following fields:

| Field | Description |
|---|---|
| `id` | Primary key for the record |
| `batch_code` | Unique identifier for a coffee batch |
| `coffee_origin` | Origin of the coffee |
| `processing_method` | Coffee processing method |
| `inspection_date` | Date of inspection |
| `quality_status` | `Passed`, `Needs Review`, or `Failed` |
| `moisture_content` | Recorded moisture content |
| `water_activity` | Recorded water activity |
| `primary_defects` | Number of primary defects |
| `secondary_defects` | Number of secondary defects |
| `screen_size` | Recorded screen size |
| `cupping_score` | Recorded cupping score |
| `sca_grade` | SCA grade information |
| `notes` | Additional inspection notes |
| `created_at` | Record creation timestamp |

The application creates the table if it does not exist and includes supported column additions for an existing table.

## API Endpoints

The PHP application exposes the following routes:

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Serves the application page |
| `GET` | `/health` | Checks application and database health |
| `GET` | `/api/batches` | Retrieves all batch records |
| `POST` | `/api/batches` | Creates a batch record |
| `GET` | `/api/batches/code/{code}` | Retrieves a batch by its batch code |
| `PUT` | `/api/batches/{id}` | Updates a batch record |
| `DELETE` | `/api/batches/{id}` | Deletes a batch record |
| `GET` | `/api/analytics` | Retrieves inspection analytics |
| `GET` | `/api/quality-monitoring` | Retrieves quality-monitoring information |

## Getting Started

### Prerequisites

- PHP with the PDO and PostgreSQL (`pdo_pgsql`) extensions enabled
- A PostgreSQL database
- Git

### 1. Clone the repository

```bash
git clone https://github.com/lauw278/coffee-batch-inspection-log.git
cd coffee-batch-inspection-log
git checkout version-2
```

### 2. Configure the database connection

Use `.env.example` as a reference for the required configuration:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require
```

Alternatively, configure the individual `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, and `DB_SSL` environment variables.

Set these values in your local environment or hosting provider. The application reads environment variables; do not assume that a local `.env` file is loaded automatically.

**Security:** Never commit real database credentials, passwords, or secret environment variables to GitHub.

### 3. Start the local PHP development server

From the repository root, run:

```bash
php -S localhost:8000 api/index.php
```

Then open [http://localhost:8000](http://localhost:8000) in your browser.

Make sure the PostgreSQL database is running and the database environment variables are configured before testing database-backed features.

### 4. Check the application health

Open:

```text
http://localhost:8000/health
```

The health endpoint can be used to check whether the application can reach its database.

## Deployment Configuration

The intended cloud deployment uses:

| Service | Responsibility |
|---|---|
| Vercel | Application hosting |
| Neon | Managed PostgreSQL database |

Configure the Neon PostgreSQL connection string as the `DATABASE_URL` environment variable in the matching Vercel project. Keep the value private and redeploy after changing environment variables.

**Deployment URL:** [Open the application](https://coffee-batch-inspection-log-git-version-2-coffeebatchlauw.vercel.app/)

A deployment URL being accessible does not by itself confirm that database operations are working. Use the `/health` endpoint and test creating and retrieving a batch to verify the full application-to-database connection.

## Branding Direction

A proposed visual identity for a coffee-shop presentation concept is inspired by Chinese Southeast Asian neighbourhood coffee shops (kopitiam / kedai kopi), rather than a contemporary Chinese tea house.

Suggested creative direction:

- **Atmosphere:** Nostalgic, welcoming, and familiar, inspired by traditional Chinese-Indonesian and Southeast Asian coffee-shop interiors.
- **Palette:** Warm cream, deep red, dark coffee brown, and aged wood.
- **Visual elements:** Traditional signboards, red lanterns, wooden furniture, floral porcelain cups, and classic kopi menu typography.
- **Bilingual identity:** Chinese characters paired with clear English or Indonesian wording.
- **Concept name explored:** `Jing Coffee (景咖啡)`.

This is a branding direction explored for the presentation and is not a claim that a separate café brand or all of these visual elements have already been implemented in the application interface.

## Possible Future Improvements

- Export inspection records and reports.
- Add more advanced filtering and search.
- Improve analytics and historical trend visualizations.
- Add image attachments for inspection evidence.
- Explore computer-vision-assisted coffee defect classification.
- Add role-based access control if user accounts become part of the project requirements.

## Project Information

- **Project:** Coffee Batch Inspection Log
- **Repository owner:** `lauw278`
- **Repository:** [github.com/lauw278/coffee-batch-inspection-log](https://github.com/lauw278/coffee-batch-inspection-log)
- **Development branch:** `version-2`
- **Application hosting:** Vercel
- **Database:** PostgreSQL on Neon

---

*Developed as an application-development project focused on coffee batch record management, inspection data, relational database integration, and cloud deployment.*
