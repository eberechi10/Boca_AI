/**
 * AI Integration Module
 * Coordinates between image capture, AI analysis, and UI updates
 */

class AIIntegrationManager {
    constructor() {
        this.healthAnalyzer = null;
        this.imageCaptureManager = null;
        this.isInitialized = false;
        this.currentAnalysis = null;
        this.analysisCallbacks = [];
    }
    
    /**
     * Initialize AI integration system
     */
    async initialize() {
        try {
            console.log('Initializing AI Integration System...');
            
            // Initialize health analyzer
            this.healthAnalyzer = new HealthImageAnalyzer();
            const analyzerReady = await this.healthAnalyzer.initialize();
            
            if (!analyzerReady) {
                throw new Error('Failed to initialize health analyzer');
            }
            
            // Initialize image capture manager
            this.imageCaptureManager = new ImageCaptureManager();
            
            this.isInitialized = true;
            console.log('AI Integration System initialized successfully');
            
            // Update UI to show AI is ready
            this.updateAIStatus('ready');
            
            return true;
        } catch (error) {
            console.error('Failed to initialize AI system:', error);
            this.updateAIStatus('error', error.message);
            return false;
        }
    }
    
    /**
     * Start camera for image capture
     */
    async startCamera() {
        if (!this.isInitialized) {
            throw new Error('AI system not initialized');
        }
        
        try {
            const cameraReady = await this.imageCaptureManager.initializeCamera();
            
            if (!cameraReady) {
                throw new Error('Failed to initialize camera');
            }
            
            return true;
        } catch (error) {
            console.error('Failed to start camera:', error);
            throw error;
        }
    }
    
    /**
     * Setup camera preview
     */
    async setupCameraPreview(videoElement) {
        if (!this.imageCaptureManager.isInitialized) {
            throw new Error('Camera not initialized');
        }
        
        return await this.imageCaptureManager.setupVideoPreview(videoElement);
    }
    
    /**
     * Capture and analyze image from camera
     */
    async captureAndAnalyze() {
        if (!this.isInitialized) {
            throw new Error('AI system not initialized');
        }
        
        try {
            // Capture image from camera
            const imageFile = await this.imageCaptureManager.captureImage();
            
            // Analyze the captured image
            return await this.analyzeImage(imageFile);
        } catch (error) {
            console.error('Failed to capture and analyze image:', error);
            throw error;
        }
    }
    
    /**
     * Analyze uploaded image
     */
    async analyzeUploadedImage(file) {
        if (!this.isInitialized) {
            throw new Error('AI system not initialized');
        }
        
        try {
            // Process uploaded image
            const processedFile = await this.imageCaptureManager.processUploadedImage(file);
            
            // Analyze the processed image
            return await this.analyzeImage(processedFile);
        } catch (error) {
            console.error('Failed to analyze uploaded image:', error);
            throw error;
        }
    }
    
    /**
     * Core image analysis function
     */
    async analyzeImage(imageFile) {
        try {
            console.log('Starting image analysis...');
            
            // Update UI to show analysis in progress
            this.updateAnalysisProgress(0, 'Preparing image...');
            
            // Simulate progress updates
            this.simulateAnalysisProgress();
            
            // Try server-side analysis first (faster/more accurate on server)
            let analysisResult = null;
            try {
                const form = new FormData();
                form.append('image', imageFile);

                const resp = await fetch('http://localhost:4000/api/analyze', {
                    method: 'POST',
                    body: form
                });

                if (resp.ok) {
                    analysisResult = await resp.json();
                } else {
                    console.warn('Server analysis failed, falling back to local analyzer');
                }
            } catch (e) {
                console.warn('Server analysis unreachable, falling back to local analyzer', e);
            }

            // If server didn't return a result, run local analyzer
            if (!analysisResult) {
                analysisResult = await this.healthAnalyzer.analyzeImage(imageFile);
            }
            
            // Store current analysis
            this.currentAnalysis = analysisResult;
            
            // Update UI with results
            this.updateAnalysisProgress(100, 'Analysis complete');
            
            // Notify callbacks
            this.notifyAnalysisComplete(analysisResult);
            
            console.log('Image analysis completed:', analysisResult);
            
            return analysisResult;
        } catch (error) {
            console.error('Image analysis failed:', error);
            this.updateAnalysisProgress(-1, 'Analysis failed');
            throw error;
        }
    }
    
