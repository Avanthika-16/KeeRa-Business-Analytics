# KeeRa Business Analytics

### Business Intelligence & Profitability Analytics Platform

A web-based Business Intelligence platform designed to help organizations monitor financial performance, analyze profitability, evaluate project performance, manage business costs, and make data-driven decisions.

---

## Project Overview

KeeRa Business Analytics provides a centralized platform for analyzing business performance across multiple dimensions, including projects, clients, services, regions, sales, and operational expenses.

The platform transforms business data into meaningful insights through interactive dashboards, financial analytics, profitability comparisons, and intelligent business recommendations.

It aims to improve financial visibility, support strategic planning, and simplify business decision-making.

---

## Key Features

### 1. Business Overview
- Centralized business performance dashboard.
- Total revenue tracking.
- Overall cost and profit monitoring.
- Profit margin analysis.
- Business performance summaries.

### 2. Project Profitability
- Individual project revenue analysis.
- Project-wise cost calculations.
- Profit and margin comparisons.
- Project performance monitoring.

### 3. Client Intelligence
- Client-wise revenue analysis.
- Client profitability comparisons.
- Identification of high-value clients.
- Client performance monitoring.

### 4. Service Performance
- Service-wise revenue analysis.
- Profitability comparisons.
- Service contribution analysis.

### 5. Sales Pipeline
- Sales opportunity monitoring.
- Deal and quotation management.
- Negotiation and discount tracking.
- Sales performance analysis.

### 6. Cost Analysis
- Employee expenses.
- Infrastructure expenses.
- Operational expenses.
- Software expenses.
- Other business expenses.
- Budget versus actual cost comparison.

### 7. Smart Insights
- Business performance insights.
- Profitability observations.
- Cost-related analysis.
- Data-driven recommendations.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js |
| Build Tool | Vite |
| Backend | Python |
| Backend Framework | FastAPI |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| API Architecture | REST API |
| Styling | CSS |
| Version Control | Git & GitHub |

---

## System Architecture

```text
                 USER
                   |
                   v
            REACT FRONTEND
                 VITE
                   |
                   v
              REST APIs
                   |
                   v
              FASTAPI
               BACKEND
                   |
                   v
              SQLALCHEMY
                   |
                   v
              POSTGRESQL
                DATABASE
```

The frontend communicates with the backend through REST APIs. The backend processes business information, interacts with PostgreSQL, and provides analytical results to the frontend.

---

## Project Structure

```text
KeeRa-Business-Analytics/
│
├── backend/
│   ├── main.py
│   ├── database.py
│   ├── auth.py
│   └── requirements.txt
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   │
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

---

## Installation and Setup

### Prerequisites

Install the following before running the project:

- Python 3.10 or above
- Node.js
- npm
- PostgreSQL
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Avanthika-16/KeeRa-Business-Analytics.git
```

Navigate into the project directory:

```bash
cd KeeRa-Business-Analytics
```

### 2. Backend Setup

Navigate to the backend folder:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate the virtual environment on Windows:

```bash
venv\Scripts\activate
```

Install the required Python packages:

```bash
pip install -r requirements.txt
```

### 3. Database Configuration (Neon)

This project is configured to use Neon PostgreSQL through the `DATABASE_URL`
environment variable. The linked Neon project is:

- Organization ID: `org-purple-cherry-80384918`
- Project ID: `rough-sound-66645937`
- Branch: `production`

From the repository root, link the project and pull its environment variables:

```bash
npx neon@latest link --org-id org-purple-cherry-80384918 --project-id rough-sound-66645937 --branch production -y
```

The Neon CLI links the project and pulls `DATABASE_URL` (pooled) and
`DATABASE_URL_UNPOOLED` (direct) into a local `.env` or `.env.local` file.
The backend automatically loads these files and uses `DATABASE_URL` for normal
application traffic. If the CLI asks you to authenticate, complete Neon sign-in
in your browser.

The authentication module also requires a private `JWT_SECRET`. Generate one
locally and add it to the same local env file:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

