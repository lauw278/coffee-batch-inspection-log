# Coffee Quality Intelligence
## Coffee Batch Inspection Log & Quality Monitoring System

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?logo=vercel)](https://coffee-batch-inspection-log-git-version-2-coffeebatchlauw.vercel.app/)
[![Python](https://img.shields.io/badge/Python-3.12-blue?logo=python)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Backend-Flask-lightgrey?logo=flask)](https://flask.palletsprojects.com/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-316192?logo=postgresql)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Containerization-Docker-2496ED?logo=docker)](https://www.docker.com/)

**Live Website:** [https://coffee-batch-inspection-log-git-version-2-coffeebatchlauw.vercel.app/](https://coffee-batch-inspection-log-git-version-2-coffeebatchlauw.vercel.app/)

**GitHub Repository:** https://github.com/lauw278/coffee-batch-inspection-log



## 1. Project Overview

Coffee Quality Intelligence is a web-based coffee batch inspection and quality monitoring application designed to organize coffee inspection records and provide structured visibility into coffee quality performance.

The application provides a centralized platform for recording coffee batch information, tracking inspection outcomes, and monitoring quality-related data through a dashboard.

The project demonstrates the integration of backend development, relational database management, frontend development, containerization, and cloud deployment.
<img width="1883" height="855" alt="batch-records-v2 png" src="https://github.com/user-attachments/assets/4f074c4f-97dc-4800-97e1-880d15ce018e" />

## Project Documentation

For a detailed explanation of the development process, system architecture, database design, backend implementation, Docker configuration, cloud deployment, and testing, please read the technical article below:

**Technical Article:** [Building a Coffee Batch Inspection and Quality Monitoring System with Flask, PostgreSQL, Docker, and Vercel](https://dev.to/matthew_yosea_46eed95200e/designing-a-coffee-batch-inspection-log-with-flaskpostgresqland-docker-12od)
## 2. Key Features

- **Batch Inspection Management:** Record and manage coffee batch inspection information.
- **Coffee Origin Tracking:** Organize batches according to their coffee origins.
- **Processing Method Tracking:** Record processing methods such as Washed, Natural, and Honey.
- **Quality Status Classification:** Categorize inspection results into Passed, Needs Review, and Failed.
- **Quality Monitoring Dashboard:** Present quality-related information through dashboard visualizations.
- **Inspection Analytics:** Provide analytical information about quality distribution, inspection performance, and trends.
- **REST API Integration:** Retrieve batch records and analytical information through backend API endpoints.
- **Persistent Database:** Store inspection records using PostgreSQL.
- **Cloud Deployment:** Make the application accessible through a publicly available HTTPS deployment.
<img width="1905" height="930" alt="dashboard-v2 png" src="https://github.com/user-attachments/assets/e8fc6ad1-f80e-4fc4-bbf7-225cbafc1501" />

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python 3.12, Flask |
| Database | PostgreSQL 16 |
| Containerization | Docker |
| Container Orchestration | Docker Compose |
| Deployment Platform | Vercel |
| Hosted Database | PostgreSQL-compatible cloud database |
| Version Control | Git and GitHub |
<img width="1582" height="847" alt="quality-monitoring-v2 png" src="https://github.com/user-attachments/assets/435f4274-339f-4917-89e4-2cc331dff5eb" />

## 4. System Architecture

The application follows a web application architecture consisting of three main layers:

**Frontend Layer**
- HTML, CSS, and JavaScript.
- User interface for managing inspection records.
- Dashboard for presenting quality monitoring information.

**Backend Layer**
- Python and Flask.
- Handles application routes and business logic.
- Provides REST API endpoints.
- Processes database requests.

**Database Layer**
- PostgreSQL.
- Stores coffee batch inspection records.
- Maintains structured inspection information.

The application can run locally through Docker Compose and is also deployed through Vercel with a hosted PostgreSQL database.

## 5. Database Structure

The primary database table is `coffee_batches`.

| Field | Description |
|---|---|
| batch_code | Unique coffee batch identifier |
| coffee_origin | Origin of the coffee |
| processing_method | Coffee processing method |
| inspection_date | Date of inspection |
| quality_status | Inspection result |
| notes | Additional inspection observations |
| created_at | Record creation timestamp |

Supported quality statuses:
- Passed
- Needs Review
- Failed

## 6. API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/health` | GET | Application and database health check |
| `/api/batches` | GET | Retrieve coffee inspection records |
| `/api/analytics` | GET | Retrieve quality analytics |
| `/api/quality-monitoring` | GET | Retrieve quality monitoring information |

## 7. Local Installation

### Prerequisites

- Python 3.12
- Docker Desktop
- Docker Compose
- Git

### Clone the Repository

```bash
git clone https://github.com/lauw278/coffee-batch-inspection-log.git
cd coffee-batch-inspection-log
git checkout version-2
```

### Configure Environment Variables

Create your local environment configuration using `.env.example` as a reference.

Configure the PostgreSQL database connection using `DATABASE_URL`.

Do not commit real database credentials or secret environment variables to GitHub.

### Run with Docker Compose

```bash
docker compose up -d --build
```

### Access the Application

Open:

http://localhost:5001

### Verify Application Health

```bash
curl http://localhost:5001/health
```

## 8. Cloud Deployment

The application is deployed through Vercel and uses a hosted PostgreSQL database.

**Production-style public demo:**

https://coffee-batch-inspection-log-git-version-2-coffeebatchlauw.vercel.app/

The deployment demonstrates:
- Public HTTPS accessibility.
- Cloud-hosted application execution.
- Hosted PostgreSQL connectivity.
- Environment-based database configuration.
- GitHub-integrated deployment workflow.

## 9. Project Objectives

This project was developed to demonstrate practical knowledge and implementation of:

1. Full-stack web application development.
2. Backend API development using Python Flask.
3. Relational database design and integration.
4. Containerization using Docker.
5. Application deployment using cloud infrastructure.
6. Quality data monitoring and analytics.
7. Version control and software project documentation.

## 10. Future Improvements

Potential future development includes:

- Coffee defect classification using computer vision.
- Automated coffee quality assessment.
- Image-based inspection and ripeness detection.
- Advanced quality analytics and reporting.
- Exportable inspection reports.
- More comprehensive monitoring and data visualization.

## 11. Project Information

**Project Name:** Coffee Quality Intelligence – Coffee Batch Inspection Log

**Repository Owner:** lauw278

**Development Branch:** version-2

**Repository:** https://github.com/lauw278/coffee-batch-inspection-log

**Live Application:** https://coffee-batch-inspection-log-git-version-2-coffeebatchlauw.vercel.app/

---

*Developed as a practical full-stack software engineering project focused on coffee batch inspection, quality monitoring, database integration, and cloud deployment.*
