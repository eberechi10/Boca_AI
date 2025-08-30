// Camera Capture Screen Logic (simplified)
async function setupCameraCaptureScreen() {
    // Minimal, reliable flow: start camera, attach stream to video, ensure visibility and playback.
    const video = document.getElementById('live-video');
    if (!video) return;

    try {
        // Start camera via integration manager (creates stream)
        if (window.aiIntegrationManager && typeof window.aiIntegrationManager.startCamera === 'function') {
            await window.aiIntegrationManager.startCamera();
        }

        // Ensure video element attributes for autoplay policies
        video.muted = true;
        video.setAttribute('playsinline', '');
        video.style.display = 'block';
        video.style.opacity = '1';

        // Let the integration manager attach the preview if available
        if (window.aiIntegrationManager && typeof window.aiIntegrationManager.setupCameraPreview === 'function') {
            await window.aiIntegrationManager.setupCameraPreview(video);
        }

        // As a safety, if srcObject isn't attached directly, try to read manager.stream
        if (!video.srcObject && window.aiIntegrationManager && window.aiIntegrationManager.imageCaptureManager && window.aiIntegrationManager.imageCaptureManager.stream) {
            try { video.srcObject = window.aiIntegrationManager.imageCaptureManager.stream; } catch (e) {}
        }

        // Ensure playback starts
        try { await video.play(); } catch (e) { /* ignore play() rejection */ }
    } catch (err) {
        console.error('Camera setup failed', err);
        if (window.ImageCaptureManager) (new window.ImageCaptureManager()).showCameraError('Unable to access camera.');
    }
}

function teardownCameraCaptureScreen() {
    if (window.aiIntegrationManager) {
        window.aiIntegrationManager.stopCamera();
    }
    // Safely remove any debug artifacts if they exist
    try { removeCameraDebugPanel(); } catch (e) {}
    try { stopCameraMirror(); } catch (e) {}
    try { removeCameraSnapshot(); } catch (e) {}
}

function handleCaptureButton() {
    const captureBtn = document.getElementById('capture-btn');
    if (!captureBtn) {
        return;
    }
    captureBtn.onclick = async () => {
        // Prevent duplicate captures
        captureBtn.disabled = true;
        try {
            // Show scanning animation/UI
            window.screenManager.showScreen('scanning');

            // Capture image from camera and run AI analysis
            const result = await window.aiIntegrationManager.captureAndAnalyze();
            // result will be handled by onAnalysis onComplete (which navigates to results)
            console.log('AI analysis result (capture):', result);
        } catch (e) {
            console.error('Capture/analysis error:', e);
            showAnalysisError(e.message || 'Failed to capture and analyze image');
        } finally {
            captureBtn.disabled = false;
        }
    };
}

// Open a separate preview window with the live stream
let _previewWindow = null;
function openCameraPreviewWindow() {
    // removed external preview: no-op to avoid unused UI calls
    return null;
}

// Camera debug panel
let _cameraDebugInterval = null;
function createCameraDebugPanel() {
    // debug panel removed in production flow
}

function updateCameraDebugPanel() {
    // no-op
}

function removeCameraDebugPanel() {
    if (_cameraDebugInterval) {
        clearInterval(_cameraDebugInterval);
        _cameraDebugInterval = null;
    }
    const existing = document.getElementById('camera-debug-panel');
    if (existing) existing.remove();
}

// Canvas mirror fallback
let _cameraMirrorCanvas = null;
let _cameraMirrorInterval = null;
function startCameraMirror() {
    // mirror removed — no-op
}

function stopCameraMirror() {
    // stop mirror no-op
}

// One-time snapshot image to confirm a frame is available
let _cameraSnapshotImg = null;
function createCameraSnapshot() {
    // snapshot removed — no-op
}

function removeCameraSnapshot() {
    // remove snapshot no-op
}

// ...existing code... (ScreenManager class defined below)
// Screen Navigation System
class ScreenManager {
    constructor() {
        this.currentScreen = 'welcome';
        this.screens = document.querySelectorAll('.screen');
        this.navButtons = document.querySelectorAll('.nav-btn');
        this.navigationElements = document.querySelectorAll('[data-navigate]');
        
        this.init();
    }
    
