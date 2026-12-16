"""
FOMO — Database Models (SQLAlchemy)
Supports local SQLite development and seamless PostgreSQL deployment via DATABASE_URL.
"""
from datetime import datetime
import json
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=False)
    is_demo = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.String(40), default=lambda: datetime.utcnow().isoformat())

    profile = db.relationship("Profile", backref="user", uselist=False, cascade="all, delete-orphan")
    incomes = db.relationship("Income", backref="user", lazy=True, cascade="all, delete-orphan")
    expenses = db.relationship("Expense", backref="user", lazy=True, cascade="all, delete-orphan")
    budgets = db.relationship("Budget", backref="user", lazy=True, cascade="all, delete-orphan")
    savings_goals = db.relationship("SavingsGoal", backref="user", lazy=True, cascade="all, delete-orphan")


class Profile(db.Model):
    __tablename__ = "profiles"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    profile_picture = db.Column(db.String(100), default="avatar-orange")
    preferred_currency = db.Column(db.String(10), default="INR")
    occupation = db.Column(db.String(120), default="Working Professional")
    family_size = db.Column(db.Integer, default=3)
    notification_preferences = db.Column(
        db.Text,
        default=lambda: json.dumps({
            "budget_alerts": True,
            "goal_reminders": True,
            "scheme_updates": True,
            "monthly_summary": True,
        }),
    )


class SessionToken(db.Model):
    __tablename__ = "sessions"

    token = db.Column(db.String(128), primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at = db.Column(db.String(40), default=lambda: datetime.utcnow().isoformat())


class Income(db.Model):
    __tablename__ = "income"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    amount = db.Column(db.Float, nullable=False)
    category = db.Column(db.String(80), nullable=False)
    description = db.Column(db.String(255), nullable=False)
    transaction_date = db.Column(db.String(20), nullable=False)
    created_at = db.Column(db.String(40), default=lambda: datetime.utcnow().isoformat())

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "amount": self.amount,
            "category": self.category,
            "description": self.description,
            "transaction_date": self.transaction_date,
            "created_at": self.created_at,
        }


class Expense(db.Model):
    __tablename__ = "expenses"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    amount = db.Column(db.Float, nullable=False)
    category = db.Column(db.String(80), nullable=False)
    description = db.Column(db.String(255), nullable=False)
    transaction_date = db.Column(db.String(20), nullable=False)
    created_at = db.Column(db.String(40), default=lambda: datetime.utcnow().isoformat())

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "amount": self.amount,
            "category": self.category,
            "description": self.description,
            "transaction_date": self.transaction_date,
            "created_at": self.created_at,
        }


class Budget(db.Model):
    __tablename__ = "budgets"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category = db.Column(db.String(80), nullable=False)
    allocated_amount = db.Column(db.Float, nullable=False)
    month = db.Column(db.Integer, nullable=False)
    year = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.String(40), default=lambda: datetime.utcnow().isoformat())

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "category": self.category,
            "allocated_amount": self.allocated_amount,
            "month": self.month,
            "year": self.year,
            "created_at": self.created_at,
        }


class SavingsGoal(db.Model):
    __tablename__ = "savings_goals"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    goal_name = db.Column(db.String(140), nullable=False)
    target_amount = db.Column(db.Float, nullable=False)
    current_amount = db.Column(db.Float, nullable=False, default=0.0)
    target_date = db.Column(db.String(20), nullable=False)
    created_at = db.Column(db.String(40), default=lambda: datetime.utcnow().isoformat())

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "goal_name": self.goal_name,
            "target_amount": self.target_amount,
            "current_amount": self.current_amount,
            "target_date": self.target_date,
            "created_at": self.created_at,
        }


class GovernmentScheme(db.Model):
    __tablename__ = "government_schemes"

    id = db.Column(db.Integer, primary_key=True)
    scheme_name = db.Column(db.String(200), nullable=False)
    category = db.Column(db.String(100), nullable=False)
    overview = db.Column(db.Text, nullable=False)
    description = db.Column(db.Text, nullable=False)
    eligibility = db.Column(db.Text, nullable=False)
    benefits = db.Column(db.Text, nullable=False)
    required_documents = db.Column(db.Text, nullable=False)
    application_process = db.Column(db.Text, nullable=False)
    official_link = db.Column(db.String(255), nullable=False)
    deadline = db.Column(db.String(120), nullable=False)
    last_verified = db.Column(db.String(120), nullable=False)
    is_placeholder = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "scheme_name": self.scheme_name,
            "category": self.category,
            "overview": self.overview,
            "description": self.description,
            "eligibility": self.eligibility,
            "benefits": self.benefits,
            "required_documents": self.required_documents,
            "application_process": self.application_process,
            "official_link": self.official_link,
            "deadline": self.deadline,
            "last_verified": self.last_verified,
            "is_placeholder": bool(self.is_placeholder),
        }


class SmartDetectionSetting(db.Model):
    __tablename__ = "smart_detection_settings"

    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    enabled = db.Column(db.Boolean, default=True)
    sms_permission_granted = db.Column(db.Boolean, default=True)
    notification_permission_granted = db.Column(db.Boolean, default=True)
    on_device_only = db.Column(db.Boolean, default=True)
    auto_block_otp = db.Column(db.Boolean, default=True)
    updated_at = db.Column(db.String(40), default=lambda: datetime.utcnow().isoformat())

    def to_dict(self):
        return {
            "enabled": bool(self.enabled),
            "sms_permission_granted": bool(self.sms_permission_granted),
            "notification_permission_granted": bool(self.notification_permission_granted),
            "on_device_only": bool(self.on_device_only),
            "auto_block_otp": bool(self.auto_block_otp),
            "updated_at": self.updated_at,
        }


class DetectedTransaction(db.Model):
    __tablename__ = "detected_transactions"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    direction = db.Column(db.String(30), nullable=False)  # outgoing | incoming | refund
    amount = db.Column(db.Float, nullable=False)
    merchant_or_sender = db.Column(db.String(160), nullable=False)
    transaction_date = db.Column(db.String(20), nullable=False)
    transaction_time = db.Column(db.String(20), nullable=False)
    payment_method = db.Column(db.String(50), nullable=False)
    reference_id = db.Column(db.String(80), nullable=False)
    suggested_category = db.Column(db.String(80), nullable=False)
    source_app = db.Column(db.String(120), nullable=False)
    raw_preview = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(30), nullable=False, default="pending")  # pending | confirmed | ignored
    linked_record_type = db.Column(db.String(20), nullable=True)  # income | expense
    linked_record_id = db.Column(db.Integer, nullable=True)
    created_at = db.Column(db.String(40), default=lambda: datetime.utcnow().isoformat())

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "direction": self.direction,
            "amount": self.amount,
            "merchant_or_sender": self.merchant_or_sender,
            "transaction_date": self.transaction_date,
            "transaction_time": self.transaction_time,
            "payment_method": self.payment_method,
            "reference_id": self.reference_id,
            "suggested_category": self.suggested_category,
            "source_app": self.source_app,
            "raw_preview": self.raw_preview,
            "status": self.status,
            "linked_record_type": self.linked_record_type,
            "linked_record_id": self.linked_record_id,
            "created_at": self.created_at,
        }

