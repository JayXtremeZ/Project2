# Landlord Management SaaS - Reconstructed Version

A full-stack property management and landlord operations platform with AI-powered document classification, built with **FastAPI + React + MongoDB**.

This is a **reconstructed version** with all Emergent dependencies removed, replacing them with:
- **AWS S3 or Local File Storage** for document uploads
- **Standard JWT Authentication** for secure access
- **Claude/Google Generative AI** for intelligent document classification
- **Google Drive integration** (standalone, no Emergent required)

---

## 🎯 Features

### Core Functionality
- **Multi-tenant workspaces** with role-based access control (RBAC)
- **Entity management**: Properties, units, tenants, rental tracking
- **Document processing**: Upload, classify, and auto-link documents using AI
- **Financial analytics**: Income/expense tracking, occupancy rates, rent roll
- **Notifications**: Rent due alerts, maintenance reminders
- **Export**: Full workspace data export in JSON format

### AI-Powered Features
- **Document Classification**: Automatically classify receipts, invoices, tenant info, property docs, maintenance records
- **Structured Data Extraction**: Parse amounts, dates, party names, addresses from documents
- **Stateless Classification API**: Use document classification without storing uploads

### Integration
- **Google Drive**: Browse, import, and classify files from Google Drive
- **Extensible**: Built for easy addition of new entities and workflows

---

## 🏗️ Architecture

```
Testing-main/
├── backend/                    # FastAPI application
│   ├── server.py             # Main API server
│   ├── requirements.txt       # Python dependencies
│   ├── .env.example           # Environment template
│   └── services/
│       ├── document_ai.py     # AI classification using Claude/Google
│       ├── storage.py         # S3/Local file storage abstraction
│       └── google_drive.py    # Google Drive integration
├── frontend/                   # React application
│   ├── package.json
│   ├── .env.example           # Frontend env template
│   └── src/
│       ├── pages/             # Page components
│       ├── components/        # Reusable UI components
│       ├── contexts/          # React context for auth, etc.
│       └── lib/               # API client, utilities
├── memory/                     # Project documentation
├── test_reports/              # Test results
└── tests/                      # Integration tests
```

---

## 📋 Prerequisites

- **Python 3.10+** (for backend)
- **Node.js 18+** and **Yarn** (for frontend)
- **MongoDB** (local or cloud, e.g., MongoDB Atlas)
- **Google Cloud Project** (for Generative AI and optional Drive integration)
- **AWS Account** (optional, for S3 storage; local storage works for development)

---

## 🚀 Quick Start

### 1. Clone & Setup Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in your details:

```bash
cp .env.example .env
```

**Key environment variables:**
- `MONGO_URL`: MongoDB connection string
- `JWT_SECRET`: Random secret for signing tokens
- `STORAGE_TYPE`: "local" (development) or "s3" (production)
- `GOOGLE_API_KEY`: Google Generative AI API key

**For S3 storage:**
```
STORAGE_TYPE=s3
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
S3_BUCKET=your-bucket-name
```

**For Google Drive integration:**
```
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
```

### 3. Run Backend

```bash
python server.py
# or with uvicorn
uvicorn server:app --reload --port 8000
```

Backend will be available at: `http://localhost:8000/api`

### 4. Setup Frontend

```bash
cd frontend
yarn install
cp .env.example .env
```

Update `REACT_APP_API_URL` if backend is on a different port.

### 5. Run Frontend

```bash
yarn start
# Opens at http://localhost:3000
```

---

## 🔐 Authentication

### Registration & Login
```bash
# Register
POST /api/auth/register
{
  "email": "user@example.com",
  "password": "securepassword",
  "name": "John Doe",
  "company_name": "My Properties"
}

# Login
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "securepassword"
}

# Logout
POST /api/auth/logout

# Current user info
GET /api/auth/me
```

Tokens are stored in **httpOnly cookies** for security.

---

## 📄 AI Document Classification

### Upload & Auto-Classify
```bash
POST /api/documents/upload
(multipart form data)
- file: <PDF, image, or text>
- classify: true (default)

Returns: Document with classification, confidence, and extracted fields
```

### Standalone Classification
```bash
POST /api/documents/classify
{
  "text": "extracted document text",
  "filename": "receipt.pdf"
}

Returns: {
  "classification": "Receipt",
  "confidence": 0.92,
  "fields": {
    "party_name": "Vendor Name",
    "amount": 150.00,
    "date": "2026-04-26",
    "currency": "PGK"
  },
  "summary": "Payment received for services"
}
```

---

## 📦 File Storage

### Local Storage (Development)
- Files stored at: `/tmp/landlord-storage` (configurable)
- Metadata saved alongside files
- No AWS account needed

### S3 Storage (Production)
- Automatic failover if S3 is misconfigured
- Scalable, durable storage
- Includes versioning and lifecycle policies

---

## 🔌 API Endpoints

### Auth
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Current user info
- `POST /api/auth/refresh` - Refresh access token

### Entities (CRUD)
- `GET /api/{entity}` - List all (properties, units, tenants, etc.)
- `POST /api/{entity}` - Create new
- `PUT /api/{entity}/{id}` - Update
- `DELETE /api/{entity}/{id}` - Delete (soft delete for documents)

Supported entities: properties, units, tenants, rental_register, maintenance, insurance, valuation, water, landrates, garbage, expenses, invoices

