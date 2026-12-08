from contextlib import asynccontextmanager
from fastapi import HTTPException, FastAPI, Depends
from auth import install_auth, initialize_auth_database 
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text, inspect
from fastapi.responses import Response
from datetime import date, datetime
import csv
import io
import os
from database import get_db, engine

# ==========================================
# KEERA BUSINESS ANALYTICS
# FASTAPI BACKEND
# ==========================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run all database initialization before accepting requests."""
    add_pipeline_stage_column()
    create_sales_workflow_schema()
    create_project_cost_analysis_schema()
    initialize_auth_database()
    yield


app = FastAPI(
    title="KeeRa Business Analytics",
    description="Business Profitability and Intelligence Platform",
    version="2.1.0",
    lifespan=lifespan,
)
# ==========================================
# SALES PIPELINE + ENQUIRY APPROVAL MIGRATION
# ==========================================

def add_pipeline_stage_column():
    inspector = inspect(engine)

    if "enquiries" in inspector.get_table_names():

        columns = [
            column["name"]
            for column in inspector.get_columns("enquiries")
        ]

        with engine.begin() as connection:

            if "pipeline_stage" not in columns:
                connection.execute(
                    text("""
                        ALTER TABLE enquiries
                        ADD COLUMN pipeline_stage VARCHAR(50)
                    """)
                )

            if "enquiry_approval" not in columns:
                connection.execute(
                    text("""
                        ALTER TABLE enquiries
                        ADD COLUMN enquiry_approval VARCHAR(30)
                        DEFAULT 'Approved'
                    """)
                )

                connection.execute(
                    text("""
                        UPDATE enquiries
                        SET enquiry_approval = 'Pending'
                        WHERE entry_type = 'Client Submission'
                    """)
                )

                connection.execute(
                    text("""
                        UPDATE enquiries
                        SET enquiry_approval = 'Approved'
                        WHERE entry_type = 'Internal Entry'
                    """)
                )

# ==========================================
# CORS CONFIGURATION
# ==========================================

# Keep local development origins and add the deployed frontend domain(s)
# via FRONTEND_ORIGINS (comma-separated, exact origins; no trailing slash).
local_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:5176",
    "http://127.0.0.1:5176",
]
configured_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=local_origins + configured_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
install_auth(app)

# ==========================================
# HOME AND HEALTH
# ==========================================

@app.get("/")
def home():
    return {
        "message": "KeeRa Business Analytics is running!",
        "status": "Success"
    }


@app.get("/health")
def health_check():
    return {
        "status": "Healthy",
        "application": "KeeRa Business Analytics"
    }


# ==========================================
# SHARED PROJECT PROFITABILITY CALCULATION
# ==========================================

PROJECT_PROFITABILITY_QUERY = """
    WITH revenue AS (
        SELECT
            project_id,
            SUM(amount) AS total_revenue
        FROM invoices
        GROUP BY project_id
    ),

    labour AS (
        SELECT project_id, SUM(amount) AS labour_cost
        FROM (
            SELECT t.project_id, (t.hours_worked * e.hourly_cost) AS amount
            FROM timesheets t
            JOIN employees e ON t.employee_id = e.employee_id
            UNION ALL
            SELECT project_id, amount
            FROM keera_expenses
            WHERE project_id IS NOT NULL AND LOWER(category) = 'employee'
        ) labour_records
        GROUP BY project_id
    ),

    expenses AS (
        SELECT project_id, SUM(amount) AS expense_cost
        FROM (
            SELECT project_id, amount FROM project_expenses
            UNION ALL
            SELECT project_id, amount FROM keera_expenses
            WHERE project_id IS NOT NULL
              AND LOWER(category) NOT IN ('employee', 'infrastructure')
        ) recorded_expenses
        GROUP BY project_id
    ),

    infrastructure AS (
        SELECT project_id, SUM(amount) AS infrastructure_cost
        FROM (
            SELECT project_id, amount FROM infrastructure_costs
            UNION ALL
            SELECT project_id, amount FROM keera_expenses
            WHERE project_id IS NOT NULL AND LOWER(category) = 'infrastructure'
        ) infrastructure_records
        GROUP BY project_id
    )

    SELECT
        p.project_id,
        p.project_name,
        p.client_id,
        c.client_name,
        c.region,
        p.service_id,
        s.service_name,

        COALESCE(r.total_revenue, 0) AS total_revenue,
        COALESCE(l.labour_cost, 0) AS labour_cost,
        COALESCE(e.expense_cost, 0) AS expense_cost,
        COALESCE(i.infrastructure_cost, 0) AS infrastructure_cost,

        (
            COALESCE(l.labour_cost, 0)
            + COALESCE(e.expense_cost, 0)
            + COALESCE(i.infrastructure_cost, 0)
        ) AS total_cost,

        (
            COALESCE(r.total_revenue, 0)
            - COALESCE(l.labour_cost, 0)
            - COALESCE(e.expense_cost, 0)
            - COALESCE(i.infrastructure_cost, 0)
        ) AS profit,

        CASE
            WHEN COALESCE(r.total_revenue, 0) > 0
            THEN ROUND(
                (
                    (
                        COALESCE(r.total_revenue, 0)
                        - COALESCE(l.labour_cost, 0)
                        - COALESCE(e.expense_cost, 0)
                        - COALESCE(i.infrastructure_cost, 0)
                    ) / r.total_revenue
                ) * 100,
                2
            )
            ELSE 0
        END AS profit_margin,

        p.status

    FROM projects p

    LEFT JOIN clients c
        ON p.client_id = c.client_id

    LEFT JOIN services s
        ON p.service_id = s.service_id

    LEFT JOIN revenue r
        ON p.project_id = r.project_id

    LEFT JOIN labour l
        ON p.project_id = l.project_id

    LEFT JOIN expenses e
        ON p.project_id = e.project_id

    LEFT JOIN infrastructure i
        ON p.project_id = i.project_id
"""


def get_project_profitability(db):
    query = text(PROJECT_PROFITABILITY_QUERY)

    results = db.execute(query).mappings().all()

    return [dict(row) for row in results]


# ==========================================
# 1. OVERALL BUSINESS PROFITABILITY
# ==========================================

@app.get("/api/profitability")
def get_profitability(db: Session = Depends(get_db)):

    projects = get_project_profitability(db)

    revenue = sum(float(p["total_revenue"]) for p in projects)
    project_cost = sum(float(p["total_cost"]) for p in projects)
    overhead = db.execute(text("SELECT COALESCE(SUM(amount),0) FROM keera_expenses WHERE project_id IS NULL")).scalar() or 0
    cost = project_cost + float(overhead)
    profit = revenue - cost

    margin = (profit / revenue * 100) if revenue > 0 else 0

    return {
        "total_revenue": round(revenue, 2),
        "total_cost": round(cost, 2),
        "total_profit": round(profit, 2),
        "profit_margin": round(margin, 2)
    }


