// ==========================================
// 1. AUTHENTICATION CHECK
// ==========================================
const userId = sessionStorage.getItem("quickFixCustomerId");
if (!userId) { 
    window.location.href = "index.html"; 
}

window.onload = async function() {
    await loadMyJobs();
    
    // Injecting some custom CSS for your Pro Hover Cards directly via JS so you don't have to edit the HTML `<style>` tag again
    const style = document.createElement('style');
    style.innerHTML = `
        .pro-hover-container { position: relative; display: inline-block; cursor: pointer; font-weight: bold; color: #0f172a; }
        .pro-hover-card { 
            display: none; position: absolute; bottom: 120%; left: 0; width: 220px; 
            background: #1e293b; color: white; padding: 15px; border-radius: 10px; 
            box-shadow: 0 10px 25px rgba(0,0,0,0.2); z-index: 100; border: 1px solid #334155;
        }
        .pro-hover-container:hover .pro-hover-card { display: block; }
    `;
    document.head.appendChild(style);
};

// ==========================================
// 2. LOCATION AUTOCOMPLETE (LocationIQ)
// ==========================================
const locInput = document.getElementById('location');
const suggestionsList = document.getElementById('address-suggestions');
const locationIqToken = 'pk.5ded29f1a46d713001cd6d7fd31ab8d7'; 
let typingTimer;

if (locInput) {
    locInput.addEventListener('input', function() {
        const query = locInput.value;
        clearTimeout(typingTimer);
        if (query.length < 4) return; 

        typingTimer = setTimeout(async () => {
            try {
                const response = await fetch(`https://api.locationiq.com/v1/autocomplete?key=${locationIqToken}&q=${query}&limit=5`);
                if (!response.ok) return;
                const data = await response.json();
                suggestionsList.innerHTML = ''; 
                if (data && data.length > 0) {
                    data.forEach(item => {
                        const option = document.createElement('option');
                        option.value = item.display_name;
                        suggestionsList.appendChild(option);
                    });
                }
            } catch (error) { console.error("Autocomplete Error:", error); }
        }, 500); 
    });
}

// ==========================================
// 3. AI VISION DIAGNOSTIC TOOL
// ==========================================
const aiImageInput = document.getElementById('aiImageInput');
const aiLoadingText = document.getElementById('aiLoadingText');

if (aiImageInput) {
    aiImageInput.addEventListener('change', async function(event) {
        const file = event.target.files[0];
        if (!file) return;

        aiLoadingText.style.display = 'inline-block';
        aiLoadingText.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status"></span>🤖 AI analyzing...';

        const formData = new FormData();
        formData.append("file", file);

        try {
            const response = await fetch('http://127.0.0.1:8000/jobs/analyze-image', {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                const aiData = await response.json();
                document.getElementById('title').value = aiData.title;
                document.getElementById('category').value = aiData.category;
                document.getElementById('description').value = aiData.description;
                
                aiLoadingText.innerHTML = "✨ Diagnostic Complete!";
                aiLoadingText.style.color = "#198754"; 
            } else {
                aiLoadingText.innerText = "❌ Analysis failed.";
                aiLoadingText.style.color = "#dc3545"; 
            }
        } catch (error) {
            aiLoadingText.innerText = "❌ Network Error.";
            aiLoadingText.style.color = "#dc3545";
        }

        setTimeout(() => {
            aiLoadingText.style.display = 'none';
            aiLoadingText.style.color = "#38BDF8";
            aiImageInput.value = ''; 
        }, 4000);
    });
}

// ==========================================
// 4. POSTING A JOB
// ==========================================
const postJobForm = document.getElementById('postJobForm');
if (postJobForm) {
    postJobForm.addEventListener('submit', async function(event) {
        event.preventDefault();
        const title = document.getElementById('title').value;
        const category = document.getElementById('category').value;
        const location = document.getElementById('location') ? document.getElementById('location').value : "No location";
        const description = document.getElementById('description').value;
        const budget = document.getElementById('budget') ? document.getElementById('budget').value : 0;
        
        const submitBtn = postJobForm.querySelector('button[type="submit"]');
        submitBtn.innerText = "Broadcasting...";
        submitBtn.disabled = true;

        try {
            const response = await fetch('http://127.0.0.1:8000/jobs/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: title, 
                    description: description, 
                    category: category,
                    location: location, 
                    budget: parseFloat(budget),
                    customer_id: parseInt(userId)
                })
            });

            if (response.ok) {
                postJobForm.reset();
                loadMyJobs(); 
            } else {
                alert(`Error posting job.`);
            }
        } catch (error) { 
            alert("Network Error."); 
        } finally {
            submitBtn.innerText = "Post Job to Marketplace";
            submitBtn.disabled = false;
        }
    });
}