### Documents
- `POST /api/documents/upload` - Upload with AI classification
- `POST /api/documents/classify` - Stateless classification
- `GET /api/documents` - List documents
- `GET /api/documents/{id}/download` - Download file
- `PUT /api/documents/{id}` - Update metadata
- `DELETE /api/documents/{id}` - Soft delete

### Analytics
- `GET /api/analytics/overview` - Income, expenses, trends (last 6 months)
- `GET /api/dashboard/summary` - KPIs: occupancy, rent roll, alerts
- `GET /api/dashboard/monthly-summary?month=2026-04` - Monthly snapshot

### Members & RBAC
- `GET /api/members` - List workspace members
- `POST /api/members` - Invite member
- `PUT /api/members/{id}` - Update member role
- `DELETE /api/members/{id}` - Remove member
- `GET /api/workspaces` - List accessible workspaces

### Notifications
- `GET /api/notifications` - List notifications
- `GET /api/notifications/unread-count` - Unread count
- `POST /api/notifications/{id}/read` - Mark as read
- `POST /api/notifications/mark-all-read` - Mark all as read
- `POST /api/notifications/scan-rent-due` - Generate rent alerts

### Google Drive
- `GET /api/drive/status` - Check Drive connection status
- `GET /api/drive/connect` - Start OAuth flow
- `GET /api/drive/callback` - OAuth callback
- `POST /api/drive/disconnect` - Disconnect Drive
- `GET /api/drive/files?q=search` - Search files
- `POST /api/drive/import/{fileId}` - Import and classify file

### Export
- `GET /api/export/all` - Export entire workspace as JSON

---

## 🧪 Testing

### Run Tests
```bash
cd backend
pytest tests/ -v
```

### Test Structure
- `tests/backend_test.py` - Phase 1: Core CRUD, auth, multitenant
- `tests/phase2_test.py` - Phase 2: RBAC, OAuth removals, document AI
- `tests/phase3_test.py` - Phase 3: Advanced analytics, notifications

---

## 🔑 Environment Variables Reference

### Backend (`.env`)
| Variable | Example | Description |
|----------|---------|-------------|
| `MONGO_URL` | `mongodb+srv://...` | MongoDB connection string |
| `DB_NAME` | `landlord` | Database name |
| `JWT_SECRET` | `your-secret-key` | Secret for JWT signing |
| `APP_NAME` | `landlordos` | Application identifier |
| `FRONTEND_URL` | `http://localhost:3000` | Frontend URL for redirects |
| `STORAGE_TYPE` | `local` or `s3` | Storage backend |
| `LOCAL_STORAGE_DIR` | `/tmp/landlord-storage` | Local storage path |
| `GOOGLE_API_KEY` | `AIzaSy...` | Google Generative AI key |
| `GOOGLE_CLIENT_ID` | `*.apps.googleusercontent.com` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | `client-secret` | Google OAuth secret |

### Frontend (`.env`)
| Variable | Example | Description |
|----------|---------|-------------|
| `REACT_APP_API_URL` | `http://localhost:8000/api` | Backend API endpoint |
| `REACT_APP_API_TIMEOUT` | `30000` | API timeout in ms |

---

## 🛠️ Removed Dependencies

This reconstructed version removes the following Emergent-specific dependencies:

- ❌ `emergentintegrations` Python package
- ❌ `@emergentbase/visual-edits` npm package
- ❌ `.emergent/` configuration directory
- ❌ Emergent OAuth endpoints
- ❌ Emergent object storage integration

**Replaced with:**
- ✅ AWS S3 or local file storage (boto3)
- ✅ Standard JWT authentication
- ✅ Google Generative AI for document classification
- ✅ Independent Google Drive OAuth

---

## 📝 Usage Examples

### Register a User
```bash
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@company.com",
    "password": "secure123",
    "name": "Jane Doe",
    "company_name": "Premium Properties Inc"
  }'
```

### Upload & Classify Document
```bash
curl -X POST http://localhost:8000/api/documents/upload \
  -H "Cookie: access_token=..." \
  -F "file=@receipt.pdf" \
  -F "classify=true"
```

### Query Analytics
```bash
curl http://localhost:8000/api/analytics/overview \
  -H "Cookie: access_token=..." \
  -H "X-Workspace-Id: workspace-id"
```

---

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Run tests: `pytest tests/ -v`
4. Submit PR with test coverage

---

## 📄 License

Proprietary - All rights reserved

---

## 📞 Support

For issues, questions, or feature requests:
- Check existing tests in `tests/` directory
- Review API documentation in this README
- Consult code comments in `backend/services/`

---

## 🎓 Project Structure Notes

**Why no Emergent?**
- Simplified setup and deployment
- Reduced vendor lock-in
- Standard cloud services (AWS S3, Google Cloud)
- Lower operational complexity

**Key Components:**
1. **FastAPI Backend**: Async Python web framework
2. **MongoDB**: NoSQL database for flexible schema
3. **React Frontend**: Modern UI with Shadcn/ui components
4. **Claude/Google Generative AI**: Document intelligence
5. **AWS S3 / Local Storage**: File persistence

**Security:**
- JWT tokens in httpOnly cookies
- Bcrypt password hashing
- Role-based access control (RBAC)
- CORS protection
- Input validation with Pydantic

---

**Version**: 1.0.0 (Emergent-Free)  
**Last Updated**: April 26, 2026
