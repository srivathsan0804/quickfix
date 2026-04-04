// ==========================================
// 1. AUTHENTICATION & INIT
// ==========================================
const userId = sessionStorage.getItem("quickFixProId");
if (!userId) {
    window.location.href = "index.html";
}

window.onload = async function() {
    await loadUserProfile();
    await loadSkillGraphStats(userId); 
    await loadEarnedBadges(); // <-- Replaces the old popup modal!
    await loadOpenJobs();
    await loadMyActiveJobs();
};

// ==========================================
// 2. PROFILE & LOGOUT
// ==========================================
async function loadUserProfile() {
    try {
        const response = await fetch(`http://127.0.0.1:8000/auth/user/${userId}`);
        const user = await response.json();
        
        document.getElementById('welcomeName').innerText = user.name;
        document.getElementById('welcomeEmail').innerText = user.email;
        
        // Set the avatar to their first initial
        const avatarEl = document.getElementById('profileAvatar');
        if (avatarEl && user.name) {
            avatarEl.innerText = user.name.charAt(0).toUpperCase();
        }
    } catch (error) { console.error("Failed to load profile", error); }
}

// ==========================================
// 3. SKILLGRAPH UPSKILLING ENGINE
// ==========================================
async function loadSkillGraphStats(professionalId) {
    try {
        const response = await fetch(`http://127.0.0.1:8000/auth/user/${professionalId}`); 
        if (!response.ok) return;

        const proData = await response.json();
        const totalXP = proData.xp || 0;
        const currentLevel = proData.level || 1;

        // The Math: Every 250 XP is a level.
        const xpForCurrentLevel = (currentLevel - 1) * 250;
        const xpTowardsNextLevel = totalXP - xpForCurrentLevel;
        const progressPercentage = (xpTowardsNextLevel / 250) * 100;

        // Dynamic Titles based on Level
        let title = "Novice";
        if (currentLevel === 2) title = "Apprentice";
        if (currentLevel === 3) title = "Journeyman";
        if (currentLevel === 4) title = "Expert";
        if (currentLevel >= 5) title = "Master";

        document.getElementById("pro-title").innerText = `⭐ Level ${currentLevel}: ${title}`;
        document.getElementById("pro-xp-text").innerText = `${totalXP} XP`;
        document.getElementById("pro-xp-needed").innerText = `${250 - xpTowardsNextLevel} XP to Next Level`;
        
        // Animate the progress bar fill!
        setTimeout(() => {
            document.getElementById("pro-progress-fill").style.width = `${progressPercentage}%`;
        }, 500);

    } catch (error) { console.error("Error loading SkillGraph data:", error); }
}

// ==========================================
// 4. INLINE BADGES (Replaced Modal)
// ==========================================
async function loadEarnedBadges() {
    const container = document.getElementById('profileBadgesContainer');
    container.innerHTML = '<span class="small text-muted spinner-border spinner-border-sm me-2"></span><span class="small text-muted">Loading badges...</span>';

    try {
        const skillsRes = await fetch(`http://127.0.0.1:8000/auth/user/${userId}/skills`);
        const skills = await skillsRes.json();
        
        if (skills.length === 0) {
            container.innerHTML = '<span class="badge bg-light text-secondary border">No badges earned yet</span>';
            return;
        }

        container.innerHTML = ''; 
        skills.forEach(skill => {
            // Assign Emoji based on category
            let icon = "🏅";
            const cat = skill.category.toLowerCase();
            if(cat.includes("plumb")) icon = "🚰";
            if(cat.includes("electric")) icon = "⚡";
            if(cat.includes("clean")) icon = "🧹";

            container.innerHTML += `
                <div class="badge bg-white text-dark border d-flex align-items-center p-2 shadow-sm">
                    <span class="fs-4 me-2">${icon}</span>
                    <div class="text-start">
                        <div class="fw-bold lh-1">${skill.category}</div>
                        <div class="small text-primary lh-1 mt-1">Lv. ${skill.level} (${skill.xp} XP)</div>
                    </div>
                </div>
            `;
        });
    } catch (error) {
        container.innerHTML = '<span class="badge bg-danger">Failed to load badges</span>';
    }
}

