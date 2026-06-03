/**
 * The Connected Lifeline: Smart Blood Donation Management System
 * Core State, Routing, Algorithmic Matching & Simulation Engine
 */

// ==========================================
// 1. GLOBAL STATE & DATA REGISTRIES
// ==========================================
const appState = {
  currentRole: 'guest', // guest, donor, recipient, hospital, blood_bank
  currentUser: null,
  
  // Pre-registered users database for validation
  users: [
    { email: 'jane.doe@example.com', password: 'password123', role: 'donor', name: 'Jane Doe' },
    { email: 'r.chen@example.com', password: 'password123', role: 'donor', name: 'Robert Chen' },
    { email: 's.jenkins@example.com', password: 'password123', role: 'donor', name: 'Sarah Jenkins' },
    { email: 'admin@citygeneral.org', password: 'password123', role: 'hospital', name: 'City General Hospital' },
    { email: 'info@northside.med', password: 'password123', role: 'hospital', name: 'Northside Medical Center' },
    { email: 'registrar@redcross.org', password: 'password123', role: 'blood_bank', name: 'Red Cross Registrar' }
  ],
  
  // Real-time stock counts
  inventory: {
    'A+': { units: 124, status: 'available' },
    'A-': { units: 14, status: 'low' },
    'B+': { units: 85, status: 'available' },
    'B-': { units: 8, status: 'low' },
    'AB+': { units: 45, status: 'available' },
    'AB-': { units: 3, status: 'critical' },
    'O+': { units: 152, status: 'available' },
    'O-': { units: 4, status: 'critical' } // O- is extremely rare & critical
  },

  // Active Donor Registry (with coordinates for proximity matching)
  donors: [
    { id: 101, name: 'Jane Doe', bloodType: 'O-', lat: 40.7306, lng: -73.9352, lastDonation: '2026-04-10', status: 'eligible', email: 'jane.doe@example.com', phone: '+1 (555) 019-2834' },
    { id: 102, name: 'Robert Chen', bloodType: 'A+', lat: 40.7128, lng: -74.0060, lastDonation: '2026-05-15', status: 'suspended', email: 'r.chen@example.com', phone: '+1 (555) 014-9921' }, // recently donated
    { id: 103, name: 'Sarah Jenkins', bloodType: 'O-', lat: 40.7589, lng: -73.9851, lastDonation: '2026-03-01', status: 'eligible', email: 's.jenkins@example.com', phone: '+1 (555) 017-8822' },
    { id: 104, name: 'Michael Vance', bloodType: 'AB-', lat: 40.7829, lng: -73.9654, lastDonation: '2026-02-14', status: 'eligible', email: 'mvance@example.com', phone: '+1 (555) 012-3456' },
    { id: 105, name: 'Emily Taylor', bloodType: 'B-', lat: 40.7061, lng: -73.9969, lastDonation: '2026-04-20', status: 'eligible', email: 'emily.t@example.com', phone: '+1 (555) 015-7733' },
    { id: 106, name: 'David Miller', bloodType: 'O+', lat: 40.7484, lng: -73.9857, lastDonation: '2026-03-10', status: 'eligible', email: 'dmiller@example.com', phone: '+1 (555) 018-4499' }
  ],

  // Hospital Accounts
  hospitals: [
    { id: 201, name: 'City General Hospital', lat: 40.7418, lng: -73.9893, contact: 'Emergency Desk Room 3', email: 'contact@citygen.org' },
    { id: 202, name: 'Northside Medical Center', lat: 40.7850, lng: -73.9680, contact: 'Blood Transfusion Ward', email: 'info@northside.med' }
  ],

  // Blood Bank Registry
  bloodBanks: [
    { id: 301, name: 'Red Cross Center', lat: 40.7250, lng: -73.9980, contact: 'Registrar Main Office' },
    { id: 302, name: 'Mercy Blood Bank', lat: 40.7600, lng: -73.9750, contact: 'Laboratory B-Level' }
  ],

  // Active Emergency Tickets & Requests raised
  requests: [
    { id: 501, hospital: 'City General Hospital', bloodType: 'O-', units: 4, severity: 'critical', status: 'fulfilled', time: '05/28/2026 04:30 AM' },
    { id: 502, hospital: 'Northside Medical Center', bloodType: 'AB-', units: 2, severity: 'high', status: 'pending', time: '05/28/2026 06:12 AM' }
  ],

  // Mock IoT logs from coolers
  iotLogs: [
    { id: 801, serial: 'BAG-A109-26', bloodType: 'A+', temp: 4.1, controller: 'ESP8266-DHT11', timestamp: '05/28/2026 05:42:10 AM' },
    { id: 802, serial: 'BAG-O005-26', bloodType: 'O-', temp: 3.9, controller: 'ArduinoUno-PLXDAQ', timestamp: '05/28/2026 07:15:33 AM' }
  ],

  blynkLogs: [
    '[SYSTEM READY] Blynk Framework Client Initiated.',
    '[TELEMETRY CONNECT] Listening to Serial Comms on ESP8266...'
  ]
};

// Blood Compatibility Chart
// Keys denote the Recipient type, values denote which Donor blood types they can receive.
const BLOOD_COMPATIBILITY = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], // Universal recipient
  'AB-': ['A-', 'B-', 'AB-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-'] // Universal donor, can only receive O-
};

