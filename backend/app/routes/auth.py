from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.config import get_db
from typing import List

# Create a router so we can link this back to main.py
router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

@router.post("/register", response_model=schemas.UserResponse)
def register_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    # 1. Check if the email is already registered
    existing_user = db.query(models.User).filter(models.User.email == user.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # 2. Create the new user object
    # (Note: In a real app, you MUST hash the password here. We are keeping it simple for testing)
    new_user = models.User(
        name=user.name,
        email=user.email,
        password=user.password, 
        role=user.role
    )
    
    # 3. Save to the database
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return new_user
@router.post("/login", response_model=schemas.UserResponse)
def login_user(user: schemas.UserLogin, db: Session = Depends(get_db)):
    # 1. Find the user by their email
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    
    # 2. Check if the user exists AND the password matches
    # (Note: In a production app, you would use password hashing here)
    if not db_user or db_user.password!= user.password:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # 3. If successful, return the user data
    return db_user
@router.get("/user/{user_id}", response_model=schemas.UserResponse)
def get_user_profile(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.get("/user/{user_id}/skills", response_model=List[schemas.SkillProgressResponse])
def get_user_skills(user_id: int, db: Session = Depends(get_db)):
    skills = db.query(models.SkillProgress).filter(models.SkillProgress.professional_id == user_id).all()
    return skills