# ==========================================
# 2. PROJECT PROFITABILITY
# ==========================================

@app.get("/api/project-profitability")
def project_profitability(db: Session = Depends(get_db)):

    return get_project_profitability(db)


# ==========================================
# 3. CLIENT PROFITABILITY
# ==========================================

@app.get("/api/client-profitability")
def client_profitability(db: Session = Depends(get_db)):

    projects = get_project_profitability(db)

    query = text("""
        SELECT
            client_id,
            client_name,
            company_name,
            email,
            phone,
            industry,
            region
        FROM clients
        ORDER BY client_name
    """)

    clients = db.execute(query).mappings().all()

    response = []

    for client in clients:

        client_projects = [
            p for p in projects
            if p["client_id"] == client["client_id"]
        ]

        revenue = sum(float(p["total_revenue"]) for p in client_projects)
        cost = sum(float(p["total_cost"]) for p in client_projects)
        profit = revenue - cost

        margin = (profit / revenue * 100) if revenue > 0 else 0

        response.append({
            "client_id": client["client_id"],
            "client_name": client["client_name"],
            "company_name": client["company_name"],
            "email": client["email"],
            "phone": client["phone"],
            "industry": client["industry"],
            "region": client["region"],
            "total_projects": len(client_projects),
            "total_revenue": round(revenue, 2),
            "total_cost": round(cost, 2),
            "total_profit": round(profit, 2),
            "profit_margin": round(margin, 2)
        })

    return response


# ==========================================
# 4. SERVICE PROFITABILITY
# ==========================================

@app.get("/api/service-profitability")
def service_profitability(db: Session = Depends(get_db)):

    projects = get_project_profitability(db)

    query = text("""
        SELECT service_id, service_name
        FROM services
        ORDER BY service_name
    """)

    services = db.execute(query).mappings().all()

    response = []

    for service in services:

        service_projects = [
            p for p in projects
            if p["service_id"] == service["service_id"]
        ]

        revenue = sum(float(p["total_revenue"]) for p in service_projects)
        cost = sum(float(p["total_cost"]) for p in service_projects)
        profit = revenue - cost

        margin = (profit / revenue * 100) if revenue > 0 else 0

        response.append({
            "service_id": service["service_id"],
            "service_name": service["service_name"],
            "total_projects": len(service_projects),
            "total_revenue": round(revenue, 2),
            "total_cost": round(cost, 2),
            "total_profit": round(profit, 2),
            "profit_margin": round(margin, 2)
        })

    return response


# ==========================================
# 5. REGIONAL PROFITABILITY
# ==========================================

@app.get("/api/regional-profitability")
def regional_profitability(db: Session = Depends(get_db)):

    projects = get_project_profitability(db)

    query = text("""
        SELECT
            region,
            COUNT(*) AS total_clients
        FROM clients
        GROUP BY region
        ORDER BY region
    """)

    regions = db.execute(query).mappings().all()

    response = []

    for region in regions:

        region_projects = [
            p for p in projects
            if p["region"] == region["region"]
        ]

        revenue = sum(float(p["total_revenue"]) for p in region_projects)
        cost = sum(float(p["total_cost"]) for p in region_projects)
        profit = revenue - cost

        margin = (profit / revenue * 100) if revenue > 0 else 0

        response.append({
            "region": region["region"],
            "total_customers": region["total_clients"],
            "total_projects": len(region_projects),
            "total_revenue": round(revenue, 2),
            "total_cost": round(cost, 2),
            "total_profit": round(profit, 2),
            "profit_margin": round(margin, 2)
        })

    return response


# ==========================================
# 6. SALES PIPELINE
# ==========================================