// ==========================================
// 5. LOAD ACTIVITY FEED (Bootstrap UI)
// ==========================================
async function loadMyJobs() {
    const feed = document.getElementById('jobsList');
    if (!feed) return;
    
    feed.innerHTML = '<div class="text-center text-muted mt-5"><div class="spinner-border text-primary mb-3" role="status"></div><p>Loading your requests...</p></div>';

    try {
        // Fetch all jobs for this specific customer
        const response = await fetch(`http://127.0.0.1:8000/jobs/customer/${userId}`);
        const jobs = await response.json();

        if (jobs.length === 0) {
            feed.innerHTML = `
                <div class="text-center text-muted mt-5 p-5 bg-light rounded-4 border">
                    <i class="bi bi-inbox fs-1 mb-3"></i>
                    <h5>No active requests</h5>
                    <p class="small">Post a new job using the form on the left to get started.</p>
                </div>`;
            return;
        }

        feed.innerHTML = ''; 

        for (const job of jobs) {
            const card = document.createElement('div');
            card.className = "card border shadow-sm mb-3";
            
            // Handle the 3 different statuses for the UI badge
            let badgeClass = 'bg-warning text-dark';
            let badgeText = 'Looking for Pros';
            if (job.status === 'in_progress') { badgeClass = 'bg-primary'; badgeText = 'In Progress'; }
            if (job.status === 'completed') { badgeClass = 'bg-success'; badgeText = 'Completed ✅'; }

            let html = `
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start mb-2">
                        <h5 class="card-title fw-bold mb-0">${job.title}</h5>
                        <span class="badge ${badgeClass} rounded-pill px-3 py-2">${badgeText}</span>
                    </div>
                    <span class="badge bg-light text-secondary border mb-3"><i class="bi bi-tag-fill me-1"></i>${job.category}</span>
                    ${job.location ? `<span class="badge bg-light text-secondary border mb-3 ms-1"><i class="bi bi-geo-alt-fill me-1"></i>${job.location}</span>` : ''}
                    <p class="card-text text-muted small">${job.description}</p>
                    <div class="border-top pt-3 mt-3">
            `;

            if (job.status === 'open') {
                html += `
                    <button onclick="checkBidsForJob(${job.id})" class="btn btn-outline-primary btn-sm fw-bold w-100">Review Offers</button>
                    <div id="bids-container-${job.id}" class="mt-3"></div>
                `;
            } 
            else if (job.status === 'in_progress') {
                const proDetails = await getAssignedProfessional(job.id);
                if (proDetails) {
                    html += `
                        <div class="d-flex align-items-center bg-light p-3 rounded mb-3 border">
                            <div class="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center fw-bold me-3" style="width: 40px; height: 40px;">${proDetails.name.charAt(0)}</div>
                            <div>
                                <div class="fw-bold fs-6">Assigned to: ${proDetails.name}</div>
                                <div class="text-muted small"><i class="bi bi-envelope me-1"></i>${proDetails.email} | <i class="bi bi-cash me-1"></i>$${proDetails.price}</div>
                            </div>
                        </div>
                        <div class="d-flex gap-2">
                            <button onclick="openReviewModal(${job.id})" class="btn btn-success fw-bold flex-grow-1"><i class="bi bi-check-circle me-1"></i>Mark Finished</button>
                            <button onclick="triggerSOS(${job.id})" class="btn btn-danger fw-bold"><i class="bi bi-exclamation-triangle-fill me-1"></i>SOS</button>
                        </div>
                    `;
                }
            }
            else if (job.status === 'completed') {
                let stars = '⭐'.repeat(job.rating || 5);
                html += `
                    <div class="bg-light p-3 rounded border-start border-4 border-warning">
                        <div class="text-warning mb-1">${stars}</div>
                        <div class="small text-muted fst-italic">"${job.review || "Great work!"}"</div>
                    </div>
                `;
            }

            html += `</div></div>`; // Close card body and border-top
            card.innerHTML = html;
            feed.appendChild(card);
        }
    } catch (error) { feed.innerHTML = '<div class="alert alert-danger">Failed to load activity.</div>'; }
}

