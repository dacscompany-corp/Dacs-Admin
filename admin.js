// Global variables
let currentUser = null;
let currentView = 'dashboard';
let appointments = [];
let currentAppointment = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkAuthState();
    setupEventListeners();
});

// Check authentication state
function checkAuthState() {
    auth.onAuthStateChanged(user => {
        if (user) {
            currentUser = user;
            showDashboard();
            loadData();
        } else {
            showLogin();
        }
    });
}

// Show login screen
function showLogin() {
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('dashboardScreen').style.display = 'none';
}

// Show dashboard
function showDashboard() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('dashboardScreen').style.display = 'grid';
    document.getElementById('userEmail').textContent = currentUser.email;
}

// Setup event listeners
function setupEventListeners() {
    // Login form
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    
    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    
    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const view = e.currentTarget.dataset.view;
            switchView(view);
        });
    });
    
    // Filters
    document.getElementById('statusFilter')?.addEventListener('change', filterAppointments);
    document.getElementById('searchInput')?.addEventListener('input', filterAppointments);
}

// Handle login
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const errorDiv = document.getElementById('loginError');
    
    try {
        await auth.signInWithEmailAndPassword(email, password);
        errorDiv.classList.remove('show');
    } catch (error) {
        console.error('Login error:', error);
        errorDiv.textContent = 'Invalid email or password. Please try again.';
        errorDiv.classList.add('show');
    }
}

// Handle logout
async function handleLogout() {
    try {
        await auth.signOut();
    } catch (error) {
        console.error('Logout error:', error);
    }
}

// Switch views
function switchView(view) {
    currentView = view;
    
    // Update navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.view === view) {
            item.classList.add('active');
        }
    });
    
    // Update page title
    const titles = {
        dashboard: 'Dashboard',
        appointments: 'Appointments',
        analytics: 'Analytics'
    };
    document.getElementById('pageTitle').textContent = titles[view];
    
    // Hide all views
    document.querySelectorAll('.content-view').forEach(v => {
        v.style.display = 'none';
    });
    
    // Show selected view
    document.getElementById(`${view}View`).style.display = 'block';
    
    // Load view-specific data
    if (view === 'appointments') {
        displayAllAppointments();
    } else if (view === 'analytics') {
        displayAnalytics();
    }
}

