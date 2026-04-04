from sqlalchemy import Column, Integer, String, Text, ForeignKey, Numeric, Enum,Float
from sqlalchemy.orm import declarative_base, relationship
import enum

# This is the base class all our models will inherit from
Base = declarative_base()

# Defining fixed options for roles and statuses
# --- ENUMS ---
class RoleEnum(str, enum.Enum):
    customer = "customer"
    professional = "professional"

class JobStatusEnum(str, enum.Enum):
    open = "open"
    in_progress = "in_progress"
    completed = "completed" # <-- Our new status!

class BidStatusEnum(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    rejected = "rejected"


# --- MODELS ---
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    password = Column(String)
    role = Column(Enum(RoleEnum))
    # --- SKILLGRAPH UPSKILLING ENGINE ---
    xp = Column(Integer, default=0)       # Starts at 0 points
    level = Column(Integer, default=1)    # Starts at Level 1

    # THE FIX: This line links the User to their jobs!
    service_requests = relationship("ServiceRequest", back_populates="customer")
    bids = relationship("Bid", back_populates="professional")

class ServiceRequest(Base):
    __tablename__ = "service_requests"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    description = Column(String)
    category = Column(String)
    location = Column(String) 
    status = Column(Enum(JobStatusEnum), default=JobStatusEnum.open)
    customer_id = Column(Integer, ForeignKey("users.id"))
    
    # New Review Fields!
    rating = Column(Integer, nullable=True) 
    review = Column(String, nullable=True)  

    customer = relationship("User", back_populates="service_requests")
    bids = relationship("Bid", back_populates="job")

class Bid(Base):
    __tablename__ = "bids"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("service_requests.id"))
    professional_id = Column(Integer, ForeignKey("users.id"))
    amount = Column(Float)
    status = Column(Enum(BidStatusEnum), default=BidStatusEnum.pending)

    job = relationship("ServiceRequest", back_populates="bids")
    professional = relationship("User", back_populates="bids")
# --- SKILLGRAPH: SPECIFIC SKILL TRACKING ---
class SkillProgress(Base):
    __tablename__ = "skill_progress"
    
    id = Column(Integer, primary_key=True, index=True)
    professional_id = Column(Integer, ForeignKey("users.id"))
    category = Column(String, index=True)  # e.g., "Plumbing", "Electrical"
    xp = Column(Integer, default=0)
    level = Column(Integer, default=1)