@app.get("/api/sales-pipeline")
def sales_pipeline(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            e.enquiry_id,
            e.enquiry_title,
            c.client_name,
            s.service_name,
            e.expected_budget,
            e.status,
            e.pipeline_stage,
            e.enquiry_date,
            q.quotation_number,
            q.quoted_amount,
            q.status AS quotation_status

        FROM enquiries e

        LEFT JOIN clients c
            ON e.client_id = c.client_id

        LEFT JOIN services s
            ON e.service_id = s.service_id

        LEFT JOIN quotations q
            ON e.enquiry_id = q.enquiry_id
        WHERE COALESCE(e.enquiry_approval, 'Approved') = 'Approved'
        ORDER BY e.enquiry_date DESC
    """)

    results = db.execute(query).mappings().all()

    return [dict(row) for row in results]
    # ==========================================
# UPDATE SALES PIPELINE STAGE
# ==========================================

@app.put("/api/sales-pipeline/{enquiry_id}/stage")
def update_pipeline_stage(
    enquiry_id: int,
    stage: str,
    db: Session = Depends(get_db)
):

    allowed_stages = [
        "New Lead",
        "Contacted",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
        "Lost"
    ]

    if stage not in allowed_stages:
        raise HTTPException(
            status_code=400,
            detail="Invalid pipeline stage"
        )

    query = text("""
        UPDATE enquiries
        SET pipeline_stage = :stage
        WHERE enquiry_id = :enquiry_id
    """)

    result = db.execute(
        query,
        {
            "stage": stage,
            "enquiry_id": enquiry_id
        }
    )

    db.commit()

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found"
        )

    return {
        "message": "Pipeline stage updated successfully",
        "enquiry_id": enquiry_id,
        "pipeline_stage": stage
    }


# ==========================================
# 7. PROJECT COST BREAKDOWN
# ==========================================

@app.get("/api/cost-breakdown")
def cost_breakdown(db: Session = Depends(get_db)):

    projects = get_project_profitability(db)

    return [
        {
            "project_name": p["project_name"],
            "labour_cost": float(p["labour_cost"]),
            "expense_cost": float(p["expense_cost"]),
            "infrastructure_cost": float(p["infrastructure_cost"]),
            "total_cost": float(p["total_cost"])
        }
        for p in projects
    ]


# ==========================================
# 8. PROFITABILITY INTELLIGENCE
# ==========================================

@app.get("/api/profitability-insights")
def profitability_insights(db: Session = Depends(get_db)):

    projects = get_project_profitability(db)

    insights = []

    for project in projects:

        revenue = float(project["total_revenue"])
        profit = float(project["profit"])
        margin = float(project["profit_margin"])

        if revenue == 0:
            continue

        if margin < 20:

            insights.append({
                "project_name": project["project_name"],
                "client_name": project["client_name"],
                "service_name": project["service_name"],
                "revenue": revenue,
                "profit": profit,
                "profit_margin": margin,
                "severity": "High",
                "message": "High revenue but low profitability. Review project costs."
            })

        elif margin >= 35:

            insights.append({
                "project_name": project["project_name"],
                "client_name": project["client_name"],
                "service_name": project["service_name"],
                "revenue": revenue,
                "profit": profit,
                "profit_margin": margin,
                "severity": "Positive",
                "message": "Healthy project margin. Consider similar opportunities."
            })

    return insights


# ==========================================
# 9. INVOICE AND REVENUE TRENDS
# ==========================================

@app.get("/api/sales-trends")
def sales_trends(db: Session = Depends(get_db)):

    query = text("""
        WITH financial_events AS (

            SELECT
                invoice_date AS event_date,
                SUM(amount) AS revenue,
                0::NUMERIC AS cost
            FROM invoices
            GROUP BY invoice_date

            UNION ALL

            SELECT
                t.work_date AS event_date,
                0::NUMERIC AS revenue,
                SUM(t.hours_worked * e.hourly_cost) AS cost
            FROM timesheets t
            JOIN employees e
                ON t.employee_id = e.employee_id
            GROUP BY t.work_date

            UNION ALL

            SELECT
                expense_date AS event_date,
                0::NUMERIC AS revenue,
                SUM(amount) AS cost
            FROM project_expenses
            GROUP BY expense_date

            UNION ALL

            SELECT
                billing_date AS event_date,
                0::NUMERIC AS revenue,
                SUM(amount) AS cost
            FROM infrastructure_costs
            GROUP BY billing_date
        )

        SELECT
            event_date AS sale_date,
            SUM(revenue) AS total_revenue,
            SUM(cost) AS total_cost,
            SUM(revenue) - SUM(cost) AS total_profit,

            CASE
                WHEN SUM(revenue) > 0
                THEN ROUND(
                    ((SUM(revenue) - SUM(cost)) / SUM(revenue)) * 100,
                    2
                )
                ELSE 0
            END AS profit_margin

        FROM financial_events

        GROUP BY event_date
        ORDER BY event_date
    """)

    results = db.execute(query).mappings().all()

    return [
        {
            "sale_date": str(row["sale_date"]),
            "total_revenue": float(row["total_revenue"]),
            "total_cost": float(row["total_cost"]),
            "total_profit": float(row["total_profit"]),
            "profit_margin": float(row["profit_margin"] or 0)
        }
        for row in results
    ]


# ==========================================
# 10. DASHBOARD SUMMARY
# ==========================================

@app.get("/api/dashboard-summary")
def dashboard_summary(db: Session = Depends(get_db)):

    projects = get_project_profitability(db)

    query = text("""
        SELECT COUNT(*) AS total_clients
        FROM clients
    """)

    client_count = db.execute(query).scalar() or 0

    revenue = sum(float(p["total_revenue"]) for p in projects)
    cost = sum(float(p["total_cost"]) for p in projects)
    profit = revenue - cost

    return {
        "total_clients": client_count,
        "total_projects": len(projects),
        "total_revenue": round(revenue, 2),
        "total_cost": round(cost, 2),
        "total_profit": round(profit, 2),
        "profit_margin": round(
            profit / revenue * 100 if revenue > 0 else 0,
            2
        )
    }


# ==========================================
# 11. CLIENT MANAGEMENT
# ==========================================

@app.post("/api/clients")
def add_client(data: dict, db: Session = Depends(get_db)):

    if not data.get("client_name"):
        raise HTTPException(
            status_code=400,
            detail="Client name is required"
        )

    query = text("""
        INSERT INTO clients (
            client_name,
            email,
            phone,
            company_name,
            industry,
            region,
            created_at
        )
        VALUES (
            :client_name,
            :email,
            :phone,
            :company_name,
            :industry,
            :region,
            CURRENT_TIMESTAMP
        )
        RETURNING client_id
    """)

    result = db.execute(query, {
        "client_name": data["client_name"],
        "email": data.get("email"),
        "phone": data.get("phone"),
        "company_name": data.get("company_name"),
        "industry": data.get("industry"),
        "region": data.get("region")
    })

    client_id = result.scalar()

    db.commit()

    return {
        "message": "Client added successfully",
        "client_id": client_id
    }


@app.put("/api/clients/{client_id}")
def update_client(
    client_id: int,
    data: dict,
    db: Session = Depends(get_db)
):

    if not data.get("client_name"):
        raise HTTPException(
            status_code=400,
            detail="Client name is required"
        )

    query = text("""
        UPDATE clients
        SET
            client_name = :client_name,
            email = :email,
            phone = :phone,
            company_name = :company_name,
            industry = :industry,
            region = :region
        WHERE client_id = :client_id
    """)

    result = db.execute(query, {
        "client_id": client_id,
        "client_name": data["client_name"],
        "email": data.get("email"),
        "phone": data.get("phone"),
        "company_name": data.get("company_name"),
        "industry": data.get("industry"),
        "region": data.get("region")
    })

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Client not found"
        )

    db.commit()

    return {"message": "Client updated successfully"}


@app.delete("/api/clients/{client_id}")
def delete_client(
    client_id: int,
    db: Session = Depends(get_db)
):

    result = db.execute(
        text("""
            DELETE FROM clients
            WHERE client_id = :client_id
        """),
        {"client_id": client_id}
    )

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Client not found"
        )

    db.commit()

    return {"message": "Client deleted successfully"}


# ==========================================
# 13. ENQUIRY MANAGEMENT
# ==========================================


# GET ALL ENQUIRIES

# ==========================================
# GET APPROVED ENQUIRIES
# ==========================================

@app.get("/api/enquiries")
def get_enquiries(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            e.enquiry_id,
            e.client_id,
            e.service_id,
            e.enquiry_title,
            e.description,
            e.expected_budget,
            e.enquiry_date,
            e.status,
            e.source,
            e.entry_type,
            e.received_status,
            e.submitted_at,
            e.enquiry_approval,

            c.client_name,
            c.company_name,
            c.email,
            c.phone,
            c.industry,
            c.region,

            s.service_name

        FROM enquiries e

        LEFT JOIN clients c
            ON e.client_id = c.client_id

        LEFT JOIN services s
            ON e.service_id = s.service_id

        WHERE COALESCE(e.enquiry_approval, 'Approved') = 'Approved'

        ORDER BY e.enquiry_date DESC NULLS LAST,
                 e.enquiry_id DESC
    """)

    results = db.execute(query).mappings().all()

    return [dict(row) for row in results]

 #==========================================
# GET PENDING RECEIVED ENQUIRIES
# ==========================================