// ==========================================
// 2. ROUTING & NAVIGATION
// ==========================================
function navigateTo(pageId) {
  // Hide all pages
  document.querySelectorAll('.page-container').forEach(page => {
    page.classList.remove('active');
  });
  
  // Show target page
  const targetPage = document.getElementById(pageId);
  if (targetPage) {
    targetPage.classList.add('active');
  }

  // Update nav item styles
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });
  const navItem = document.getElementById(`nav-${pageId}`);
  if (navItem) {
    navItem.classList.add('active');
  }

  // Trigger page-specific initializations
  if (pageId === 'dashboardPage') {
    if (appState.currentRole === 'guest') {
      // Force user to Secure Gate if guest tries to view dashboard
      navigateTo('authPage');
      alert('Secure Access Gate Required. Please authenticate to access dashboards.');
      return;
    }
    renderDashboardOverview();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================
// 3. SECURE ACCESS GATE / AUTH & VERIFICATION
// ==========================================
let activeAuthTab = 'donor';
let authMode = 'signin'; // signin, signup

function setAuthMode(mode) {
  authMode = mode;
  
  // Hide any existing error or success alerts
  const errorDiv = document.getElementById('authError');
  const successDiv = document.getElementById('authSuccess');
  errorDiv.style.display = 'none';
  successDiv.style.display = 'none';

  // Toggle active visual states on mode switchers
  const signinBtn = document.getElementById('mode-signin');
  const signupBtn = document.getElementById('mode-signup');
  const subtitle = document.getElementById('authSubtitle');
  const submitBtn = document.getElementById('authSubmitBtn');
  const extraContainer = document.getElementById('extraFieldsContainer');

  if (mode === 'signin') {
    signinBtn.style.color = 'var(--primary-crimson)';
    signinBtn.style.background = 'var(--bg-white)';
    signinBtn.style.boxShadow = 'var(--shadow-sm)';
    
    signupBtn.style.color = 'var(--text-muted)';
    signupBtn.style.background = 'transparent';
    signupBtn.style.boxShadow = 'none';

    subtitle.innerText = 'Sign in to access your Connected Lifeline dashboard.';
    submitBtn.innerText = 'Authorize & Authenticate';
    
    extraContainer.style.display = 'none';
  } else {
    signupBtn.style.color = 'var(--primary-crimson)';
    signupBtn.style.background = 'var(--bg-white)';
    signupBtn.style.boxShadow = 'var(--shadow-sm)';
    
    signinBtn.style.color = 'var(--text-muted)';
    signinBtn.style.background = 'transparent';
    signinBtn.style.boxShadow = 'none';

    subtitle.innerText = 'Register a new stakeholder profile in the network.';
    submitBtn.innerText = 'Register & Create Account';
    
    extraContainer.style.display = 'block';
  }

  // Reload current tab fields to match the mode
  switchAuthTab(activeAuthTab);
}

function switchAuthTab(role) {
  activeAuthTab = role;
  
  // Toggle tab visual states
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.classList.remove('active');
  });
  const tabEl = document.getElementById(`tab-${role}`);
  if (tabEl) tabEl.classList.add('active');

  const extraContainer = document.getElementById('extraFieldsContainer');
  const emailInput = document.getElementById('authEmail');
  const passwordInput = document.getElementById('authPassword');
  
  // Hide feedback banners on role swap
  document.getElementById('authError').style.display = 'none';
  document.getElementById('authSuccess').style.display = 'none';

  // Prefill default account credentials on signin mode to simplify testing
  if (authMode === 'signin') {
    extraContainer.style.display = 'none';
    if (role === 'donor') {
      emailInput.value = 'jane.doe@example.com';
      passwordInput.value = 'password123';
    } else if (role === 'hospital') {
      emailInput.value = 'admin@citygeneral.org';
      passwordInput.value = 'password123';
    } else if (role === 'blood_bank') {
      emailInput.value = 'registrar@redcross.org';
      passwordInput.value = 'password123';
    }
  } else {
    // Signup Mode: Show registration fields
    extraContainer.style.display = 'block';
    
    if (role === 'donor') {
      emailInput.value = '';
      passwordInput.value = '';
      extraContainer.innerHTML = `
        <div class="auth-form-group">
          <label for="regName">Full Legal Name</label>
          <input type="text" id="regName" required placeholder="Enter name (e.g. Alice Smith)">
        </div>
        <div class="auth-form-group">
          <label for="regBloodType">Blood Group Type</label>
          <select id="regBloodType" required>
            <option value="O-">O- (Universal Donor)</option>
            <option value="A+">A+</option>
            <option value="A-">A-</option>
            <option value="B+">B+</option>
            <option value="B-">B-</option>
            <option value="AB+">AB+</option>
            <option value="AB-">AB-</option>
            <option value="O+">O+</option>
          </select>
        </div>
      `;
    } else if (role === 'hospital') {
      emailInput.value = '';
      passwordInput.value = '';
      extraContainer.innerHTML = `
        <div class="auth-form-group">
          <label for="regHospitalName">Medical Facility Name</label>
          <input type="text" id="regHospitalName" required placeholder="e.g. Mercy Emergency Clinic">
        </div>
        <div class="auth-form-group">
          <label for="regHospitalContact">Emergency Transfusion Hotline</label>
          <input type="text" id="regHospitalContact" required placeholder="+1 (555) 012-9900">
        </div>
      `;
    } else if (role === 'blood_bank') {
      emailInput.value = '';
      passwordInput.value = '';
      extraContainer.innerHTML = `
        <div class="auth-form-group">
          <label for="regBankName">Depository Depôt Name</label>
          <input type="text" id="regBankName" required placeholder="e.g. Metro Blood Depository">
        </div>
        <div class="auth-form-group">
          <label for="regBankToken">RFID Registrar Token</label>
          <input type="text" id="regBankToken" value="RF-999-METRO" required placeholder="RFID Serial stamp">
        </div>
      `;
    }
  }
}

function handleAuthSubmit(event) {
  event.preventDefault();

  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;

  const errorDiv = document.getElementById('authError');
  const successDiv = document.getElementById('authSuccess');

  errorDiv.style.display = 'none';
  successDiv.style.display = 'none';

  // INPUT VALIDATION
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    errorDiv.innerText = 'Validation Error: Please enter a valid email format (e.g. name@domain.com).';
    errorDiv.style.display = 'block';
    return;
  }

  if (password.length < 6) {
    errorDiv.innerText = 'Validation Error: Password must be at least 6 characters in length.';
    errorDiv.style.display = 'block';
    return;
  }

  const API_BASE = 'http://localhost:8000';

  if (authMode === 'signin') {
    // Sign‑in via backend directly to dashboard
    fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, role: activeAuthTab })
    })
      .then(r => r.json().then(data => ({ status: r.status, body: data })))
      .then(res => {
        if (!res.body.success) {
          errorDiv.innerText = res.body.message || 'Invalid credentials. Please try again.';
          errorDiv.style.display = 'block';
          return;
        }
        
        if (res.body.token) {
          localStorage.setItem('jwtToken', res.body.token);
        }
        successDiv.innerHTML = '<i class="fa-solid fa-check-circle"></i> Login successful.';
        successDiv.style.display = 'block';
        const user = res.body.user;
        appState.currentRole = user.role;
        // Load profile data into appState.currentUser
        if (user.role === 'donor') {
          const donorData = appState.donors.find(d => d.email.toLowerCase() === email.toLowerCase()) || {
            name: user.name,
            bloodType: 'O-',
            email: user.email,
            lastDonation: '2026-04-10'
          };
          appState.currentUser = {
            name: donorData.name,
            bloodType: donorData.bloodType,
            email: donorData.email,
            location: 'Manhattan Hub',
            daysToEligibility: calculateEligibilityDays(donorData.lastDonation)
          };
        } else if (user.role === 'hospital') {
          const hospData = appState.hospitals.find(h => h.email.toLowerCase() === email.toLowerCase()) || {
            name: user.name,
            email: user.email
          };
          appState.currentUser = {
            name: hospData.name,
            email: hospData.email,
            location: 'Emergency Transfusion Lab'
          };
        } else if (user.role === 'blood_bank') {
          appState.currentUser = {
            name: user.name,
            email: user.email,
            location: 'Main Depository Terminal'
          };
        }
        document.getElementById('roleSelector').value = appState.currentRole;
        navigateTo('dashboardPage');
      })
      .catch(err => {
        console.error(err);
        errorDiv.innerText = 'Network error. Please try again later.';
        errorDiv.style.display = 'block';
      });
  } else {
    // SIGN‑UP via backend
    let payload = { email, password, role: activeAuthTab };
    if (activeAuthTab === 'donor') {
      const profileName = document.getElementById('regName').value.trim();
      const bloodType = document.getElementById('regBloodType').value;
      if (!profileName) {
        errorDiv.innerText = 'Registration Failure: Please enter your full legal name.';
        errorDiv.style.display = 'block';
        return;
      }
      payload.name = profileName;
      payload.bloodType = bloodType;
    } else if (activeAuthTab === 'hospital') {
      const profileName = document.getElementById('regHospitalName').value.trim();
      const contact = document.getElementById('regHospitalContact').value.trim();
      if (!profileName || !contact) {
        errorDiv.innerText = 'Registration Failure: Facility name and emergency hotline are required.';
        errorDiv.style.display = 'block';
        return;
      }
      payload.name = profileName;
      payload.contact = contact;
    } else if (activeAuthTab === 'blood_bank') {
      const profileName = document.getElementById('regBankName').value.trim();
      const token = document.getElementById('regBankToken').value.trim();
      if (!profileName || !token) {
        errorDiv.innerText = 'Registration Failure: Registrar depot name and RFID security token are required.';
        errorDiv.style.display = 'block';
        return;
      }
      payload.name = profileName;
      payload.token = token;
    }

    fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(r => r.json().then(data => ({ status: r.status, body: data })))
      .then(res => {
        if (!res.body.success) {
          errorDiv.innerText = res.body.message || 'Registration failed.';
          errorDiv.style.display = 'block';
          return;
        }
        successDiv.innerHTML = '<i class="fa-solid fa-circle-check"></i> Account created successfully! Auto‑login initiated.';
        successDiv.style.display = 'block';
        // Auto‑login after short delay
        setTimeout(() => {
          setAuthMode('signin');
          document.getElementById('authEmail').value = email;
          document.getElementById('authPassword').value = password;
          const mockEvent = { preventDefault: () => {} };
          handleAuthSubmit(mockEvent);
        }, 1200);
      })
      .catch(err => {
        console.error(err);
        errorDiv.innerText = 'Network error. Please try again later.';
        errorDiv.style.display = 'block';
      });
  }
}



