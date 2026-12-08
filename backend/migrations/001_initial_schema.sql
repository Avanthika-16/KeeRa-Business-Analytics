-- Initial schema for a new KeeRa Business Analytics database.
-- Safe to run on an empty database; all objects are created idempotently.
-- Existing rows are not deleted or replaced.

CREATE TABLE IF NOT EXISTS clients (
    client_id SERIAL PRIMARY KEY,
    client_name VARCHAR(180) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    company_name VARCHAR(180),
    industry VARCHAR(120),
    region VARCHAR(120),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS services (
    service_id SERIAL PRIMARY KEY,
    service_name VARCHAR(180) NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS projects (
    project_id SERIAL PRIMARY KEY,
    project_name VARCHAR(240) NOT NULL,
    client_id INTEGER REFERENCES clients(client_id) ON DELETE SET NULL,
    service_id INTEGER REFERENCES services(service_id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Planning',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS enquiries (
    enquiry_id SERIAL PRIMARY KEY,
    client_id INTEGER REFERENCES clients(client_id) ON DELETE SET NULL,
    service_id INTEGER REFERENCES services(service_id) ON DELETE SET NULL,
    enquiry_title VARCHAR(240) NOT NULL,
    description TEXT,
    expected_budget NUMERIC(14,2),
    enquiry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(40) NOT NULL DEFAULT 'New',
    source VARCHAR(120),
    entry_type VARCHAR(40) NOT NULL DEFAULT 'Internal Entry',
    received_status VARCHAR(30) NOT NULL DEFAULT 'Unread',
    submitted_at TIMESTAMP,
    enquiry_approval VARCHAR(30) NOT NULL DEFAULT 'Approved',
    pipeline_stage VARCHAR(50) NOT NULL DEFAULT 'New Lead',
    converted_project_id INTEGER REFERENCES projects(project_id) ON DELETE SET NULL,
    deal_closed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employees (
    employee_id SERIAL PRIMARY KEY,
    employee_name VARCHAR(180),
    hourly_cost NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (hourly_cost >= 0)
);

CREATE TABLE IF NOT EXISTS invoices (
    invoice_id SERIAL PRIMARY KEY,
    project_id INTEGER REFERENCES projects(project_id) ON DELETE SET NULL,
    invoice_number VARCHAR(60),
    invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS timesheets (
    timesheet_id SERIAL PRIMARY KEY,
    employee_id INTEGER NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
    project_id INTEGER REFERENCES projects(project_id) ON DELETE SET NULL,
    work_date DATE NOT NULL DEFAULT CURRENT_DATE,
    hours_worked NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (hours_worked >= 0)
);

CREATE TABLE IF NOT EXISTS project_expenses (
    expense_id SERIAL PRIMARY KEY,
    project_id INTEGER REFERENCES projects(project_id) ON DELETE SET NULL,
    description VARCHAR(240),
    amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS infrastructure_costs (
    infrastructure_cost_id SERIAL PRIMARY KEY,
    project_id INTEGER REFERENCES projects(project_id) ON DELETE SET NULL,
    description VARCHAR(240),
    amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    billing_date DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS keera_expenses (
    expense_id SERIAL PRIMARY KEY,
    category VARCHAR(40) NOT NULL,
    description VARCHAR(240) NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    project_id INTEGER REFERENCES projects(project_id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS negotiations (
    negotiation_id SERIAL PRIMARY KEY,
    enquiry_id INTEGER NOT NULL REFERENCES enquiries(enquiry_id) ON DELETE CASCADE,
    offer_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    discount_percent NUMERIC(6,2) NOT NULL DEFAULT 0,
    counter_amount NUMERIC(14,2),
    notes TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'Open',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quotations (
    quotation_id SERIAL PRIMARY KEY,
    enquiry_id INTEGER NOT NULL REFERENCES enquiries(enquiry_id) ON DELETE CASCADE,
    quotation_number VARCHAR(40) UNIQUE,
    quoted_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    discount_percent NUMERIC(6,2) NOT NULL DEFAULT 0,
    valid_until DATE,
    terms TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'Draft',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    client_name_snapshot VARCHAR(180),
    client_email_snapshot VARCHAR(180),
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    subtotal NUMERIC(14,2) NOT NULL DEFAULT 0,
    tax_percent NUMERIC(6,2) NOT NULL DEFAULT 0,
    tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quotation_items (
    item_id SERIAL PRIMARY KEY,
    quotation_id INTEGER NOT NULL REFERENCES quotations(quotation_id) ON DELETE CASCADE,
    description VARCHAR(240) NOT NULL,
    quantity NUMERIC(12,2) NOT NULL DEFAULT 1,
    unit_price NUMERIC(14,2) NOT NULL DEFAULT 0,
    line_total NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS project_cost_analyses (
    analysis_id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    project_budget NUMERIC(14,2) NOT NULL,
    total_expenses NUMERIC(14,2) NOT NULL,
    expected_profit NUMERIC(14,2) NOT NULL,
    profit_margin NUMERIC(7,2) NOT NULL,
    recommendation VARCHAR(40) NOT NULL,
    recommendation_reason TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'Approved',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_cost_analysis_items (
    item_id SERIAL PRIMARY KEY,
    analysis_id INTEGER NOT NULL REFERENCES project_cost_analyses(analysis_id) ON DELETE CASCADE,
    category VARCHAR(40) NOT NULL,
    description VARCHAR(240) NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0)
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL CHECK (role IN ('Admin', 'Management', 'Sales', 'Finance')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_projects_client ON projects(client_id);
CREATE INDEX IF NOT EXISTS idx_projects_service ON projects(service_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_client ON enquiries(client_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_service ON enquiries(service_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_pipeline ON enquiries(pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_invoices_project_date ON invoices(project_id, invoice_date);
CREATE INDEX IF NOT EXISTS idx_timesheets_project_date ON timesheets(project_id, work_date);
CREATE INDEX IF NOT EXISTS idx_negotiations_enquiry ON negotiations(enquiry_id);
CREATE INDEX IF NOT EXISTS idx_quotations_enquiry ON quotations(enquiry_id);
CREATE INDEX IF NOT EXISTS idx_keera_expenses_project_date ON keera_expenses(project_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_project_cost_analyses_project ON project_cost_analyses(project_id);