@app.get("/api/enquiries/received")
def get_received_enquiries(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            e.enquiry_id,
            e.client_id,
            e.service_id,
            e.enquiry_title,
            e.description,
            e.expected_budget,
            e.enquiry_date,
            e.status,
            e.source,
            e.entry_type,
            e.received_status,
            e.submitted_at,
            e.enquiry_approval,

            c.client_name,
            c.company_name,
            c.email,
            c.phone,
            c.industry,
            c.region,

            s.service_name

        FROM enquiries e

        LEFT JOIN clients c
            ON e.client_id = c.client_id

        LEFT JOIN services s
            ON e.service_id = s.service_id

        WHERE e.entry_type = 'Client Submission'
          AND e.enquiry_approval = 'Pending'

        ORDER BY e.submitted_at DESC NULLS LAST
    """)

    results = db.execute(query).mappings().all()

    return [dict(row) for row in results]
    # ==========================================
# APPROVE RECEIVED ENQUIRY
# ==========================================

@app.patch("/api/enquiries/{enquiry_id}/approve")
def approve_enquiry(
    enquiry_id: int,
    db: Session = Depends(get_db)
):

    result = db.execute(
        text("""
            UPDATE enquiries
            SET enquiry_approval = 'Approved',
                received_status = 'Reviewed'
            WHERE enquiry_id = :enquiry_id
              AND entry_type = 'Client Submission'
              AND enquiry_approval = 'Pending'
        """),
        {"enquiry_id": enquiry_id}
    )

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Pending enquiry not found"
        )

    db.commit()

    return {
        "message": "Enquiry approved successfully",
        "enquiry_id": enquiry_id
    }
# ==========================================
# DECLINE RECEIVED ENQUIRY
# ==========================================

@app.patch("/api/enquiries/{enquiry_id}/decline")
def decline_enquiry(
    enquiry_id: int,
    db: Session = Depends(get_db)
):

    result = db.execute(
        text("""
            UPDATE enquiries
            SET enquiry_approval = 'Declined',
                received_status = 'Reviewed'
            WHERE enquiry_id = :enquiry_id
              AND entry_type = 'Client Submission'
              AND enquiry_approval = 'Pending'
        """),
        {"enquiry_id": enquiry_id}
    )

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Pending enquiry not found"
        )

    db.commit()

    return {
        "message": "Enquiry declined successfully",
        "enquiry_id": enquiry_id
    }
# ADD INTERNAL ENQUIRY

@app.post("/api/enquiries")
def add_enquiry(data: dict, db: Session = Depends(get_db)):

    if not data.get("enquiry_title"):
        raise HTTPException(
            status_code=400,
            detail="Enquiry title is required"
        )

    query = text("""
        INSERT INTO enquiries (
            client_id,
            service_id,
            enquiry_title,
            description,
            expected_budget,
            enquiry_date,
            status,
            source,
            entry_type,
            received_status
        )
        VALUES (
            :client_id,
            :service_id,
            :enquiry_title,
            :description,
            :expected_budget,
            COALESCE(:enquiry_date, CURRENT_DATE),
            :status,
            :source,
            'Internal Entry',
            'Unread'
        )
        RETURNING enquiry_id
    """)

    try:

        result = db.execute(query, {
            "client_id": data.get("client_id") or None,
            "service_id": data.get("service_id") or None,
            "enquiry_title": data["enquiry_title"],
            "description": data.get("description"),
            "expected_budget": data.get("expected_budget") or None,
            "enquiry_date": data.get("enquiry_date") or None,
            "status": data.get("status") or "New",
            "source": data.get("source")
        })

        enquiry_id = result.scalar()

        db.commit()

        return {
            "message": "Enquiry added successfully",
            "enquiry_id": enquiry_id
        }

    except Exception:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to add enquiry"
        )


# UPDATE ENQUIRY

@app.put("/api/enquiries/{enquiry_id}")
def update_enquiry(
    enquiry_id: int,
    data: dict,
    db: Session = Depends(get_db)
):

    if not data.get("enquiry_title"):
        raise HTTPException(
            status_code=400,
            detail="Enquiry title is required"
        )

    query = text("""
        UPDATE enquiries
        SET
            client_id = :client_id,
            service_id = :service_id,
            enquiry_title = :enquiry_title,
            description = :description,
            expected_budget = :expected_budget,
            enquiry_date = :enquiry_date,
            status = :status,
            source = :source

        WHERE enquiry_id = :enquiry_id
    """)

    result = db.execute(query, {
        "enquiry_id": enquiry_id,
        "client_id": data.get("client_id") or None,
        "service_id": data.get("service_id") or None,
        "enquiry_title": data["enquiry_title"],
        "description": data.get("description"),
        "expected_budget": data.get("expected_budget") or None,
        "enquiry_date": data.get("enquiry_date") or None,
        "status": data.get("status") or "New",
        "source": data.get("source")
    })

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found"
        )

    db.commit()

    return {
        "message": "Enquiry updated successfully"
    }


# UPDATE RECEIVED ENQUIRY STATUS

@app.patch("/api/enquiries/{enquiry_id}/received-status")
def update_received_status(
    enquiry_id: int,
    data: dict,
    db: Session = Depends(get_db)
):

    allowed_statuses = [
        "Unread",
        "Reviewed",
        "Under Review"
    ]

    received_status = data.get("received_status")

    if received_status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid received enquiry status"
        )

    result = db.execute(
        text("""
            UPDATE enquiries
            SET received_status = :received_status
            WHERE enquiry_id = :enquiry_id
        """),
        {
            "enquiry_id": enquiry_id,
            "received_status": received_status
        }
    )

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found"
        )

    db.commit()

    return {
        "message": "Received enquiry status updated successfully",
        "received_status": received_status
    }


# DELETE ENQUIRY

@app.delete("/api/enquiries/{enquiry_id}")
def delete_enquiry(
    enquiry_id: int,
    db: Session = Depends(get_db)
):

    result = db.execute(
        text("""
            DELETE FROM enquiries
            WHERE enquiry_id = :enquiry_id
        """),
        {"enquiry_id": enquiry_id}
    )

    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found"
        )

    db.commit()

    return {
        "message": "Enquiry deleted successfully"
    }

    

# =====================================================================
# 14. END-TO-END SALES WORKFLOW: NEGOTIATION, QUOTATION AND DEAL CLOSING
# =====================================================================

def create_sales_workflow_schema():
    """Create only the new workflow structures and add missing nullable columns.

    Existing business tables and rows are never dropped or recreated.
    """
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE IF NOT EXISTS keera_expenses (
                expense_id SERIAL PRIMARY KEY,
                category VARCHAR(40) NOT NULL,
                description VARCHAR(240) NOT NULL,
                amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
                expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
                project_id INTEGER NULL,
                notes TEXT,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """))

        connection.execute(text("""
            CREATE TABLE IF NOT EXISTS negotiations (
                negotiation_id SERIAL PRIMARY KEY,
                enquiry_id INTEGER NOT NULL,
                offer_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
                discount_percent NUMERIC(6,2) NOT NULL DEFAULT 0,
                counter_amount NUMERIC(14,2),
                notes TEXT,
                status VARCHAR(30) NOT NULL DEFAULT 'Open',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """))
        connection.execute(text("""
            CREATE TABLE IF NOT EXISTS quotations (
                quotation_id SERIAL PRIMARY KEY,
                enquiry_id INTEGER NOT NULL,
                quotation_number VARCHAR(40) UNIQUE,
                quoted_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
                discount_percent NUMERIC(6,2) NOT NULL DEFAULT 0,
                valid_until DATE,
                terms TEXT,
                status VARCHAR(30) NOT NULL DEFAULT 'Draft',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """))

        connection.execute(text("""
            CREATE TABLE IF NOT EXISTS quotation_items (
                item_id SERIAL PRIMARY KEY,
                quotation_id INTEGER NOT NULL,
                description VARCHAR(240) NOT NULL,
                quantity NUMERIC(12,2) NOT NULL DEFAULT 1,
                unit_price NUMERIC(14,2) NOT NULL DEFAULT 0,
                line_total NUMERIC(14,2) NOT NULL DEFAULT 0
            )
        """))
        quotation_columns = {c["name"] for c in inspect(connection).get_columns("quotations")}
        for col, typ in {
            "client_name_snapshot": "VARCHAR(180)",
            "client_email_snapshot": "VARCHAR(180)",
            "issue_date": "DATE DEFAULT CURRENT_DATE",
            "subtotal": "NUMERIC(14,2) DEFAULT 0",
            "tax_percent": "NUMERIC(6,2) DEFAULT 0",
            "tax_amount": "NUMERIC(14,2) DEFAULT 0",
            "total_amount": "NUMERIC(14,2) DEFAULT 0",
        }.items():
            if col not in quotation_columns:
                connection.execute(text(f"ALTER TABLE quotations ADD COLUMN {col} {typ}"))

        # Older installations may already have workflow tables with a different
        # structure. Add every column used by the API before creating indexes.
        # Existing rows and tables are preserved.
        negotiation_columns = {c["name"] for c in inspect(connection).get_columns("negotiations")}
        negotiation_additions = {
            "negotiation_id": "SERIAL",
            "enquiry_id": "INTEGER",
            "offer_amount": "NUMERIC(14,2) DEFAULT 0",
            "discount_percent": "NUMERIC(6,2) DEFAULT 0",
            "counter_amount": "NUMERIC(14,2)",
            "notes": "TEXT",
            "status": "VARCHAR(30) DEFAULT 'Open'",
            "created_at": "TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
            "updated_at": "TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
        }
        for column_name, column_type in negotiation_additions.items():
            if column_name not in negotiation_columns:
                connection.execute(text(
                    f"ALTER TABLE negotiations ADD COLUMN {column_name} {column_type}"
                ))

        # Older installations may already have a quotations table. Add missing
        # columns without replacing that table or disturbing its existing rows.
        quotation_columns = {c["name"] for c in inspect(connection).get_columns("quotations")}
        quotation_additions = {
            "quotation_id": "SERIAL",
            "enquiry_id": "INTEGER",
            "quotation_number": "VARCHAR(40)",
            "quoted_amount": "NUMERIC(14,2) DEFAULT 0",
            "discount_percent": "NUMERIC(6,2) DEFAULT 0",
            "valid_until": "DATE",
            "terms": "TEXT",
            "status": "VARCHAR(30) DEFAULT 'Draft'",
            "created_at": "TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
        }
        for column_name, column_type in quotation_additions.items():
            if column_name not in quotation_columns:
                connection.execute(text(
                    f"ALTER TABLE quotations ADD COLUMN {column_name} {column_type}"
                ))

        enquiry_columns = {c["name"] for c in inspect(connection).get_columns("enquiries")}
        enquiry_additions = {
            "pipeline_stage": "VARCHAR(50) DEFAULT 'New Lead'",
            "converted_project_id": "INTEGER",
            "deal_closed_at": "TIMESTAMP",
        }
        for column_name, column_type in enquiry_additions.items():
            if column_name not in enquiry_columns:
                connection.execute(text(
                    f"ALTER TABLE enquiries ADD COLUMN {column_name} {column_type}"
                ))

        connection.execute(text("""
            CREATE INDEX IF NOT EXISTS idx_negotiations_enquiry
            ON negotiations(enquiry_id)
        """))
        connection.execute(text("""
            CREATE INDEX IF NOT EXISTS idx_quotations_enquiry
            ON quotations(enquiry_id)
        """))


