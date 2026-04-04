from fastapi import APIRouter, Depends, HTTPException, File, UploadFile
from sqlalchemy.orm import Session
from app import models, schemas
from app.config import get_db

import google.generativeai as genai
import json
import os
from dotenv import load_dotenv
load_dotenv()
gemini_api_key = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=gemini_api_key)

router = APIRouter(
    prefix="/jobs",
    tags=["Service Requests"]
)

@router.post("/", response_model=schemas.ServiceRequestResponse)
def create_job(job: schemas.ServiceRequestCreate, db: Session = Depends(get_db)):
    # 1. Verify that the user exists AND is actually a customer
    customer = db.query(models.User).filter(models.User.id == job.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="User not found")
    if customer.role != models.RoleEnum.customer:
        raise HTTPException(status_code=403, detail="Only customers can post jobs")
    
    # 2. Create the new job in the database
    new_job = models.ServiceRequest(
        title=job.title,
        description=job.description,
        category=job.category,
        location=job.location,
        customer_id=job.customer_id
    )
    
    # 3. Save and return
    db.add(new_job)
    db.commit()
    db.refresh(new_job)
    
    return new_job

@router.get("/", response_model=list[schemas.ServiceRequestResponse])
def get_all_jobs(db: Session = Depends(get_db)):
    # Fetch all jobs from the database
    jobs = db.query(models.ServiceRequest).all()
    return jobs

@router.get("/customer/{customer_id}", response_model=list[schemas.ServiceRequestResponse])
def get_customer_jobs(customer_id: int, db: Session = Depends(get_db)):
    jobs = db.query(models.ServiceRequest).filter(models.ServiceRequest.customer_id == customer_id).all()
    # Reverse the list so the newest jobs show up at the top
    return jobs[::-1]

# --- Get jobs assigned to a specific professional ---
@router.get("/professional/{prof_id}", response_model=list[schemas.ServiceRequestResponse])
def get_professional_jobs(prof_id: int, db: Session = Depends(get_db)):
    # Find jobs where this professional has a bid with the status 'accepted'
    jobs = db.query(models.ServiceRequest).join(models.Bid).filter(
        models.Bid.professional_id == prof_id,
        models.Bid.status == models.BidStatusEnum.accepted
    ).all()
    
    # Reverse the list so the newest jobs show up first
    return jobs[::-1]

# --- Complete Job & Leave Review (WITH SKILLGRAPH LOGIC) ---
@router.put("/{job_id}/complete")
def complete_job_and_review(job_id: int, review_data: schemas.JobReviewUpdate, db: Session = Depends(get_db)):
    job = db.query(models.ServiceRequest).filter(models.ServiceRequest.id == job_id).first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Change status and save the review
    job.status = models.JobStatusEnum.completed
    job.rating = review_data.rating
    job.review = review_data.review
   # --- UPGRADED SKILLGRAPH LOGIC (CATEGORY SPECIFIC) ---
    accepted_bid = db.query(models.Bid).filter(
        models.Bid.job_id == job_id, 
        models.Bid.status == models.BidStatusEnum.accepted
    ).first()
    
    if accepted_bid:
        pro = db.query(models.User).filter(models.User.id == accepted_bid.professional_id).first()
        
        if pro:
            # 1. Give them Global XP (Keeps the main profile bar moving)
            xp_earned = 50 + (review_data.rating * 10)
            pro.xp += xp_earned
            pro.level = 1 + (pro.xp // 250)
            
            # 2. Give them CATEGORY SPECIFIC XP (The Roadmap)
            job_category = job.category # e.g., "Plumbing"
            
            # Check if they already have points in this category
            skill_node = db.query(models.SkillProgress).filter(
                models.SkillProgress.professional_id == pro.id,
                models.SkillProgress.category == job_category
            ).first()
            
            # If they don't, create a new badge for them!
            # If they don't, create a new badge for them!
            if not skill_node:
                # We MUST explicitly set xp=0 and level=1 here so the math below doesn't crash!
                skill_node = models.SkillProgress(
                    professional_id=pro.id, 
                    category=job_category,
                    xp=0,
                    level=1
                )
                db.add(skill_node)
            
            # Add the XP to this specific skill
            skill_node.xp += xp_earned
            old_skill_level = skill_node.level
            skill_node.level = 1 + (skill_node.xp // 250)
            
            print(f"🌟 SKILLGRAPH: {pro.name} earned {xp_earned} XP in {job_category}!")

    db.commit()
    return {"message": "Job completed and review saved!"}

# --- Emergency SOS Alert ---
@router.post("/{job_id}/sos")
def trigger_emergency_alert(job_id: int, db: Session = Depends(get_db)):
    job = db.query(models.ServiceRequest).filter(models.ServiceRequest.id == job_id).first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # In a live app, this integrates with emergency services APIs
    # For the demo, we log a massive alert to the terminal.
    print("\n" + "="*50)
    print(f"🚨 EMERGENCY SOS TRIGGERED 🚨")
    print(f"Dispatching local authorities to: {job.location}")
    print(f"Customer ID: {job.customer_id} | Job ID: {job.id}")
    print("="*50 + "\n")
    
    return {"message": "Emergency services have been dispatched to your location."}
# --- NEW ROUTE: AI Vision Diagnostic Engine ---
@router.post("/analyze-image")
async def analyze_job_image(file: UploadFile = File(...)):
    try:
        # 1. Read the uploaded image data
        contents = await file.read()

        # 2. Set up the multimodal model
        
        model = genai.GenerativeModel('gemini-2.5-flash')

        # 3. Give the AI its strict instructions
        prompt = """
        You are an expert home repair diagnostic AI. Look at this image and:
        1. Provide a short, professional title for the job.
        2. Provide a 2-3 sentence technical description of the problem and the tools likely needed.
        3. Categorize it as exactly one of these: Plumbing, Electrical, HVAC, Carpentry, Cleaning, General Handyman.

        Return ONLY a JSON object in this exact format, with no markdown formatting or backticks:
        {
            "title": "...",
            "description": "...",
            "category": "..."
        }
        """

        # 4. Send the image and prompt to Gemini
        response = model.generate_content([
            prompt,
            {"mime_type": file.content_type, "data": contents}
        ])

        # 5. Clean up the response and return it to the frontend
        raw_text = response.text.strip()
        if raw_text.startswith("```json"):
            raw_text = raw_text[7:-3] # Strip markdown formatting if AI includes it
            
        result = json.loads(raw_text)
        return result

    except Exception as e:
        print(f"AI Error: {e}")
        raise HTTPException(status_code=500, detail="Failed to analyze image with AI")