// ==========================================
// 6. BIDS & HOVER CARDS
// ==========================================
async function checkBidsForJob(jobId) {
    const container = document.getElementById(`bids-container-${jobId}`);
    container.innerHTML = '<div class="text-center small text-muted"><span class="spinner-border spinner-border-sm me-1"></span>Loading offers...</div>';
    
    try {
        const response = await fetch(`http://127.0.0.1:8000/bids/job/${jobId}`);
        const bids = await response.json();
        
        if (bids.length === 0) { 
            container.innerHTML = '<div class="alert alert-warning py-2 small mb-0"><i class="bi bi-info-circle me-1"></i>No offers yet.</div>'; 
            return; 
        }
        
        container.innerHTML = '';
        
        for (const bid of bids) {
            if (bid.status === 'pending') {
                const proRes = await fetch(`http://127.0.0.1:8000/auth/user/${bid.professional_id}`);
                const pro = await proRes.json();

                const skillsRes = await fetch(`http://127.0.0.1:8000/auth/user/${bid.professional_id}/skills`);
                const skills = await skillsRes.json();

                let topSkillText = "No verified skills yet";
                if (skills && skills.length > 0) {
                    skills.sort((a, b) => b.level - a.level);
                    topSkillText = `${skills[0].category} (Lv. ${skills[0].level})`;
                }

                container.innerHTML += `
                    <div class="d-flex justify-content-between align-items-center p-3 border rounded mb-2 bg-white shadow-sm">
                        <div class="pro-hover-container">
                            <i class="bi bi-shield-check text-primary me-1"></i>${pro.name} 
                            
                            <div class="pro-hover-card">
                                <div style="font-size: 16px; margin-bottom: 5px;">🛡️ ${pro.name}</div>
                                <div style="color: #38BDF8; font-weight: bold; font-size: 14px; margin-bottom: 10px;">⭐ Level ${pro.level || 1}</div>
                                <div style="font-size: 12px; color: #94A3B8; margin-bottom: 10px;">Total XP: ${pro.xp || 0}</div>
                                <div style="font-size: 12px; border-top: 1px solid #334155; padding-top: 10px;">
                                    <strong>Top Skill:</strong><br>${topSkillText}
                                </div>
                            </div>
                        </div>
                        
                        <div class="d-flex align-items-center gap-3">
                            <div class="fs-5 fw-bold text-success">$${bid.amount}</div>
                            <button onclick="acceptBid(${bid.id})" class="btn btn-success btn-sm fw-bold px-3">Accept</button>
                        </div>
                    </div>
                `;
            }
        }
    } catch (error) { container.innerHTML = '<div class="alert alert-danger py-2 small mb-0">Error loading bids.</div>'; }
}

async function acceptBid(bidId) {
    if(!confirm("Accept this offer and hire the Professional?")) return;
    try {
        await fetch(`http://127.0.0.1:8000/bids/${bidId}/accept`, { method: 'PUT' });
        loadMyJobs(); 
    } catch (error) { alert("Failed to accept bid."); }
}