def _workflow_float(value):
    try:
        return float(value or 0)
    except (TypeError, ValueError):
        return 0.0


@app.get("/api/negotiations")
def list_negotiations(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT n.negotiation_id, n.enquiry_id, n.offer_amount,
               n.discount_percent, n.counter_amount, n.notes, n.status,
               n.created_at, e.enquiry_title, c.client_name
        FROM negotiations n
        LEFT JOIN enquiries e ON e.enquiry_id = n.enquiry_id
        LEFT JOIN clients c ON c.client_id = e.client_id
        ORDER BY n.created_at DESC, n.negotiation_id DESC
    """)).mappings().all()
    return [dict(row) for row in rows]


@app.post("/api/negotiations")
def create_negotiation(data: dict, db: Session = Depends(get_db)):
    enquiry_id = data.get("enquiry_id")
    offer_amount = _workflow_float(data.get("offer_amount"))
    discount_percent = _workflow_float(data.get("discount_percent"))
    counter_amount = data.get("counter_amount")
    if not enquiry_id:
        raise HTTPException(status_code=400, detail="Select an enquiry.")
    if offer_amount <= 0:
        raise HTTPException(status_code=400, detail="Offer amount must be greater than zero.")
    if not 0 <= discount_percent <= 100:
        raise HTTPException(status_code=400, detail="Discount must be between 0 and 100.")
    exists = db.execute(text("SELECT enquiry_id FROM enquiries WHERE enquiry_id=:id"), {"id": enquiry_id}).scalar()
    if not exists:
        raise HTTPException(status_code=404, detail="Enquiry not found.")
    result = db.execute(text("""
        INSERT INTO negotiations
            (enquiry_id, offer_amount, discount_percent, counter_amount, notes, status)
        VALUES
            (:enquiry_id, :offer_amount, :discount_percent, :counter_amount, :notes, :status)
        RETURNING negotiation_id
    """), {
        "enquiry_id": enquiry_id,
        "offer_amount": offer_amount,
        "discount_percent": discount_percent,
        "counter_amount": _workflow_float(counter_amount) if counter_amount not in (None, "") else None,
        "notes": data.get("notes"),
        "status": data.get("status") or "Open",
    })
    negotiation_id = result.scalar()
    db.execute(text("UPDATE enquiries SET pipeline_stage='Negotiation' WHERE enquiry_id=:id"), {"id": enquiry_id})
    db.commit()
    return {"message": "Negotiation saved successfully.", "negotiation_id": negotiation_id}


@app.patch("/api/negotiations/{negotiation_id}")
def update_negotiation(negotiation_id: int, data: dict, db: Session = Depends(get_db)):
    allowed = {"Open", "Accepted", "Rejected", "Counter Offered"}
    status = data.get("status", "Open")
    if status not in allowed:
        raise HTTPException(status_code=400, detail="Invalid negotiation status.")
    result = db.execute(text("""
        UPDATE negotiations
        SET status=:status,
            counter_amount=:counter_amount,
            notes=COALESCE(:notes, notes),
            updated_at=CURRENT_TIMESTAMP
        WHERE negotiation_id=:id
    """), {
        "id": negotiation_id,
        "status": status,
        "counter_amount": _workflow_float(data.get("counter_amount")) if data.get("counter_amount") not in (None, "") else None,
        "notes": data.get("notes"),
    })
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Negotiation not found.")
    db.commit()
    return {"message": "Negotiation updated successfully."}


@app.get("/api/quotations")
def list_quotations(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT q.quotation_id, q.enquiry_id, q.quotation_number,
               q.quoted_amount, q.discount_percent, q.valid_until,
               q.terms, q.status, q.created_at, q.issue_date, q.subtotal,
               q.tax_percent, q.tax_amount, q.total_amount,
               q.client_name_snapshot, q.client_email_snapshot,
               e.enquiry_title, COALESCE(q.client_name_snapshot,c.client_name) AS client_name, s.service_name,
               COALESCE((SELECT json_agg(json_build_object('description',qi.description,'quantity',qi.quantity,'unit_price',qi.unit_price,'line_total',qi.line_total) ORDER BY qi.item_id) FROM quotation_items qi WHERE qi.quotation_id=q.quotation_id),'[]'::json) AS items
        FROM quotations q
        LEFT JOIN enquiries e ON e.enquiry_id=q.enquiry_id
        LEFT JOIN clients c ON c.client_id=e.client_id
        LEFT JOIN services s ON s.service_id=e.service_id
        ORDER BY q.created_at DESC NULLS LAST, q.quotation_id DESC
    """)).mappings().all()
    return [dict(row) for row in rows]


