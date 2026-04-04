// 1. Check Login Status - NOW USING SESSION STORAGE
const userId = sessionStorage.getItem("quickFixCustomerId");
if (!userId) { window.location.href = "index.html"; }

window.onload = async function() {
    await loadUserProfile();
    await loadMyJobs();
};

async function loadUserProfile() {
    try {
        const response = await fetch(`http://127.0.0.1:8000/auth/user/${userId}`);
        const user = await response.json();
        document.getElementById('welcomeName').innerText = `Welcome, ${user.name}`;
        document.getElementById('welcomeEmail').innerText = user.email;
    } catch (error) { console.error("Failed to load profile", error); }
}

document.getElementById('logoutBtn').addEventListener('click', () => {
    // NOW USING SESSION STORAGE
    sessionStorage.removeItem("quickFixCustomerId");
    window.location.href = "index.html";
});

// --- Smart Autocomplete Search Bar ---
const locInput = document.getElementById('location');
const suggestionsList = document.getElementById('address-suggestions');
const locationIqToken = 'pk.5ded29f1a46d713001cd6d7fd31ab8d7'; // <--- PASTE TOKEN HERE
let typingTimer;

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
// --- AI VISION DIAGNOSTIC TOOL ---
const aiImageInput = document.getElementById('aiImageInput');
const aiLoadingText = document.getElementById('aiLoadingText');

if (aiImageInput) {
    aiImageInput.addEventListener('change', async function(event) {
        const file = event.target.files[0];
        if (!file) return;

        // Show the loading text
        aiLoadingText.style.display = 'inline-block';
        aiLoadingText.innerText = "🤖 AI is analyzing image...";

        // Prepare the image to send to the backend
        const formData = new FormData();
        formData.append("file", file);

        try {
            const response = await fetch('http://127.0.0.1:8000/jobs/analyze-image', {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                const aiData = await response.json();
                
                // Auto-fill the form with Gemini's response!
                document.getElementById('title').value = aiData.title;
                document.getElementById('category').value = aiData.category;
                document.getElementById('description').value = aiData.description;
                
                aiLoadingText.innerText = "✨ AI Diagnostic Complete!";
                aiLoadingText.style.color = "var(--success)";
            } else {
                aiLoadingText.innerText = "❌ AI couldn't analyze the image.";
                aiLoadingText.style.color = "red";
            }
        } catch (error) {
            console.error(error);
            aiLoadingText.innerText = "❌ Network Error.";
            aiLoadingText.style.color = "red";
        }

        // Reset the text color after a few seconds
        setTimeout(() => {
            aiLoadingText.style.display = 'none';
            aiLoadingText.style.color = "#38BDF8";
            aiImageInput.value = ''; // Reset input so they can upload again if needed
        }, 4000);
    });
}
// --- Posting a Job ---
document.getElementById('postJobForm').addEventListener('submit', async function(event) {
    event.preventDefault();
    const title = document.getElementById('title').value;
    const category = document.getElementById('category').value;
    const location = document.getElementById('location').value;
    const description = document.getElementById('description').value;
    const messageDiv = document.getElementById('postMessage');

    messageDiv.innerText = "Broadcasting...";
    messageDiv.style.color = "var(--primary)";

    try {
        const response = await fetch('http://127.0.0.1:8000/jobs/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: title, description: description, category: category,
                location: location, customer_id: parseInt(userId)
            })
        });

        if (response.ok) {
            messageDiv.innerText = `Success! Request posted.`;
            messageDiv.style.color = "var(--success)";
            document.getElementById('postJobForm').reset();
            loadMyJobs(); 
        } else {
            messageDiv.innerText = `Error posting job.`;
            messageDiv.style.color = "red";
        }
    } catch (error) { messageDiv.innerText = "Network Error."; messageDiv.style.color = "red"; }
});

