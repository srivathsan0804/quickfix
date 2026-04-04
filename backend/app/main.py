from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.models import Base
from app.config import engine
from app.routes import auth, jobs, bids

# Generate the Database Tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Quick Fix API", 
    description="Backend API for the Quick Fix service marketplace"
)

# --- ADD THIS CORS BLOCK ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins for local testing
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods (GET, POST, etc.)
    allow_headers=["*"],
)
# ---------------------------

# Register the routes
app.include_router(auth.router)
app.include_router(jobs.router)
app.include_router(bids.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the Quick Fix API! The server is running smoothly."}