@app.post("/api/quotations")
def create_quotation(data: dict, db: Session = Depends(get_db)):
    enquiry_id = data.get("enquiry_id")
    line_items = data.get("items") or []
    subtotal = sum(_workflow_float(x.get("quantity", 1)) * _workflow_float(x.get("unit_price")) for x in line_items) if line_items else _workflow_float(data.get("quoted_amount"))
    discount = _workflow_float(data.get("discount_percent"))
    tax_percent = _workflow_float(data.get("tax_percent"))
    discount_amount = subtotal * discount / 100
    tax_amount = (subtotal - discount_amount) * tax_percent / 100
    total_amount = subtotal - discount_amount + tax_amount
    amount = total_amount
    if not enquiry_id:
        raise HTTPException(status_code=400, detail="Select an enquiry.")
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Quotation amount must be greater than zero.")
    if not 0 <= discount <= 100 or not 0 <= tax_percent <= 100:
        raise HTTPException(status_code=400, detail="Discount and tax must be between 0 and 100.")
    enquiry = db.execute(text("""
        SELECT enquiry_id FROM enquiries WHERE enquiry_id=:id
    """), {"id": enquiry_id}).scalar()
    if not enquiry:
        raise HTTPException(status_code=404, detail="Enquiry not found.")
    quote_number = data.get("quotation_number") or f"KRA-{datetime.now():%y%m%d}-{int(enquiry_id):04d}-{int(datetime.now().timestamp()) % 10000:04d}"
    result = db.execute(text("""
        INSERT INTO quotations
            (enquiry_id, quotation_number, quoted_amount, discount_percent,
             valid_until, terms, status, created_at, client_name_snapshot,
             client_email_snapshot, issue_date, subtotal, tax_percent, tax_amount, total_amount)
        SELECT :enquiry_id, :quotation_number, :quoted_amount, :discount_percent,
             :valid_until, :terms, 'Draft', CURRENT_TIMESTAMP, c.client_name,
             c.email, CURRENT_DATE, :subtotal, :tax_percent, :tax_amount, :total_amount
        FROM enquiries e LEFT JOIN clients c ON c.client_id=e.client_id
        WHERE e.enquiry_id=:enquiry_id
        RETURNING quotation_id
    """), {
        "enquiry_id": enquiry_id,
        "quotation_number": quote_number,
        "quoted_amount": amount,
        "discount_percent": discount,
        "valid_until": data.get("valid_until") or None,
        "terms": data.get("terms"),
        "subtotal": subtotal, "tax_percent": tax_percent,
        "tax_amount": tax_amount, "total_amount": total_amount,
    })
    quotation_id = result.scalar()
    for item in line_items:
        qty = _workflow_float(item.get("quantity", 1))
        price = _workflow_float(item.get("unit_price"))
        if not item.get("description") or qty <= 0 or price < 0:
            raise HTTPException(status_code=400, detail="Each quotation item needs a description, positive quantity and non-negative unit price.")
        db.execute(text("""INSERT INTO quotation_items (quotation_id,description,quantity,unit_price,line_total) VALUES (:qid,:description,:quantity,:price,:total)"""), {"qid": quotation_id,"description": item["description"],"quantity": qty,"price": price,"total": qty*price})
    db.execute(text("UPDATE enquiries SET pipeline_stage='Proposal' WHERE enquiry_id=:id AND COALESCE(pipeline_stage,'') NOT IN ('Won','Lost')"), {"id": enquiry_id})
    db.commit()
    return {"message": "Quotation created successfully.", "quotation_id": quotation_id, "quotation_number": quote_number}


@app.patch("/api/quotations/{quotation_id}/status")
def update_quotation_status(quotation_id: int, status: str, db: Session = Depends(get_db)):
    allowed = {"Draft", "Sent", "Accepted", "Rejected", "Expired"}
    if status not in allowed:
        raise HTTPException(status_code=400, detail="Invalid quotation status.")
    result = db.execute(text("UPDATE quotations SET status=:status WHERE quotation_id=:id"), {"status": status, "id": quotation_id})
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Quotation not found.")
    db.commit()
    return {"message": "Quotation status updated successfully."}


