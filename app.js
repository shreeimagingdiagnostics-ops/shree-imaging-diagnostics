// Database configuration
const DB_NAME = 'PathLabFeedbackDB';
const DB_VERSION = 1;
const STORE_NAME = 'feedback';

class FeedbackApp {
    constructor() {
        this.db = null;
        this.currentRatings = {};
        this.currentFeedback = [];
        this.charts = {};
        
        this.init();
    }

    async init() {
        await this.initDatabase();
        this.initEventListeners();
        this.initNavigation();
        this.initStarRatings();
        await this.loadSampleData();
        this.showPage('home');
    }

    // Database Operations
    async initDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    const store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                    store.createIndex('serviceType', 'serviceType', { unique: false });
                    store.createIndex('status', 'status', { unique: false });
                }
            };
        });
    }

    async saveFeedback(feedback) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            
            feedback.timestamp = new Date().toISOString();
            feedback.status = 'new';
            
            const request = store.add(feedback);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAllFeedback() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();
            
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async updateFeedbackStatus(id, status) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            
            const getRequest = store.get(id);
            getRequest.onsuccess = () => {
                const feedback = getRequest.result;
                feedback.status = status;
                
                const updateRequest = store.put(feedback);
                updateRequest.onsuccess = () => resolve();
                updateRequest.onerror = () => reject(updateRequest.error);
            };
            getRequest.onerror = () => reject(getRequest.error);
        });
    }

    // Load sample data
    async loadSampleData() {
        const existingData = await this.getAllFeedback();
        if (existingData.length === 0) {
            const sampleData = {
                patientName: "John Smith",
                email: "john.smith@email.com",
                phone: "555-0123",
                labId: "PL2025001",
                serviceType: "Blood Tests (CBC, Biochemistry, Lipid Profile)",
                visitDate: "2025-08-30",
                ratings: {
                    overallSatisfaction: 4,
                    staffFriendliness: 5,
                    waitingTime: 3,
                    facilityCleanliness: 4,
                    reportAccuracy: 5,
                    appointmentBooking: 4,
                    communication: 4,
                    valueForMoney: 4
                },
                comments: "Great service overall. Staff was very professional and results were accurate. However, waiting time could be improved.",
                suggestions: "Consider implementing an online queue system to reduce waiting time.",
                wouldRecommend: "Yes",
                anonymous: false
            };
            
            await this.saveFeedback(sampleData);
        }
    }

    // Navigation
    initNavigation() {
        const navButtons = document.querySelectorAll('.nav-btn, [data-page]');
        navButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const page = e.target.getAttribute('data-page');
                if (page) {
                    this.showPage(page);
                }
            });
        });
    }

    showPage(pageName) {
        // Hide all pages
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        
        // Remove active class from nav buttons
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // Show selected page
        const targetPage = document.getElementById(`${pageName === 'home' ? 'homepage' : pageName + '-page'}`);
        if (targetPage) {
            targetPage.classList.add('active');
        }
        
        // Add active class to nav button
        const activeNavBtn = document.querySelector(`[data-page="${pageName}"]`);
        if (activeNavBtn && activeNavBtn.classList.contains('nav-btn')) {
            activeNavBtn.classList.add('active');
        }
        
        // Load page-specific data
        if (pageName === 'dashboard') {
            this.loadDashboard();
        }
    }

    // Star Rating System
    initStarRatings() {
        const starRatings = document.querySelectorAll('.star-rating');
        starRatings.forEach(rating => {
            const stars = rating.querySelectorAll('.star');
            const ratingName = rating.getAttribute('data-rating');
            
            stars.forEach((star, index) => {
                star.addEventListener('mouseover', () => {
                    this.highlightStars(stars, index + 1);
                });
                
                star.addEventListener('click', () => {
                    const value = parseInt(star.getAttribute('data-value'));
                    this.currentRatings[ratingName] = value;
                    this.setStarRating(stars, value);
                });
            });
            
            rating.addEventListener('mouseleave', () => {
                const currentValue = this.currentRatings[ratingName] || 0;
                this.setStarRating(stars, currentValue);
            });
        });
    }

    highlightStars(stars, count) {
        stars.forEach((star, index) => {
            if (index < count) {
                star.classList.add('active');
            } else {
                star.classList.remove('active');
            }
        });
    }

    setStarRating(stars, value) {
        stars.forEach((star, index) => {
            if (index < value) {
                star.classList.add('active');
            } else {
                star.classList.remove('active');
            }
        });
    }

    // Event Listeners
    initEventListeners() {
        // Feedback form submission
        const feedbackForm = document.getElementById('feedback-form');
        if (feedbackForm) {
            feedbackForm.addEventListener('submit', (e) => this.handleFeedbackSubmit(e));
        }

        // Search functionality
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));
        }

        // Filter functionality
        const filters = ['service-filter', 'rating-filter', 'date-filter'];
        filters.forEach(filterId => {
            const filterElement = document.getElementById(filterId);
            if (filterElement) {
                filterElement.addEventListener('change', () => this.applyFilters());
            }
        });

        // Export functionality
        const exportBtn = document.getElementById('export-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportData());
        }

        // Modal functionality
        const modal = document.getElementById('feedback-modal');
        const modalCloses = document.querySelectorAll('.modal-close');
        modalCloses.forEach(close => {
            close.addEventListener('click', () => this.closeModal());
        });

        // Mark as reviewed
        const markReviewedBtn = document.getElementById('mark-reviewed');
        if (markReviewedBtn) {
            markReviewedBtn.addEventListener('click', () => this.markAsReviewed());
        }

        // Close modal on backdrop click
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeModal();
                }
            });
        }
    }

    // Form Handling
    async handleFeedbackSubmit(e) {
        e.preventDefault();
        
        try {
            const formData = new FormData(e.target);
            const feedback = {
                patientName: formData.get('patientName'),
                email: formData.get('email'),
                phone: formData.get('phone'),
                labId: formData.get('labId'),
                serviceType: formData.get('serviceType'),
                visitDate: formData.get('visitDate'),
                ratings: { ...this.currentRatings },
                comments: formData.get('comments'),
                suggestions: formData.get('suggestions'),
                wouldRecommend: formData.get('wouldRecommend'),
                anonymous: formData.has('anonymous')
            };

            // Validation
            if (!feedback.patientName || !feedback.email || !feedback.serviceType || !feedback.visitDate) {
                this.showError('Please fill in all required fields.');
                return;
            }

            if (Object.keys(feedback.ratings).length === 0) {
                this.showError('Please provide at least one rating.');
                return;
            }

            if (!formData.has('consent')) {
                this.showError('Please provide consent for data usage.');
                return;
            }

            await this.saveFeedback(feedback);
            this.showSuccess('Your feedback has been submitted successfully!');
            e.target.reset();
            this.currentRatings = {};
            this.resetStarRatings();
            
        } catch (error) {
            console.error('Error submitting feedback:', error);
            this.showError('Failed to submit feedback. Please try again.');
        }
    }

    resetStarRatings() {
        const starRatings = document.querySelectorAll('.star-rating');
        starRatings.forEach(rating => {
            const stars = rating.querySelectorAll('.star');
            stars.forEach(star => star.classList.remove('active'));
        });
    }

    // Dashboard
    async loadDashboard() {
        try {
            this.currentFeedback = await this.getAllFeedback();
            this.updateStatistics();
            this.populateFilters();
            this.renderFeedbackTable();
            this.renderCharts();
        } catch (error) {
            console.error('Error loading dashboard:', error);
            this.showError('Failed to load dashboard data.');
        }
    }

    updateStatistics() {
        const total = this.currentFeedback.length;
        const avgRating = this.calculateAverageRating();
        const thisMonth = this.getThisMonthCount();
        const pending = this.currentFeedback.filter(f => f.status === 'new').length;

        document.getElementById('total-feedback').textContent = total;
        document.getElementById('avg-rating').textContent = avgRating.toFixed(1);
        document.getElementById('recent-feedback').textContent = thisMonth;
        document.getElementById('pending-review').textContent = pending;
    }

    calculateAverageRating() {
        if (this.currentFeedback.length === 0) return 0;
        
        let totalRating = 0;
        let ratingCount = 0;
        
        this.currentFeedback.forEach(feedback => {
            if (feedback.ratings && feedback.ratings.overallSatisfaction) {
                totalRating += feedback.ratings.overallSatisfaction;
                ratingCount++;
            }
        });
        
        return ratingCount > 0 ? totalRating / ratingCount : 0;
    }

    getThisMonthCount() {
        const thisMonth = new Date().getMonth();
        const thisYear = new Date().getFullYear();
        
        return this.currentFeedback.filter(feedback => {
            const feedbackDate = new Date(feedback.timestamp);
            return feedbackDate.getMonth() === thisMonth && feedbackDate.getFullYear() === thisYear;
        }).length;
    }

    populateFilters() {
        const serviceFilter = document.getElementById('service-filter');
        const services = [...new Set(this.currentFeedback.map(f => f.serviceType))];
        
        // Clear existing options except the first one
        serviceFilter.innerHTML = '<option value="">All Services</option>';
        services.forEach(service => {
            const option = document.createElement('option');
            option.value = service;
            option.textContent = service;
            serviceFilter.appendChild(option);
        });
    }

    renderFeedbackTable(feedbackData = null) {
        const tbody = document.getElementById('feedback-tbody');
        const data = feedbackData || this.currentFeedback;
        
        tbody.innerHTML = '';
        
        data.forEach((feedback, index) => {
            const row = document.createElement('tr');
            const date = new Date(feedback.timestamp).toLocaleDateString();
            const overallRating = feedback.ratings?.overallSatisfaction || 0;
            
            row.innerHTML = `
                <td>${date}</td>
                <td>${feedback.anonymous ? 'Anonymous' : feedback.patientName}</td>
                <td>${feedback.serviceType}</td>
                <td>
                    <div class="rating-stars">
                        ${this.generateStarHTML(overallRating)}
                    </div>
                </td>
                <td>
                    <span class="status-badge status-badge--${feedback.status}">
                        ${feedback.status.charAt(0).toUpperCase() + feedback.status.slice(1)}
                    </span>
                </td>
                <td>
                    <button class="view-btn" onclick="app.viewFeedbackDetails(${feedback.id || index})">
                        View
                    </button>
                </td>
            `;
            
            tbody.appendChild(row);
        });
    }

    generateStarHTML(rating) {
        let html = '';
        for (let i = 1; i <= 5; i++) {
            html += `<span class="star ${i <= rating ? '' : 'empty'}">★</span>`;
        }
        return html;
    }

    renderCharts() {
        this.renderRatingChart();
        this.renderServiceChart();
    }

    renderRatingChart() {
        const ctx = document.getElementById('rating-chart').getContext('2d');
        
        // Count ratings distribution
        const ratingCounts = [0, 0, 0, 0, 0]; // For ratings 1-5
        this.currentFeedback.forEach(feedback => {
            if (feedback.ratings?.overallSatisfaction) {
                const rating = feedback.ratings.overallSatisfaction;
                if (rating >= 1 && rating <= 5) {
                    ratingCounts[rating - 1]++;
                }
            }
        });

        if (this.charts.ratingChart) {
            this.charts.ratingChart.destroy();
        }

        this.charts.ratingChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['1 Star', '2 Stars', '3 Stars', '4 Stars', '5 Stars'],
                datasets: [{
                    label: 'Number of Ratings',
                    data: ratingCounts,
                    backgroundColor: ['#B4413C', '#FFC185', '#D2BA4C', '#5D878F', '#1FB8CD'],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }

    renderServiceChart() {
        const ctx = document.getElementById('service-chart').getContext('2d');
        
        // Count services
        const serviceCounts = {};
        this.currentFeedback.forEach(feedback => {
            const service = feedback.serviceType;
            serviceCounts[service] = (serviceCounts[service] || 0) + 1;
        });

        const labels = Object.keys(serviceCounts);
        const data = Object.values(serviceCounts);
        const colors = ['#1FB8CD', '#FFC185', '#B4413C', '#ECEBD5', '#5D878F', '#DB4545', '#D2BA4C', '#964325', '#944454', '#13343B'];

        if (this.charts.serviceChart) {
            this.charts.serviceChart.destroy();
        }

        this.charts.serviceChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors.slice(0, labels.length),
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    // Search and Filter
    handleSearch(query) {
        if (!query.trim()) {
            this.renderFeedbackTable();
            return;
        }

        const filtered = this.currentFeedback.filter(feedback => {
            const searchText = query.toLowerCase();
            return (
                feedback.patientName?.toLowerCase().includes(searchText) ||
                feedback.serviceType?.toLowerCase().includes(searchText) ||
                feedback.comments?.toLowerCase().includes(searchText) ||
                feedback.suggestions?.toLowerCase().includes(searchText)
            );
        });

        this.renderFeedbackTable(filtered);
    }

    applyFilters() {
        const serviceFilter = document.getElementById('service-filter').value;
        const ratingFilter = document.getElementById('rating-filter').value;
        const dateFilter = document.getElementById('date-filter').value;

        let filtered = [...this.currentFeedback];

        if (serviceFilter) {
            filtered = filtered.filter(f => f.serviceType === serviceFilter);
        }

        if (ratingFilter) {
            const rating = parseInt(ratingFilter);
            filtered = filtered.filter(f => f.ratings?.overallSatisfaction === rating);
        }

        if (dateFilter) {
            const filterDate = new Date(dateFilter).toDateString();
            filtered = filtered.filter(f => {
                const feedbackDate = new Date(f.timestamp).toDateString();
                return feedbackDate === filterDate;
            });
        }

        this.renderFeedbackTable(filtered);
    }

    // Modal functionality
    viewFeedbackDetails(id) {
        const feedback = this.currentFeedback.find(f => (f.id || this.currentFeedback.indexOf(f)) == id);
        if (!feedback) return;

        const modalBody = document.getElementById('modal-body');
        const date = new Date(feedback.timestamp).toLocaleString();

        modalBody.innerHTML = `
            <div class="modal-detail-row">
                <div class="modal-detail-label">Date Submitted:</div>
                <div class="modal-detail-value">${date}</div>
            </div>
            <div class="modal-detail-row">
                <div class="modal-detail-label">Patient Name:</div>
                <div class="modal-detail-value">${feedback.anonymous ? 'Anonymous' : feedback.patientName}</div>
            </div>
            <div class="modal-detail-row">
                <div class="modal-detail-label">Email:</div>
                <div class="modal-detail-value">${feedback.anonymous ? 'Hidden' : feedback.email}</div>
            </div>
            <div class="modal-detail-row">
                <div class="modal-detail-label">Phone:</div>
                <div class="modal-detail-value">${feedback.phone || 'Not provided'}</div>
            </div>
            <div class="modal-detail-row">
                <div class="modal-detail-label">Lab ID:</div>
                <div class="modal-detail-value">${feedback.labId || 'Not provided'}</div>
            </div>
            <div class="modal-detail-row">
                <div class="modal-detail-label">Service Type:</div>
                <div class="modal-detail-value">${feedback.serviceType}</div>
            </div>
            <div class="modal-detail-row">
                <div class="modal-detail-label">Visit Date:</div>
                <div class="modal-detail-value">${feedback.visitDate}</div>
            </div>
            <div class="modal-detail-row">
                <div class="modal-detail-label">Would Recommend:</div>
                <div class="modal-detail-value">${feedback.wouldRecommend || 'Not specified'}</div>
            </div>
            
            <h4 style="margin: 20px 0 10px 0; color: var(--color-text);">Ratings</h4>
            <div class="modal-ratings">
                ${this.generateRatingsHTML(feedback.ratings)}
            </div>
            
            ${feedback.comments ? `
                <h4 style="margin: 20px 0 10px 0; color: var(--color-text);">Comments</h4>
                <p style="color: var(--color-text-secondary); line-height: 1.5;">${feedback.comments}</p>
            ` : ''}
            
            ${feedback.suggestions ? `
                <h4 style="margin: 20px 0 10px 0; color: var(--color-text);">Suggestions</h4>
                <p style="color: var(--color-text-secondary); line-height: 1.5;">${feedback.suggestions}</p>
            ` : ''}
        `;

        // Store current feedback ID for marking as reviewed
        document.getElementById('mark-reviewed').setAttribute('data-feedback-id', feedback.id || id);
        
        this.openModal();
    }

    generateRatingsHTML(ratings) {
        if (!ratings) return '<p>No ratings provided</p>';
        
        const ratingLabels = {
            overallSatisfaction: 'Overall Satisfaction',
            staffFriendliness: 'Staff Friendliness',
            waitingTime: 'Waiting Time',
            facilityCleanliness: 'Facility Cleanliness',
            reportAccuracy: 'Report Accuracy',
            appointmentBooking: 'Appointment Booking',
            communication: 'Communication',
            valueForMoney: 'Value for Money'
        };

        let html = '';
        Object.entries(ratings).forEach(([key, value]) => {
            const label = ratingLabels[key] || key;
            html += `
                <div class="modal-rating-item">
                    <div class="modal-rating-label">${label}</div>
                    <div class="modal-rating-stars">
                        ${this.generateStarHTML(value)}
                    </div>
                </div>
            `;
        });

        return html;
    }

    openModal() {
        document.getElementById('feedback-modal').classList.remove('hidden');
    }

    closeModal() {
        document.getElementById('feedback-modal').classList.add('hidden');
    }

    async markAsReviewed() {
        const feedbackId = document.getElementById('mark-reviewed').getAttribute('data-feedback-id');
        try {
            await this.updateFeedbackStatus(parseInt(feedbackId), 'reviewed');
            this.closeModal();
            this.loadDashboard(); // Refresh dashboard
            this.showSuccess('Feedback marked as reviewed.');
        } catch (error) {
            console.error('Error updating feedback status:', error);
            this.showError('Failed to update feedback status.');
        }
    }

    // Export functionality
    exportData() {
        const csvContent = this.generateCSV();
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pathlab-feedback-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    }

    generateCSV() {
        const headers = [
            'Date', 'Patient Name', 'Email', 'Phone', 'Lab ID', 'Service Type', 'Visit Date',
            'Overall Rating', 'Staff Rating', 'Waiting Time Rating', 'Cleanliness Rating',
            'Report Accuracy Rating', 'Booking Rating', 'Communication Rating', 'Value Rating',
            'Comments', 'Suggestions', 'Would Recommend', 'Status'
        ];

        let csv = headers.join(',') + '\n';

        this.currentFeedback.forEach(feedback => {
            const row = [
                new Date(feedback.timestamp).toLocaleDateString(),
                feedback.anonymous ? 'Anonymous' : `"${feedback.patientName}"`,
                feedback.anonymous ? 'Hidden' : feedback.email,
                feedback.phone || '',
                feedback.labId || '',
                `"${feedback.serviceType}"`,
                feedback.visitDate,
                feedback.ratings?.overallSatisfaction || '',
                feedback.ratings?.staffFriendliness || '',
                feedback.ratings?.waitingTime || '',
                feedback.ratings?.facilityCleanliness || '',
                feedback.ratings?.reportAccuracy || '',
                feedback.ratings?.appointmentBooking || '',
                feedback.ratings?.communication || '',
                feedback.ratings?.valueForMoney || '',
                `"${(feedback.comments || '').replace(/"/g, '""')}"`,
                `"${(feedback.suggestions || '').replace(/"/g, '""')}"`,
                feedback.wouldRecommend || '',
                feedback.status
            ];
            csv += row.join(',') + '\n';
        });

        return csv;
    }

    // Message handling
    showSuccess(message) {
        this.showMessage(message, 'success');
    }

    showError(message) {
        this.showMessage(message, 'error');
    }

    showMessage(message, type) {
        const messageEl = document.getElementById(`${type}-message`);
        const textEl = type === 'error' ? document.getElementById('error-text') : messageEl.querySelector('.message-content');
        
        if (type === 'error') {
            textEl.textContent = message;
        } else {
            textEl.innerHTML = `<strong>Success!</strong> ${message}`;
        }
        
        messageEl.classList.remove('hidden');
        messageEl.classList.add('show');
        
        setTimeout(() => {
            messageEl.classList.remove('show');
            setTimeout(() => {
                messageEl.classList.add('hidden');
            }, 300);
        }, 4000);
    }
}

// Initialize the app
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new FeedbackApp();
});