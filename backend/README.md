# FOMO — Full-Stack Architecture & Local Setup Guide

FOMO is structured into three cleanly separated layers:
1. **Frontend (`/src`)**: Modular user interface built with HTML5, Tailwind CSS, and React/TypeScript communicating exclusively via REST APIs (`/api/*`).
2. **Backend (`/backend/app.py` & `/server.ts`)**:
   - **`/backend/app.py` & `/backend/models.py`**: Complete Python Flask + SQLAlchemy REST API backend supporting local SQLite (`fomo_flask.db`) and production PostgreSQL (`DATABASE_URL`).
   - **`/server.ts`**: Live Node.js/SQLite REST API engine running on Port 3000 for instant interactive preview in the cloud workspace, implementing the exact same REST endpoints and SQLite relational tables (`fomo.db`).
3. **Database**: Relational SQLite schema (`users`, `profiles`, `sessions`, `income`, `expenses`, `budgets`, `savings_goals`, `government_schemes`) ready for PostgreSQL migration.

## Running the Python Flask Backend Locally

```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

To migrate to PostgreSQL for online deployment (Render, Railway, Fly.io):
```bash
export DATABASE_URL="postgresql://user:password@hostname:5432/fomo_db"
export SECRET_KEY="your-secure-production-secret-key"
gunicorn app:app
```
