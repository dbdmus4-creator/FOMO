"""
FOMO — Python Flask REST API Backend
Provides authentication, profile settings, income, expenses, budgets,
savings goals, government schemes, dashboard aggregation, and financial insights.
"""
import os
import json
import secrets
from datetime import datetime
from functools import wraps
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

from models import (
    db,
    User,
    Profile,
    SessionToken,
    Income,
    Expense,
    Budget,
    SavingsGoal,
    GovernmentScheme,
    SmartDetectionSetting,
    DetectedTransaction,
)

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Default to local SQLite; automatically upgrades to PostgreSQL when DATABASE_URL is set
database_url = os.environ.get("DATABASE_URL", "sqlite:///fomo_flask.db")
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

app.config["SQLALCHEMY_DATABASE_URI"] = database_url
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "fomo-dev-secret-key-change-in-prod")

db.init_app(app)


def serialize_user(user: User):
    profile = user.profile
    prefs = {
        "budget_alerts": True,
        "goal_reminders": True,
        "scheme_updates": True,
        "monthly_summary": True,
    }
    if profile and profile.notification_preferences:
        try:
            prefs = json.loads(profile.notification_preferences)
        except Exception:
            pass

    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "created_at": user.created_at,
        "profile_picture": profile.profile_picture if profile else "avatar-orange",
        "preferred_currency": profile.preferred_currency if profile else "INR",
        "occupation": profile.occupation if profile else "Working Professional",
        "family_size": profile.family_size if profile else 1,
        "notification_preferences": prefs,
    }


def require_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Authentication required. Please log in."}), 401
        token = auth_header[7:].strip()
        session = SessionToken.query.filter_by(token=token).first()
        if not session:
            return jsonify({"error": "Invalid or expired session token."}), 401
        user = User.query.get(session.user_id)
        if not user:
            return jsonify({"error": "User account not found."}), 401
        g.current_user = user
        return f(*args, **kwargs)

    return decorated


# ==============================================================================
# 1. AUTHENTICATION ENDPOINTS
# ==============================================================================
@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    occupation = str(data.get("occupation", "Working Professional")).strip()

    if len(name) < 2:
        return jsonify({"error": "Please enter your full name (at least 2 characters)."}), 400
    if "@" not in email or "." not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters long."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        name=name,
        email=email,
        password_hash=generate_password_hash(password),
        is_demo=False,
    )
    db.session.add(user)
    db.session.flush()

    profile = Profile(user_id=user.id, occupation=occupation, preferred_currency="INR")
    token = secrets.token_hex(32)
    session_token = SessionToken(token=token, user_id=user.id)

    db.session.add(profile)
    db.session.add(session_token)
    db.session.commit()

    return jsonify({"token": token, "user": serialize_user(user)}), 201


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    token = secrets.token_hex(32)
    db.session.add(SessionToken(token=token, user_id=user.id))
    db.session.commit()

    return jsonify({"token": token, "user": serialize_user(user)})


@app.route("/api/auth/logout", methods=["POST"])
@require_auth
def logout():
    token = request.headers.get("Authorization", "")[7:].strip()
    SessionToken.query.filter_by(token=token).delete()
    db.session.commit()
    return jsonify({"message": "Logged out successfully."})


@app.route("/api/auth/me", methods=["GET"])
@require_auth
def get_me():
    return jsonify({"user": serialize_user(g.current_user)})


# ==============================================================================
# 2. INCOME ENDPOINTS
# ==============================================================================
@app.route("/api/income", methods=["GET"])
@require_auth
def list_income():
    records = (
        Income.query.filter_by(user_id=g.current_user.id)
        .order_by(Income.transaction_date.desc(), Income.id.desc())
        .all()
    )
    return jsonify({"income": [r.to_dict() for r in records]})


@app.route("/api/income", methods=["POST"])
@require_auth
def create_income():
    data = request.get_json() or {}
    try:
        amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        amount = 0
    if amount <= 0:
        return jsonify({"error": "Amount must be greater than ₹0."}), 400

    record = Income(
        user_id=g.current_user.id,
        amount=amount,
        category=str(data.get("category", "Salary")).strip(),
        description=str(data.get("description", "")).strip() or "Income entry",
        transaction_date=str(data.get("transaction_date", datetime.utcnow().strftime("%Y-%m-%d"))),
    )
    db.session.add(record)
    db.session.commit()
    return jsonify({"record": record.to_dict()}), 201