// ==========================================
// 5. THE JOB MARKET (Open Jobs)
// ==========================================
async function loadOpenJobs() {
    const container = document.getElementById('jobList');
    container.innerHTML = '<div class="text-center text-muted mt-5"><div class="spinner-border text-success mb-3" role="status"></div><p>Scanning marketplace...</p></div>';

    try {
        const response = await fetch('http://127.0.0.1:8000/jobs/');
        const allJobs = await response.json();

        // Only keep jobs where status is 'open'
        const openJobs = allJobs.filter(job => job.status === 'open').reverse();

        if (openJobs.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted mt-5 p-5 bg-light rounded-4 border">
                    <i class="bi bi-inbox fs-1 mb-3 text-secondary"></i>
                    <h5>No open requests right now</h5>
                    <p class="small">Check back later when Customers post new jobs.</p>
                </div>`;
            return;
        }

        container.innerHTML = ''; 

        openJobs.forEach(job => {
            const card = document.createElement('div');
            card.className = "card border shadow-sm mb-3";
            card.innerHTML = `
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start mb-2">
                        <h5 class="card-title fw-bold mb-0">${job.title}</h5>
                        <span class="badge bg-primary bg-opacity-10 text-primary border border-primary rounded-pill px-3 py-2">Open</span>
                    </div>
                    
                    <div class="mb-3">
                        <span class="badge bg-light text-secondary border me-2"><i class="bi bi-tag-fill me-1"></i>${job.category}</span>
                        <span class="badge bg-warning bg-opacity-10 text-dark border border-warning"><i class="bi bi-shield-lock-fill text-warning me-1"></i>Location protected until accepted</span>
                    </div>
                    
                    <p class="card-text text-muted small">${job.description}</p>
                    
                    <div class="bg-light p-3 rounded-3 mt-3 border">
                        <label class="small fw-bold text-muted mb-2">SUBMIT YOUR OFFER</label>
                        <div class="input-group">
                            <span class="input-group-text bg-white">$</span>
                            <input type="number" id="bid-amount-${job.id}" class="form-control bg-white" placeholder="0.00" step="0.01">
                            <button class="btn btn-success fw-bold px-4" onclick="placeBid(${job.id})">Send Offer</button>
                        </div>
                        <div id="bid-msg-${job.id}" class="small mt-2 fw-bold text-center"></div>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });
    } catch (error) { container.innerHTML = '<div class="alert alert-danger">Failed to load the job market.</div>'; }
}

// Bidding Logic
async function placeBid(jobId) {
    const amountInput = document.getElementById(`bid-amount-${jobId}`);
    const msgDiv = document.getElementById(`bid-msg-${jobId}`);
    const amount = parseFloat(amountInput.value);

    if (!amount || amount <= 0) {
        msgDiv.innerText = "Please enter a valid amount.";
        msgDiv.className = "small mt-2 fw-bold text-center text-danger";
        return;
    }

    msgDiv.innerText = "Submitting offer...";
    msgDiv.className = "small mt-2 fw-bold text-center text-primary";

    try {
        const response = await fetch('http://127.0.0.1:8000/bids/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                job_id: jobId,
                professional_id: parseInt(userId), 
                amount: amount
            })
        });

        if (response.ok) {
            msgDiv.innerHTML = '<i class="bi bi-check-circle-fill me-1"></i>Offer sent successfully!';
            msgDiv.className = "small mt-2 fw-bold text-center text-success";
            amountInput.value = ''; 
        } else {
            const data = await response.json();
            msgDiv.innerText = `Error: ${data.detail}`;
            msgDiv.className = "small mt-2 fw-bold text-center text-danger";
        }
    } catch (error) {
        msgDiv.innerText = "Failed to connect to server.";
        msgDiv.className = "small mt-2 fw-bold text-center text-danger";
    }
}

