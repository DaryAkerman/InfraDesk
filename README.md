# InfraDesk

> A self-hosted web portal for managing Azure infrastructure — firewall rules, Application Gateway, WAF policy, IP groups, and spoke networks — backed by Terraform `.tfvars` files stored in Azure Blob Storage.

![InfraDesk menu](menu.png)

---

## The Problem

Managing Azure network infrastructure across multiple environments is painful.

You have Terraform files that define your firewall rules, Application Gateway routing, WAF policies, and IP groups. The only people who can safely change them are the ones who understand HCL syntax, know which file maps to which environment, understand the blast radius of a bad rule, and have access to the storage account where the state lives.

**That means:**
- Engineers open pull requests for every single firewall rule change
- Non-infra teams have no visibility into what rules exist
- Concurrent edits cause conflicts and overwritten changes
- There is no audit trail of who changed what and when

---

## The Solution

InfraDesk is a UI layer on top of your existing Terraform tfvars files. It doesn't replace Terraform — it makes editing your `.tfvars` files safe and accessible to more people, without breaking any existing pipeline or workflow.

```
Browser (React + Azure AD)
        │
        ▼
  Express API Server
   ┌────┴──────────────────────────────┐
   │                                   │
   ▼                                   ▼
Azure Blob Storage              Azure DevOps REST
(reads & writes tfvars)         (triggers pipelines)
        │
  Socket.IO broadcast
  (all connected users
   see changes live)
```

**Everyone sees the same state. Everyone stays in sync. And running the pipeline is one click.**

---

## Features

### Firewall Rule Management
Edit Azure Firewall Policy rule collection groups, rule collections, and individual rules — Network, Application, and DNAT — directly from the browser. Rules are validated before saving. Multiple users can work simultaneously; conflicting edits are detected and blocked.

```
Firewall Policy
└── Rule Collection Group  (priority 100)
    ├── Network Rules      (TCP/UDP/ICMP — source → destination)
    ├── Application Rules  (HTTP/HTTPS FQDNs, web categories)
    └── DNAT Rules         (port forwarding / inbound NAT)
```

### Application Gateway
Edit backend pools, listeners, routing rules, health probes, and rewrite rules per environment through a structured form — no more hand-editing nested HCL blocks.

### WAF Policy
Configure the Application Gateway Web Application Firewall: policy mode, custom match rules, managed rule sets, and exclusions — all in one page.

### IP Groups
Manage named IP groups (CIDR ranges and addresses) that are referenced as sources and destinations in your firewall rules. Changes here propagate automatically to rule forms.

### Spoke Creation
Fill in a form (workspace name, subscription ID, address space) and click **Run Pipeline** to provision a new spoke VNet via your existing Terraform ADO pipeline. No one needs to touch tfvars by hand.

### One-Click Pipeline Trigger
Every feature page has a **Run Pipeline** button that queues an Azure DevOps build for that environment. The response includes a direct link to the running build.

### Real-Time Collaboration
All open browser sessions for the same environment stay in sync via Socket.IO. When you save a change, every other user sees it instantly — no page refresh needed.

### Concurrency Protection
Every Blob Storage read returns an ETag. Writes only succeed if the ETag still matches (HTTP `If-Match`). If someone else saved first, you get a clear conflict message — your change is not silently lost.

### Automatic Backups
Before overwriting any tfvars file, the server writes a timestamped backup blob. This gives you a lightweight audit log and a rollback path without any extra tooling.

---

## How It Works

### Data Flow

```
1. User opens the app → authenticates with Azure AD (MSAL)
2. Client requests data  → server reads .tfvars from Blob Storage
3. hcl2json parses HCL   → TypeScript types → rendered in React
4. User edits & saves    → server validates → serializes back to HCL
5. Server writes blob    → with If-Match ETag (optimistic locking)
6. Socket.IO broadcasts  → all clients refresh their state
7. User clicks Run       → server calls Azure DevOps REST API
                         → returns link to the queued build
```

### Storage Model

Each environment has its own Azure Blob Storage account and container. The tfvars file is the single source of truth — there is no separate database. The app reads and writes the same file your Terraform pipeline consumes.

```
Blob Storage (per environment)
├── dev.tfvars           ← live state
├── pp-prd.tfvars
├── pp-prd-safe.tfvars
└── dev-14-30-00-24-04-2025.tfvars   ← automatic backup
```

### Authentication