    init() {
        // Initialize navigation button listeners
        this.navButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const screenId = e.target.getAttribute('data-screen');
                this.showScreen(screenId);
                this.updateNavigation(e.target);
            });
        });
        
        // Initialize in-screen navigation listeners
        this.navigationElements.forEach(element => {
            element.addEventListener('click', (e) => {
                e.preventDefault();
                // Resolve the element that actually carries the data-navigate attribute
                const navEl = e.target.closest && e.target.closest('[data-navigate]');
                const targetScreen = (navEl && navEl.getAttribute('data-navigate')) || null;
                if (targetScreen) {
                    this.showScreen(targetScreen);
                    this.updateSidebarNavigation(targetScreen);
                }
            });
        });
        
        // Initialize tab switching
        this.initTabSwitching();
        
        // Initialize form interactions
        this.initFormInteractions();
        
        // Initialize animations
        this.initAnimations();
    }
    
    showScreen(screenId) {
    // Re-query screens in case DOM changed (ensures new screens like camera-capture are found)
    const screens = document.querySelectorAll('.screen');
    screens.forEach(screen => screen.classList.remove('active'));

    // Keep previous screen to detect leaving camera screen
    const previous = this.currentScreen;

    // Show target screen
    const targetScreen = document.getElementById(screenId);
    if (!targetScreen) return;
    targetScreen.classList.add('active');
    this.currentScreen = screenId;

    // Scroll to top of screen content
    const screenContent = targetScreen.querySelector('.screen-content');
    if (screenContent) screenContent.scrollTop = 0;

    // If we left the camera screen, tear it down so camera stops
    if (previous === 'camera-capture' && screenId !== 'camera-capture') {
        try { teardownCameraCaptureScreen(); } catch (e) {}
    }

    // Handle special screen logic
    this.handleSpecialScreenLogic(screenId);
    // If we just navigated to results, highlight the previously opened card
    if (screenId === 'results') {
        setTimeout(() => {
            try {
                const activeCard = window.activeConditionCard || document.querySelector(`.condition-card[data-condition-key="${localStorage.getItem('lastOpenedCondition')}"]`);
                if (activeCard) {
                    activeCard.classList.add('highlighted-card');
                    activeCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    setTimeout(() => activeCard.classList.remove('highlighted-card'), 2500);
                }
            } catch (e) {}
        }, 100);
    }
    }
    
    updateNavigation(activeButton) {
        this.navButtons.forEach(btn => btn.classList.remove('active'));
        activeButton.classList.add('active');
    }
    
    updateSidebarNavigation(screenId) {
        const correspondingNavBtn = document.querySelector(`[data-screen="${screenId}"]`);
        if (correspondingNavBtn) {
            this.updateNavigation(correspondingNavBtn);
        }
    }
    
    handleSpecialScreenLogic(screenId) {
        switch (screenId) {
            case 'camera-capture':
                // Start camera preview and wire capture button
                console.log('[DEBUG] Entered camera-capture screen');
                setTimeout(() => {
                    setupCameraCaptureScreen();
                    handleCaptureButton();
                }, 50);
                break;
            case 'condition-detail':
                // Populate condition detail if an active insight exists
                setTimeout(() => {
                    populateConditionDetail();
                }, 50);
                break;
            case 'scanning':
                this.startScanningAnimation();
                break;
            case 'results':
                this.animateResults();
                break;
            case 'home':
                this.updateBottomNavigation('home');
                break;
            case 'dashboard':
                // Populate dashboard and render charts when dashboard screen becomes active
                setTimeout(() => {
                    populateDashboard();
                    try { renderHealthChart(); } catch (e) { console.warn('renderHealthChart failed', e); }
                }, 80);
                break;
            case 'health-advice':
                setTimeout(() => {
                    initializeHealthAdviceScreen();
                }, 60);
                break;
            default:
                break;
        }
    }
    
    startScanningAnimation() {
        const progressText = document.querySelector('.progress-text');
        const statusText = document.querySelector('.status-text');
        const steps = document.querySelectorAll('.step');
        
        if (!progressText || !statusText) return;
        
        let progress = 0;
        const interval = setInterval(() => {
            progress += Math.random() * 15;
            if (progress > 100) progress = 100;
            
            progressText.textContent = Math.round(progress) + '%';
            
            // Update status text based on progress
            if (progress < 30) {
                statusText.textContent = 'Uploading image...';
            } else if (progress < 60) {
                statusText.textContent = 'Analyzing features...';
            } else if (progress < 90) {
                statusText.textContent = 'Processing AI results...';
            } else {
                statusText.textContent = 'Finalizing analysis...';
            }
            
            // Update step indicators
            if (progress > 25 && steps[2]) {
                steps[2].classList.add('completed');
                steps[2].classList.remove('active');
                if (steps[3]) {
                    steps[3].classList.add('active');
                }
            }
            
            if (progress >= 100) {
                clearInterval(interval);
                setTimeout(() => {
                    this.showScreen('results');
                    this.updateSidebarNavigation('results');
                }, 500);
            }
        }, 200);
    }
    
    animateResults() {
        const conditionCards = document.querySelectorAll('.condition-card');
        conditionCards.forEach((card, index) => {
            card.style.opacity = '0';
            card.style.transform = 'translateY(20px)';
            
            setTimeout(() => {
                card.style.transition = 'all 0.3s ease';
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, index * 150);
        });

        // Wire expand buttons to populate health advice context when clicked
        setTimeout(() => {
            const expandBtns = document.querySelectorAll('.condition-card .expand-btn');
            expandBtns.forEach(btn => {
                if (btn._adviceWired) return;
                btn._adviceWired = true;
                btn.addEventListener('click', (e) => {
                    try {
                        const card = e.target.closest('.condition-card') || btn.closest('.condition-card');
                        if (!card) return;
                        const title = card.querySelector('.condition-info h4');
                        const conf = card.querySelector('.confidence');
                        const summary = card.querySelector('.condition-summary p');
                        const detail = {
                            condition: (title && title.textContent) || 'Condition',
                            confidence: conf ? conf.textContent.replace(/[^0-9]/g, '') : undefined,
                            summary: summary ? summary.textContent : ''
                        };
                        window.activeConditionDetail = detail;
                        localStorage.setItem('lastOpenedCondition', detail.condition);
                        // If user clicks the expand arrow we prefer to navigate to condition-detail
                        if (btn.getAttribute('data-navigate') === 'condition-detail' || btn.closest('[data-navigate]')) {
                            window.screenManager.showScreen('condition-detail');
                        }
                        // Also open health advice with context for quick chat
                        window.screenManager.showScreen('health-advice');
                    } catch (err) { console.warn('expand btn click failed', err); }
                });
            });
        }, 100);
    }
    
    updateBottomNavigation(activeTab) {
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => item.classList.remove('active'));
        
        const activeNavItem = document.querySelector(`.nav-item[data-navigate="${activeTab}"]`) ||
                             document.querySelector('.nav-item'); // Default to first item
        if (activeNavItem) {
            activeNavItem.classList.add('active');
        }
    }
    
    initTabSwitching() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tabGroup = e.target.closest('.auth-tabs, .results-tabs');
                if (tabGroup) {
                    const tabs = tabGroup.querySelectorAll('.tab-btn');
                    tabs.forEach(tab => tab.classList.remove('active'));
                    e.target.classList.add('active');
                }
            });
        });
    }
    
    initFormInteractions() {
        // Handle form validation
        const forms = document.querySelectorAll('form, .auth-form, .profile-form');
        forms.forEach(form => {
            const inputs = form.querySelectorAll('input, select');
            inputs.forEach(input => {
                input.addEventListener('blur', this.validateField);
                input.addEventListener('input', this.clearFieldError);
            });
        });
        
        // Handle checkbox interactions
        const checkboxes = document.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const label = e.target.nextElementSibling;
                if (label && label.classList.contains('checkmark')) {
                    label.style.transform = e.target.checked ? 'scale(1.1)' : 'scale(1)';
                    setTimeout(() => {
                        label.style.transform = 'scale(1)';
                    }, 150);
                }
            });
        });
        
        // Handle toggle switches
        const toggles = document.querySelectorAll('.toggle-switch input');
        toggles.forEach(toggle => {
            toggle.addEventListener('change', (e) => {
                const label = e.target.nextElementSibling;
                if (label) {
                    label.style.transition = 'all 0.3s ease';
                }
            });
        });
    }
    
    showScreen(screenId) {
    // Re-query screens in case DOM changed (ensures new screens like camera-capture are found)
    const screens = document.querySelectorAll('.screen');
    screens.forEach(screen => screen.classList.remove('active'));

    // Keep previous screen to detect leaving camera screen
    const previous = this.currentScreen;

    // Show target screen
    const targetScreen = document.getElementById(screenId);
    if (!targetScreen) return;
    targetScreen.classList.add('active');
    this.currentScreen = screenId;

    // Scroll to top of screen content
    const screenContent = targetScreen.querySelector('.screen-content');
    if (screenContent) screenContent.scrollTop = 0;

    // If we left the camera screen, tear it down so camera stops
    if (previous === 'camera-capture' && screenId !== 'camera-capture') {
        try { teardownCameraCaptureScreen(); } catch (e) {}
    }

    // Handle special screen logic
    this.handleSpecialScreenLogic(screenId);
    // If we just navigated to results, highlight the previously opened card
    if (screenId === 'results') {
        setTimeout(() => {
            try {
                const activeCard = window.activeConditionCard || document.querySelector(`.condition-card[data-condition-key="${localStorage.getItem('lastOpenedCondition')}"]`);
                if (activeCard) {
                    activeCard.classList.add('highlighted-card');
                    activeCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    setTimeout(() => activeCard.classList.remove('highlighted-card'), 2500);
                }
            } catch (e) {}
        }, 100);
    }
    }
    
    updateNavigation(activeButton) {
        this.navButtons.forEach(btn => btn.classList.remove('active'));
        activeButton.classList.add('active');
    }
    
    updateSidebarNavigation(screenId) {
        const correspondingNavBtn = document.querySelector(`[data-screen="${screenId}"]`);
        if (correspondingNavBtn) {
            this.updateNavigation(correspondingNavBtn);
        }
    }
    
    handleSpecialScreenLogic(screenId) {
        switch (screenId) {
            case 'camera-capture':
                // Start camera preview and wire capture button
                console.log('[DEBUG] Entered camera-capture screen');
                setTimeout(() => {
                    setupCameraCaptureScreen();
                    handleCaptureButton();
                }, 50);
                break;
            case 'condition-detail':
                // Populate condition detail if an active insight exists
                setTimeout(() => {
                    populateConditionDetail();
                }, 50);
                break;
            case 'scanning':
                this.startScanningAnimation();
                break;
            case 'results':
                this.animateResults();
                break;
            case 'home':
                this.updateBottomNavigation('home');
                break;
            case 'dashboard':
                // Populate dashboard and render charts when dashboard screen becomes active
                setTimeout(() => {
                    populateDashboard();
                    try { renderHealthChart(); } catch (e) { console.warn('renderHealthChart failed', e); }
                }, 80);
                break;
            case 'health-advice':
                setTimeout(() => {
                    initializeHealthAdviceScreen();
                }, 60);
                break;
            default:
                break;
        }
    }
    
    startScanningAnimation() {
        const progressText = document.querySelector('.progress-text');
        const statusText = document.querySelector('.status-text');
        const steps = document.querySelectorAll('.step');
        
        if (!progressText || !statusText) return;
        
        let progress = 0;
        const interval = setInterval(() => {
            progress += Math.random() * 15;
            if (progress > 100) progress = 100;
            
            progressText.textContent = Math.round(progress) + '%';
            
            // Update status text based on progress
            if (progress < 30) {
                statusText.textContent = 'Uploading image...';
            } else if (progress < 60) {
                statusText.textContent = 'Analyzing features...';
            } else if (progress < 90) {
                statusText.textContent = 'Processing AI results...';
            } else {
                statusText.textContent = 'Finalizing analysis...';
            }
            
            // Update step indicators
            if (progress > 25 && steps[2]) {
                steps[2].classList.add('completed');
                steps[2].classList.remove('active');
                if (steps[3]) {
                    steps[3].classList.add('active');
                }
            }
            
            if (progress >= 100) {
                clearInterval(interval);
                setTimeout(() => {
                    this.showScreen('results');
                    this.updateSidebarNavigation('results');
                }, 500);
            }
        }, 200);
    }
    
    animateResults() {
        const conditionCards = document.querySelectorAll('.condition-card');
        conditionCards.forEach((card, index) => {
            card.style.opacity = '0';
            card.style.transform = 'translateY(20px)';
            
            setTimeout(() => {
                card.style.transition = 'all 0.3s ease';
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, index * 150);
        });
    }
    
    updateBottomNavigation(activeTab) {
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => item.classList.remove('active'));
        
        const activeNavItem = document.querySelector(`.nav-item[data-navigate="${activeTab}"]`) ||
                             document.querySelector('.nav-item'); // Default to first item
        if (activeNavItem) {
            activeNavItem.classList.add('active');
        }
    }
    
    initTabSwitching() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tabGroup = e.target.closest('.auth-tabs, .results-tabs');
                if (tabGroup) {
                    const tabs = tabGroup.querySelectorAll('.tab-btn');
                    tabs.forEach(tab => tab.classList.remove('active'));
                    e.target.classList.add('active');
                }
            });
        });
    }
    
    initFormInteractions() {
        // Handle form validation
        const forms = document.querySelectorAll('form, .auth-form, .profile-form');
        forms.forEach(form => {
            const inputs = form.querySelectorAll('input, select');
            inputs.forEach(input => {
                input.addEventListener('blur', this.validateField);
                input.addEventListener('input', this.clearFieldError);
            });
        });
        
        // Handle checkbox interactions
        const checkboxes = document.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const label = e.target.nextElementSibling;
                if (label && label.classList.contains('checkmark')) {
                    label.style.transform = e.target.checked ? 'scale(1.1)' : 'scale(1)';
                    setTimeout(() => {
                        label.style.transform = 'scale(1)';
                    }, 150);
                }
            });
        });
        
        // Handle toggle switches
        const toggles = document.querySelectorAll('.toggle-switch input');
        toggles.forEach(toggle => {
            toggle.addEventListener('change', (e) => {
                const label = e.target.nextElementSibling;
                if (label) {
                    label.style.transition = 'all 0.3s ease';
                }
            });
        });
    }
    
    validateField(e) {
        const field = e.target;
        const value = field.value.trim();
        
        // Remove existing error styling
        field.classList.remove('error');
        
        // Basic validation
        if (field.hasAttribute('required') && !value) {
            field.classList.add('error');
            return false;
        }
        
        if (field.type === 'email' && value && !this.isValidEmail(value)) {
            field.classList.add('error');
            return false;
        }
        
        return true;
    }
    
    clearFieldError(e) {
        e.target.classList.remove('error');
    }
    
    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }
    
    initAnimations() {
        // Add hover effects to interactive elements
        const interactiveElements = document.querySelectorAll(
            '.btn-primary, .btn-secondary, .scan-option, .condition-card, .setting-item'
        );
        
        interactiveElements.forEach(element => {
            element.addEventListener('mouseenter', (e) => {
                if (!e.target.classList.contains('no-hover')) {
                    e.target.style.transform = 'translateY(-2px)';
                }
            });
            
            element.addEventListener('mouseleave', (e) => {
                e.target.style.transform = 'translateY(0)';
            });
        });
        
        // Add click animations
        const clickableElements = document.querySelectorAll('button, .nav-item, .setting-item');
        clickableElements.forEach(element => {
            element.addEventListener('click', (e) => {
                // Create ripple effect
                const ripple = document.createElement('span');
                ripple.classList.add('ripple');
                
                const rect = element.getBoundingClientRect();
                const size = Math.max(rect.width, rect.height);
                const x = e.clientX - rect.left - size / 2;
                const y = e.clientY - rect.top - size / 2;
                
                ripple.style.width = ripple.style.height = size + 'px';
                ripple.style.left = x + 'px';
                ripple.style.top = y + 'px';
                
                element.appendChild(ripple);
                
                setTimeout(() => {
                    ripple.remove();
                }, 600);
            });
        });
    }
}

// Health Data Simulation
class HealthDataManager {
    constructor() {
        this.userData = {
            name: 'Sarah Johnson',
            email: 'sarah.johnson@email.com',
            age: '26-35',
            gender: 'Female',
            healthConcerns: ['pregnancy', 'general'],
            lastScan: {
                date: '2 days ago',
                results: [
                    { condition: 'Blood Sugar', status: 'Normal', confidence: 85 },
                    { condition: 'Anemia Risk', status: 'Low', confidence: 68 }
                ]
            }
        };
        
        this.mockResults = {
            pregnancy: { confidence: 92, weeks: '6-8', dueDate: 'March 15, 2025' },
            anemia: { confidence: 68, severity: 'Mild', recommendation: 'Iron supplementation' },
            bloodSugar: { confidence: 34, level: 'Normal', range: '80-120 mg/dL' },
            mentalHealth: { confidence: 71, status: 'Mild stress', recommendation: 'Relaxation techniques' }
        };
    }
    
    getUserData() {
        return this.userData;
    }
    
    getLastScanResults() {
        return this.userData.lastScan;
    }
    
    getMockResults() {
        return this.mockResults;
    }
    
    updateUserProfile(data) {
        this.userData = { ...this.userData, ...data };
        this.saveToLocalStorage();
    }
    
    addAnalysisResult(analysisResult) {
        if (!this.userData.analysisHistory) {
            this.userData.analysisHistory = [];
        }
        
        this.userData.analysisHistory.unshift(analysisResult);
        
        // Keep only last 10 analyses
        if (this.userData.analysisHistory.length > 10) {
            this.userData.analysisHistory = this.userData.analysisHistory.slice(0, 10);
        }
        
        // Update last scan data
        this.userData.lastScan = {
            date: new Date().toLocaleDateString(),
            results: analysisResult.insights.slice(0, 2).map(insight => ({
                condition: insight.condition,
                status: insight.severity,
                confidence: insight.confidence
            }))
        };
        
        this.saveToLocalStorage();
    }

    // Save a condition to user's saved conditions list
    saveCondition(condition) {
        if (!this.userData.savedConditions) this.userData.savedConditions = [];
        // Avoid duplicates by conditionKey
        const key = condition.conditionKey || condition.condition;
        const exists = this.userData.savedConditions.find(c => (c.conditionKey || c.condition) === key);
        if (!exists) {
            this.userData.savedConditions.unshift({ ...condition, savedAt: new Date().toISOString() });
            // Keep only recent 20
            if (this.userData.savedConditions.length > 20) this.userData.savedConditions = this.userData.savedConditions.slice(0, 20);
            this.saveToLocalStorage();
        }
    }

    getSavedConditions() {
        return this.userData.savedConditions || [];
    }
    
    getAnalysisHistory() {
        return this.userData.analysisHistory || [];
    }
    
    saveToLocalStorage() {
        localStorage.setItem('docaAiUserData', JSON.stringify(this.userData));
    }
    
    loadFromLocalStorage() {
        const saved = localStorage.getItem('docaAiUserData');
        if (saved) {
            this.userData = { ...this.userData, ...JSON.parse(saved) };
        }
    }
}

// Notification System
class NotificationManager {
    constructor() {
        this.notifications = [
            {
                id: 1,
                type: 'reminder',
                title: 'Health Check Reminder',
                message: 'Time for your weekly health scan',
                timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
                read: false
            },
            {
                id: 2,
                type: 'result',
                title: 'Scan Results Ready',
                message: 'Your latest health analysis is complete',
                timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
                read: false
            }
        ];
        
        this.updateNotificationBadge();
    }
    
    getUnreadCount() {
        return this.notifications.filter(n => !n.read).length;
    }
    
    updateNotificationBadge() {
        const badge = document.querySelector('.notification-badge');
        const count = this.getUnreadCount();
        
        if (badge) {
            badge.textContent = count;
            badge.style.display = count > 0 ? 'flex' : 'none';
        }
    }
    