@app.route("/api/income/<int:record_id>", methods=["PUT"])
@require_auth
def update_income(record_id):
    record = Income.query.filter_by(id=record_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Income record not found or unauthorized."}), 404

    data = request.get_json() or {}
    amount = float(data.get("amount", record.amount))
    if amount <= 0:
        return jsonify({"error": "Amount must be greater than ₹0."}), 400

    record.amount = amount
    record.category = str(data.get("category", record.category)).strip()
    record.description = str(data.get("description", record.description)).strip()
    record.transaction_date = str(data.get("transaction_date", record.transaction_date))
    db.session.commit()
    return jsonify({"record": record.to_dict()})


@app.route("/api/income/<int:record_id>", methods=["DELETE"])
@require_auth
def delete_income(record_id):
    record = Income.query.filter_by(id=record_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Income record not found or unauthorized."}), 404
    db.session.delete(record)
    db.session.commit()
    return jsonify({"deletedId": record_id})


# ==============================================================================
# 3. EXPENSE ENDPOINTS
# ==============================================================================
@app.route("/api/expenses", methods=["GET"])
@require_auth
def list_expenses():
    records = (
        Expense.query.filter_by(user_id=g.current_user.id)
        .order_by(Expense.transaction_date.desc(), Expense.id.desc())
        .all()
    )
    return jsonify({"expenses": [r.to_dict() for r in records]})


@app.route("/api/expenses", methods=["POST"])
@require_auth
def create_expense():
    data = request.get_json() or {}
    try:
        amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        amount = 0
    if amount <= 0:
        return jsonify({"error": "Expense amount must be greater than ₹0."}), 400

    record = Expense(
        user_id=g.current_user.id,
        amount=amount,
        category=str(data.get("category", "Food")).strip(),
        description=str(data.get("description", "")).strip() or "Expense entry",
        transaction_date=str(data.get("transaction_date", datetime.utcnow().strftime("%Y-%m-%d"))),
    )
    db.session.add(record)
    db.session.commit()
    return jsonify({"record": record.to_dict()}), 201


@app.route("/api/expenses/<int:record_id>", methods=["PUT"])
@require_auth
def update_expense(record_id):
    record = Expense.query.filter_by(id=record_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Expense record not found or unauthorized."}), 404

    data = request.get_json() or {}
    amount = float(data.get("amount", record.amount))
    if amount <= 0:
        return jsonify({"error": "Amount must be greater than ₹0."}), 400

    record.amount = amount
    record.category = str(data.get("category", record.category)).strip()
    record.description = str(data.get("description", record.description)).strip()
    record.transaction_date = str(data.get("transaction_date", record.transaction_date))
    db.session.commit()
    return jsonify({"record": record.to_dict()})


@app.route("/api/expenses/<int:record_id>", methods=["DELETE"])
@require_auth
def delete_expense(record_id):
    record = Expense.query.filter_by(id=record_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Expense record not found or unauthorized."}), 404
    db.session.delete(record)
    db.session.commit()
    return jsonify({"deletedId": record_id})


# ==============================================================================
# 4. BUDGET ENDPOINTS
# ==============================================================================
@app.route("/api/budgets", methods=["GET"])
@require_auth
def list_budgets():
    records = Budget.query.filter_by(user_id=g.current_user.id).all()
    return jsonify({"budgets": [r.to_dict() for r in records]})


@app.route("/api/budgets", methods=["POST"])
@require_auth
def create_or_update_budget():
    data = request.get_json() or {}
    category = str(data.get("category", "")).strip()
    allocated = float(data.get("allocated_amount", 0))
    now = datetime.utcnow()
    month = int(data.get("month", now.month))
    year = int(data.get("year", now.year))

    if not category or allocated <= 0:
        return jsonify({"error": "Valid category and positive budget amount are required."}), 400

    existing = Budget.query.filter_by(
        user_id=g.current_user.id, category=category, month=month, year=year
    ).first()
    if existing:
        existing.allocated_amount = allocated
        db.session.commit()
        return jsonify({"record": existing.to_dict()})

    record = Budget(
        user_id=g.current_user.id,
        category=category,
        allocated_amount=allocated,
        month=month,
        year=year,
    )
    db.session.add(record)
    db.session.commit()
    return jsonify({"record": record.to_dict()}), 201


@app.route("/api/budgets/<int:record_id>", methods=["PUT"])
@require_auth
def update_budget(record_id):
    record = Budget.query.filter_by(id=record_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Budget not found."}), 404
    data = request.get_json() or {}
    allocated = float(data.get("allocated_amount", record.allocated_amount))
    if allocated <= 0:
        return jsonify({"error": "Budget limit must be greater than ₹0."}), 400
    record.allocated_amount = allocated
    db.session.commit()
    return jsonify({"record": record.to_dict()})


@app.route("/api/budgets/<int:record_id>", methods=["DELETE"])
@require_auth
def delete_budget(record_id):
    record = Budget.query.filter_by(id=record_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Budget not found."}), 404
    db.session.delete(record)
    db.session.commit()
    return jsonify({"deletedId": record_id})


# ==============================================================================
# 5. SAVINGS GOALS ENDPOINTS
# ==============================================================================
@app.route("/api/goals", methods=["GET"])
@require_auth
def list_goals():
    records = SavingsGoal.query.filter_by(user_id=g.current_user.id).order_by(SavingsGoal.target_date.asc()).all()
    return jsonify({"goals": [r.to_dict() for r in records]})


@app.route("/api/goals", methods=["POST"])
@require_auth
def create_goal():
    data = request.get_json() or {}
    goal_name = str(data.get("goal_name", "")).strip()
    target_amount = float(data.get("target_amount", 0))
    current_amount = float(data.get("current_amount", 0))
    target_date = str(data.get("target_date", "2027-12-31"))

    if not goal_name or target_amount <= 0 or current_amount < 0:
        return jsonify({"error": "Please provide a valid goal name and target amount."}), 400

    record = SavingsGoal(
        user_id=g.current_user.id,
        goal_name=goal_name,
        target_amount=target_amount,
        current_amount=current_amount,
        target_date=target_date,
    )
    db.session.add(record)
    db.session.commit()
    return jsonify({"record": record.to_dict()}), 201


@app.route("/api/goals/<int:record_id>", methods=["PUT"])
@require_auth
def update_goal(record_id):
    record = SavingsGoal.query.filter_by(id=record_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Savings goal not found."}), 404

    data = request.get_json() or {}
    if "goal_name" in data:
        record.goal_name = str(data["goal_name"]).strip()
    if "target_amount" in data:
        record.target_amount = float(data["target_amount"])
    if "current_amount" in data:
        record.current_amount = float(data["current_amount"])
    if "target_date" in data:
        record.target_date = str(data["target_date"])

    db.session.commit()
    return jsonify({"record": record.to_dict()})


@app.route("/api/goals/<int:record_id>", methods=["DELETE"])
@require_auth
def delete_goal(record_id):
    record = SavingsGoal.query.filter_by(id=record_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Savings goal not found."}), 404
    db.session.delete(record)
    db.session.commit()
    return jsonify({"deletedId": record_id})


# ==============================================================================
# 6. GOVERNMENT SCHEMES ENDPOINTS
# ==============================================================================
@app.route("/api/schemes", methods=["GET"])
def list_schemes():
    records = GovernmentScheme.query.order_by(GovernmentScheme.id.asc()).all()
    return jsonify({"schemes": [r.to_dict() for r in records]})


@app.route("/api/schemes/<int:scheme_id>", methods=["GET"])
def get_scheme(scheme_id):
    record = GovernmentScheme.query.get(scheme_id)
    if not record:
        return jsonify({"error": "Scheme not found."}), 404
    return jsonify({"scheme": record.to_dict()})


# ==============================================================================
# 7. SMART TRANSACTION DETECTION ENDPOINTS (ANDROID COMPANION & DEMO API)
# ==============================================================================
@app.route("/api/smart-detection", methods=["GET"])
@require_auth
def get_smart_detection():
    setting = SmartDetectionSetting.query.filter_by(user_id=g.current_user.id).first()
    if not setting:
        setting = SmartDetectionSetting(user_id=g.current_user.id)
        db.session.add(setting)
        db.session.commit()

    records = (
        DetectedTransaction.query.filter_by(user_id=g.current_user.id)
        .order_by(DetectedTransaction.transaction_date.desc(), DetectedTransaction.id.desc())
        .all()
    )
    return jsonify({
        "settings": setting.to_dict(),
        "transactions": [r.to_dict() for r in records],
    })


@app.route("/api/smart-detection/settings", methods=["PUT"])
@require_auth
def update_smart_detection_settings():
    setting = SmartDetectionSetting.query.filter_by(user_id=g.current_user.id).first()
    if not setting:
        setting = SmartDetectionSetting(user_id=g.current_user.id)
        db.session.add(setting)

    data = request.get_json() or {}
    if "enabled" in data:
        setting.enabled = bool(data["enabled"])
    if "sms_permission_granted" in data:
        setting.sms_permission_granted = bool(data["sms_permission_granted"])
    if "notification_permission_granted" in data:
        setting.notification_permission_granted = bool(data["notification_permission_granted"])
    if "on_device_only" in data:
        setting.on_device_only = bool(data["on_device_only"])
    if "auto_block_otp" in data:
        setting.auto_block_otp = bool(data["auto_block_otp"])
    setting.updated_at = datetime.utcnow().isoformat()
    db.session.commit()

    return jsonify({"settings": setting.to_dict()})


@app.route("/api/smart-detection/<int:det_id>/confirm", methods=["POST"])
@require_auth
def confirm_detected_transaction(det_id):
    record = DetectedTransaction.query.filter_by(id=det_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Detected transaction not found."}), 404
    if record.status == "confirmed":
        return jsonify({"error": "This transaction has already been confirmed."}), 409

    data = request.get_json() or {}
    amount = float(data.get("amount", record.amount))
    merchant = str(data.get("merchant_or_sender", record.merchant_or_sender)).strip()
    category = str(data.get("category", record.suggested_category)).strip()
    direction = str(data.get("direction", record.direction)).strip()
    tx_date = str(data.get("transaction_date", record.transaction_date)).strip()
    desc = str(data.get("description", "")).strip() or f"{merchant} ({record.payment_method} Ref: {record.reference_id})"

    if direction == "outgoing":
        exp = Expense(
            user_id=g.current_user.id,
            amount=amount,
            category=category,
            description=desc,
            transaction_date=tx_date,
        )
        db.session.add(exp)
        db.session.flush()
        linked_type = "expense"
        linked_id = exp.id
    else:
        inc = Income(
            user_id=g.current_user.id,
            amount=amount,
            category=category,
            description=desc,
            transaction_date=tx_date,
        )
        db.session.add(inc)
        db.session.flush()
        linked_type = "income"
        linked_id = inc.id

    record.status = "confirmed"
    record.amount = amount
    record.merchant_or_sender = merchant
    record.suggested_category = category
    record.direction = direction
    record.transaction_date = tx_date
    record.linked_record_type = linked_type
    record.linked_record_id = linked_id
    db.session.commit()

    all_records = (
        DetectedTransaction.query.filter_by(user_id=g.current_user.id)
        .order_by(DetectedTransaction.transaction_date.desc(), DetectedTransaction.id.desc())
        .all()
    )
    return jsonify({
        "message": f"Transaction confirmed and saved to {linked_type} ledger.",
        "linkedType": linked_type,
        "linkedId": linked_id,
        "transactions": [r.to_dict() for r in all_records],
    })


@app.route("/api/smart-detection/<int:det_id>/ignore", methods=["POST"])
@require_auth
def ignore_detected_transaction(det_id):
    record = DetectedTransaction.query.filter_by(id=det_id, user_id=g.current_user.id).first()
    if not record:
        return jsonify({"error": "Detected transaction not found."}), 404
    record.status = "ignored"
    db.session.commit()

    all_records = (
        DetectedTransaction.query.filter_by(user_id=g.current_user.id)
        .order_by(DetectedTransaction.transaction_date.desc(), DetectedTransaction.id.desc())
        .all()
    )
    return jsonify({
        "message": "Transaction ignored.",
        "transactions": [r.to_dict() for r in all_records],
    })


if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)

