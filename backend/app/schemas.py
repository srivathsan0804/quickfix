from pydantic import BaseModel, EmailStr
from app.models import RoleEnum, JobStatusEnum, BidStatusEnum
from typing import Optional

# --- USER SCHEMAS ---
class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: RoleEnum

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(UserBase):
    id: int
    # --- SKILLGRAPH UPSKILLING ENGINE ---
    # These tell FastAPI it is allowed to send the XP and Level over the internet!
    xp: int = 0
    level: int = 1

    class Config:
        from_attributes = True
# --- SKILLGRAPH SCHEMAS ---
class SkillProgressResponse(BaseModel):
    category: str
    xp: int
    level: int

    class Config:
        from_attributes = True

# --- SERVICE REQUEST (JOB) SCHEMAS ---
class ServiceRequestBase(BaseModel):
    title: str
    description: str
    category: str
    location: str

class ServiceRequestCreate(ServiceRequestBase):
    customer_id: int 

class ServiceRequestResponse(ServiceRequestBase):
    id: int
    customer_id: int
    status: JobStatusEnum
    
    # Optional fields for when the job is completed
    rating: Optional[int] = None
    review: Optional[str] = None

    class Config:
        from_attributes = True

# --- BID SCHEMAS ---
class BidBase(BaseModel):
    amount: float

class BidCreate(BidBase):
    job_id: int
    professional_id: int

class BidResponse(BidBase):
    id: int
    job_id: int
    professional_id: int
    status: BidStatusEnum

    class Config:
        from_attributes = True

# --- NEW SCHEMA FOR REVIEWS ---
class JobReviewUpdate(BaseModel):
    rating: int
    review: str