    markAsRead(notificationId) {
        const notification = this.notifications.find(n => n.id === notificationId);
        if (notification) {
            notification.read = true;
            this.updateNotificationBadge();
        }
    }
    
    addNotification(notification) {
        this.notifications.unshift({
            ...notification,
            id: Date.now(),
            timestamp: new Date(),
            read: false
        });
        this.updateNotificationBadge();
    }
}

// Accessibility Manager
class AccessibilityManager {
    constructor() {
        this.init();
    }
    
    init() {
        // Add keyboard navigation support
        this.addKeyboardNavigation();
        
        // Add screen reader support
        this.addAriaLabels();
        
        // Add focus management
        this.manageFocus();
        
        // Add high contrast mode detection
        this.detectHighContrast();
    }
    
    addKeyboardNavigation() {
        document.addEventListener('keydown', (e) => {
            // Tab navigation
            if (e.key === 'Tab') {
                this.handleTabNavigation(e);
            }
            
            // Enter key activation
            if (e.key === 'Enter' || e.key === ' ') {
                const focused = document.activeElement;
                if (focused && focused.hasAttribute('data-navigate')) {
                    e.preventDefault();
                    focused.click();
                }
            }
            
            // Escape key to close modals/go back
            if (e.key === 'Escape') {
                this.handleEscapeKey();
            }
        });
    }
    
    handleTabNavigation(e) {
        const focusableElements = document.querySelectorAll(
            'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'
        );
        
        const visibleFocusable = Array.from(focusableElements).filter(el => {
            return el.offsetParent !== null && !el.disabled;
        });
        
        const currentIndex = visibleFocusable.indexOf(document.activeElement);
        
        if (e.shiftKey) {
            // Shift + Tab (backward)
            if (currentIndex <= 0) {
                e.preventDefault();
                visibleFocusable[visibleFocusable.length - 1].focus();
            }
        } else {
            // Tab (forward)
            if (currentIndex >= visibleFocusable.length - 1) {
                e.preventDefault();
                visibleFocusable[0].focus();
            }
        }
    }
    
    addAriaLabels() {
        // Add aria-labels to buttons without text
        const iconButtons = document.querySelectorAll('button:not([aria-label])');
        iconButtons.forEach(btn => {
            const icon = btn.querySelector('i');
            if (icon && !btn.textContent.trim()) {
                // Generate aria-label based on icon class or context
                const ariaLabel = this.generateAriaLabel(btn, icon);
                if (ariaLabel) {
                    btn.setAttribute('aria-label', ariaLabel);
                }
            }
        });
        
        // Add role attributes
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            item.setAttribute('role', 'button');
            item.setAttribute('tabindex', '0');
        });
    }
    
    generateAriaLabel(button, icon) {
        const iconClasses = icon.className;
        
        if (iconClasses.includes('fa-arrow-left')) return 'Go back';
        if (iconClasses.includes('fa-share')) return 'Share';
        if (iconClasses.includes('fa-bookmark')) return 'Bookmark';
        if (iconClasses.includes('fa-bell')) return 'Notifications';
        if (iconClasses.includes('fa-question')) return 'Help';
        if (iconClasses.includes('fa-cog')) return 'Settings';
        if (iconClasses.includes('fa-camera')) return 'Take photo';
        if (iconClasses.includes('fa-upload')) return 'Upload photo';
        
        return null;
    }
    
    manageFocus() {
        // Focus management for screen transitions
        const screenManager = window.screenManager;
        if (screenManager) {
            const originalShowScreen = screenManager.showScreen.bind(screenManager);
            screenManager.showScreen = function(screenId) {
                originalShowScreen(screenId);
                
                // Focus first focusable element in new screen
                setTimeout(() => {
                    const newScreen = document.getElementById(screenId);
                    if (newScreen) {
                        const firstFocusable = newScreen.querySelector(
                            'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'
                        );
                        if (firstFocusable) {
                            firstFocusable.focus();
                        }
                    }
                }, 100);
            };
        }
    }
    
    detectHighContrast() {
        // Detect high contrast mode preference
        if (window.matchMedia('(prefers-contrast: high)').matches) {
            document.body.classList.add('high-contrast');
        }
        
        // Listen for changes
        window.matchMedia('(prefers-contrast: high)').addEventListener('change', (e) => {
            if (e.matches) {
                document.body.classList.add('high-contrast');
            } else {
                document.body.classList.remove('high-contrast');
            }
        });
    }
    
    handleEscapeKey() {
        // Handle escape key for going back or closing modals
        const currentScreen = document.querySelector('.screen.active');
        if (currentScreen && currentScreen.id !== 'welcome') {
            const backButton = currentScreen.querySelector('.back-btn');
            if (backButton) {
                backButton.click();
            }
        }
    }
}

// Performance Monitor
class PerformanceMonitor {
    constructor() {
        this.metrics = {
            screenTransitions: [],
            loadTimes: [],
            interactions: []
        };
        
        this.init();
    }
    
    init() {
        // Monitor screen transition performance
        this.monitorScreenTransitions();
        
        // Monitor interaction responsiveness
        this.monitorInteractions();
        
        // Log performance metrics
        this.logMetrics();
    }
    
    monitorScreenTransitions() {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                    const target = mutation.target;
                    if (target.classList.contains('screen') && target.classList.contains('active')) {
                        const transitionTime = performance.now();
                        this.metrics.screenTransitions.push({
                            screen: target.id,
                            timestamp: transitionTime,
                            duration: transitionTime - (this.lastTransitionStart || transitionTime)
                        });
                    }
                }
            });
        });
        
        observer.observe(document.body, {
            attributes: true,
            subtree: true,
            attributeFilter: ['class']
        });
    }
    
    monitorInteractions() {
        ['click', 'touch', 'keydown'].forEach(eventType => {
            document.addEventListener(eventType, (e) => {
                const interactionTime = performance.now();
                this.metrics.interactions.push({
                    type: eventType,
                    target: e.target.tagName,
                    timestamp: interactionTime
                });
            }, { passive: true });
        });
    }
    
    logMetrics() {
        // Log performance metrics every 30 seconds
        setInterval(() => {
            if (this.metrics.screenTransitions.length > 0) {
                const avgTransitionTime = this.metrics.screenTransitions
                    .reduce((sum, t) => sum + t.duration, 0) / this.metrics.screenTransitions.length;
                
                console.log(`Average screen transition time: ${avgTransitionTime.toFixed(2)}ms`);
            }
            
            // Clear old metrics to prevent memory leaks
            this.clearOldMetrics();
        }, 30000);
    }
    
    clearOldMetrics() {
        const cutoff = performance.now() - 300000; // 5 minutes ago
        
        this.metrics.screenTransitions = this.metrics.screenTransitions
            .filter(m => m.timestamp > cutoff);
        this.metrics.interactions = this.metrics.interactions
            .filter(m => m.timestamp > cutoff);
    }
}

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    // Initialize core systems
    window.screenManager = new ScreenManager();
    window.healthDataManager = new HealthDataManager();
    window.notificationManager = new NotificationManager();
    window.accessibilityManager = new AccessibilityManager();
    window.performanceMonitor = new PerformanceMonitor();
    
    // Initialize AI Integration System
    window.aiIntegrationManager = new AIIntegrationManager();
    
    // Initialize AI system
    initializeAISystem();
    
    // Load saved user data
    window.healthDataManager.loadFromLocalStorage();
    
    // Add CSS for ripple effect
    const style = document.createElement('style');
    style.textContent = `
        .ripple {
            position: absolute;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.3);
            transform: scale(0);
            animation: ripple-animation 0.6s linear;
            pointer-events: none;
        }
        
        @keyframes ripple-animation {
            to {
                transform: scale(4);
                opacity: 0;
            }
        }
        
        .error {
            border-color: #ef4444 !important;
            background-color: #fef2f2 !important;
        }
        
        .high-contrast .btn-primary {
            border: 3px solid #000 !important;
        }
        
        .high-contrast .btn-secondary {
            border: 3px solid #000 !important;
        }
        .highlighted-card {
            box-shadow: 0 6px 20px rgba(16, 185, 129, 0.15);
            border: 2px solid rgba(16,185,129,0.25);
            transform: translateY(-4px);
            transition: all 0.35s ease;
        }
    .chart-area { height: 240px; margin-top: 12px; }
    #health-chart { width: 100% !important; height: 100% !important; }
    `;
    document.head.appendChild(style);
    
    // Add loading state management
    window.addEventListener('beforeunload', () => {
        // Save any pending data
        window.healthDataManager.saveToLocalStorage();
    });
    
    console.log('Doca-AI Healthcare App initialized successfully');
});

// Populate dashboard with saved conditions
function populateDashboard() {
    const container = document.getElementById('saved-conditions');
    if (!container || !window.healthDataManager) return;
    container.innerHTML = '';

    const saved = window.healthDataManager.getSavedConditions();
    if (!saved || saved.length === 0) {
        container.innerHTML = '<p class="muted">No saved conditions yet. Save a condition from the detail view to track it here.</p>';
        return;
    }

    saved.forEach(s => {
        const card = document.createElement('div');
        card.className = 'saved-card';
        card.innerHTML = `
            <div class="saved-header">
                <div class="saved-icon"><i class="fas ${getConditionIcon(s.conditionKey)}"></i></div>
                <div class="saved-info">
                    <h4>${s.condition}</h4>
                    <span class="saved-meta">${s.savedAt ? new Date(s.savedAt).toLocaleString() : ''}</span>
                </div>
                <button class="btn-text unsave-btn" title="Remove">Remove</button>
            </div>
            <div class="saved-body">
                <p>${s.description || ''}</p>
            </div>
        `;

        // Open detail when clicking the card (but not when clicking remove)
        card.addEventListener('click', (ev) => {
            if (ev.target.closest('.unsave-btn')) return;
            window.activeConditionDetail = s;
            if (window.screenManager) window.screenManager.showScreen('condition-detail');
        });

        // Remove handler
        const removeBtn = card.querySelector('.unsave-btn');
        if (removeBtn) {
            removeBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                // remove from saved list
                const key = s.conditionKey || s.condition;
                window.healthDataManager.userData.savedConditions = (window.healthDataManager.userData.savedConditions || []).filter(c => (c.conditionKey || c.condition) !== key);
                window.healthDataManager.saveToLocalStorage();
                // re-populate
                populateDashboard();
                showToast('Removed saved condition');
            });
        }

        container.appendChild(card);
    });
}

/* Backend sync helpers */
async function fetchSavedConditionsFromServer() {
    try {
        const res = await fetch('http://localhost:4000/api/saved-conditions');
        if (!res.ok) throw new Error('Failed to fetch saved conditions');
        const data = await res.json();
        return data.saved || [];
    } catch (e) {
        console.warn('Server fetch saved-conditions failed', e);
        return null;
    }
}

// Helper navigation shim: provide navigateTo(...) for older call sites
function navigateTo(screenId) {
    if (window.screenManager && typeof window.screenManager.showScreen === 'function') {
        try {
            window.screenManager.showScreen(screenId);
            if (typeof window.screenManager.updateSidebarNavigation === 'function') {
                window.screenManager.updateSidebarNavigation(screenId);
            }
        } catch (err) {
            console.warn('navigateTo: failed to navigate to', screenId, err);
        }
    } else {
        console.warn('navigateTo: screenManager not ready for', screenId);
    }
}