For manual setup, copy `backend/.env.example` to `backend/.env`, set
`DATABASE_URL` to the pooled connection string from the Neon Console, and set
`JWT_SECRET` to a newly generated random value. Use the direct connection
string (`DATABASE_URL_UNPOOLED`) for migrations and administrative tasks.

For deployment (Render, Railway, or another host), add `DATABASE_URL` and
`JWT_SECRET` as backend environment variables. Do not commit real connection
strings, passwords, or `.env` files to GitHub.

### 4. Start the Backend Server

From the backend directory, run:

```bash
uvicorn main:app --reload
```

The backend server will run at:

http://localhost:8000

### 5. Frontend Setup

Open a new terminal.

Navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend development server:

```bash
npm run dev
```

The frontend will be available at:

http://localhost:5173

---

## Application Access – Localhost

Once both development servers are running, access the application using these URLs:

| Component | Localhost URL |
|---|---|
| Frontend Application | http://localhost:5173 |
| Backend Server | http://localhost:8000 |
| API Documentation (Swagger UI) | http://localhost:8000/docs |
| API OpenAPI Schema | http://localhost:8000/openapi.json |

**Note:** These URLs are accessible only on the local machine while the corresponding servers are running.

---

## Deployment (Vercel + Render + Neon)

### 1. Deploy the FastAPI backend on Render

1. Import this GitHub repository in [Render](https://render.com/).
2. Render detects the root `render.yaml` blueprint and creates the FastAPI web service.
3. Set these environment variables in the Render service:
   - `DATABASE_URL`: Neon pooled connection string for the `production` branch.
   - `JWT_SECRET`: a random secret of at least 32 characters.
   - `INITIAL_ADMIN_EMAIL`: email for the first administrator.
   - `INITIAL_ADMIN_PASSWORD`: unique password of at least 12 characters.
   - `FRONTEND_ORIGINS`: the exact Vercel frontend origin after frontend deployment.
4. Deploy and check the `/health` endpoint.

The backend's `/health` endpoint is configured as the Render health check.

### 2. Deploy the React frontend on Vercel

1. Import this repository in [Vercel](https://vercel.com/).
2. Set the Root Directory to `frontend`.
3. Vercel uses Vite, with Build Command `npm run build` and Output Directory `dist`.
4. Add the environment variable `VITE_API_BASE_URL` and set it to the deployed Render backend URL (for example, `https://your-api.onrender.com`).
5. Deploy the frontend.

### 3. Finish CORS configuration

Copy the Vercel deployment origin (without a trailing slash) into Render's
`FRONTEND_ORIGINS` variable, then redeploy the backend.

### 4. Create the first administrator

On the first backend startup, the authentication module creates the initial
administrator only when the `users` table is empty and both initial admin
environment variables are set. Keep the password secret. Changing these
environment variables later does not reset an existing account.

Do not commit real credentials or `.env` files to GitHub.

---

## API Modules

The backend provides API functionality for:

- Dashboard Summary
- Project Profitability
- Client Profitability
- Service Performance
- Regional Profitability
- Sales Pipeline
- Cost Breakdown
- Profitability Insights
- Sales Trends

API endpoints can be explored through FastAPI Swagger documentation.

**Swagger URL:** http://localhost:8000/docs

---

## Database

KeeRa Business Analytics uses PostgreSQL for structured business data management.

The database supports information related to:

- Clients
- Projects
- Revenue
- Expenses
- Profitability
- Sales opportunities
- Cost categories

Database credentials and backup files are excluded from the public repository.

---

## Project Objectives

1. Centralize business performance information.
2. Improve visibility into project profitability.
3. Analyze client and service performance.
4. Identify major cost contributors.
5. Support financial and operational decision-making.
6. Provide actionable insights through business analytics.
7. Improve business planning through data-driven evaluation.

---

## Future Enhancements

- Advanced predictive business analytics.
- Automated financial reporting.
- Enhanced data visualization.
- Advanced financial forecasting.
- Expanded business intelligence capabilities.

---

## Author

**Avanthika Sathish**

GitHub: [Avanthika-16](https://github.com/Avanthika-16)

Project Repository: [KeeRa Business Analytics](https://github.com/Avanthika-16/KeeRa-Business-Analytics)

---

## License

No separate open-source license has currently been specified for this project.