@app.post("/api/deals/{enquiry_id}/close")
def close_deal(enquiry_id: int, data: dict = None, db: Session = Depends(get_db)):
    data = data or {}
    enquiry = db.execute(text("""
        SELECT e.enquiry_id, e.enquiry_title, e.client_id, e.service_id,
               e.converted_project_id, c.client_name
        FROM enquiries e LEFT JOIN clients c ON c.client_id=e.client_id
        WHERE e.enquiry_id=:id
    """), {"id": enquiry_id}).mappings().first()
    if not enquiry:
        raise HTTPException(status_code=404, detail="Enquiry not found.")
    if enquiry["converted_project_id"]:
        return {"message": "This deal has already been converted to a project.", "project_id": enquiry["converted_project_id"], "already_closed": True}
    if not enquiry["client_id"]:
        raise HTTPException(status_code=400, detail="Assign a client to this enquiry before closing the deal.")

    project_name = (data.get("project_name") or enquiry["enquiry_title"] or f"Project for {enquiry['client_name']}").strip()
    project_columns = {c["name"]: c for c in inspect(engine).get_columns("projects")}
    candidate_values = {
        "project_name": project_name,
        "client_id": enquiry["client_id"],
        "service_id": enquiry["service_id"],
        "status": "Planning",
    }
    insert_values = {k: v for k, v in candidate_values.items() if k in project_columns}
    required_missing = [name for name, col in project_columns.items()
                        if not col.get("nullable", True) and col.get("default") is None
                        and name not in insert_values and name not in {"project_id"}]
    if required_missing:
        raise HTTPException(status_code=500, detail="Project table requires additional fields: " + ", ".join(required_missing) + ". Please share the projects table schema so the conversion can match it safely.")
    if not insert_values:
        raise HTTPException(status_code=500, detail="Could not identify writable project columns.")
    columns_sql = ", ".join(insert_values.keys())
    values_sql = ", ".join(f":{name}" for name in insert_values.keys())
    project_result = db.execute(text(f"INSERT INTO projects ({columns_sql}) VALUES ({values_sql}) RETURNING project_id"), insert_values)
    project_id = project_result.scalar()
    db.execute(text("""
        UPDATE enquiries
        SET pipeline_stage='Won', status='Won', converted_project_id=:project_id,
            deal_closed_at=CURRENT_TIMESTAMP
        WHERE enquiry_id=:enquiry_id
    """), {"project_id": project_id, "enquiry_id": enquiry_id})
    db.commit()
    return {"message": "Deal closed and project created successfully.", "project_id": project_id, "project_name": project_name, "already_closed": False}


@app.get("/api/business-forecast")
def business_forecast(db: Session = Depends(get_db)):
    actual = db.execute(text("""
        SELECT DATE_TRUNC('month', invoice_date)::date AS month,
               COALESCE(SUM(amount),0) AS actual_revenue
        FROM invoices
        WHERE invoice_date >= CURRENT_DATE - INTERVAL '6 months'
        GROUP BY DATE_TRUNC('month', invoice_date)
        ORDER BY month
    """)).mappings().all()
    probability = {
        "New Lead": 0.10, "Contacted": 0.20, "Qualified": 0.40,
        "Proposal": 0.60, "Negotiation": 0.80,
    }
    open_rows = db.execute(text("""
        SELECT e.expected_budget, e.pipeline_stage,
               COALESCE(q.quoted_amount, e.expected_budget, 0) AS deal_value
        FROM enquiries e
        LEFT JOIN LATERAL (
            SELECT quoted_amount FROM quotations
            WHERE enquiry_id=e.enquiry_id
            ORDER BY created_at DESC NULLS LAST, quotation_id DESC LIMIT 1
        ) q ON TRUE
        WHERE COALESCE(e.enquiry_approval,'Approved')='Approved'
          AND COALESCE(e.pipeline_stage,'New Lead') NOT IN ('Won','Lost')
    """)).mappings().all()
    weighted = sum(_workflow_float(row["deal_value"]) * probability.get(row["pipeline_stage"] or "New Lead", 0.1) for row in open_rows)
    historical = [_workflow_float(row["actual_revenue"]) for row in actual]
    baseline = sum(historical[-3:]) / len(historical[-3:]) if historical else 0
    result = [{"month": str(row["month"]), "actual_revenue": _workflow_float(row["actual_revenue"]), "weighted_pipeline": 0, "forecast_revenue": _workflow_float(row["actual_revenue"]), "type": "Actual"} for row in actual]
    for offset in range(1, 4):
        month_start = (date.today().replace(day=1))
        month_number = month_start.month - 1 + offset
        year = month_start.year + month_number // 12
        month = month_number % 12 + 1
        result.append({"month": f"{year:04d}-{month:02d}-01", "actual_revenue": 0, "weighted_pipeline": round(weighted / 3, 2), "forecast_revenue": round(baseline + weighted / 3, 2), "type": "Forecast"})
    return {"history": result, "open_deals": len(open_rows), "weighted_pipeline_value": round(weighted, 2), "historical_monthly_average": round(baseline, 2), "forecast_total_next_3_months": round(sum(row["forecast_revenue"] for row in result if row["type"] == "Forecast"), 2)}


@app.get("/api/management-report")
def management_report(db: Session = Depends(get_db)):
    profitability = get_project_profitability(db)
    revenue = sum(_workflow_float(row["total_revenue"]) for row in profitability)
    cost = sum(_workflow_float(row["total_cost"]) for row in profitability)
    overhead = db.execute(text("SELECT COALESCE(SUM(amount),0) FROM keera_expenses WHERE project_id IS NULL")).scalar() or 0
    cost += float(overhead)
    pipeline_count = db.execute(text("SELECT COUNT(*) FROM enquiries WHERE COALESCE(enquiry_approval,'Approved')='Approved' AND COALESCE(pipeline_stage,'New Lead') NOT IN ('Won','Lost')")).scalar() or 0
    client_count = db.execute(text("SELECT COUNT(*) FROM clients")).scalar() or 0
    enquiry_count = db.execute(text("SELECT COUNT(*) FROM enquiries")).scalar() or 0
    quotation_count = db.execute(text("SELECT COUNT(*) FROM quotations")).scalar() or 0
    low_margin = [row for row in profitability if _workflow_float(row["total_revenue"]) > 0 and _workflow_float(row["profit_margin"]) < 20]
    return {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "summary": {"total_clients": client_count, "total_enquiries": enquiry_count, "open_deals": pipeline_count, "total_quotations": quotation_count, "total_projects": len(profitability), "total_revenue": round(revenue, 2), "total_cost": round(cost, 2), "total_profit": round(revenue-cost, 2), "profit_margin": round((revenue-cost)/revenue*100, 2) if revenue else 0, "low_margin_projects": len(low_margin)},
        "projects": profitability,
        "low_margin_projects": low_margin,
    }