async function deleteSavedConditionFromServer(key) {
    try {
        const res = await fetch(`http://localhost:4000/api/saved-conditions/${encodeURIComponent(key)}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete saved condition');
        const data = await res.json();
        return data.removed;
    } catch (e) {
        console.warn('Failed to DELETE saved condition', e);
        return null;
    }
}

// Sync saved conditions from server if available, else use local
async function syncSavedConditions() {
    const serverSaved = await fetchSavedConditionsFromServer();
    if (Array.isArray(serverSaved)) {
        window.healthDataManager.userData.savedConditions = serverSaved;
        window.healthDataManager.saveToLocalStorage();
        populateDashboard();
    } else {
        populateDashboard();
    }
}

// Enhanced Save button behavior to also POST to server when available
document.addEventListener('click', async (e) => {
    const target = e.target.closest && e.target.closest('#save-condition-btn');
    if (!target) return;
    e.preventDefault();

    const detail = window.activeConditionDetail;
    if (!detail) { showAnalysisError('No condition selected to save'); return; }

    // local save
    window.healthDataManager.saveCondition(detail);

    // try server save
    const serverSaved = await postSavedConditionToServer(detail);
    if (serverSaved) {
        // replace local saved list with server canonical list
        const serverList = await fetchSavedConditionsFromServer();
        if (Array.isArray(serverList)) {
            window.healthDataManager.userData.savedConditions = serverList;
            window.healthDataManager.saveToLocalStorage();
        }
    }

    populateDashboard();
    showToast('Condition saved');
    if (window.screenManager) window.screenManager.showScreen('dashboard');
});

// Wire remove to server as well by intercepting global remove events used above
const originalPopulateDashboard = populateDashboard;
populateDashboard = function() {
    originalPopulateDashboard();
    // replace remove buttons to call server
    document.querySelectorAll('.saved-card .unsave-btn').forEach(btn => {
        if (btn.dataset.wired) return; // avoid double-wire
        btn.dataset.wired = '1';
        btn.addEventListener('click', async (ev) => {
            ev.stopPropagation();
            const card = ev.target.closest('.saved-card');
            if (!card) return;
            const key = (card.dataset.conditionKey) || card.querySelector('.saved-info h4').textContent;
            // attempt server delete
            const removed = await deleteSavedConditionFromServer(key);
            if (removed !== null) {
                // sync
                await syncSavedConditions();
                showToast('Removed saved condition');
            } else {
                // fallback: local remove already handled in click handler earlier
                await syncSavedConditions();
            }
        });
    });
};

// Export saved conditions
function exportSavedConditions() {
    const data = window.healthDataManager.getSavedConditions() || [];
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `doca_saved_conditions_${Date.now()}.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    showToast('Export started');
}

// Share saved conditions using Web Share API when available
async function shareSavedConditions() {
    const data = window.healthDataManager.getSavedConditions() || [];
    const payload = JSON.stringify(data.slice(0,10)); // limit
    if (navigator.share) {
        try {
            await navigator.share({ title: 'Doca-AI Saved Conditions', text: payload });
            showToast('Shared successfully');
            return;
        } catch (e) { console.warn('Web Share failed', e); }
    }
    // fallback: copy to clipboard
    try { await navigator.clipboard.writeText(payload); showToast('Saved conditions copied to clipboard'); } catch (e) { showToast('Share not available'); }
}

// Wire export/share buttons
document.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'export-saved-btn') { exportSavedConditions(); }
    if (e.target && e.target.id === 'share-saved-btn') { shareSavedConditions(); }
});

// Enhance chart tooltips/metrics by computing median and trend when rendering
const originalRenderHealthChart = renderHealthChart;
renderHealthChart = function() {
    originalRenderHealthChart();
    try {
        const history = window.healthDataManager.getAnalysisHistory() || [];
        if (!history.length) return;
        const series = history.slice(0,24).map(h => {
            const avg = (h.insights && h.insights.length) ? Math.round(h.insights.reduce((s, it) => s + (it.confidence || 0), 0) / h.insights.length) : 0;
            return avg;
        }).reverse();
        const sorted = [...series].sort((a,b)=>a-b);
        const median = sorted.length ? sorted[Math.floor(sorted.length/2)] : 0;
        // simple trend: difference between last and first
        const trend = series.length > 1 ? (series[series.length-1] - series[0]) : 0;
        const trendEl = document.getElementById('summary-latest-confidence');
        if (trendEl) trendEl.title = `Median: ${median}% | Trend: ${trend >= 0 ? '+' : ''}${trend}%`;
    } catch (e) { console.warn('enhanced chart metrics failed', e); }
};

// Attempt initial sync of saved conditions from server
setTimeout(() => { syncSavedConditions(); }, 250);

function showToast(message, timeout = 2200) {
    const toast = document.createElement('div');
    toast.className = 'app-toast';
    toast.textContent = message;
    toast.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#0ea5a4;color:white;padding:10px 16px;border-radius:8px;z-index:1200;box-shadow:0 6px 18px rgba(2,6,23,0.2);';
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, timeout);
}

// Simple chart renderer for recent analysis confidence
function renderHealthChart() {
    const canvas = document.getElementById('health-chart');
    if (!canvas || !window.healthDataManager) return;

    const history = window.healthDataManager.getAnalysisHistory() || [];
    if (history.length === 0) {
        // Use demo series so the dashboard looks complete in demos
        const now = Date.now();
        // create 8 demo points
        const demo = Array.from({length:8}).map((_,i)=>({ ts: new Date(now - (7-i)*24*60*60*1000), value: 40 + Math.round(Math.random()*50) }));
        // override series for rendering
        let series = demo;
        document.getElementById('summary-analyses-count').textContent = '0 (demo)';
        document.getElementById('summary-latest-confidence').textContent = series[series.length-1].value + '%';
    }

    // Build series
    const series = history.slice(0, 24).map(h => {
        const avg = (h.insights && h.insights.length) ? Math.round(h.insights.reduce((s, it) => s + (it.confidence || 0), 0) / h.insights.length) : 0;
        return { ts: new Date(h.timestamp || h.date || Date.now()), value: avg };
    }).reverse();

    // Summary updates
    document.getElementById('summary-analyses-count').textContent = history.length.toString();
    const latest = series[series.length - 1];
    document.getElementById('summary-latest-confidence').textContent = (latest && latest.value) ? `${latest.value}%` : '—';

    // Use Chart.js if available for better UX
    if (window.Chart && window.Chart.getChart) {
        // If chart instance exists, update it
        if (!window._healthChart) {
            const labels = series.map(s => `${s.ts.getMonth()+1}/${s.ts.getDate()}`);
            const data = series.map(s => s.value);
            const ctx = canvas.getContext('2d');
            window._healthChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels,
                    datasets: [{ label: 'Avg Confidence', data, borderColor: '#06b6d4', backgroundColor: 'rgba(6,182,212,0.08)', tension: 0.25, pointRadius: 3 }]
                },
                options: { responsive: true, maintainAspectRatio: false, scales: { y: { suggestedMin: 0, suggestedMax: 100 } } }
            });
        } else {
            const labels = series.map(s => `${s.ts.getMonth()+1}/${s.ts.getDate()}`);
            window._healthChart.data.labels = labels;
            window._healthChart.data.datasets[0].data = series.map(s => s.value);
            window._healthChart.update();
        }
        return;
    }

    // Fallback to canvas renderer if Chart.js not loaded
    const ctx = canvas.getContext('2d'); ctx.clearRect(0,0,canvas.width, canvas.height);
    const w = canvas.width, h = canvas.height, padding = 40;
    const maxVal = Math.max(100, ...series.map(s => s.value));
    const minVal = Math.min(0, ...series.map(s => s.value));
    // grid
    ctx.strokeStyle = '#e6eef8'; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const y = padding + (i * (h - padding * 2) / 4); ctx.beginPath(); ctx.moveTo(padding, y); ctx.lineTo(w - padding, y); ctx.stroke(); }
    ctx.strokeStyle = '#06b6d4'; ctx.lineWidth = 2; ctx.beginPath();
    series.forEach((pt, idx) => { const x = padding + (idx * (w - padding * 2) / (series.length - 1 || 1)); const y = padding + ((maxVal - pt.value) * (h - padding * 2) / (maxVal - minVal || 1)); if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); ctx.fillStyle = '#06b6d4'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); });
    ctx.stroke();
    ctx.fillStyle = '#475569'; ctx.font = '12px Inter, sans-serif'; series.forEach((pt, idx) => { const x = padding + (idx * (w - padding * 2) / (series.length - 1 || 1)); const d = pt.ts; const label = `${d.getMonth()+1}/${d.getDate()}`; ctx.fillText(label, x - 18, h - 12); });
}

// Ensure dashboard chart is populated when showing dashboard
const originalShowScreen = window.screenManager ? window.screenManager.showScreen : null;
if (originalShowScreen) {
    window.screenManager.showScreen = function(screenId) {
        originalShowScreen.call(this, screenId);
        if (screenId === 'dashboard') {
            populateDashboard();
            setTimeout(renderHealthChart, 100);
        }
    };
}

// Wire Save button on condition-detail
document.addEventListener('click', (e) => {
    const target = e.target.closest && e.target.closest('#save-condition-btn');
    if (!target) return;
    e.preventDefault();

    const detail = window.activeConditionDetail;
    if (!detail) {
        showAnalysisError('No condition selected to save');
        return;
    }

    // Save to HealthDataManager
    try {
        window.healthDataManager.saveCondition(detail);
        // Populate dashboard now and navigate there
        populateDashboard();
        if (window.screenManager) window.screenManager.showScreen('dashboard');
    } catch (err) {
        console.error('Failed to save condition', err);
        showAnalysisError('Failed to save condition');
    }
});

/**
 * Initialize AI System
 */
async function initializeAISystem() {
    try {
        console.log('Starting AI system initialization...');
        
        // Show loading indicator
        showAIInitializationStatus('Initializing AI system...');
        
        // Initialize AI integration manager
        const success = await window.aiIntegrationManager.initialize();
        
        if (success) {
            console.log('AI system initialized successfully');
            showAIInitializationStatus('AI system ready', 'success');
            
            // Setup AI event handlers
            setupAIEventHandlers();
        } else {
            throw new Error('AI initialization failed');
        }
    } catch (error) {
        console.error('Failed to initialize AI system:', error);
        showAIInitializationStatus('AI system unavailable', 'error');
        
        // Disable AI-dependent features
        disableAIFeatures();
    }
}

/**
 * Setup AI event handlers
 */
function setupAIEventHandlers() {
    // Handle camera capture
    const cameraButtons = document.querySelectorAll('[data-action="camera-capture"]');
    cameraButtons.forEach(button => {
        button.addEventListener('click', handleCameraCapture);
    });
    
    // Handle file upload
    const uploadButtons = document.querySelectorAll('[data-action="file-upload"]');
    uploadButtons.forEach(button => {
        button.addEventListener('click', handleFileUpload);
    });
    
    // Handle file input change
    const fileInputs = document.querySelectorAll('input[type="file"]');
    fileInputs.forEach(input => {
        input.addEventListener('change', handleFileInputChange);
    });
    
    // Register analysis callback
    window.aiIntegrationManager.onAnalysis({
        onProgress: (progress, message) => {
            console.log(`Analysis progress: ${progress}% - ${message}`);
        },
        onComplete: (result) => {
            console.log('Analysis completed:', result);
            try { handleAnalysisComplete(result); } catch (err) { console.error('handleAnalysisComplete failed', err); }
        }
    });
}

/**
 * Handle analysis completion: persist result, update UI, and navigate to results
 */
function handleAnalysisComplete(result) {
    if (!result) {
        showAnalysisError('Analysis returned no result.');
        return;
    }

    try {
        // Ensure healthDataManager exists
        if (!window.healthDataManager) window.healthDataManager = new HealthDataManager();

        // Normalize result: ensure insights array exists
        const normalized = { ...result };
        normalized.insights = Array.isArray(result.insights) ? result.insights : (result.analysis && result.analysis.insights) || [];

        // Save to history
        try { window.healthDataManager.addAnalysisResult(normalized); } catch (e) { console.warn('Failed to save analysis result', e); }

        // Populate results screen with dynamic cards
        try {
            updateResultsScreenWithAnalysis(normalized);
        } catch (e) { console.warn('Failed to update results UI', e); }

        // Navigate to results screen after a short delay to let animations settle
        setTimeout(() => {
            if (window.screenManager) {
                window.screenManager.showScreen('results');
                window.screenManager.updateSidebarNavigation('results');
            }
        }, 400);
    } catch (err) {
        console.error('Error handling analysis completion:', err);
        showAnalysisError('Failed to process analysis result.');
    }
}

/**
 * Render the results screen from an analysis object
 */