- **Frontend**: MSAL (`@azure/msal-browser`) handles browser-based login with Azure AD. Every API request carries a short-lived Bearer JWT.
- **Backend**: The JWT is validated against the Azure AD JWKS endpoint on every request. The user's identity (name, email) is extracted from the token and stored in backup file names.

### HCL Round-Trip

```
Blob Storage                 Server                      Client
.tfvars (HCL) ──hcl2json──► JSON ──TypeScript types──► React UI
.tfvars (HCL) ◄──serializer── JSON ◄──form values────── React UI
```

Only the sections the app manages are rewritten. Fields in the tfvars file that the app doesn't know about are left untouched.

---

## Tech Stack

**Frontend**
- React 18, TypeScript, Vite
- Tailwind CSS, Lucide React
- Zustand (state management per feature)
- React Router v6
- Axios (HTTP), Socket.IO client
- `@azure/msal-browser` / `@azure/msal-react` (Azure AD auth)
- React Hook Form + Zod (client-side validation)

**Backend**
- Node.js, Express, TypeScript
- Socket.IO (real-time broadcast)
- `@azure/identity` + `@azure/storage-blob` (Blob Storage)
- `jsonwebtoken` + `jwks-rsa` (JWT validation)
- `@cdktf/hcl2json` (HCL → JSON parsing)
- Zod (env var validation), Helmet (security headers)

**Infrastructure (included Terraform modules)**
- `modules/WebApp/` — Azure App Service (Linux/Windows, code or container)
- `modules/Network/` — Subnet + NSG + Route Table, Private Endpoint

---

## Getting Started

### Prerequisites

- Node.js ≥ 18
- An Azure AD app registration
- Azure Blob Storage containers (one per environment, each holding a `*.tfvars` file)
- *(Optional)* An Azure DevOps organization with Terraform pipelines already set up

### Installation

```bash
git clone https://github.com/your-org/terrapanel.git
cd terrapanel
npm install
```

### Configuration

```bash
cp server/.env.example server/.env
```

The minimum config to get started locally with no cloud dependencies:

```env
# Azure AD — required for authentication
AZURE_TENANT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
JWT_AUDIENCE=api://xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx

# Use local .tfvars files instead of Azure Blob Storage
USE_LOCAL_STORAGE=true
LOCAL_STORAGE_PATH=./testing

# Allow the React dev server
CLIENT_ORIGIN=http://localhost:5173
```

Place your `.tfvars` files in `server/testing/` and they will be picked up automatically.

For a full cloud deployment with Azure Blob Storage and pipeline triggers, see the [full `.env.example`](server/.env.example). The key sections are:

```env
# ─── Per-environment Blob Storage ────────────────────────────────────────────
AZURE_STORAGE_ACCOUNT_URL_ENV1=https://<sa-dev>.blob.core.windows.net
BLOB_CONTAINER_NAME_ENV1=tfvars
POLICY_ENV1=/subscriptions/.../firewallPolicies/fwp-dev-fw-p-01
POLICY_NAME_ENV1=fwp-dev-fw-p-01
FW_ADDRESS_ENV1=10.1.0.4          # Shown read-only in Spoke Creation
SPOKE_ENV_OPTIONS_ENV1=dev         # Options in the Spoke Creation env dropdown
CLASSIFICATION_ENV1=public

# ─── Azure DevOps pipeline triggers ──────────────────────────────────────────
ADO_ORGANIZATION=my-org
ADO_PROJECT=My Infrastructure Project
AZURE_DEVOPS_PAT=<your-pat>        # Scope: Build: Read & execute
PIPELINE_ID_ENV1=0                 # Set to your pipeline definition ID
SPOKE_PIPELINE_ID_ENV1=0
```

The app supports up to **three environments** out of the box (`ENV1`, `ENV2`, `ENV3`). Labels, tfvars file names, storage accounts, firewall IPs, and pipeline IDs are all independently configurable per environment.

### Running

```bash
# Development — server + client in parallel with hot reload
npm run dev

# Production build
npm run build
npm run start
```

- Client: `http://localhost:5173`
- Server: `http://localhost:3000`

---

## Project Structure