// ==========================================
// 6. MY ACTIVE JOBS (Assigned Work)
// ==========================================
async function loadMyActiveJobs() {
    const container = document.getElementById('myActiveJobs');
    container.innerHTML = '<div class="text-center text-muted mt-5"><div class="spinner-border text-success mb-3" role="status"></div><p>Loading your workload...</p></div>';

    try {
        const response = await fetch(`http://127.0.0.1:8000/jobs/professional/${userId}`);
        const myJobs = await response.json();

        if (myJobs.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted mt-5 p-5 bg-light rounded-4 border">
                    <i class="bi bi-briefcase fs-1 mb-3 text-secondary"></i>
                    <h5>No assigned work yet</h5>
                    <p class="small">Head over to the Job Market and submit some bids!</p>
                </div>`;
            return;
        }

        container.innerHTML = ''; 

        for (const job of myJobs) {
            const card = document.createElement('div');
            
            // Dynamic styling based on completion
            let badgeClass = "bg-success";
            let badgeText = "In Progress";
            let cardClass = "card border shadow-sm mb-3 border-success";
            
            if (job.status === 'completed') {
                badgeClass = "bg-secondary";
                badgeText = "Completed ✅";
                cardClass = "card border mb-3 bg-light opacity-75"; 
            }
            card.className = cardClass;

            // Fetch Customer Info dynamically
            let customerHtml = '<div class="small text-muted"><span class="spinner-border spinner-border-sm me-1"></span>Loading customer...</div>';
            try {
                const custRes = await fetch(`http://127.0.0.1:8000/auth/user/${job.customer_id}`);
                if (custRes.ok) {
                    const cust = await custRes.json();
                    customerHtml = `
                        <div class="d-flex align-items-center bg-white p-3 rounded mb-3 border">
                            <div class="bg-primary bg-opacity-10 text-primary rounded-circle d-flex align-items-center justify-content-center fw-bold me-3" style="width: 40px; height: 40px;">${cust.name.charAt(0)}</div>
                            <div>
                                <div class="fw-bold fs-6">Customer: ${cust.name}</div>
                                <div class="text-muted small"><i class="bi bi-envelope me-1"></i>${cust.email}</div>
                            </div>
                        </div>
                    `;
                }
            } catch(e) { console.error("Could not load customer info"); }

            // Handle Reviews
            let reviewHtml = "";
            if (job.status === 'completed' && job.rating) {
                let stars = '⭐'.repeat(job.rating);
                reviewHtml = `
                    <div class="bg-white p-3 rounded border-start border-4 border-warning mt-3">
                        <div class="text-warning mb-1">${stars}</div>
                        <div class="small text-muted fst-italic">"${job.review || "Great work!"}"</div>
                    </div>
                `;
            }

            card.innerHTML = `
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start mb-2">
                        <h5 class="card-title fw-bold mb-0">${job.title}</h5>
                        <span class="badge ${badgeClass} rounded-pill px-3 py-2">${badgeText}</span>
                    </div>
                    <span class="badge bg-white text-secondary border mb-3"><i class="bi bi-tag-fill me-1"></i>${job.category}</span>
                    <p class="card-text text-muted small">${job.description}</p>
                    
                    <div class="alert alert-primary py-2 px-3 mb-3 d-flex align-items-center justify-content-between">
                        <div>
                            <i class="bi bi-geo-alt-fill text-primary me-1"></i>
                            <span class="fw-bold small">Job Location Unlocked:</span>
                        </div>
                        <a href="https://maps.google.com/?q=${encodeURIComponent(job.location)}" target="_blank" class="btn btn-sm btn-primary fw-bold">Get Directions</a>
                    </div>

                    ${customerHtml}
                    ${reviewHtml}
                </div>
            `;
            container.appendChild(card);
        }
    } catch (error) { container.innerHTML = '<div class="alert alert-danger">Failed to load your active jobs.</div>'; }
}