function updateResultsScreenWithAnalysis(analysis) {
    const resultsScreen = document.getElementById('results');
    if (!resultsScreen) return;

    const container = resultsScreen.querySelector('.condition-cards') || resultsScreen.querySelector('.results-list') || null;
    if (!container) return;

    // Clear existing cards
    container.innerHTML = '';

    const insights = analysis.insights || [];
    if (insights.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-results';
        empty.textContent = 'No notable findings were detected.';
        container.appendChild(empty);
        return;
    }

    insights.forEach((insight, idx) => {
        const card = document.createElement('div');
        card.className = 'condition-card';
        if (insight.confidence >= 80) card.classList.add('high-confidence');
        else if (insight.confidence >= 60) card.classList.add('medium-confidence');
        else card.classList.add('low-confidence');
        card.setAttribute('data-condition-key', insight.conditionKey || insight.condition || `c${idx}`);

        const header = document.createElement('div'); header.className = 'condition-header';
        const icon = document.createElement('div'); icon.className = 'condition-icon';
        icon.innerHTML = `<i class="fas ${getConditionIcon(insight.conditionKey || '')}"></i>`;
        const info = document.createElement('div'); info.className = 'condition-info';
        info.innerHTML = `<h4>${escapeHtml(insight.condition || insight.conditionName || 'Finding')}</h4><span class="confidence">${insight.confidence}% Confidence</span>`;
        const expand = document.createElement('button'); expand.className = 'expand-btn'; expand.setAttribute('data-navigate','condition-detail');
        expand.innerHTML = '<i class="fas fa-chevron-right"></i>';

        header.appendChild(icon); header.appendChild(info); header.appendChild(expand);

        const summary = document.createElement('div'); summary.className = 'condition-summary';
        summary.innerHTML = `<p>${escapeHtml(insight.description || insight.summary || '')}</p>`;

        card.appendChild(header); card.appendChild(summary);
        container.appendChild(card);

        // store detail for condition-detail population
        expand.addEventListener('click', () => {
            window.activeConditionDetail = {
                condition: insight.condition || insight.conditionName,
                conditionKey: insight.conditionKey,
                confidence: insight.confidence,
                findings: insight
            };
            localStorage.setItem('lastOpenedCondition', (insight.condition || insight.conditionName || ''));
            if (window.screenManager) window.screenManager.showScreen('condition-detail');
        });
    });
}

/**
 * Handle camera capture
 */
async function handleCameraCapture() {
    try {
        // Navigate to scanning screen
        window.screenManager.showScreen('scanning');
        
        // Start camera
        await window.aiIntegrationManager.startCamera();
        
        // Setup camera preview if video element exists
        const videoElement = document.querySelector('#camera-preview');
        if (videoElement) {
            await window.aiIntegrationManager.setupCameraPreview(videoElement);
        }
        
        // Capture and analyze after a delay (simulate user taking photo)
        setTimeout(async () => {
            try {
                const result = await window.aiIntegrationManager.captureAndAnalyze();
                console.log('Camera capture analysis result:', result);
            } catch (error) {
                console.error('Camera capture failed:', error);
                showAnalysisError('Failed to capture and analyze image');
            }
        }, 3000);
        
    } catch (error) {
        console.error('Camera capture failed:', error);
        showAnalysisError('Camera not available');
    }
}

/**
 * Handle file upload button click
 */
function handleFileUpload() {
    // Create hidden file input
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    
    fileInput.addEventListener('change', handleFileInputChange);
    
    document.body.appendChild(fileInput);
    fileInput.click();
    
    // Clean up after use
    setTimeout(() => {
        document.body.removeChild(fileInput);
    }, 1000);
}

/**
 * Handle file input change
 */
async function handleFileInputChange(event) {
    const file = event && event.target && event.target.files && event.target.files[0];
    if (!file) return;

    try {
        // Navigate to scanning screen
        if (window.screenManager) window.screenManager.showScreen('scanning');

        // Analyze uploaded image using integration manager
        if (window.aiIntegrationManager && typeof window.aiIntegrationManager.analyzeUploadedImage === 'function') {
            const result = await window.aiIntegrationManager.analyzeUploadedImage(file);
            console.log('File upload analysis result:', result);
            // If there is a global handler, call it
            if (window.aiIntegrationManager.onAnalysis && typeof window.aiIntegrationManager.onAnalysis === 'function') {
                try { window.aiIntegrationManager.onAnalysis(result); } catch (e) {}
            }
        } else {
            console.warn('No analyzeUploadedImage handler available');
            showAnalysisError('Analysis not available');
        }
    } catch (error) {
        console.error('File upload analysis failed:', error);
        showAnalysisError('File upload analysis failed');
    }
}

/**
 * Get icon for condition
 */
function getConditionIcon(conditionKey) {
    const icons = {
        pregnancy: 'fa-baby',
        anemia: 'fa-tint',
        bloodSugar: 'fa-heartbeat',
        mentalHealth: 'fa-brain',
        skinCondition: 'fa-hand-paper',
        eyeHealth: 'fa-eye',
        oralHealth: 'fa-tooth',
        nutritionalStatus: 'fa-apple-alt'
    };
    
    return icons[conditionKey] || 'fa-stethoscope';
}

/**
 * Expand condition card
 */
function expandConditionCard(button) {
    const card = button.closest('.condition-card');
    const details = card.querySelector('.condition-details');
    const icon = button.querySelector('i');
    
    if (details.style.display === 'none') {
        details.style.display = 'block';
        icon.classList.remove('fa-chevron-down');
        icon.classList.add('fa-chevron-up');
    } else {
        details.style.display = 'none';
        icon.classList.remove('fa-chevron-up');
        icon.classList.add('fa-chevron-down');
    }
}

/**
 * Show AI initialization status
 */
function showAIInitializationStatus(message, type = 'info') {
    console.log(`AI Status: ${message}`);
    
    // You can add UI elements to show this status
    const statusElement = document.querySelector('.ai-status-indicator');
    if (statusElement) {
        statusElement.textContent = message;
        statusElement.className = `ai-status-indicator ${type}`;
    }
}

/**
 * Show analysis error
 */