```
terrapanel/
├── client/                    # React SPA (Vite)
│   └── src/
│       ├── api/               # Axios functions per feature
│       ├── auth/              # MSAL provider + ProtectedRoute
│       ├── components/
│       │   ├── appgw/         # AppGW + WAF panels
│       │   ├── layout/        # TopBar, Sidebar
│       │   ├── rcg/           # Rule Collection Group components
│       │   ├── rc/            # Rule Collection components
│       │   ├── rules/         # Firewall rule forms (Network / App / DNAT)
│       │   ├── settings/      # General settings panel
│       │   └── ui/            # Button, Modal, Badge, etc.
│       ├── pages/             # Route-level page components
│       ├── store/             # Zustand stores per feature
│       └── types/             # Shared TypeScript types
│
├── server/                    # Express API server
│   └── src/
│       ├── auth/              # JWT validation middleware
│       ├── config/            # env, environments, pipelines config
│       ├── hcl/               # HCL parsers, serializers, updaters
│       ├── routes/            # Express routers per feature
│       ├── services/          # Business logic (blob I/O, ADO REST, validation)
│       └── types/             # Server-side TypeScript types
│
└── modules/                   # Terraform modules
    ├── WebApp/                # Azure App Service module
    └── Network/               # Subnet, NSG, Private Endpoint modules
```

---

## API Reference

All endpoints require a valid Azure AD Bearer token except `/health`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check (no auth) |
| `GET` | `/api/environments` | List configured environments |
| `GET` | `/api/policy/:env` | Load firewall policy state |
| `POST` | `/api/policy/:env/rcg` | Create a rule collection group |
| `PUT` | `/api/policy/:env/rcg/:id` | Update a rule collection group |
| `DELETE` | `/api/policy/:env/rcg/:id` | Delete a rule collection group |
| `POST` | `/api/policy/:env/rcg/:id/rc` | Create a rule collection |
| `PUT` | `/api/policy/:env/rcg/:id/rc/:rcId` | Update a rule collection |
| `DELETE` | `/api/policy/:env/rcg/:id/rc/:rcId` | Delete a rule collection |
| `POST/PUT/DELETE` | `/api/policy/:env/rcg/:id/rc/:rcId/rule` | Manage individual rules |
| `GET/PUT` | `/api/appgw/:env` | Load / save Application Gateway config |
| `GET/PUT` | `/api/waf-policy/:env` | Load / save WAF policy |
| `GET/PUT` | `/api/ipgroups/:env` | Load / save IP groups |
| `GET/PUT` | `/api/settings/:env` | Load / save general settings |
| `GET` | `/api/pipeline/:env/status` | Check if the firewall pipeline is running |
| `POST` | `/api/pipeline/:env/run` | Trigger the firewall pipeline |
| `GET` | `/api/spoke/:env/status` | Check if the spoke pipeline is running |
| `POST` | `/api/spoke/:env/run` | Trigger spoke creation pipeline |

---

## Deploying to Azure App Service

The included Azure Pipelines definitions (`azure-pipelines-frontend.yml`, `azure-pipelines-backend.yml`) build and deploy to Azure App Service. Set these pipeline variables in Azure DevOps:

| Variable | Description |
|---|---|
| `AGENT_POOL` | Your ADO agent pool name |
| `AZURE_SERVICE_CONNECTION` | Azure RM service connection name |
| `RESOURCE_GROUP` | Resource group of the App Service |
| `FRONTEND_APP` | App Service name for the frontend |
| `BACKEND_APP` | App Service name for the backend |
| `VITE_AZURE_CLIENT_ID` | Client ID baked into the JS bundle |
| `VITE_AZURE_TENANT_ID` | Tenant ID baked into the JS bundle |
| `VITE_API_SCOPE` | API scope URI |

The backend's App Service application settings should contain all the env vars from `.env.example`.

---

## Design Decisions

**Why tfvars as the source of truth?**
Existing pipelines already read tfvars. InfraDesk slots in as a safe editor — it doesn't require a database, a migration, or changes to how Terraform runs.

**Why ETag optimistic locking instead of a lock file?**
Blob Storage ETags are atomic and serverless. A lock file would require a cleanup mechanism and a single point of failure. ETags give you the same guarantee with zero infrastructure.

**Why Socket.IO for real-time sync?**
Multiple engineers often work in the same environment simultaneously. Without real-time sync, one person's save would silently overwrite another's. The ETag catches the conflict, but Socket.IO prevents it from happening in the first place.

**Why Azure AD for auth?**
Most teams deploying Azure infrastructure already have Azure AD. MSAL gives you SSO, MFA, and Conditional Access for free, with no user database to maintain.

---

## License

MIT