// --- Activity Feed ---
async function loadMyJobs() {
    const feed = document.getElementById('myJobsFeed');
    feed.innerHTML = '<p>Loading your requests...</p>';

    try {
        const response = await fetch(`http://127.0.0.1:8000/jobs/customer/${userId}`);
        const jobs = await response.json();

        if (jobs.length === 0) {
            feed.innerHTML = '<p style="color: var(--text-muted);">You have no active requests.</p>';
            return;
        }

        feed.innerHTML = ''; 

        for (const job of jobs) {
            const card = document.createElement('div');
            card.className = 'job-card';
            
            // Handle the 3 different statuses for the UI badge
            let statusClass = 'status-open';
            let statusText = 'Looking for Pros';
            if (job.status === 'in_progress') { statusClass = 'status-progress'; statusText = 'In Progress'; }
            if (job.status === 'completed') { statusClass = 'status-completed'; statusText = 'Completed'; }

            let html = `
                <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 10px;">
                    <div style="font-weight: bold; font-size: 16px; color: var(--text-main);">${job.title}</div>
                    <span class="status-badge ${statusClass}">${statusText}</span>
                </div>
                <div style="font-size: 13px; color: var(--text-muted); margin-bottom: 10px;">${job.category} | 📍 ${job.location}</div>
            `;

            if (job.status === 'open') {
                html += `<button onclick="checkBidsForJob(${job.id})" style="background: white; color: var(--primary); border: 1px solid var(--primary); padding: 8px;">Review Offers</button>`;
                html += `<div id="bids-container-${job.id}" style="margin-top: 10px;"></div>`;
            } 
            else if (job.status === 'in_progress') {
                const proDetails = await getAssignedProfessional(job.id);
                if (proDetails) {
                    html += `
                        <div class="pro-card">
                            <div class="pro-avatar">${proDetails.name.charAt(0)}</div>
                            <div>
                                <div style="font-weight: bold; font-size: 14px;">Assigned to: ${proDetails.name}</div>
                                <div style="font-size: 13px; color: var(--text-muted);">Contact: ${proDetails.email}</div>
                            </div>
                        </div>
                        
                        <div style="display: flex; gap: 10px; margin-top: 15px;">
                            <button onclick="openReviewModal(${job.id})" style="flex: 2; background: var(--success); color: white; padding: 10px; font-weight: bold;">✅ Mark Finished</button>
                            
                            <button onclick="triggerSOS(${job.id})" style="flex: 1; background: #DC2626; color: white; padding: 10px; font-weight: bold; border: 2px solid #991B1B;">🚨 SOS</button>
                        </div>
                    `;
                }
            }
            // IF COMPLETED, SHOW THE STARS!
            else if (job.status === 'completed') {
                let stars = '⭐'.repeat(job.rating);
                html += `
                    <div style="margin-top: 15px; padding: 15px; background: #FFFBEB; border-left: 4px solid #F59E0B; border-radius: 4px;">
                        <div style="font-weight: bold; color: #F59E0B; margin-bottom: 5px;">${stars}</div>
                        <div style="font-size: 13px; font-style: italic; color: var(--text-muted);">"${job.review}"</div>
                    </div>
                `;
            }

            card.innerHTML = html;
            feed.appendChild(card);
        }
    } catch (error) { feed.innerHTML = '<p style="color: red;">Failed to load activity.</p>'; }
}

// --- Review Modal Logic ---
let currentReviewJobId = null;

function openReviewModal(jobId) {
    currentReviewJobId = jobId;
    document.getElementById('reviewModal').style.display = 'flex'; // Show the popup
}

function closeReviewModal() {
    document.getElementById('reviewModal').style.display = 'none'; // Hide the popup
    currentReviewJobId = null;
    document.getElementById('reviewText').value = ''; 
}