function showAnalysisError(message) {
    console.error('Analysis error:', message);
    
    // Show error notification
    const errorDiv = document.createElement('div');
    errorDiv.className = 'analysis-error-notification';
    errorDiv.innerHTML = `
        <div class="error-content">
            <i class="fas fa-exclamation-triangle"></i>
            <p>${message}</p>
            <button onclick="this.parentElement.parentElement.remove()">Dismiss</button>
        </div>
    `;
    
    errorDiv.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: #fee2e2;
        border: 1px solid #fecaca;
        border-radius: 8px;
        padding: 16px;
        z-index: 1000;
        max-width: 300px;
        text-align: center;
    `;
    
    document.body.appendChild(errorDiv);
    
    setTimeout(() => {
        if (errorDiv.parentElement) {
            errorDiv.remove();
        }
    }, 5000);
    
    // Navigate back to scan screen
    setTimeout(() => {
        window.screenManager.showScreen('scan');
    }, 2000);
}

/**
 * Disable AI features when AI is not available
 */
function disableAIFeatures() {
    const aiButtons = document.querySelectorAll('[data-action="camera-capture"], [data-action="file-upload"]');
    
    aiButtons.forEach(button => {
        button.disabled = true;
        button.classList.add('disabled');
        button.title = 'AI analysis not available';
    });
    
    // Show fallback message
    const scanOptions = document.querySelector('.scan-options');
    if (scanOptions) {
        const fallbackMessage = document.createElement('div');
        fallbackMessage.className = 'ai-unavailable-message';
        fallbackMessage.innerHTML = `
            <div class="message-content">
                <i class="fas fa-exclamation-circle"></i>
                <h4>AI Analysis Unavailable</h4>
                <p>The AI health analysis feature is currently unavailable. Please try again later.</p>
            </div>
        `;
        
        fallbackMessage.style.cssText = `
            background: #fef3c7;
            border: 1px solid #fcd34d;
            border-radius: 8px;
            padding: 16px;
            text-align: center;
            margin-bottom: 16px;
        `;
        
        scanOptions.insertBefore(fallbackMessage, scanOptions.firstChild);
    }
}

// Health Advice Screen: context-aware chat with UI polish and persistence
function getChatStorageKey() {
    try {
        const active = window.activeConditionDetail || null;
        if (active && (active.conditionKey || active.condition)) {
            return `health-advice:condition:${(active.conditionKey || active.condition)}`;
        }
    } catch (e) {}
    return 'health-advice:global';
}

function loadChatHistory(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        return JSON.parse(raw);
    } catch (e) { return []; }
}

function saveChatHistory(key, messages) {
    try { localStorage.setItem(key, JSON.stringify(messages)); } catch (e) { console.warn('Unable to save chat history', e); }
}

function formatTime(ts) {
    try { return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch (e) { return '' + ts; }
}

function renderMessageNode(msg) {
    const wrapper = document.createElement('div');
    wrapper.className = `message ${msg.role}`;

    const avatar = document.createElement('div');
    avatar.className = 'avatar ' + (msg.role === 'bot' ? 'avatar-bot' : 'avatar-user');
    avatar.innerHTML = msg.role === 'bot' ? '<i class="fas fa-user-md"></i>' : '<i class="fas fa-user"></i>';

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = escapeHtml(msg.text || '');

    const meta = document.createElement('div');
    meta.className = 'message-meta';
    meta.textContent = formatTime(msg.ts || Date.now());

    wrapper.appendChild(avatar);
    wrapper.appendChild(bubble);
    wrapper.appendChild(meta);

    return wrapper;
}

function showTypingIndicator(container) {
    if (!container) return null;
    let el = container.querySelector('.typing-indicator');
    if (el) return el;
    el = document.createElement('div');
    el.className = 'typing-indicator bot';
    el.innerHTML = '<div class="avatar avatar-bot"><i class="fas fa-user-md"></i></div><div class="dots"><span></span><span></span><span></span></div>';
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
    return el;
}

function hideTypingIndicator(container) {
    if (!container) return;
    const el = container.querySelector('.typing-indicator');
    if (el) el.remove();
}

function initializeHealthAdviceScreen() {
    const container = document.getElementById('health-advice');
    if (!container) return;

    const form = document.getElementById('advice-form');
    const input = document.getElementById('advice-input');
    const sendBtn = document.getElementById('advice-send-btn');
    const messagesContainer = document.getElementById('advice-messages');
    if (!form || !input || !sendBtn || !messagesContainer) return;

    // Populate context pill
    try {
        const ctxEl = document.getElementById('advice-context');
        if (ctxEl) {
            const ctx = getChatContext();
            if (ctx && ctx.condition) {
                const conf = ctx.confidence ? ` • ${ctx.confidence}%` : '';
                ctxEl.textContent = `Context: ${ctx.condition}${conf}`;
                ctxEl.title = `Active finding: ${ctx.condition}${conf}`;
            } else {
                ctxEl.textContent = 'Context: General health';
                ctxEl.title = 'General questions welcome';
            }
        }
    } catch (e) {}

    // Textarea autosize
    const autosize = () => {
        try {
            input.style.height = 'auto';
            const max = 120;
            const h = Math.min(input.scrollHeight, max);
            input.style.height = h + 'px';
        } catch (e) {}
    };
    try { autosize(); input.addEventListener('input', autosize); } catch (e) {}

    const key = getChatStorageKey();
    const history = loadChatHistory(key) || [];
    messagesContainer.innerHTML = '';
    history.forEach(m => messagesContainer.appendChild(renderMessageNode(m)));

    // Render quick question chips
    try {
        const quickList = [
            'Signs of dehydration', 'Better sleep tips', 'Immunity boosting foods', 'Natural stress relief', 'When to see a doctor'
        ];
        const quickContainer = document.getElementById('quick-questions');
        if (quickContainer) {
            quickContainer.innerHTML = '';
            quickList.forEach(q => {
                const chip = document.createElement('button');
                chip.className = 'chip';
                chip.type = 'button';
                chip.textContent = q;
                chip.addEventListener('click', () => {
                    const inputEl = document.getElementById('advice-input');
                    if (inputEl) inputEl.value = q;
                    // quick send
                    setTimeout(() => {
                        try { document.getElementById('advice-send-btn').click(); } catch (e) {}
                    }, 120);
                });
                quickContainer.appendChild(chip);
            });
        }
    } catch (e) { console.warn('Failed to render quick questions', e); }

    if (history.length === 0) {
        const active = window.activeConditionDetail || null;
        let intro = 'Hi — I can provide personalized health recommendations based on your recent analysis. Ask me anything about your results or next steps.';
        if (active && (active.condition || active.name)) {
            const cond = active.condition || active.name || 'the finding';
            const conf = active.confidence ? ` (confidence: ${active.confidence}%)` : '';
            intro = `I see a recent finding: ${cond}${conf}. Ask me about what this means, next steps, or how to prepare for a clinician visit.`;
            input.placeholder = `Ask about ${cond} (e.g. What does ${cond} mean?)`;
        }
        const seed = { role: 'bot', text: intro, ts: Date.now() };
        messagesContainer.appendChild(renderMessageNode(seed));
        saveChatHistory(key, [seed]);
    }

    async function doSend() {
        const text = input.value && input.value.trim();
        console.debug('[HealthAdvice] doSend called, text=', text);
        if (!text) {
            console.debug('[HealthAdvice] doSend aborted: empty text');
            return;
        }
    // mark last send to avoid duplicate delegated sends
    try { window._lastHealthAdviceSend = Date.now(); } catch (e) {}
        const now = Date.now();
        const userMsg = { role: 'user', text, ts: now };
    const node = renderMessageNode(userMsg);
    messagesContainer.appendChild(node);
    console.debug('[HealthAdvice] appended user message node=', node);
    try { node.classList.add('recently-sent'); setTimeout(() => node.classList.remove('recently-sent'), 900); } catch (e) {}
    try { node.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { messagesContainer.scrollTop = messagesContainer.scrollHeight; }
        const cur = loadChatHistory(key);
        cur.push(userMsg);
        saveChatHistory(key, cur);

        input.value = '';
        const typing = showTypingIndicator(messagesContainer);
        try {
            const reply = await chatRespond(text, getChatContext());
            hideTypingIndicator(messagesContainer);
            const botMsg = { role: 'bot', text: reply, ts: Date.now() };
            messagesContainer.appendChild(renderMessageNode(botMsg));
            cur.push(botMsg);
            saveChatHistory(key, cur);
        } catch (e) {
            hideTypingIndicator(messagesContainer);
            const errMsg = { role: 'bot', text: 'Sorry, something went wrong while generating a response.', ts: Date.now() };
            messagesContainer.appendChild(renderMessageNode(errMsg));
            cur.push(errMsg);
            saveChatHistory(key, cur);
        }
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    try { sendBtn.type = 'button'; } catch (e) {}
    // Remove any previous inline handlers to avoid double-binding
    try { sendBtn.onclick = null; } catch (e) {}

    form.addEventListener('submit', (e) => { e.preventDefault(); console.debug('[HealthAdvice] form.submit'); doSend(); });

    sendBtn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        console.debug('[HealthAdvice] sendBtn clicked');
        // quick visual feedback
        sendBtn.disabled = true;
        sendBtn.style.opacity = '0.6';
        setTimeout(() => { sendBtn.disabled = false; sendBtn.style.opacity = ''; }, 600);
        doSend();
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } });

    setTimeout(() => input.focus(), 150);

    // Toolbar: clear chat and helpers
    try {
        const clearBtn = document.getElementById('advice-clear-btn');
        if (clearBtn && !clearBtn._wired) {
            clearBtn._wired = true;
            clearBtn.addEventListener('click', () => {
                const keyNow = getChatStorageKey();
                saveChatHistory(keyNow, []);
                messagesContainer.innerHTML = '';
                const active = window.activeConditionDetail || null;
                let intro = 'Hi — I can provide personalized health recommendations based on your recent analysis. Ask me anything about your results or next steps.';
                if (active && (active.condition || active.name)) {
                    const cond = active.condition || active.name || 'the finding';
                    const conf = active.confidence ? ` (confidence: ${active.confidence}%)` : '';
                    intro = `I see a recent finding: ${cond}${conf}. Ask me about what this means, next steps, or how to prepare for a clinician visit.`;
                }
                const seed = { role: 'bot', text: intro, ts: Date.now() };
                messagesContainer.appendChild(renderMessageNode(seed));
                saveChatHistory(keyNow, [seed]);
            });
        }
        const exampleBtn = document.querySelector('.prompt-toolbar .fa-lightbulb')?.closest('button');
        if (exampleBtn && !exampleBtn._wired) {
            exampleBtn._wired = true;
            exampleBtn.addEventListener('click', () => {
                const examples = [
                    'What do these results mean for me?',
                    'What immediate next steps should I take?',
                    'What questions should I ask a clinician about this?',
                    'Which lifestyle changes could help here?'
                ];
                const pick = examples[Math.floor(Math.random()*examples.length)];
                input.value = pick; autosize(); input.focus();
            });
        }
    } catch (e) {}
}

/**
 * Global helper to send a message from the Health Advice UI.
 * This duplicates the local doSend logic but is safe to call from anywhere.
 */
async function sendAdviceMessage(overrideText) {
    try {
        const form = document.getElementById('advice-form');
        const input = document.getElementById('advice-input');
        const messagesContainer = document.getElementById('advice-messages');
        if (!input || !messagesContainer) return false;

        const text = (typeof overrideText === 'string' ? overrideText : (input.value || '')).trim();
        console.debug('[HealthAdvice] sendAdviceMessage called, text=', text);
        if (!text) return false;

        const key = getChatStorageKey();
        const now = Date.now();
        const userMsg = { role: 'user', text, ts: now };
    const node = renderMessageNode(userMsg);
    messagesContainer.appendChild(node);
    try { node.classList.add('recently-sent'); setTimeout(() => node.classList.remove('recently-sent'), 900); } catch (e) {}
    try { node.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { messagesContainer.scrollTop = messagesContainer.scrollHeight; }
        const cur = loadChatHistory(key) || [];
        cur.push(userMsg);
        saveChatHistory(key, cur);

        // clear input
        try { input.value = ''; } catch (e) {}

        const typing = showTypingIndicator(messagesContainer);
        try {
            const reply = await chatRespond(text, getChatContext());
            hideTypingIndicator(messagesContainer);
            const botMsg = { role: 'bot', text: reply, ts: Date.now() };
            messagesContainer.appendChild(renderMessageNode(botMsg));
            cur.push(botMsg);
            saveChatHistory(key, cur);
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
            return true;
        } catch (err) {
            hideTypingIndicator(messagesContainer);
            const errMsg = { role: 'bot', text: 'Sorry, something went wrong while generating a response.', ts: Date.now() };
            messagesContainer.appendChild(renderMessageNode(errMsg));
            cur.push(errMsg);
            saveChatHistory(key, cur);
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
            return false;
        }
    } catch (e) {
        console.error('sendAdviceMessage failed', e);
        return false;
    }
}

// Delegated listeners: ensure Send works even if initializeHealthAdviceScreen failed to attach handlers
document.addEventListener('click', (ev) => {
    const btn = ev.target.closest && ev.target.closest('#advice-send-btn');
    if (!btn) return;
    ev.preventDefault(); ev.stopPropagation();
    // ignore clicks very shortly after a local handler already sent
    if (window._lastHealthAdviceSend && (Date.now() - window._lastHealthAdviceSend) < 800) {
        console.debug('[HealthAdvice] delegated click ignored due to recent local send');
        return;
    }
    // small visual feedback
    // capture input immediately to avoid race where input is cleared by another handler
    const inputEl = document.getElementById('advice-input');
    const textNow = inputEl && inputEl.value ? inputEl.value.trim() : '';
    if (!textNow) { console.debug('[HealthAdvice] delegated click ignored: input empty'); return; }
    try { btn.disabled = true; btn.style.opacity = '0.6'; } catch (e) {}
    setTimeout(() => { try { btn.disabled = false; btn.style.opacity = ''; } catch (e) {} }, 600);
    try { window._lastHealthAdviceSend = Date.now(); } catch (e) {}
    sendAdviceMessage(textNow);
});

// Enter key fallback on input
document.addEventListener('keydown', (ev) => {
    const active = document.activeElement;
    if (!active) return;
    if (active.id === 'advice-input' && ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault(); ev.stopPropagation();
    const inputEl = document.getElementById('advice-input');
    const textNow = inputEl && inputEl.value ? inputEl.value.trim() : '';
    if (!textNow) { console.debug('[HealthAdvice] Enter ignored: input empty'); return; }
    try { window._lastHealthAdviceSend = Date.now(); } catch (e) {}
    sendAdviceMessage(textNow);
    }
});

function getChatContext() {
    try {
        const active = window.activeConditionDetail || null;
        if (active) return { condition: active.condition || active.name, confidence: active.confidence, details: active.findings || active.summary };
        const lastScan = window.healthDataManager && window.healthDataManager.getLastScanResults ? window.healthDataManager.getLastScanResults() : null;
        if (lastScan) return { lastScan };
    } catch (e) {}
    return {};
}

async function mockAiRespondWithContext(query, context) {
    const q = (query || '').toLowerCase();
    await new Promise(r => setTimeout(r, 700 + Math.random() * 700));

    // General topics first so even without context we give helpful guidance
    if (/dehydration|hydrate|hydration|dry mouth|dark urine/.test(q)) {
        return 'Signs of dehydration can include thirst, dark yellow urine, dry mouth/lips, fatigue, dizziness, and headache. What to do:\n• Sip water or oral rehydration solution regularly; small, frequent sips if nauseated.\n• Include electrolytes if you’re sweating or unwell.\n• Eat water‑rich foods (soups, oranges, watermelon).\nSeek urgent care for confusion, fainting, or worsening symptoms—especially for infants/older adults.';
    }
    if (/immunity|immune|boost|vitamin c|zinc|ginger|garlic/.test(q)) {
        return 'For immune support, focus on habits before supplements: \n• Balanced diet with fruits/veg (vitamin C, A), lean proteins, whole grains, nuts/seeds (zinc).\n• 7–9 hours of sleep, regular light exercise, manage stress.\n• Stay hydrated and avoid excess alcohol/smoking.\nSupplements may help in deficiencies—check with a clinician if you have conditions or take medications.';
    }
    if (/balanced diet|nutrition|nutritious|meal plan|healthy eating/.test(q)) {
        return 'A balanced diet centers on whole foods and enough protein, fiber, and healthy fats: \n• Build plates: 1/2 vegetables/fruits, 1/4 lean protein, 1/4 whole grains; add healthy fats.\n• Choose minimally processed foods; include beans, legumes, and leafy greens.\n• Hydrate through the day; limit sugary drinks and excess alcohol.\nAdjust portions to your activity and goals; a clinician/dietitian can tailor this further.';
    }
    if (/sleep|insomnia|bedtime|circadian/.test(q)) {
        return 'Better sleep basics: keep a consistent schedule, wind down, and reduce stimulation: \n• Fixed sleep/wake times (even weekends).\n• Limit screens/caffeine late; dim lights 1–2 hours before bed.\n• Make the room cool, dark, quiet; short pre‑bed routine.\nIf it persists or worsens, discuss with a clinician.';
    }
    if (/stress|anxiety|anxious|burnout/.test(q)) {
        return 'Manage stress with small, steady habits: \n• Try 4–7–8 breathing or 5‑minute mindful breaks 2–3×/day.\n• Short daily walks and regular sleep/wake times.\n• Stay connected—talk to someone you trust; consider counseling if it impacts daily life.\nSeek urgent help for thoughts of self‑harm.';
    }
    if (/exercise|workout|fitness|activity/.test(q)) {
        return 'Aim for activity you enjoy; consistency first: \n• Target ~150 minutes/week of moderate cardio plus 2 days of strength if able.\n• Start with 10–15 minute sessions and build gradually.\n• Mix cardio, strength, and mobility; rest when needed.\nCheck with a clinician if you have medical concerns.';
    }
    if (/advice me|advise me|help me|what should i do\??$/.test(q)) {
        return 'Here’s a quick way to get focused advice: \n• Tell me the main concern (e.g., “headaches 2 weeks” or “feeling low energy”).\n• Share key details (onset, triggers, any tests or meds).\n• Ask what it might mean, immediate steps, and when to see a clinician.\nIf urgent symptoms (chest pain, breathing trouble, confusion), seek care now.';
    }

    if (context && context.condition) {
        const cond = (context.condition || '').toLowerCase();
        if (q.includes('what') || q.includes('mean') || q.includes('explain')) {
            return `The AI detected indicators for ${context.condition}. This is not a diagnosis. Consider confirming with a clinician and request relevant tests for ${context.condition}.`;
        }
        if (q.includes('next') || q.includes('steps') || q.includes('follow')) {
            return `Next steps commonly include seeking clinical confirmation, discussing symptoms with a provider, and following any recommended tests or supplements; specific actions depend on ${context.condition}.`;
        }
        if (cond.includes('pregn') || q.includes('pregn')) {
            return 'For possible pregnancy indicators: confirm with a clinical test, begin prenatal vitamins with folic acid, and book an appointment for confirmation.';
        }
    }

    if (q.includes('pregn') || q.includes('pregnancy')) {
        return 'Based on typical indicators, consider confirming with a healthcare provider and starting prenatal vitamins with folic acid.';
    }
    if (q.includes('anemia') || q.includes('iron')) {
        return 'Mild anemia is often managed with dietary changes and iron supplements after clinician confirmation—get blood tests to guide dosing.';
    }
    if (q.includes('blood sugar') || q.includes('diabet')) {
        return 'If concerned about blood sugar, consult your clinician for glucose testing and individualized management plans.';
    }
    if (q.includes('stress') || q.includes('anx')) {
        return 'Useful steps for mild stress: breathing exercises, short regular walks, sleep hygiene, and talking to someone you trust; seek professional help if severe.';
    }

    return 'I can help with health questions and next steps. Try: “signs of dehydration”, “balanced diet tips”, “better sleep”, “stress relief”, or ask about a specific finding from your results.';
}

// Prefer server chat endpoint when available; fallback to client mock
async function chatRespond(query, context) {
    try {
        const resp = await fetch('http://localhost:4000/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: query, context })
        });
        if (resp.ok) {
            const data = await resp.json();
            if (data && typeof data.reply === 'string') return data.reply;
        }
        // Non-OK or missing reply: fallback
        return await mockAiRespondWithContext(query, context);
    } catch (e) {
        return await mockAiRespondWithContext(query, context);
    }
}

function appendUserMessage(text) {
    const messages = document.getElementById('advice-messages');
    if (!messages) return;
    const msg = { role: 'user', text, ts: Date.now() };
    messages.appendChild(renderMessageNode(msg));
    messages.scrollTop = messages.scrollHeight;
}

function appendBotMessage(text) {
    const messages = document.getElementById('advice-messages');
    if (!messages) return;
    const msg = { role: 'bot', text, ts: Date.now() };
    messages.appendChild(renderMessageNode(msg));
    messages.scrollTop = messages.scrollHeight;
}

function escapeHtml(unsafe) {
    try {
        return (unsafe || '').replace(/[&<"'`>]/g, function (m) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' })[m];
        });
    } catch (e) { return '' + unsafe; }
}

