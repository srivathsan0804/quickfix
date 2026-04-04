from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import models, schemas
from app.config import get_db

router = APIRouter(
    prefix="/bids",
    tags=["Bids"]
)

@router.post("/", response_model=schemas.BidResponse)
def place_bid(bid: schemas.BidCreate, db: Session = Depends(get_db)):
    # 1. Verify the user exists AND is a professional
    professional = db.query(models.User).filter(models.User.id == bid.professional_id).first()
    if not professional:
        raise HTTPException(status_code=404, detail="User not found")
    if professional.role != models.RoleEnum.professional:
        raise HTTPException(status_code=403, detail="Only professionals can place bids")
    
    # 2. Verify the job exists AND is still open
    job = db.query(models.ServiceRequest).filter(models.ServiceRequest.id == bid.job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.status != models.JobStatusEnum.open:
        raise HTTPException(status_code=400, detail="This job is no longer accepting bids")
        
    # 3. Create the new bid in the database
    new_bid = models.Bid(
        job_id=bid.job_id,
        professional_id=bid.professional_id,
        amount=bid.amount
    )
    
    db.add(new_bid)
    db.commit()
    db.refresh(new_bid)
    
    return new_bid
# ... [Keep your existing place_bid POST route above this] ...

@router.get("/job/{job_id}", response_model=list[schemas.BidResponse])
def get_bids_for_job(job_id: int, db: Session = Depends(get_db)):
    # Fetch all bids that match the requested job_id
    bids = db.query(models.Bid).filter(models.Bid.job_id == job_id).all()
    return bids
# ... [Keep your existing POST and GET routes above this] ...

@router.put("/{bid_id}/accept")
def accept_bid(bid_id: int, db: Session = Depends(get_db)):
    # 1. Find the specific bid
    bid = db.query(models.Bid).filter(models.Bid.id == bid_id).first()
    if not bid:
        raise HTTPException(status_code=404, detail="Bid not found")
    
    # 2. Find the associated job and check if it's still open
    job = db.query(models.ServiceRequest).filter(models.ServiceRequest.id == bid.job_id).first()
    if job.status != models.JobStatusEnum.open:
        raise HTTPException(status_code=400, detail="This job is no longer open for accepting bids")
    
    # 3. Update the winning bid and the job status
    bid.status = models.BidStatusEnum.accepted
    job.status = models.JobStatusEnum.in_progress
    
    # 4. Reject all other bids for this specific job
    other_bids = db.query(models.Bid).filter(models.Bid.job_id == job.id, models.Bid.id != bid_id).all()
    for other_bid in other_bids:
        other_bid.status = models.BidStatusEnum.rejected
        
    db.commit()
    
    return {"message": f"Bid #{bid_id} accepted successfully!", "job_status": job.status}