async function submitReview() {
    const rating = document.getElementById('starRating').value;
    const reviewText = document.getElementById('reviewText').value;

    if (!reviewText) {
        alert("Please leave a quick text review!");
        return;
    }

    try {
        const response = await fetch(`http://127.0.0.1:8000/jobs/${currentReviewJobId}/complete`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                rating: parseInt(rating),
                review: reviewText
            })
        });

        if (response.ok) {
            closeReviewModal();
            loadMyJobs(); // Instantly reload to show the stars!
        } else {
            alert("Error saving review.");
        }
    } catch (error) {
        alert("Network error.");
    }
}

// --- UPDATED Helper Functions to fetch Bids & Pro Info WITH HOVER CARD ---
async function checkBidsForJob(jobId) {
    const container = document.getElementById(`bids-container-${jobId}`);
    container.innerHTML = '<p style="font-size: 12px;">Loading offers...</p>';
    
    try {
        const response = await fetch(`http://127.0.0.1:8000/bids/job/${jobId}`);
        const bids = await response.json();
        
        if (bids.length === 0) { 
            container.innerHTML = '<p style="font-size: 13px; color: var(--warning);">No offers yet.</p>'; 
            return; 
        }
        
        container.innerHTML = '';
        
        // Use a for...of loop because we need to await the Professional's profile data
        for (const bid of bids) {
            if (bid.status === 'pending') {
                
                // 1. Fetch the Professional's Global Profile (for XP and Level)
                const proRes = await fetch(`http://127.0.0.1:8000/auth/user/${bid.professional_id}`);
                const pro = await proRes.json();

                // 2. Fetch the Professional's specific Badges/Skills
                const skillsRes = await fetch(`http://127.0.0.1:8000/auth/user/${bid.professional_id}/skills`);
                const skills = await skillsRes.json();

                // 3. Find their highest-level skill to feature on the card
                let topSkillText = "No verified skills yet";
                if (skills && skills.length > 0) {
                    // Sort skills so the highest level is first
                    skills.sort((a, b) => b.level - a.level);
                    topSkillText = `${skills[0].category} (Lv. ${skills[0].level})`;
                }

                // 4. Build the UI with the Hover Card
                container.innerHTML += `
                    <div class="bid-item" style="border: 1px solid #E5E7EB; padding: 15px; margin-top: 10px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; background: white;">
                        
                        <div class="pro-hover-container">
                            🛡️ ${pro.name} 
                            
                            <div class="pro-hover-card">
                                <div style="font-size: 16px; margin-bottom: 5px;">🛡️ ${pro.name}</div>
                                <div style="color: #38BDF8; font-weight: bold; font-size: 14px; margin-bottom: 10px;">⭐ Level ${pro.level || 1}</div>
                                <div style="font-size: 12px; color: #94A3B8; margin-bottom: 10px;">Total XP: ${pro.xp || 0}</div>
                                
                                <div style="font-size: 12px; border-top: 1px solid #334155; padding-top: 10px;">
                                    <strong>Top Skill:</strong> ${topSkillText}
                                </div>
                            </div>
                        </div>
                        
                        <div style="display: flex; align-items: center; gap: 15px;">
                            <div style="font-size: 18px; font-weight: bold; color: var(--success);">$${bid.amount}</div>
                            <button onclick="acceptBid(${bid.id})" style="background: var(--success); color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer; font-weight: bold;">Accept</button>
                        </div>
                    </div>
                `;
            }
        }
    } catch (error) { container.innerHTML = '<p style="color: red; font-size: 12px;">Error loading bids.</p>'; }
}

async function acceptBid(bidId) {
    if(!confirm("Accept this offer?")) return;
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

// --- Emergency SOS Protocol ---
async function triggerSOS(jobId) {
    const confirmSOS = confirm("🚨 EMERGENCY ALERT 🚨\n\nAre you sure you want to trigger an SOS? This will immediately share your live location and the Professional's identity with emergency services.");
    
    if (!confirmSOS) return;

    try {
        const response = await fetch(`http://127.0.0.1:8000/jobs/${jobId}/sos`, {
            method: 'POST'
        });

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