/**
 * Populate the Condition Detail screen using window.activeConditionDetail or sensible fallbacks.
 */
function populateConditionDetail() {
    const screen = document.getElementById('condition-detail');
    if (!screen) return;

    const detail = window.activeConditionDetail || getMostRecentCondition();
    if (!detail) {
        showToast('No condition details available');
        if (window.screenManager) window.screenManager.showScreen('results');
        return;
    }

    // Basic fields
    const titleEl = screen.querySelector('.detail-header h2');
    const banner = screen.querySelector('.confidence-banner');
    const confNumber = screen.querySelector('.confidence-number');
    const confTextTitle = screen.querySelector('.confidence-text h3');
    const confTextPara = screen.querySelector('.confidence-text p');

    const findingsList = screen.querySelector('.findings-list');
    const timelineCard = screen.querySelector('.timeline-card');
    const timelineWeeks = screen.querySelector('.timeline-item .value');
    const nextStepsContainer = screen.querySelector('.next-steps');
    const progressFill = screen.querySelector('.timeline-card .progress-fill');
    const bookmarkBtn = screen.querySelector('.bookmark-btn');

    // Normalize data sources
    const key = detail.conditionKey || (detail.condition && detail.condition.toLowerCase().replace(/\s+/g, '')) || null;
    const healthData = window.healthDataManager && window.healthDataManager.getMockResults ? window.healthDataManager.getMockResults() : {};
    const mock = key ? (healthData[key] || {}) : {};

    const confidence = Number(detail.confidence || detail.confidenceScore || mock.confidence || 0);
    const summary = detail.findings && (detail.findings.summary || detail.findings.description) || detail.summary || detail.description || mock.summary || '';

    // Title
    if (titleEl) titleEl.textContent = detail.condition || detail.name || 'Condition Details';

    // Confidence banner
    if (banner) {
        banner.classList.remove('high', 'medium', 'low');
        if (confidence >= 80) banner.classList.add('high');
        else if (confidence >= 60) banner.classList.add('medium');
        else banner.classList.add('low');
    }
    if (confNumber) confNumber.textContent = confidence ? `${confidence}%` : '—';
    if (confTextTitle) confTextTitle.textContent = confidence >= 80 ? 'High Confidence' : (confidence >= 60 ? 'Moderate Confidence' : 'Low Confidence');
    if (confTextPara) confTextPara.textContent = summary || (confidence ? 'Indicators detected' : 'No strong indicators');

    // Findings list
    if (findingsList) {
        findingsList.innerHTML = '';
        const findings = [];
        // Accept multiple possible shapes for findings
        if (Array.isArray(detail.findings && detail.findings.items)) findings.push(...detail.findings.items.map(i => i.title || i));
        if (Array.isArray(detail.findings && detail.findings.keyFindings)) findings.push(...detail.findings.keyFindings.map(i => i.title || i));
        if (Array.isArray(detail.findings && detail.findings.findings)) findings.push(...detail.findings.findings.map(i => i.title || i));
        if (detail.findings && typeof detail.findings === 'string') findings.push(detail.findings);
        if (detail.findings && detail.findings.description) findings.push(detail.findings.description);
        if (summary) findings.push(summary);
        if (mock && mock.summary) findings.push(mock.summary);

        const unique = Array.from(new Set(findings)).filter(Boolean);
        if (unique.length === 0) {
            const el = document.createElement('div'); el.className = 'finding-item muted'; el.innerHTML = '<span>No specific findings available.</span>';
            findingsList.appendChild(el);
        } else {
            unique.forEach(f => {
                const el = document.createElement('div'); el.className = 'finding-item';
                el.innerHTML = `<i class="fas fa-check-circle"></i><span>${escapeHtml(f)}</span>`;
                findingsList.appendChild(el);
            });
        }
    }

    // Timeline / metrics
    try {
        if (timelineCard) {
            // Estimated weeks and due date: many condições (like pregnancy) provide weeks/dueDate
            const weeksVal = detail.findings && (detail.findings.weeks || detail.findings.estimatedWeeks) || mock.weeks || detail.weeks || '';
            const dueDate = detail.findings && (detail.findings.dueDate || detail.findings.estimatedDueDate) || mock.dueDate || detail.dueDate || '';

            const weekEl = timelineCard.querySelector('.timeline-item .value');
            const dueEl = timelineCard.querySelectorAll('.timeline-item .value')[1];
            if (weekEl) weekEl.textContent = weeksVal || (mock.weeks || '—');
            if (dueEl) dueEl.textContent = dueDate || (mock.dueDate || '—');

            if (progressFill) {
                const pct = Math.min(100, Math.max(0, Math.round(confidence)));
                progressFill.style.width = `${pct}%`;
            }
        }
    } catch (e) { console.warn('Timeline populate failed', e); }

    // Next steps / recommendations
    if (nextStepsContainer) {
        nextStepsContainer.innerHTML = '';
        const recs = [];
        if (detail.findings && Array.isArray(detail.findings.recommendations)) recs.push(...detail.findings.recommendations);
        if (detail.recommendations && Array.isArray(detail.recommendations)) recs.push(...detail.recommendations);
        if (mock && mock.recommendation) recs.push(mock.recommendation);
        if (mock && mock.recommendations) recs.push(...[].concat(mock.recommendations));
        if (recs.length === 0) {
            // Generic suggestions
            recs.push('Consider clinical confirmation with a healthcare provider.');
            recs.push('If symptoms persist or worsen, seek prompt medical attention.');
        }

        recs.slice(0,6).forEach(r => {
            const card = document.createElement('div'); card.className = 'step-card';
            card.innerHTML = `<i class="fas fa-check-circle"></i><div><h5>${escapeHtml(r.split(':')[0] || 'Recommendation')}</h5><p>${escapeHtml(r)}</p></div>`;
            nextStepsContainer.appendChild(card);
        });
    }

    // Bookmark toggle wiring
    if (bookmarkBtn && !bookmarkBtn.dataset.wired) {
        bookmarkBtn.dataset.wired = '1';
        const iconEl = bookmarkBtn.querySelector('i');
        function refreshBookmarkState() {
            const saved = (window.healthDataManager && window.healthDataManager.getSavedConditions && window.healthDataManager.getSavedConditions()) || [];
            const keyToCheck = detail.conditionKey || detail.condition;
            const exists = saved.find(s => (s.conditionKey || s.condition) === keyToCheck);
            if (iconEl) iconEl.className = `fas ${exists ? 'fa-bookmark' : 'fa-bookmark'}`;
            bookmarkBtn.title = exists ? 'Saved' : 'Save for later';
        }
        bookmarkBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            try {
                window.healthDataManager.saveCondition(detail);
                showToast('Condition saved');
                refreshBookmarkState();
            } catch (err) { console.warn('bookmark save failed', err); showToast('Save failed'); }
        });
        refreshBookmarkState();
    }
}

function getMostRecentCondition() {
    try {
        const history = window.healthDataManager && window.healthDataManager.getAnalysisHistory ? window.healthDataManager.getAnalysisHistory() : [];
        if (history && history.length) {
            const first = history[0];
            if (first && Array.isArray(first.insights) && first.insights.length) return { condition: first.insights[0].condition, conditionKey: first.insights[0].conditionKey, confidence: first.insights[0].confidence, findings: first.insights[0] };
        }
    } catch (e) {}
    return null;
}