// Developer Demo quick-switcher
function switchDemoRole(role) {
  if (role === 'guest') {
    appState.currentRole = 'guest';
    appState.currentUser = null;
    navigateTo('landingPage');
    return;
  }
  
  appState.currentRole = role;
  if (role === 'donor') {
    appState.currentUser = {
      name: 'Jane Doe',
      bloodType: 'O-',
      email: 'jane.doe@example.com',
      location: 'Manhattan Hub',
      daysToEligibility: calculateEligibilityDays('2026-04-10')
    };
  } else if (role === 'recipient') {
    appState.currentUser = {
      name: 'Mark Davis',
      bloodType: 'A-',
      email: 'm.davis@recipient.org',
      location: 'Northside Ward 3'
    };
  } else if (role === 'hospital') {
    appState.currentUser = {
      name: 'City General Hospital',
      email: 'admin@citygeneral.org',
      location: 'Emergency Transfusion Lab'
    };
  } else if (role === 'blood_bank') {
    appState.currentUser = {
      name: 'Red Cross Registrar',
      email: 'registrar@redcross.org',
      location: 'Main Depository Terminal'
    };
  }

  // Update sidebar letters & details
  renderDashboardOverview();
  
  // Transition views
  navigateTo('dashboardPage');
}

// Helper to calculate donor eligibility countdown days (Red blood donation interval: 56 days)
function calculateEligibilityDays(lastDonationDateStr) {
  const lastDonation = new Date(lastDonationDateStr);
  const nextEligible = new Date(lastDonation.getTime() + 56 * 24 * 60 * 60 * 1000);
  const today = new Date();
  
  const diffTime = nextEligible - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
}

// ==========================================
// 4. RENDER DASHBOARD (ROLE VIEWS)
// ==========================================
let activeSidebarView = 'main';

function switchSidebarView(viewId) {
  activeSidebarView = viewId;
  
  // Toggle active styling in sidebar
  document.querySelectorAll('.sidebar-item').forEach(item => {
    item.classList.remove('active');
  });
  const activeItem = document.getElementById(`side-${viewId}`);
  if (activeItem) activeItem.classList.add('active');

  // Toggle active views
  document.querySelectorAll('.db-view-panel').forEach(panel => {
    panel.classList.remove('active');
  });
  
  const targetView = document.getElementById(`dbView-${viewId}`);
  if (targetView) targetView.classList.add('active');

  // Perform view specific initialization
  if (viewId === 'inventory') {
    renderInventoryGrid();
  } else if (viewId === 'map') {
    renderMockMap();
  }
}

function renderDashboardOverview() {
  const profileName = document.getElementById('profileName');
  const profileRole = document.getElementById('profileRole');
  const avatarLetter = document.getElementById('avatarLetter');
  const dbTitle = document.getElementById('dbTitle');
  
  if (!appState.currentUser) return;

  profileName.innerText = appState.currentUser.name;
  avatarLetter.innerText = appState.currentUser.name.charAt(0);
  profileRole.innerText = appState.currentRole.toUpperCase().replace('_', ' ') + ' Profile';
  
  dbTitle.innerText = `Welcome Back, ${appState.currentUser.name.split(' ')[0]}!`;
  
  // Initialize panels
  switchSidebarView('main');
  
  // Load role-specific card stats and widgets
  renderSummaryStats();
  renderRoleDashboardBody();
}