// Load all data
async function loadData() {
    try {
        const snapshot = await db.collection('appointments')
            .orderBy('createdAt', 'desc')
            .get();
        
        appointments = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        updateDashboardStats();
        displayRecentAppointments();
        displayServicesChart();
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// Update dashboard stats
function updateDashboardStats() {
    const total = appointments.length;
    const pending = appointments.filter(a => a.status === 'pending').length;
    const completed = appointments.filter(a => a.status === 'completed').length;
    
    // This week
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const thisWeek = appointments.filter(a => {
        const createdAt = a.createdAt?.toDate();
        return createdAt && createdAt >= weekAgo;
    }).length;
    
    document.getElementById('totalAppointments').textContent = total;
    document.getElementById('pendingAppointments').textContent = pending;
    document.getElementById('completedAppointments').textContent = completed;
    document.getElementById('thisWeek').textContent = thisWeek;
}

// Display recent appointments
function displayRecentAppointments() {
    const container = document.getElementById('recentAppointments');
    const recent = appointments.slice(0, 5);
    
    if (recent.length === 0) {
        container.innerHTML = '<p style="color: var(--text-secondary); padding: 20px;">No appointments yet.</p>';
        return;
    }
    
    container.innerHTML = recent.map(appointment => {
        const date = appointment.createdAt?.toDate();
        const dateStr = date ? date.toLocaleDateString() : 'N/A';
        
        return `
            <div class="appointment-item" onclick="showAppointmentDetails('${appointment.id}')">
                <div class="appointment-date">${dateStr}</div>
                <div class="appointment-name">${appointment.fullname}</div>
                <div class="appointment-service">${formatService(appointment.service)}</div>
                <span class="status-badge status-${appointment.status}">${appointment.status}</span>
                <button class="btn-secondary" onclick="event.stopPropagation(); showAppointmentDetails('${appointment.id}')">View</button>
            </div>
        `;
    }).join('');
}

// Display all appointments
function displayAllAppointments() {
    const tbody = document.getElementById('appointmentsTableBody');
    
    if (appointments.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 40px; color: var(--text-secondary);">No appointments found.</td></tr>';
        return;
    }
    
    tbody.innerHTML = appointments.map(appointment => {
        const date = appointment.createdAt?.toDate();
        const dateStr = date ? date.toLocaleDateString() : 'N/A';
        
        return `
            <tr onclick="showAppointmentDetails('${appointment.id}')">
                <td>${dateStr}</td>
                <td>${appointment.fullname}</td>
                <td>${appointment.email}</td>
                <td>${appointment.contact}</td>
                <td>${formatService(appointment.service)}</td>
                <td><span class="status-badge status-${appointment.status}">${appointment.status}</span></td>
                <td>
                    <select onchange="updateStatus('${appointment.id}', this.value)" onclick="event.stopPropagation()">
                        <option value="">Update Status</option>
                        <option value="pending" ${appointment.status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="confirmed" ${appointment.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
                        <option value="completed" ${appointment.status === 'completed' ? 'selected' : ''}>Completed</option>
                        <option value="cancelled" ${appointment.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
                    </select>
                </td>
            </tr>
        `;
    }).join('');
}

// Filter appointments
function filterAppointments() {
    const statusFilter = document.getElementById('statusFilter').value;
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    
    const filtered = appointments.filter(appointment => {
        const matchesStatus = statusFilter === 'all' || appointment.status === statusFilter;
        const matchesSearch = 
            appointment.fullname.toLowerCase().includes(searchTerm) ||
            appointment.email.toLowerCase().includes(searchTerm);
        
        return matchesStatus && matchesSearch;
    });
    
    const tbody = document.getElementById('appointmentsTableBody');
    
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 40px; color: var(--text-secondary);">No matching appointments found.</td></tr>';
        return;
    }
    
    tbody.innerHTML = filtered.map(appointment => {
        const date = appointment.createdAt?.toDate();
        const dateStr = date ? date.toLocaleDateString() : 'N/A';
        
        return `
            <tr onclick="showAppointmentDetails('${appointment.id}')">
                <td>${dateStr}</td>
                <td>${appointment.fullname}</td>
                <td>${appointment.email}</td>
                <td>${appointment.contact}</td>
                <td>${formatService(appointment.service)}</td>
                <td><span class="status-badge status-${appointment.status}">${appointment.status}</span></td>
                <td>
                    <select onchange="updateStatus('${appointment.id}', this.value)" onclick="event.stopPropagation()">
                        <option value="">Update Status</option>
                        <option value="pending" ${appointment.status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="confirmed" ${appointment.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
                        <option value="completed" ${appointment.status === 'completed' ? 'selected' : ''}>Completed</option>
                        <option value="cancelled" ${appointment.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
                    </select>
                </td>
            </tr>
        `;
    }).join('');
}

// Update appointment status
async function updateStatus(appointmentId, newStatus) {
    if (!newStatus) return;
    
    try {
        await db.collection('appointments').doc(appointmentId).update({
            status: newStatus,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Update local array
        const appointment = appointments.find(a => a.id === appointmentId);
        if (appointment) {
            appointment.status = newStatus;
        }
        
        // Refresh displays
        updateDashboardStats();
        displayRecentAppointments();
        displayAllAppointments();
        
        alert('Status updated successfully!');
    } catch (error) {
        console.error('Error updating status:', error);
        alert('Error updating status. Please try again.');
    }
}

// Show appointment details
function showAppointmentDetails(appointmentId) {
    currentAppointment = appointments.find(a => a.id === appointmentId);
    if (!currentAppointment) return;
    
    const date = currentAppointment.createdAt?.toDate();
    const dateStr = date ? date.toLocaleDateString() + ' ' + date.toLocaleTimeString() : 'N/A';
    
    const detailsHTML = `
        <div class="detail-row">
            <div class="detail-label">Date Submitted</div>
            <div class="detail-value">${dateStr}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Full Name</div>
            <div class="detail-value">${currentAppointment.fullname}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Email</div>
            <div class="detail-value">${currentAppointment.email}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Contact Number</div>
            <div class="detail-value">${currentAppointment.contact}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Service Required</div>
            <div class="detail-value">${formatService(currentAppointment.service)}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Status</div>
            <div class="detail-value">
                <span class="status-badge status-${currentAppointment.status}">${currentAppointment.status}</span>
            </div>
        </div>
        ${currentAppointment.message ? `
            <div class="detail-row">
                <div class="detail-label">Project Details</div>
                <div class="detail-value">${currentAppointment.message}</div>
            </div>
        ` : ''}
    `;
    
    document.getElementById('appointmentDetails').innerHTML = detailsHTML;
    document.getElementById('appointmentModal').classList.add('show');
}

// Close modal
function closeModal() {
    document.getElementById('appointmentModal').classList.remove('show');
    currentAppointment = null;
}

// Delete appointment
async function deleteAppointment() {
    if (!currentAppointment) return;
    
    if (!confirm('Are you sure you want to delete this appointment?')) return;
    
    try {
        await db.collection('appointments').doc(currentAppointment.id).delete();
        
        // Remove from local array
        appointments = appointments.filter(a => a.id !== currentAppointment.id);
        
        // Refresh displays
        updateDashboardStats();
        displayRecentAppointments();
        displayServicesChart();
        displayAllAppointments();
        
        closeModal();
        alert('Appointment deleted successfully!');
    } catch (error) {
        console.error('Error deleting appointment:', error);
        alert('Error deleting appointment. Please try again.');
    }
}

// Display services chart (for Dashboard) - Now with line chart!
function displayServicesChart() {
    const container = document.getElementById('servicesChart');
    
    if (appointments.length === 0) {
        container.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: 40px;">No data available yet. Start getting appointments to see analytics!</p>';
        return;
    }
    
    // Get month data for the line chart
    const monthCounts = {};
    appointments.forEach(a => {
        const date = a.createdAt?.toDate();
        if (date) {
            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            monthCounts[monthKey] = (monthCounts[monthKey] || 0) + 1;
        }
    });
    
    // Get last 12 months
    const months = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const monthName = d.toLocaleDateString('en-US', { month: 'short' });
        const year = d.getFullYear().toString().slice(-2);
        months.push({
            key,
            label: `${monthName} ${year}`,
            count: monthCounts[key] || 0
        });
    }
    
    // Create canvas for line chart
    const canvasId = 'dashboardTrendCanvas_' + Date.now();
    container.innerHTML = `
        <div style="position: relative; width: 100%; height: 300px; background: white; border-radius: 8px; padding: 15px;">
            <canvas id="${canvasId}" width="100%" height="300"></canvas>
        </div>
    `;
    
    // Wait for canvas to be in DOM
    setTimeout(() => {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width - 30;
        canvas.height = 270;
        
        drawLineChart(ctx, months, canvas.width, canvas.height);
    }, 10);
}

// ============================================
// ADVANCED ANALYTICS CHARTS
// ============================================

// Display analytics
function displayAnalytics() {
    displayMonthlyTrendChart();
    displayServiceBreakdownChart();
    displayStatusBreakdownChart();
}

// Display monthly trend with line chart
function displayMonthlyTrendChart() {
    const container = document.getElementById('monthlyTrendChart');
    
    if (appointments.length === 0) {
        container.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: 60px 20px;">No appointment data available yet.</p>';
        return;
    }
    
    // Group by month
    const monthCounts = {};
    appointments.forEach(a => {
        const date = a.createdAt?.toDate();
        if (date) {
            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            monthCounts[monthKey] = (monthCounts[monthKey] || 0) + 1;
        }
    });
    
    // Get last 12 months
    const months = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const monthName = d.toLocaleDateString('en-US', { month: 'short' });
        const year = d.getFullYear().toString().slice(-2);
        months.push({
            key,
            label: `${monthName} ${year}`,
            count: monthCounts[key] || 0
        });
    }
    
    // Create canvas
    const canvasId = 'trendCanvas_' + Date.now();
    container.innerHTML = `
        <div style="position: relative; width: 100%; height: 350px; background: white; border-radius: 8px; padding: 20px;">
            <canvas id="${canvasId}" width="100%" height="350"></canvas>
        </div>
    `;
    
    // Wait for canvas to be in DOM
    setTimeout(() => {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width - 40;
        canvas.height = 310;
        
        drawLineChart(ctx, months, canvas.width, canvas.height);
    }, 10);
}

function drawLineChart(ctx, data, width, height) {
    const padding = { top: 40, right: 40, bottom: 50, left: 60 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    
    const maxValue = Math.max(...data.map(d => d.count), 5);
    const minValue = 0;
    const valueRange = maxValue - minValue;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    // Draw grid lines
    ctx.strokeStyle = '#E0E0E0';
    ctx.lineWidth = 1;
    const gridLines = 5;
    for (let i = 0; i <= gridLines; i++) {
        const y = padding.top + (chartHeight / gridLines) * i;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(padding.left + chartWidth, y);
        ctx.stroke();
        
        // Y-axis labels
        const value = Math.round(maxValue - (valueRange / gridLines) * i);
        ctx.fillStyle = '#666';
        ctx.font = '11px Barlow, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(value.toString(), padding.left - 10, y + 4);
    }
    
    // Calculate points
    const points = data.map((item, index) => {
        const x = padding.left + (chartWidth / (data.length - 1)) * index;
        const normalizedValue = (item.count - minValue) / (valueRange || 1);
        const y = padding.top + chartHeight - (normalizedValue * chartHeight);
        return { x, y, count: item.count, label: item.label };
    });
    
    // Draw gradient fill under line
    const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartHeight);
    gradient.addColorStop(0, 'rgba(0, 208, 132, 0.3)');
    gradient.addColorStop(1, 'rgba(0, 208, 132, 0.0)');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(points[0].x, padding.top + chartHeight);
    points.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length - 1].x, padding.top + chartHeight);
    ctx.closePath();
    ctx.fill();
    
    // Draw trend line (dashed)
    if (points.length > 1) {
        const firstPoint = points[0];
        const lastPoint = points[points.length - 1];
        
        ctx.strokeStyle = 'rgba(0, 168, 107, 0.4)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(firstPoint.x, firstPoint.y);
        ctx.lineTo(lastPoint.x, lastPoint.y);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    
    // Draw main line
    ctx.strokeStyle = '#00D084';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    points.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.stroke();
    
    // Draw points and labels
    points.forEach((p, i) => {
        // Point circle
        ctx.fillStyle = '#00D084';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
        
        // White inner circle
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // X-axis label with rotation
        ctx.fillStyle = '#666';
        ctx.font = '10px Barlow, sans-serif';
        ctx.textAlign = 'center';
        ctx.save();
        ctx.translate(p.x, padding.top + chartHeight + 15);
        ctx.rotate(-0.5);
        ctx.fillText(p.label, 0, 0);
        ctx.restore();
        
        // Value on data point
        if (p.count > 0) {
            ctx.fillStyle = '#00D084';
            ctx.font = 'bold 12px Barlow, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(p.count.toString(), p.x, p.y - 12);
        }
    });
    
    // Y-axis label
    ctx.save();
    ctx.translate(15, padding.top + chartHeight / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#666';
    ctx.font = '12px Barlow, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Number of Appointments', 0, 0);
    ctx.restore();
    
    // Title
    ctx.fillStyle = '#000';
    ctx.font = 'bold 14px Barlow, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Appointments Trend Over Time', padding.left, 20);
}