@app.get("/api/management-report/export")
def export_management_report(month: int, year: int, db: Session = Depends(get_db)):
    if month < 1 or month > 12 or year < 2000 or year > 2100:
        raise HTTPException(status_code=400, detail="Choose a valid month and year.")
    rows = db.execute(text("""
        SELECT p.project_name, c.client_name, COALESCE(SUM(i.amount),0) AS monthly_revenue
        FROM projects p
        LEFT JOIN clients c ON c.client_id=p.client_id
        LEFT JOIN invoices i ON i.project_id=p.project_id
          AND EXTRACT(MONTH FROM i.invoice_date)=:month
          AND EXTRACT(YEAR FROM i.invoice_date)=:year
        GROUP BY p.project_id,p.project_name,c.client_name
        ORDER BY p.project_name
    """), {"month": month, "year": year}).mappings().all()
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["Project", "Client", "Revenue Month", "Revenue Year", "Project Revenue"])
    for row in rows:
        writer.writerow([row["project_name"], row["client_name"], month, year, row["monthly_revenue"]])
    filename = f"keera-project-revenue-{year}-{month:02d}.csv"
    return Response(content=buffer.getvalue(), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": f"attachment; filename={filename}"})


@app.get("/api/expenses")
def list_keera_expenses(db: Session = Depends(get_db)):
    rows = db.execute(text("""SELECT x.expense_id,x.category,x.description,x.amount,x.expense_date,x.project_id,x.notes,p.project_name FROM keera_expenses x LEFT JOIN projects p ON p.project_id=x.project_id ORDER BY x.expense_date DESC,x.expense_id DESC""")).mappings().all()
    return [dict(r) for r in rows]


@app.post("/api/expenses")
def create_keera_expense(data: dict, db: Session = Depends(get_db)):
    categories = {"Employee", "Operational", "Infrastructure", "Administrative", "Marketing", "Miscellaneous"}
    category = data.get("category")
    description = (data.get("description") or "").strip()
    amount = _workflow_float(data.get("amount"))
    if category not in categories or not description or amount <= 0:
        raise HTTPException(status_code=400, detail="Choose a valid category, enter a description and an amount greater than zero.")
    project_id = data.get("project_id") or None
    if project_id and not db.execute(text("SELECT 1 FROM projects WHERE project_id=:id"), {"id": project_id}).scalar():
        raise HTTPException(status_code=404, detail="Selected project was not found.")
    result = db.execute(text("""INSERT INTO keera_expenses (category,description,amount,expense_date,project_id,notes) VALUES (:category,:description,:amount,:expense_date,:project_id,:notes) RETURNING expense_id"""), {"category":category,"description":description,"amount":amount,"expense_date":data.get("expense_date") or date.today(),"project_id":project_id,"notes":data.get("notes")})
    expense_id = result.scalar()
    db.commit()
    return {"message":"Expense saved.","expense_id":expense_id}


# Project cost analysis approvals (additive schema; existing records are preserved)
def create_project_cost_analysis_schema():
    with engine.begin() as connection:
        connection.execute(text("""CREATE TABLE IF NOT EXISTS project_cost_analyses (
            analysis_id SERIAL PRIMARY KEY, project_id INTEGER NOT NULL, project_budget NUMERIC(14,2) NOT NULL,
            total_expenses NUMERIC(14,2) NOT NULL, expected_profit NUMERIC(14,2) NOT NULL, profit_margin NUMERIC(7,2) NOT NULL,
            recommendation VARCHAR(40) NOT NULL, recommendation_reason TEXT, status VARCHAR(20) NOT NULL DEFAULT 'Approved',
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)"""))
        connection.execute(text("""CREATE TABLE IF NOT EXISTS project_cost_analysis_items (
            item_id SERIAL PRIMARY KEY, analysis_id INTEGER NOT NULL REFERENCES project_cost_analyses(analysis_id) ON DELETE CASCADE,
            category VARCHAR(40) NOT NULL, description VARCHAR(240) NOT NULL, amount NUMERIC(14,2) NOT NULL CHECK(amount >= 0))"""))

@app.get("/api/project-cost-analyses")
def list_project_cost_analyses(db: Session = Depends(get_db)):
    rows = db.execute(text("""SELECT a.*,p.project_name, COALESCE(json_agg(json_build_object('category',i.category,'description',i.description,'amount',i.amount)) FILTER (WHERE i.item_id IS NOT NULL),'[]'::json) AS items
        FROM project_cost_analyses a JOIN projects p ON p.project_id=a.project_id
        LEFT JOIN project_cost_analysis_items i ON i.analysis_id=a.analysis_id
        GROUP BY a.analysis_id,p.project_name ORDER BY a.created_at DESC,a.analysis_id DESC""")).mappings().all()
    return [dict(r) for r in rows]

@app.post("/api/project-cost-analyses/approve")
def approve_project_cost_analysis(data: dict, db: Session = Depends(get_db)):
    project_id = data.get('project_id')
    budget = _workflow_float(data.get('project_budget'))
    items = data.get('items') or []
    if not project_id or budget <= 0 or not items:
        raise HTTPException(status_code=400, detail='Select a project, enter a positive client budget and add at least one expense.')
    if not db.execute(text('SELECT 1 FROM projects WHERE project_id=:id'), {'id':project_id}).scalar():
        raise HTTPException(status_code=404, detail='Project not found.')
    allowed = {'Employee','Infrastructure','Operational','Software','Marketing','Administrative','Miscellaneous'}
    clean=[]
    for item in items:
        category=item.get('category'); description=(item.get('description') or '').strip(); amount=_workflow_float(item.get('amount'))
        if category not in allowed or not description or amount < 0:
            raise HTTPException(status_code=400, detail='Each expense needs a valid category, description and non-negative amount.')
        if amount > 0: clean.append((category,description,amount))
    total=sum(x[2] for x in clean)
    profit=budget-total
    margin=(profit/budget*100) if budget else 0
    if margin >= 30: recommendation='Accept'; reason='Projected margin is 30% or higher.'
    elif margin >= 20: recommendation='Accept with Caution'; reason='Projected margin meets the 20% target but has limited headroom.'
    elif margin >= 10: recommendation='Renegotiate'; reason='Projected margin is below 20%; reduce costs or negotiate a higher budget.'
    else: recommendation='Reject'; reason='Projected margin is below 10% or the project is loss-making.'
    result=db.execute(text("""INSERT INTO project_cost_analyses(project_id,project_budget,total_expenses,expected_profit,profit_margin,recommendation,recommendation_reason)
        VALUES(:pid,:budget,:total,:profit,:margin,:rec,:reason) RETURNING analysis_id"""), {'pid':project_id,'budget':budget,'total':total,'profit':profit,'margin':margin,'rec':recommendation,'reason':reason})
    analysis_id=result.scalar()
    for category,description,amount in clean:
        db.execute(text("INSERT INTO project_cost_analysis_items(analysis_id,category,description,amount) VALUES(:aid,:cat,:desc,:amount)"), {'aid':analysis_id,'cat':category,'desc':description,'amount':amount})
        # Feed approved entries into the existing project-cost query exactly once.
        mapped = 'Employee' if category == 'Employee' else ('Infrastructure' if category == 'Infrastructure' else 'Operational')
        db.execute(text("INSERT INTO keera_expenses(category,description,amount,expense_date,project_id,notes) VALUES(:cat,:desc,:amount,CURRENT_DATE,:pid,:notes)"), {'cat':mapped,'desc':f"Cost analysis #{analysis_id}: {description}",'amount':amount,'pid':project_id,'notes':f"Approved project cost analysis #{analysis_id}; original category: {category}"})
    db.commit()
    return {'message':'Project cost analysis approved and saved.','analysis_id':analysis_id,'total_expenses':total,'expected_profit':profit,'profit_margin':round(margin,2),'recommendation':recommendation,'recommendation_reason':reason}