{
    // Clinics / Hospitals interactions
    const CLINICS = [
        {
            id: 'clinic-1',
            name: 'Onitsha General Hospital',
            rating: '4.4',
            reviews: '520 reviews',
            type: 'General • Hospital',
            address: 'Awka Road, Onitsha',
            hours: 'Open 24/7',
            services: ['Emergency', 'Surgery', 'Imaging & Labs'],
            phone: '+2348012345678',
            distance: 1.2,
            lat: 6.151, lng: 6.785
        },
        {
            id: 'clinic-2',
            name: 'St. Charles Borromeo Specialist Hospital',
            rating: '4.5',
            reviews: '1,120 reviews',
            type: 'Specialist • Hospital',
            address: 'Onitsha-Owerri Road, Onitsha',
            hours: 'Open 24/7',
            services: ['Specialist care', 'Cardiology', 'Surgery'],
            phone: '+2348098765432',
            distance: 2.1,
            lat: 6.164, lng: 6.779
        },
        {
            id: 'clinic-3',
            name: 'TeleHealth — 24/7',
            rating: '4.1',
            reviews: '3,400 reviews',
            type: 'Telehealth • Online',
            address: 'Online',
            hours: '24/7',
            services: ['Instant consults', 'Remote prescriptions'],
            phone: '',
            distance: 0,
            lat: null, lng: null
        },
        {
            id: 'clinic-4',
            name: 'Bridgehead Medical Centre',
            rating: '4.0',
            reviews: '340 reviews',
            type: 'Family Medicine • Clinic',
            address: 'Bridge Head, Onitsha',
            hours: 'Open • Mon–Sat 08:00–18:00',
            services: ['Consultations', 'Pharmacy', 'Labs'],
            phone: '+2348011122233',
            distance: 1.8,
            lat: 6.144, lng: 6.787
        },
        {
            id: 'clinic-5',
            name: 'Awada Medical Centre',
            rating: '4.2',
            reviews: '410 reviews',
            type: 'Primary Care • Clinic',
            address: 'Awada Layout, Onitsha',
            hours: 'Open • Daily 08:00–20:00',
            services: ['Checkups', 'Vaccinations', 'Labs'],
            phone: '+2348011223344',
            distance: 3.4,
            lat: 6.167, lng: 6.810
        },
        {
            id: 'clinic-6',
            name: 'Fegge Community Clinic',
            rating: '4.0',
            reviews: '270 reviews',
            type: 'Community • Clinic',
            address: 'Fegge, Onitsha',
            hours: 'Open • Mon–Fri 08:00–17:00',
            services: ['General practice', 'Maternal & Child'],
            phone: '+2348011334455',
            distance: 2.3,
            lat: 6.138, lng: 6.786
        },
        {
            id: 'clinic-7',
            name: 'GRA Specialist Hospital',
            rating: '4.6',
            reviews: '620 reviews',
            type: 'Specialist • Hospital',
            address: 'GRA Phase I, Onitsha',
            hours: 'Open • Mon–Sat 08:00–20:00',
            services: ['Surgery', 'Imaging', 'Pharmacy'],
            phone: '+2348011445566',
            distance: 2.7,
            lat: 6.155, lng: 6.794
        },
        {
            id: 'clinic-8',
            name: 'Upper Iweka Urgent Care',
            rating: '3.9',
            reviews: '190 reviews',
            type: 'Urgent Care • Clinic',
            address: 'Upper Iweka, Onitsha',
            hours: 'Open • Daily 08:00–22:00',
            services: ['Urgent care', 'Wound care', 'X-ray'],
            phone: '+2348011556677',
            distance: 1.6,
            lat: 6.154, lng: 6.787
        }
    ];

    // Map removed; only keep filtered results state
    let clinicFilteredResults = CLINICS.slice();

    // Map functions removed

    function updateClinicMarkers(list) {
        // no-op after map removal; keep filtered results in sync
        clinicFilteredResults = list.slice();
    }

    function focusClinicOnMap(id) { /* removed */ }

    function renderClinicCards(list = CLINICS) {
        const container = document.getElementById('clinic-list');
        if (!container) return;
        container.innerHTML = '';
        list.forEach(c => {
            const el = document.createElement('div');
            el.className = 'clinic-card';
            el.dataset.clinicId = c.id;
            el.innerHTML = `
                <div class="clinic-info">
                    <h4>${c.name}</h4>
                    <p class="clinic-meta">${c.type} • ${c.distance ? c.distance + ' km' : 'Online'} • ${c.hours.includes('Open') ? 'Open' : c.hours}</p>
                    <div class="clinic-rating"><i class="fas fa-star"></i> ${c.rating} <span class="muted">• ${c.reviews}</span></div>
                    <div class="clinic-actions">
                    ${c.phone ? `<a class="btn-small" href="tel:${c.phone}" aria-label="Call ${c.name}">Call</a>` : `<a class="btn-small" href="#" aria-label="Open ${c.name}">Open</a>`}
                    <a class="btn-small outline directions-btn" href="${c.address && c.address !== 'Online' ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}` : '#'}" target="_blank" rel="noopener" aria-label="Directions to ${c.name}">Directions</a>
                    <button class="btn-small book-btn" data-clinic-id="${c.id}">Book</button>
                </div>
                </div>
            `;
            container.appendChild(el);
        });
    attachClinicCardListeners();
    }

    function attachClinicCardListeners() {
    document.querySelectorAll('.clinic-card .book-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = btn.dataset.clinicId;
        openAppointment(id);
            });
        });
        // make entire card clickable (accessibility)
        document.querySelectorAll('.clinic-card').forEach(card => {
            card.tabIndex = 0;
            card.addEventListener('click', (e) => {
                if (e.target.closest('.book-btn') || e.target.tagName === 'A') return;
                const id = card.dataset.clinicId;
                openClinicDetail(id);
            });
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    openClinicDetail(card.dataset.clinicId);
                }
            });
        });
    }

    function openClinicDetail(id) {
        const clinic = CLINICS.find(c => c.id === id);
        if (!clinic) return;
    window.currentClinicId = id;
        const setText = (idSel, text) => {
            const el = document.getElementById(idSel);
            if (el) el.textContent = text;
        };
        setText('clinic-detail-title', clinic.name);
        setText('clinic-rating', clinic.rating);
        setText('clinic-reviews', `• ${clinic.reviews}`);
        setText('clinic-type', clinic.type);
        setText('clinic-address', clinic.address);
        setText('clinic-hours', clinic.hours);
        const servicesEl = document.getElementById('clinic-services');
        if (servicesEl) {
            servicesEl.innerHTML = clinic.services.map(s => `<li>${s}</li>`).join('');
        }
        const callBtn = document.getElementById('clinic-call-btn');
        if (callBtn && clinic.phone) callBtn.href = `tel:${clinic.phone}`;
        const dirBtn = document.getElementById('clinic-directions-btn');
        if (dirBtn) {
            if (clinic.address && clinic.address !== 'Online') {
                dirBtn.onclick = () => {
                    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinic.address)}`;
                    window.open(url, '_blank', 'noopener');
                };
                dirBtn.disabled = false;
            } else {
                dirBtn.onclick = null;
                dirBtn.disabled = true;
            }
        }
        const bookBtn = document.getElementById('clinic-book-btn');
        if (bookBtn) {
            bookBtn.onclick = (e) => { e.preventDefault(); openAppointment(clinic.id); };
        }
        // show detail screen
        navigateTo('clinic-detail');
    // map removed
    }

    // Appointment flow
    function openAppointment(id) {
        const clinic = CLINICS.find(c => c.id === id) || CLINICS.find(c => c.id === window.currentClinicId);
        if (!clinic) return;
        window.currentClinicId = clinic.id;
        const nameEl = document.getElementById('appt-clinic-name');
        if (nameEl) nameEl.textContent = clinic.name;
        const dateEl = document.getElementById('appt-date');
        if (dateEl) {
            const today = new Date();
            dateEl.min = today.toISOString().slice(0,10);
            dateEl.value = today.toISOString().slice(0,10);
        }
        const timeEl = document.getElementById('appt-time');
        if (timeEl) {
            timeEl.innerHTML = ['08:00','09:30','11:00','13:00','15:30','17:00'].map(t => `<option value="${t}">${t}</option>`).join('');
        }
        navigateTo('appointment');
    }

    // Search & filters
    const clinicSearch = document.getElementById('clinic-search');
    const filterType = document.getElementById('filter-type');
    const filterSpecialty = document.getElementById('filter-specialty');
    const filterDistance = document.getElementById('filter-distance');
    // Type filter chips
    const chipsContainer = document.getElementById('clinic-type-chips');
    let chipType = 'all';

    function applyClinicFilters() {
        let results = CLINICS.slice();
        const q = clinicSearch ? clinicSearch.value.trim().toLowerCase() : '';
        if (q) {
            results = results.filter(c => (c.name + ' ' + c.type + ' ' + c.address).toLowerCase().includes(q));
        }
        // Chip type has precedence over dropdown (if used)
        const activeType = chipType && chipType !== 'all' ? chipType : (filterType ? filterType.value : null);
        if (activeType && activeType !== 'All' && activeType !== 'all') {
            results = results.filter(c => {
                const t = c.type.toLowerCase();
                const n = c.name.toLowerCase();
                if (activeType === 'hospital') return t.includes('hospital');
                if (activeType === 'clinic') return t.includes('clinic');
                if (activeType === 'urgent') return t.includes('emergency') || n.includes('urgent');
                return true;
            });
        }
        // distance filter (simple numeric parse)
        const dist = filterDistance ? filterDistance.value : null;
        if (dist && dist.includes('Within')) {
            const km = parseInt(dist.replace(/[^\d]/g, ''), 10);
            results = results.filter(c => c.distance === 0 ? true : c.distance <= km);
        }
    renderClinicCards(results);
    updateClinicMarkers(results);
        const countEl = document.getElementById('clinics-found');
        if (countEl) countEl.textContent = results.length;
        const nearestEl = document.getElementById('nearest-summary');
        if (nearestEl) {
            const nearest = results
                .filter(c => c.distance > 0 && c.lat != null && c.lng != null)
                .sort((a,b) => (a.distance || 9999) - (b.distance || 9999))[0];
            nearestEl.textContent = nearest ? `${nearest.name} • ${nearest.distance} km` : '—';
        }
    }

    // wire search & filter events
    if (clinicSearch) clinicSearch.addEventListener('input', applyClinicFilters);
    if (filterType) filterType.addEventListener('change', applyClinicFilters);
    if (filterSpecialty) filterSpecialty.addEventListener('change', applyClinicFilters);
    if (filterDistance) filterDistance.addEventListener('change', applyClinicFilters);
    const clinicSearchBtn = document.getElementById('clinic-search-btn');
    if (clinicSearchBtn) clinicSearchBtn.addEventListener('click', applyClinicFilters);

    // Wire chips
    if (chipsContainer) {
        chipsContainer.addEventListener('click', (e) => {
            const chip = e.target.closest('.chip');
            if (!chip) return;
            chipsContainer.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            chipType = (chip.getAttribute('data-chip') || 'all').toLowerCase();
            applyClinicFilters();
        });
    }

    // use-location (mock)
    // Remove use-location behavior tied to map; keep button for future extensions
    const useLocationBtn = document.getElementById('use-location-btn');
    if (useLocationBtn) {
        useLocationBtn.addEventListener('click', () => {
            // Optional: adjust distances or just show a toast; keeping simple now
            alert('Location detection is disabled. Map view has been removed.');
        });
    }

    // Show on map stub
    // show-on-map removed

    // Save clinic to local dashboard
    const clinicSaveBtn = document.getElementById('clinic-save-btn');
    if (clinicSaveBtn) clinicSaveBtn.addEventListener('click', () => {
        const title = document.getElementById('clinic-detail-title')?.textContent;
        if (!title) return;
        const saved = JSON.parse(localStorage.getItem('savedClinics') || '[]');
        if (!saved.find(s => s.name === title)) {
            saved.push({ name: title, savedAt: new Date().toISOString() });
            localStorage.setItem('savedClinics', JSON.stringify(saved));
        }
        alert(`${title} saved to your dashboard.`);
        navigateTo('dashboard');
        // refresh saved list in dashboard (if present)
        const savedContainer = document.getElementById('saved-conditions');
        if (savedContainer) {
            const html = saved.map(s => `<div class="saved-card"><h5>${s.name}</h5><small>${new Date(s.savedAt).toLocaleString()}</small></div>`).join('');
            savedContainer.innerHTML = html;
        }
    });

    // initialize list on load
    renderClinicCards();
    applyClinicFilters();
    // map removed

    // Appointment form submission
    const apptForm = document.getElementById('appointment-form');
    if (apptForm) {
        apptForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const clinic = CLINICS.find(c => c.id === window.currentClinicId);
            const date = document.getElementById('appt-date')?.value;
            const time = document.getElementById('appt-time')?.value;
            const reason = document.getElementById('appt-reason')?.value || '';
            const contact = document.getElementById('appt-contact')?.value;
            if (!clinic || !date || !time || !contact) return;
            const appt = { clinicId: clinic.id, clinicName: clinic.name, date, time, reason, contact, createdAt: new Date().toISOString() };
            const saved = JSON.parse(localStorage.getItem('appointments') || '[]');
            saved.push(appt);
            localStorage.setItem('appointments', JSON.stringify(saved));
            const success = document.getElementById('appt-success');
            if (success) {
                success.style.display = 'block';
                setTimeout(() => { success.style.display = 'none'; navigateTo('dashboard'); }, 1200);
            } else {
                navigateTo('dashboard');
            }
        });
    }
}