    /**
     * Simulate analysis progress for better UX
     */
    simulateAnalysisProgress() {
        const steps = [
            { progress: 10, message: 'Uploading image...' },
            { progress: 30, message: 'Preprocessing image...' },
            { progress: 50, message: 'Running AI analysis...' },
            { progress: 70, message: 'Processing results...' },
            { progress: 90, message: 'Finalizing analysis...' }
        ];
        
        steps.forEach((step, index) => {
            setTimeout(() => {
                this.updateAnalysisProgress(step.progress, step.message);
            }, (index + 1) * 500);
        });
    }
    
    /**
     * Update analysis progress in UI
     */
    updateAnalysisProgress(progress, message) {
        // Update progress text
        const progressText = document.querySelector('.progress-text');
        if (progressText && progress >= 0) {
            progressText.textContent = progress + '%';
        }
        
        // Update status text
        const statusText = document.querySelector('.status-text');
        if (statusText) {
            statusText.textContent = message;
        }
        
        // Update scanning steps
        this.updateScanningSteps(progress);
        
        // Notify any registered callbacks
        this.analysisCallbacks.forEach(callback => {
            if (typeof callback.onProgress === 'function') {
                callback.onProgress(progress, message);
            }
        });
    }
    
    /**
     * Update scanning steps UI
     */
    updateScanningSteps(progress) {
        const steps = document.querySelectorAll('.step');
        
        steps.forEach((step, index) => {
            step.classList.remove('active', 'completed');
            
            if (progress > (index + 1) * 25) {
                step.classList.add('completed');
            } else if (progress > index * 25) {
                step.classList.add('active');
            }
        });
    }
    
    /**
     * Update AI system status
     */
    updateAIStatus(status, message = '') {
        const statusIndicator = document.querySelector('.ai-status');
        if (statusIndicator) {
            // Ensure we only update text node if present
            statusIndicator.className = `ai-status ${status}`;
            const textEl = statusIndicator.querySelector('.text');
            if (textEl) textEl.textContent = message || this.getStatusMessage(status);
        }
        
        // Update scan buttons based on status
        this.updateScanButtons(status === 'ready');
    }
    
    /**
     * Get status message
     */
    getStatusMessage(status) {
        const messages = {
            'initializing': 'Initializing AI...',
            'ready': 'AI Ready',
            'analyzing': 'Analyzing...',
            'error': 'AI Error'
        };
        
        return messages[status] || status;
    }
    
    /**
     * Update scan button states
     */
    updateScanButtons(enabled) {
        const scanButtons = document.querySelectorAll('.btn-option, .btn-scan');
        
        scanButtons.forEach(button => {
            button.disabled = !enabled;
            
            if (enabled) {
                button.classList.remove('disabled');
            } else {
                button.classList.add('disabled');
            }
        });
    }
    
    /**
     * Register analysis callback
     */
    onAnalysis(callback) {
        this.analysisCallbacks.push(callback);
    }
    
    /**
     * Notify analysis complete
     */
    notifyAnalysisComplete(result) {
        this.analysisCallbacks.forEach(callback => {
            if (typeof callback.onComplete === 'function') {
                callback.onComplete(result);
            }
        });
    }
    
    /**
     * Get current analysis result
     */
    getCurrentAnalysis() {
        return this.currentAnalysis;
    }
    
    /**
     * Get analysis history
     */
    getAnalysisHistory() {
        return this.healthAnalyzer ? this.healthAnalyzer.getAnalysisHistory() : [];
    }
    
    /**
     * Clear analysis history
     */
    clearAnalysisHistory() {
        if (this.healthAnalyzer) {
            this.healthAnalyzer.clearHistory();
        }
        this.currentAnalysis = null;
    }
    
    /**
     * Get AI model status
     */
    getModelStatus() {
        return this.healthAnalyzer ? this.healthAnalyzer.getModelStatus() : null;
    }
    
    /**
     * Stop camera
     */
    stopCamera() {
        if (this.imageCaptureManager) {
            this.imageCaptureManager.stopCamera();
        }
    }
    
    /**
     * Switch camera (front/back)
     */
    async switchCamera() {
        if (this.imageCaptureManager) {
            return await this.imageCaptureManager.switchCamera();
        }
        return false;
    }
    
    /**
     * Dispose of all resources
     */
    dispose() {
        if (this.healthAnalyzer) {
            this.healthAnalyzer.dispose();
        }
        
        if (this.imageCaptureManager) {
            this.imageCaptureManager.dispose();
        }
        
        this.analysisCallbacks = [];
        this.currentAnalysis = null;
        this.isInitialized = false;
        
        console.log('AI Integration Manager disposed');
    }
}

// Export for use in other modules
window.AIIntegrationManager = AIIntegrationManager;