async function getAssignedProfessional(jobId) {
    try {
        const bidsRes = await fetch(`http://127.0.0.1:8000/bids/job/${jobId}`);
        const bids = await bidsRes.json();
        const acceptedBid = bids.find(b => b.status === 'accepted');
        if (!acceptedBid) return null;
        const userRes = await fetch(`http://127.0.0.1:8000/auth/user/${acceptedBid.professional_id}`);
        const user = await userRes.json();
        return { name: user.name, email: user.email, price: acceptedBid.amount };
    } catch (error) { return null; }
}

// ==========================================
// 7. EMERGENCY SOS PROTOCOL
// ==========================================
async function triggerSOS(jobId) {
    const confirmSOS = confirm("🚨 EMERGENCY ALERT 🚨\n\nAre you sure you want to trigger an SOS? This will immediately share your live location and the Professional's identity with emergency services.");
    if (!confirmSOS) return;

    try {
        const response = await fetch(`http://127.0.0.1:8000/jobs/${jobId}/sos`, { method: 'POST' });
        if (response.ok) {
            const data = await response.json();
            alert(`🔴 SYSTEM OVERRIDE 🔴\n\n${data.message}\n\nPlease lock your door and remain calm.`);
        } else {
            alert("Error connecting to dispatch.");
        }
    } catch (error) {
        alert("Network error. Please dial emergency services directly.");
    }
}

// ==========================================
// 8. REVIEW MODAL LOGIC (Dynamically Created)
// ==========================================
let currentReviewJobId = null;

function openReviewModal(jobId) {
    currentReviewJobId = jobId;
    
    // Instead of needing HTML, we generate the modal dynamically so it always works
    let modalHtml = document.getElementById('dynamicReviewModal');
    if (!modalHtml) {
        modalHtml = document.createElement('div');
        modalHtml.id = 'dynamicReviewModal';
        modalHtml.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1050;">
                <div class="bg-white p-4 rounded-4 shadow-lg" style="width: 90%; max-width: 400px;">
                    <h4 class="fw-bold mb-3">Job Complete! 🎉</h4>
                    <p class="text-muted small mb-3">Please rate the professional to help them level up their SkillGraph.</p>
                    
                    <label class="form-label fw-bold small">Rating</label>
                    <select id="starRating" class="form-select mb-3">
                        <option value="5">⭐⭐⭐⭐⭐ (Excellent)</option>
                        <option value="4">⭐⭐⭐⭐ (Good)</option>
                        <option value="3">⭐⭐⭐ (Average)</option>
                        <option value="2">⭐⭐ (Poor)</option>
                        <option value="1">⭐ (Terrible)</option>
                    </select>

                    <label class="form-label fw-bold small">Review</label>
                    <textarea id="reviewText" class="form-control mb-4" rows="3" placeholder="They did a great job!"></textarea>

                    <div class="d-flex gap-2">
                        <button onclick="closeReviewModal()" class="btn btn-outline-secondary flex-grow-1">Cancel</button>
                        <button onclick="submitReview()" class="btn btn-primary flex-grow-1">Submit Review</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modalHtml);
    } else {
        modalHtml.style.display = 'flex';
    }
}

function closeReviewModal() {
    const modal = document.getElementById('dynamicReviewModal');
    if (modal) modal.style.display = 'none';
    currentReviewJobId = null;
    if(document.getElementById('reviewText')) document.getElementById('reviewText').value = ''; 
}

async function submitReview() {
    const rating = document.getElementById('starRating').value;
    const reviewText = document.getElementById('reviewText').value;

    if (!reviewText) { alert("Please leave a quick text review!"); return; }

    try {
        const response = await fetch(`http://127.0.0.1:8000/jobs/${currentReviewJobId}/complete`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rating: parseInt(rating), review: reviewText })
        });

        if (response.ok) {
            closeReviewModal();
            loadMyJobs(); 
        } else {
            alert("Error saving review.");
        }
    } catch (error) { alert("Network error."); }
}