function renderSummaryStats() {
  const grid = document.getElementById('summaryCardsGrid');
  const headerBtnContainer = document.getElementById('dbHeaderBtnContainer');
  headerBtnContainer.innerHTML = ''; // Clear default
  
  let statsHTML = '';
  
  if (appState.currentRole === 'donor') {
    const daysLeft = appState.currentUser.daysToEligibility;
    statsHTML = `
      <div class="summary-card">
        <div class="summary-data">
          <h3>${daysLeft > 0 ? daysLeft : 'Eligible'}</h3>
          <p>${daysLeft > 0 ? 'Days to Next Donation' : 'Eligibility Status'}</p>
        </div>
        <div class="summary-icon teal">
          <i class="fa-solid fa-calendar-check"></i>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-data">
          <h3>${appState.currentUser.bloodType}</h3>
          <p>Verified Blood Type</p>
        </div>
        <div class="summary-icon crimson">
          <i class="fa-solid fa-droplet"></i>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-data">
          <h3>04</h3>
          <p>Past Contributions</p>
        </div>
        <div class="summary-icon green">
          <i class="fa-solid fa-award"></i>
        </div>
      </div>
    `;
    headerBtnContainer.innerHTML = `<button class="btn-primary" onclick="switchSidebarView('map')"><i class="fa-solid fa-calendar-plus"></i> Schedule Donation Appointment</button>`;
  
  } else if (appState.currentRole === 'recipient') {
    statsHTML = `
      <div class="summary-card">
        <div class="summary-data">
          <h3>A-</h3>
          <p>Required Blood Type</p>
        </div>
        <div class="summary-icon crimson">
          <i class="fa-solid fa-droplet"></i>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-data">
          <h3>2 Units</h3>
          <p>Active Requested Pool</p>
        </div>
        <div class="summary-icon teal">
          <i class="fa-solid fa-clock"></i>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-data">
          <h3>Ready</h3>
          <p>Matching Status</p>
        </div>
        <div class="summary-icon green">
          <i class="fa-solid fa-circle-check"></i>
        </div>
      </div>
    `;
    
  } else if (appState.currentRole === 'hospital') {
    const totalRequests = appState.requests.filter(r => r.hospital === appState.currentUser.name).length;
    statsHTML = `
      <div class="summary-card">
        <div class="summary-data">
          <h3>${totalRequests}</h3>
          <p>Tickets Submitted</p>
        </div>
        <div class="summary-icon teal">
          <i class="fa-solid fa-receipt"></i>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-data">
          <h3>${appState.inventory['O-'].units} Units</h3>
          <p>O- Units Nationwide</p>
        </div>
        <div class="summary-icon crimson">
          <i class="fa-solid fa-triangle-exclamation"></i>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-data">
          <h3>99.6%</h3>
          <p>Sync Delivery Index</p>
        </div>
        <div class="summary-icon green">
          <i class="fa-solid fa-truck-fast"></i>
        </div>
      </div>
    `;
    headerBtnContainer.innerHTML = `<button class="btn-primary" onclick="openHospitalRequestModal()"><i class="fa-solid fa-circle-exclamation"></i> Raise Emergency Request</button>`;
  
  } else if (appState.currentRole === 'blood_bank') {
    const totalUnits = Object.values(appState.inventory).reduce((acc, current) => acc + current.units, 0);
    const criticalTypes = Object.entries(appState.inventory).filter(([_, item]) => item.units < 10).length;
    statsHTML = `
      <div class="summary-card">
        <div class="summary-data">
          <h3>${totalUnits} Units</h3>
          <p>Total Deposited Stocks</p>
        </div>
        <div class="summary-icon teal">
          <i class="fa-solid fa-warehouse"></i>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-data">
          <h3>${criticalTypes} Types</h3>
          <p>Low Stock Flags</p>
        </div>
        <div class="summary-icon crimson">
          <i class="fa-solid fa-bell"></i>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-data">
          <h3>${appState.iotLogs.length} Bags</h3>
          <p>Telemetry Registers</p>
        </div>
        <div class="summary-icon green">
          <i class="fa-solid fa-barcode"></i>
        </div>
      </div>
    `;
    headerBtnContainer.innerHTML = `<button class="btn-secondary" onclick="switchSidebarView('iot')"><i class="fa-solid fa-square-plus"></i> Simulate IoT Entry</button>`;
  }

  grid.innerHTML = statsHTML;
}