// Display service breakdown with donut chart
function displayServiceBreakdownChart() {
    const container = document.getElementById('serviceBreakdown');
    
    if (appointments.length === 0) {
        container.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: 40px;">No service data available.</p>';
        return;
    }
    
    // Count services
    const serviceCounts = {};
    appointments.forEach(a => {
        const service = formatService(a.service);
        serviceCounts[service] = (serviceCounts[service] || 0) + 1;
    });
    
    const total = appointments.length;
    const services = Object.entries(serviceCounts).sort((a, b) => b[1] - a[1]);
    
    const colors = [
        '#00D084',
        '#00A86B',
        '#4DFFB8',
        '#17a2b8',
        '#ffc107',
        '#28a745',
        '#6c757d'
    ];
    
    const canvasId = 'serviceCanvas_' + Date.now();
    container.innerHTML = `
        <div style="position: relative; width: 100%; height: 300px;">
            <canvas id="${canvasId}" width="100%" height="300"></canvas>
        </div>
    `;
    
    setTimeout(() => {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = 300;
        
        drawDonutChart(ctx, services, total, colors, canvas.width, canvas.height);
    }, 10);
}

function drawDonutChart(ctx, data, total, colors, width, height) {
    const centerX = width / 3;
    const centerY = height / 2;
    const radius = Math.min(centerX, centerY) - 20;
    const innerRadius = radius * 0.6;
    
    let currentAngle = -Math.PI / 2;
    
    // Draw slices
    data.forEach(([label, count], index) => {
        const sliceAngle = (count / total) * Math.PI * 2;
        const color = colors[index % colors.length];
        
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
        ctx.arc(centerX, centerY, innerRadius, currentAngle + sliceAngle, currentAngle, true);
        ctx.closePath();
        ctx.fill();
        
        currentAngle += sliceAngle;
    });
    
    // Draw center circle
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(centerX, centerY, innerRadius, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw total in center
    ctx.fillStyle = '#000';
    ctx.font = 'bold 24px Barlow, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(total.toString(), centerX, centerY - 5);
    ctx.font = '12px Barlow, sans-serif';
    ctx.fillStyle = '#666';
    ctx.fillText('Total', centerX, centerY + 15);
    
    // Draw legend
    const legendX = width * 0.55;
    let legendY = 40;
    
    data.forEach(([label, count], index) => {
        const color = colors[index % colors.length];
        const percentage = ((count / total) * 100).toFixed(1);
        
        // Color box
        ctx.fillStyle = color;
        ctx.fillRect(legendX, legendY - 10, 12, 12);
        
        // Label
        ctx.fillStyle = '#000';
        ctx.font = '13px Barlow, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, legendX + 20, legendY);
        
        // Count and percentage
        ctx.fillStyle = '#666';
        ctx.font = '12px Barlow, sans-serif';
        ctx.fillText(`${count} (${percentage}%)`, legendX + 20, legendY + 15);
        
        legendY += 40;
    });
}

// Display status breakdown with horizontal bar chart
function displayStatusBreakdownChart() {
    const container = document.getElementById('statusBreakdown');
    
    if (appointments.length === 0) {
        container.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: 40px;">No status data available.</p>';
        return;
    }
    
    const statusCounts = {
        pending: 0,
        confirmed: 0,
        completed: 0,
        cancelled: 0
    };
    
    appointments.forEach(a => {
        if (statusCounts.hasOwnProperty(a.status)) {
            statusCounts[a.status]++;
        }
    });
    
    const total = appointments.length;
    const statuses = Object.entries(statusCounts);
    
    const colors = {
        pending: '#ffc107',
        confirmed: '#17a2b8',
        completed: '#28a745',
        cancelled: '#dc3545'
    };
    
    const labels = {
        pending: 'Pending',
        confirmed: 'Confirmed',
        completed: 'Completed',
        cancelled: 'Cancelled'
    };
    
    const canvasId = 'statusCanvas_' + Date.now();
    container.innerHTML = `
        <div style="position: relative; width: 100%; height: 280px;">
            <canvas id="${canvasId}" width="100%" height="280"></canvas>
        </div>
    `;
    
    setTimeout(() => {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = 280;
        
        drawHorizontalBarChart(ctx, statuses, total, colors, labels, canvas.width, canvas.height);
    }, 10);
}

function drawHorizontalBarChart(ctx, data, total, colors, labels, width, height) {
    const padding = { top: 30, right: 40, bottom: 20, left: 120 };
    const chartWidth = width - padding.left - padding.right;
    const barHeight = 40;
    const barSpacing = 20;
    
    data.forEach(([status, count], index) => {
        const y = padding.top + index * (barHeight + barSpacing);
        const percentage = (count / total) * 100;
        const barWidth = (chartWidth * percentage) / 100;
        const color = colors[status];
        
        // Draw bar background
        ctx.fillStyle = '#F0F0F0';
        ctx.fillRect(padding.left, y, chartWidth, barHeight);
        
        // Draw bar
        ctx.fillStyle = color;
        ctx.fillRect(padding.left, y, barWidth, barHeight);
        
        // Draw label
        ctx.fillStyle = '#000';
        ctx.font = 'bold 14px Barlow, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(labels[status], padding.left - 10, y + barHeight / 2 + 5);
        
        // Draw count and percentage
        ctx.fillStyle = barWidth > 100 ? 'white' : '#000';
        ctx.font = 'bold 13px Barlow, sans-serif';
        ctx.textAlign = barWidth > 100 ? 'right' : 'left';
        const textX = barWidth > 100 ? padding.left + barWidth - 10 : padding.left + barWidth + 10;
        ctx.fillText(`${count} (${percentage.toFixed(1)}%)`, textX, y + barHeight / 2 + 5);
    });
}

// Format service name
function formatService(service) {
    const services = {
        'architectural-design': 'Architectural Design',
        'building-interiors': 'Building Architectural Interiors',
        'interior-construction': 'Architectural Interior Construction',
        'structural-inspection': 'Structural Inspection',
        'electrical-engineering': 'Electrical Engineering Services',
        'cad-operations': 'CAD & Operations',
        'consultation': 'General Consultation'
    };
    return services[service] || service;
}

// Real-time updates
db.collection('appointments').onSnapshot(() => {
    loadData();
    
    // Refresh analytics if on analytics view
    if (currentView === 'analytics') {
        displayAnalytics();
    }
});

console.log('✅ Admin Dashboard Loaded Successfully');
console.log('📊 Advanced Analytics Charts Enabled');