function renderRoleDashboardBody() {
  const container = document.getElementById('roleDashboardContainer');
  let bodyHTML = '';

  if (appState.currentRole === 'donor') {
    const daysLeft = appState.currentUser.daysToEligibility;
    const progressPercent = daysLeft > 0 ? Math.round(((56 - daysLeft) / 56) * 100) : 100;
    const dashOffset = 251.2 - (251.2 * progressPercent) / 100; // circle perimeter is 2 * PI * r (40) = ~251.2

    bodyHTML = `
      <div style="display: grid; grid-template-columns: 1fr 340px; gap: 2rem; margin-top: 2rem;">
        <!-- Left: Eligibility details & appointments -->
        <div class="eligibility-container">
          <h3 style="font-size: 1.25rem;"><i class="fa-solid fa-circle-info"></i> Donation Recovery Lifecycle</h3>
          <p style="font-size: 0.9rem; color: var(--text-muted);">
            Medical standards dictate a mandatory 56-day latency interval between complete red blood cell donations to allow the body to replenish healthy reserves.
          </p>
          
          <div style="display: flex; gap: 2rem; align-items: center; background: var(--bg-light); padding: 1.5rem; border-radius: var(--border-radius-md);">
            <div class="countdown-radial">
              <svg class="countdown-svg" width="100" height="100" viewBox="0 0 100 100">
                <circle class="countdown-circle-bg" cx="50" cy="50" r="40" />
                <circle class="countdown-circle-val" cx="50" cy="50" r="40" 
                        stroke-dasharray="251.2" stroke-dashoffset="${dashOffset}" />
              </svg>
              <div class="countdown-text">
                <div class="countdown-number">${daysLeft > 0 ? daysLeft : 'OK'}</div>
                <div class="countdown-label">${daysLeft > 0 ? 'Days' : 'Ready'}</div>
              </div>
            </div>
            <div>
              <h4 style="font-size: 1.1rem; color: var(--deep-navy); margin-bottom: 0.25rem;">
                ${daysLeft > 0 ? 'Replenishment Stage' : 'Eligibility Confirmed'}
              </h4>
              <p style="font-size: 0.85rem; color: var(--text-muted);">
                ${daysLeft > 0 ? `Your next eligibility milestone opens in ${daysLeft} days. Check back to request local transit routes.` : 'You are qualified to contribute immediately. Click schedule to pair with local blood banks.'}
              </p>
            </div>
          </div>

          <!-- Wizard/Log form for appointments -->
          <div style="margin-top: 1rem;">
            <h4 style="font-size: 1rem; margin-bottom: 0.75rem;"><i class="fa-solid fa-location-dot"></i> Schedule an Appointment</h4>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <select style="padding: 0.75rem; border-radius: 8px; border: 1px solid #CBD5E1; font-family: inherit;">
                <option value="301">Red Cross Center (0.8 mi away)</option>
                <option value="302">Mercy Blood Bank (2.1 mi away)</option>
              </select>
              <input type="datetime-local" value="2026-05-30T10:00" style="padding: 0.75rem; border-radius: 8px; border: 1px solid #CBD5E1; font-family: inherit;">
            </div>
            <button class="btn-primary" style="margin-top: 1rem;" onclick="alert('Appointment scheduled successfully. Proximity matching engine updated.')">Confirm Schedule Slot</button>
          </div>
        </div>

        <!-- Right: Map Preview card -->
        <div style="display: flex; flex-direction: column; gap: 1.5rem;">
          <div class="inventory-container" style="padding: 1.5rem; margin: 0;">
            <h4 style="margin-bottom: 0.5rem;"><i class="fa-solid fa-map-location-dot"></i> Network Grid</h4>
            <p style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 1rem;">Your proximity relative to active hospitals and storage stations.</p>
            <div class="mock-map-view" style="height: 180px; cursor: pointer;" onclick="switchSidebarView('map')">
              <div class="map-grid-overlay"></div>
              <i class="fa-solid fa-hospital map-hospital-pin" style="top: 40%; left: 60%;"></i>
              <div class="map-hospital-pulse" style="top: 40%; left: 60%;"></div>
              <i class="fa-solid fa-user-large map-donor-pin" style="top: 60%; left: 40%;"></i>
            </div>
            <span style="font-size: 0.75rem; color: var(--secondary-teal); font-weight: 600; text-align: center; display: block; margin-top: 0.5rem;">Click to expand live map tracking</span>
          </div>

          <!-- Expansion Card -->
          <div class="coming-soon-card" style="margin: 0;">
            <span class="coming-soon-badge">Mobile Link</span>
            <h4>Connected Lifeline App</h4>
            <p>Download our iOS and Android client to trigger passive BLE Bluetooth beacons at blood centers.</p>
          </div>
        </div>
      </div>
    `;

  } else if (appState.currentRole === 'recipient') {
    bodyHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; margin-top: 2rem;">
        <!-- Left: Raise Request Form -->
        <div class="inventory-container" style="margin: 0;">
          <h3 style="font-size: 1.25rem; border-bottom: 1px solid rgba(226,232,240,1); padding-bottom: 0.75rem; margin-bottom: 1rem;"><i class="fa-solid fa-hand-holding-heart"></i> Request Blood Units</h3>
          <form onsubmit="handleRecipientRequest(event)">
            <div class="auth-form-group">
              <label for="recBloodTypeSelect">Required Blood Group</label>
              <select id="recBloodTypeSelect" required>
                <option value="A-">A-</option>
                <option value="O-">O-</option>
                <option value="B-">B-</option>
                <option value="AB-">AB-</option>
                <option value="A+">A+</option>
                <option value="O+">O+</option>
              </select>
            </div>
            <div class="auth-form-group">
              <label for="recUnits">Requested Count (Units)</label>
              <input type="number" id="recUnits" value="2" min="1" max="10" required>
            </div>
            <div class="auth-form-group">
              <label for="recSeverity">Severity Alert Level</label>
              <select id="recSeverity">
                <option value="high">High (Urgent Dispatch)</option>
                <option value="moderate">Moderate (Standard Case)</option>
              </select>
            </div>
            <button type="submit" class="btn-primary" style="width: 100%; margin-top: 1rem;">Post Matching Ticket</button>
          </form>
        </div>

        <!-- Right: Active Matching tickets -->
        <div class="inventory-container" style="margin: 0;">
          <h3 style="font-size: 1.25rem; border-bottom: 1px solid rgba(226,232,240,1); padding-bottom: 0.75rem; margin-bottom: 1rem;"><i class="fa-solid fa-list-check"></i> Request Status History</h3>
          <div style="display: flex; flex-direction: column; gap: 1rem;" id="recipientRequestHistory">
            <!-- Populated via JS -->
            <div class="match-item-row" style="background: var(--bg-light); border: 1px solid rgba(226,232,240,1);">
              <div>
                <strong>O- Request</strong> - 3 Units (High)
                <div style="font-size: 0.75rem; color: var(--text-muted);">Posted on 05/27/2026 09:15 AM</div>
              </div>
              <span class="match-badge" style="background: var(--status-green);">Fulfilled</span>
            </div>
            <div class="match-item-row" style="background: var(--bg-light); border: 1px solid rgba(226,232,240,1);">
              <div>
                <strong>A- Request</strong> - 2 Units (High)
                <div style="font-size: 0.75rem; color: var(--text-muted);">Posted on 05/28/2026 06:12 AM</div>
              </div>
              <span class="match-badge" style="background: var(--status-amber); animation: pulse-glow 1.5s infinite;">Matching</span>
            </div>
          </div>
        </div>
      </div>
    `;

  } else if (appState.currentRole === 'hospital') {
    bodyHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; margin-top: 2rem;">
        <!-- Left: Hospital Ticket queue -->
        <div class="inventory-container" style="margin: 0;">
          <h3 style="font-size: 1.25rem; border-bottom: 1px solid rgba(226,232,240,1); padding-bottom: 0.75rem; margin-bottom: 1rem;"><i class="fa-solid fa-clock-rotate-left"></i> Emergency Tickets Queue</h3>
          <div style="display: flex; flex-direction: column; gap: 1rem; max-height: 380px; overflow-y: auto;" id="hospitalTicketQueue">
            <!-- Loaded via appState.requests in JS -->
          </div>
        </div>

        <!-- Right: Active Compatibilities Matching Monitor -->
        <div class="inventory-container" style="margin: 0; background: var(--navy-light); color: white;">
          <h3 style="font-size: 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.75rem; margin-bottom: 1rem; color: white;"><i class="fa-solid fa-circle-nodes"></i> Match Algorithm Scan</h3>
          
          <p style="font-size: 0.8rem; color: #94A3B8; margin-bottom: 1.5rem;">The engine automatically evaluates compatibility matrices for critical requests in the pipeline.</p>
          
          <div style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05); margin-bottom: 1.5rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <span style="font-size: 0.85rem; font-weight: 600; color: var(--secondary-teal);">Algorithm Active</span>
              <span class="engine-status-glow" style="width: 8px; height: 8px; background: var(--secondary-teal); box-shadow: 0 0 8px var(--secondary-teal);"></span>
            </div>
            <div style="font-size: 0.8rem; color: #94A3B8;" id="matchingEngineSummary">
              Ready to verify compatibility lists...
            </div>
          </div>
          
          <button class="btn-secondary" style="width: 100%;" onclick="switchSidebarView('matching')">Launch Interactive Engine View</button>
        </div>
      </div>
    `;

  } else if (appState.currentRole === 'blood_bank') {
    bodyHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; margin-top: 2rem;">
        <!-- Left: Inventory Quick View -->
        <div class="inventory-container" style="margin: 0;">
          <h3 style="font-size: 1.25rem; border-bottom: 1px solid rgba(226,232,240,1); padding-bottom: 0.75rem; margin-bottom: 1.5rem;"><i class="fa-solid fa-boxes-packing"></i> Core Depositories Overview</h3>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem;">
            <div style="background: rgba(13, 148, 136, 0.05); border: 1px solid rgba(13, 148, 136, 0.2); border-radius: 8px; padding: 1rem;">
              <h4 style="font-size: 0.8rem; text-transform: uppercase; color: var(--secondary-teal);">O- Stock (Universal)</h4>
              <span style="font-size: 1.5rem; font-weight: 800; font-family: 'Outfit'; color: var(--navy-light);">${appState.inventory['O-'].units} Units</span>
            </div>
            <div style="background: rgba(229, 62, 62, 0.05); border: 1px solid rgba(229, 62, 62, 0.2); border-radius: 8px; padding: 1rem;">
              <h4 style="font-size: 0.8rem; text-transform: uppercase; color: var(--primary-crimson);">AB- Stock (Scarce)</h4>
              <span style="font-size: 1.5rem; font-weight: 800; font-family: 'Outfit'; color: var(--navy-light);">${appState.inventory['AB-'].units} Units</span>
            </div>
          </div>
          
          <button class="btn-primary" style="width: 100%;" onclick="switchSidebarView('inventory')">Manage Full Stock Grid</button>
        </div>

        <!-- Right: Telemetry Logger -->
        <div class="inventory-container" style="margin: 0;">
          <h3 style="font-size: 1.25rem; border-bottom: 1px solid rgba(226,232,240,1); padding-bottom: 0.75rem; margin-bottom: 1rem;"><i class="fa-solid fa-microchip"></i> Live Cooler Ingestion</h3>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 1rem;">Logging ESP8266 and physical temperature bag data modules.</p>
          
          <div style="display: flex; flex-direction: column; gap: 0.75rem; max-height: 180px; overflow-y: auto;" id="dashboardIotLogs">
            <!-- Rendered by JS -->
          </div>
          
          <button class="btn-secondary" style="width: 100%; margin-top: 1.5rem; background: var(--navy-light);" onclick="switchSidebarView('iot')">Open Hardware Ingestion Tool</button>
        </div>
      </div>
    `;
  }

  container.innerHTML = bodyHTML;
  
  // Post-render configurations
  if (appState.currentRole === 'hospital') {
    renderHospitalTicketQueue();
  } else if (appState.currentRole === 'blood_bank') {
    renderDashboardIotLogs();
  }
}

// ==========================================
// 5. RENDER SYSTEM SECTIONS & FORMS
// ==========================================

// Render Live Stock Matrix Grid
function renderInventoryGrid() {
  const container = document.getElementById('inventoryGridContainer');
  if (!container) return;

  let gridHTML = '';
  
  Object.entries(appState.inventory).forEach(([bloodType, data]) => {
    let stockClass = 'stock-available';
    if (data.units <= 4) {
      stockClass = 'stock-critical';
    } else if (data.units <= 15) {
      stockClass = 'stock-low';
    }

    gridHTML += `
      <div class="blood-stock-card ${stockClass}">
        <div class="blood-type-lbl">${bloodType}</div>
        <div class="blood-unit-count">${data.units} Units</div>
        <div class="blood-stock-status">${stockClass.replace('stock-', '')}</div>
      </div>
    `;
  });

  container.innerHTML = gridHTML;
}

// Update database inventory manual/simulator controls
function modifyStock(action) {
  const bloodType = document.getElementById('invBloodType').value;
  const qty = parseInt(document.getElementById('invUnitsQty').value);

  if (isNaN(qty) || qty <= 0) return;

  if (action === 'add') {
    appState.inventory[bloodType].units += qty;
  } else if (action === 'subtract') {
    if (appState.inventory[bloodType].units < qty) {
      alert(`Insufficient inventory. Only ${appState.inventory[bloodType].units} units available of ${bloodType}.`);
      return;
    }
    appState.inventory[bloodType].units -= qty;
  }

  // Update visual state flags
  const newUnits = appState.inventory[bloodType].units;
  if (newUnits <= 4) {
    appState.inventory[bloodType].status = 'critical';
  } else if (newUnits <= 15) {
    appState.inventory[bloodType].status = 'low';
  } else {
    appState.inventory[bloodType].status = 'available';
  }

  // Refresh
  renderInventoryGrid();
  renderSummaryStats();
  console.log(`[DATABASE] Updated inventory for ${bloodType}: ${newUnits} units remaining.`);
}

// Render Hospital Dashboard Ticket list
function renderHospitalTicketQueue() {
  const list = document.getElementById('hospitalTicketQueue');
  if (!list) return;

  let ticketsHTML = '';
  const myRequests = appState.requests.filter(r => r.hospital === appState.currentUser.name);

  if (myRequests.length === 0) {
    ticketsHTML = `<div style="text-align: center; color: var(--text-muted); padding: 2rem;">No request tickets raised yet.</div>`;
  } else {
    myRequests.reverse().forEach(req => {
      let badgeColor = 'var(--status-green)';
      let pulseStyle = '';
      if (req.status === 'matching') {
        badgeColor = 'var(--status-amber)';
        pulseStyle = 'animation: pulse-glow 1.5s infinite;';
      } else if (req.status === 'pending') {
        badgeColor = 'var(--navy-lighter)';
      }

      let severityColor = 'var(--status-green)';
      if (req.severity === 'critical') severityColor = 'var(--status-red)';
      else if (req.severity === 'high') severityColor = 'var(--status-amber)';

      ticketsHTML += `
        <div class="match-item-row" style="background: var(--bg-light); border: 1px solid rgba(226,232,240,1);">
          <div>
            <strong>${req.bloodType} Request</strong> - ${req.units} Units
            <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.25rem;">
              Severity: <span style="color: ${severityColor}; font-weight: 700; text-transform: uppercase;">${req.severity}</span> | Issued: ${req.time}
            </div>
          </div>
          <span class="match-badge" style="background: ${badgeColor}; ${pulseStyle}">${req.status}</span>
        </div>
      `;
    });
  }

  list.innerHTML = ticketsHTML;
}

// Render Blood Bank Dashboard Ingest logs
function renderDashboardIotLogs() {
  const list = document.getElementById('dashboardIotLogs');
  if (!list) return;

  let logsHTML = '';
  appState.iotLogs.slice().reverse().forEach(log => {
    logsHTML += `
      <div style="padding: 0.5rem; background: var(--bg-light); border: 1px solid rgba(226,232,240,1); border-radius: 6px; font-size: 0.8rem; display: flex; justify-content: space-between;">
        <span><strong>${log.serial}</strong> (${log.bloodType})</span>
        <span style="color: var(--secondary-teal); font-weight: bold;">${log.temp}°C</span>
      </div>
    `;
  });

  list.innerHTML = logsHTML;
}

// Render dynamic map view (vector pins representation)
function renderMockMap() {
  const container = document.getElementById('mapViewContainer');
  if (!container) return;

  // Clear except grid
  container.querySelectorAll('.map-hospital-pin, .map-donor-pin, .map-hospital-pulse').forEach(el => el.remove());

  // Render hospitals
  appState.hospitals.forEach(hosp => {
    // Map coords to percentage (mock coordinates centered around Manhattan 40.7, -73.9)
    const topPct = 50 - (hosp.lat - 40.75) * 1000;
    const leftPct = 50 + (hosp.lng + 73.96) * 1000;

    const pin = document.createElement('i');
    pin.className = 'fa-solid fa-hospital map-hospital-pin';
    pin.style.top = `${topPct}%`;
    pin.style.left = `${leftPct}%`;
    pin.style.cursor = 'pointer';
    pin.title = hosp.name;
    
    // Pulse ring
    const pulse = document.createElement('div');
    pulse.className = 'map-hospital-pulse';
    pulse.style.top = `${topPct}%`;
    pulse.style.left = `${leftPct}%`;

    // Interactive event
    pin.onclick = () => {
      alert(`[FACILITY DETAIL]\nName: ${hosp.name}\nContact: ${hosp.contact}\nE-Mail: ${hosp.email}`);
    };

    container.appendChild(pulse);
    container.appendChild(pin);
  });

  // Render active donor pins
  appState.donors.forEach(donor => {
    if (donor.status !== 'eligible') return;

    const topPct = 50 - (donor.lat - 40.75) * 1000;
    const leftPct = 50 + (donor.lng + 73.96) * 1000;

    const pin = document.createElement('i');
    pin.className = 'fa-solid fa-user-large map-donor-pin';
    pin.style.top = `${topPct}%`;
    pin.style.left = `${leftPct}%`;
    pin.style.cursor = 'pointer';
    pin.title = `${donor.name} (${donor.bloodType})`;

    pin.onclick = () => {
      alert(`[DONOR DETAIL]\nDonor: ${donor.name}\nBlood Type: ${donor.bloodType}\nDistance: Proximity Hub Matched\nStatus: Qualified`);
    };

    container.appendChild(pin);
  });
}

// Handle Recipient Posting Blood Request
function handleRecipientRequest(event) {
  event.preventDefault();
  const bType = document.getElementById('recBloodTypeSelect').value;
  const qty = parseInt(document.getElementById('recUnits').value);
  const severity = document.getElementById('recSeverity').value;

  const now = new Date();
  const timestamp = now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Add request
  const newTicket = {
    id: 500 + appState.requests.length + 1,
    hospital: 'Northside Medical Center', // mock hospital name for recipient
    bloodType: bType,
    units: qty,
    severity: severity,
    status: 'pending',
    time: timestamp
  };

  appState.requests.push(newTicket);
  
  // Transition to Overview
  renderDashboardOverview();
  
  alert(`Ticket posted! Matching algorithm initialized for ${qty} Units of ${bType}.`);
}

// Open modal simulation to raise hospital request
function openHospitalRequestModal() {
  const bType = prompt("Hospital request wizard. Select blood type (A+, A-, B+, B-, AB+, AB-, O+, O-):", "O-");
  if (!bType) return;
  const units = parseInt(prompt("Specify required units count (1-20):", "4"));
  if (isNaN(units) || units <= 0) return;
  const severity = prompt("Specify severity level (critical, high, moderate):", "critical").toLowerCase();
  if (severity !== 'critical' && severity !== 'high' && severity !== 'moderate') return;

  const now = new Date();
  const timestamp = now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const newRequest = {
    id: 500 + appState.requests.length + 1,
    hospital: appState.currentUser.name,
    bloodType: bType.toUpperCase(),
    units: units,
    severity: severity,
    status: 'matching',
    time: timestamp
  };

  appState.requests.push(newRequest);
  
  // Refresh Overview
  renderDashboardOverview();

  // Switch to Matching Algorithm panel and trigger radar scan
  switchSidebarView('matching');
  triggerMatchingEngineAlgorithm(newRequest);
}

// ==========================================
// 6. SMART MATCHING ENGINE ALGORITHM
// ==========================================
function triggerMatchingEngineAlgorithm(requestTicket) {
  const radarStatus = document.getElementById('radarStatusText');
  const glow = document.getElementById('engineStatusGlow');
  const matchesContainer = document.getElementById('engineMatchesListContainer');
  
  radarStatus.innerText = "SCANNING DATABASE...";
  radarStatus.style.color = "var(--primary-crimson)";
  glow.style.backgroundColor = "var(--primary-crimson)";
  glow.style.boxShadow = "0 0 10px var(--primary-crimson)";
  
  matchesContainer.innerHTML = `<div style="text-align: center; color: var(--text-muted); width: 100%; padding: 2rem 0;">
    <i class="fa-solid fa-circle-notch fa-spin" style="font-size: 1.5rem; margin-bottom: 0.5rem; color: var(--secondary-teal);"></i>
    <div>Executing geographic matrix & compatibility filters...</div>
  </div>`;

  // Simulate active 1.5s computation latency
  setTimeout(() => {
    // 1. Calculate compatibilities
    const targetBlood = requestTicket.bloodType;
    const compatibleTypes = BLOOD_COMPATIBILITY[targetBlood] || [];
    
    // 2. Loop and weight score
    const matchingResults = [];
    appState.donors.forEach(donor => {
      // Compatibility check
      const isCompatible = compatibleTypes.includes(donor.bloodType);
      // Eligibility check
      const isEligible = donor.status === 'eligible';
      
      if (isCompatible && isEligible) {
        // Mock distance using coordinates (lat/lng diff)
        const dLat = donor.lat - 40.75;
        const dLng = donor.lng + 73.96;
        const distanceKm = Math.sqrt(dLat*dLat + dLng*dLng) * 111.32; // rough latitude degree constant
        
        // Match index score calculation
        // High compatibility matching = 60%, Proximity = 40%
        const distanceScore = Math.max(0, 100 - (distanceKm * 8));
        const compatibilityScore = Math.round(60 + (distanceScore * 0.4));
        
        matchingResults.push({
          donor: donor,
          distance: distanceKm.toFixed(1),
          score: compatibilityScore
        });
      }
    });

    // Sort by best matching score
    matchingResults.sort((a, b) => b.score - a.score);

    // Update Radar Scanner Visuals
    radarStatus.innerText = "PAIRING READY";
    radarStatus.style.color = "var(--status-green)";
    glow.style.backgroundColor = "var(--status-green)";
    glow.style.boxShadow = "0 0 10px var(--status-green)";

    // Update results list
    if (matchingResults.length === 0) {
      matchesContainer.innerHTML = `<div style="text-align: center; color: var(--status-red); padding: 1rem 0;">Zero eligible local donors matched for Type ${targetBlood}. Broadcast escalated.</div>`;
    } else {
      let matchesHTML = '';
      matchingResults.forEach(match => {
        matchesHTML += `
          <div class="match-item-row" style="background: rgba(255,255,255,0.08);">
            <div>
              <strong>${match.donor.name}</strong> (${match.donor.bloodType})
              <div style="font-size: 0.75rem; color: #94A3B8; margin-top: 0.25rem;">
                Geospatial Distance: ${match.distance} km | Recovery Status: Eligible
              </div>
            </div>
            <span class="match-badge">${match.score}% Score</span>
          </div>
        `;
      });
      matchesContainer.innerHTML = matchesHTML;

      // Update request ticket status to matched
      const foundReq = appState.requests.find(r => r.id === requestTicket.id);
      if (foundReq) foundReq.status = 'fulfilled';

      // Dispatch emergency broadcast banner
      if (requestTicket.severity === 'critical' || requestTicket.severity === 'high') {
        const topMatch = matchingResults[0].donor;
        const broadcastBanner = document.getElementById('broadcastBanner');
        const broadcastText = document.getElementById('broadcastText');
        
        broadcastText.innerHTML = `<strong>CRITICAL ALERT:</strong> Emergency ${targetBlood} request for ${requestTicket.hospital}. Dispatched priority notifications to <strong>${topMatch.name}</strong> (${topMatch.phone}) & ${matchingResults.length - 1} other matched donors.`;
        broadcastBanner.classList.add('active');
        
        // Log to simulated Blynk console
        blynkAlertPush(`[BLYNK ALERT] EMERGENCY BROADCAST: Critical ${targetBlood} request at ${requestTicket.hospital}. Matched ${matchingResults.length} local donors. SMS notifications dispatched.`);
      }
    }
  }, 1800);
}

// Close alert banner helper
function closeBroadcast() {
  document.getElementById('broadcastBanner').classList.remove('active');
}

// ==========================================
// 7. IoT HARDWARE SIMULATOR & BLYNK DISPATCH
// ==========================================
function blynkAlertPush(message) {
  appState.blynkLogs.push(message);
  
  const consoleEl = document.getElementById('blynkAlertsConsole');
  if (consoleEl) {
    const timestamp = new Date().toLocaleTimeString();
    consoleEl.innerHTML += `<br>[${timestamp}] ${message}`;
    consoleEl.scrollTop = consoleEl.scrollHeight; // Auto scroll
  }
}

function handleIotSimSubmit(event) {
  event.preventDefault();
  
  const serial = document.getElementById('iotSerial').value;
  const temp = parseFloat(document.getElementById('iotTemp').value);
  const bType = document.getElementById('iotBloodType').value;
  const controller = document.getElementById('iotModule').value;
  
  // Register bag
  const now = new Date();
  const timestamp = now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  const newBagLog = {
    id: 800 + appState.iotLogs.length + 1,
    serial: serial,
    bloodType: bType,
    temp: temp,
    controller: controller,
    timestamp: timestamp
  };

  appState.iotLogs.push(newBagLog);

  // 1. Log simulation events to Blynk
  blynkAlertPush(`[HARDWARE REGISTER] Received payload from ${controller}. Serial: ${serial}, Temp sensor: ${temp}°C.`);
  
  // Check temperature safety boundary (Blood bags must be stored between 2°C and 6°C)
  if (temp < 2.0 || temp > 6.0) {
    blynkAlertPush(`[WARNING ALERT] Temperature threshold breach on bag ${serial}: ${temp}°C! Triggering Blynk red alert led.`);
  } else {
    blynkAlertPush(`[STATUS OK] Storage temperature stable at ${temp}°C inside depository module.`);
  }

  // 2. Increment live inventory corresponding to blood type
  appState.inventory[bType].units += 1;
  renderInventoryGrid();
  
  // 3. Render dynamic QR stamp based on SHA payload simulation
  drawSvgQrCode(serial, bType, temp);

  alert(`IoT Telemetry received! Blood bag registered as stored. Inventory O+/O- refreshed.`);
  
  // Reset form serial
  document.getElementById('iotSerial').value = 'BAG-2026-' + Math.floor(100 + Math.random()*900) + 'X';
}

function randomizeIotData() {
  const serialPrefix = 'BAG-2026-';
  const serialSuffix = Math.floor(1000 + Math.random()*9000) + 'T';
  document.getElementById('iotSerial').value = serialPrefix + serialSuffix;

  // Temperature ranges from 1°C to 8°C (simulating both normal storage and warning state)
  const randTemp = (2.0 + Math.random() * 5.0).toFixed(1);
  document.getElementById('iotTemp').value = randTemp;

  const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  const randType = bloodTypes[Math.floor(Math.random() * bloodTypes.length)];
  document.getElementById('iotBloodType').value = randType;
}

// Pure JavaScript SVG QR code graphics matrix drawer
function drawSvgQrCode(serial, bloodType, temp) {
  const container = document.getElementById('qrCanvasContainer');
  const label = document.getElementById('qrSerialLabel');
  
  if (!container) return;

  label.innerText = serial;

  // Generate a random seed from string to draw a custom pixel QR code layout
  let seed = 0;
  const dataString = `${serial}|${bloodType}|${temp}`;
  for (let i = 0; i < dataString.length; i++) {
    seed += dataString.charCodeAt(i);
  }

  // Draw simulated QR matrix
  const size = 180;
  const blocks = 15; // 15x15 pixel grid
  const blockW = size / blocks;
  
  let svgContent = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">`;
  
  // Draw solid QR positioning corner squares (Top-Left, Top-Right, Bottom-Left)
  const drawCorner = (x, y) => {
    svgContent += `<rect x="${x}" y="${y}" width="${blockW*4}" height="${blockW*4}" fill="black" />`;
    svgContent += `<rect x="${x + blockW}" y="${y + blockW}" width="${blockW*2}" height="${blockW*2}" fill="white" />`;
    svgContent += `<rect x="${x + blockW*1.5}" y="${y + blockW*1.5}" width="${blockW}" height="${blockW}" fill="black" />`;
  };
  
  drawCorner(0, 0); // TL
  drawCorner(size - blockW*4, 0); // TR
  drawCorner(0, size - blockW*4); // BL
  
  // Draw randomized data dots based on string seed hash
  let prng = seed;
  for (let r = 0; r < blocks; r++) {
    for (let c = 0; c < blocks; c++) {
      // Avoid corner squares
      if ((r < 4 && c < 4) || (r < 4 && c >= blocks - 4) || (r >= blocks - 4 && c < 4)) {
        continue;
      }
      
      // Pseudo-random bit choice
      prng = (prng * 9301 + 49297) % 233280;
      const fillBit = prng / 233280 > 0.45;
      
      if (fillBit) {
        svgContent += `<rect x="${c * blockW}" y="${r * blockW}" width="${blockW}" height="${blockW}" fill="black" />`;
      }
    }
  }

  // Draw temperature alert overlay inside QR center if breached
  if (temp < 2.0 || temp > 6.0) {
    svgContent += `<circle cx="${size/2}" cy="${size/2}" r="15" fill="var(--primary-crimson)" />`;
    svgContent += `<text x="${size/2}" y="${size/2 + 4}" fill="white" font-size="12" font-family="Outfit" font-weight="900" text-anchor="middle">!</text>`;
  } else {
    svgContent += `<circle cx="${size/2}" cy="${size/2}" r="15" fill="var(--secondary-teal)" />`;
    svgContent += `<text x="${size/2}" y="${size/2 + 4}" fill="white" font-size="10" font-family="Outfit" font-weight="900" text-anchor="middle">OK</text>`;
  }

  svgContent += `</svg>`;
  container.innerHTML = svgContent;
}

// ==========================================
// 8. LANDING TIMELINE INTERACTION
// ==========================================
function activateTimelineStep(element, step) {
  // Update timelines state
  document.querySelectorAll('.timeline-item').forEach(item => {
    item.classList.remove('active');
  });
  element.classList.add('active');

  const progress = document.getElementById('timelineProgress');
  const percentage = ((step - 1) / 3) * 100;
  progress.style.height = `${percentage}%`;
}

// ==========================================
// 9. WINDOW ONLOAD INITIALIZATION
// ==========================================
window.onload = () => {
  console.log('[SYSTEM INIT] Smart Blood Donation System Initialized.');
  
  // Set default auth layout state
  switchAuthTab('donor');
};
