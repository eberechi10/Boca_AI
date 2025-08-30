/**
 * Image Capture and Processing Module
 * Handles camera access, image capture, and file upload
 */

class ImageCaptureManager {
    constructor() {
        this.stream = null;
        this.video = null;
        this.canvas = null;
        this.context = null;
        this.isInitialized = false;
        this.constraints = {
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user' // Front camera for selfies
            }
        };
    }
    
    /**
     * Initialize camera access
     */
    async initializeCamera() {
        try {
            // Check if camera is supported
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error('Camera not supported in this browser');
            }
            
            // Request camera permission
            this.stream = await navigator.mediaDevices.getUserMedia(this.constraints);
            
            this.isInitialized = true;
            console.log('Camera initialized successfully');
            
            return true;
        } catch (error) {
            console.error('Failed to initialize camera:', error);
            this.handleCameraError(error);
            return false;
        }
    }
    
    /**
     * Setup video element for camera preview
     */
    setupVideoPreview(videoElement) {
        if (!this.stream) {
            throw new Error('Camera not initialized');
        }
        this.video = videoElement;
        console.log('ImageCaptureManager: attaching stream to video element', this.stream);
        // Ensure autoplay works: mute the video and set playsinline
        try {
            this.video.muted = true;
        } catch (e) {
            /* ignore */
        }
        this.video.setAttribute('playsinline', '');
        this.video.style.display = 'block';
        this.video.srcObject = this.stream;
        // Log tracks
        try {
            const tracks = this.stream.getTracks ? this.stream.getTracks() : [];
            console.log('ImageCaptureManager: stream tracks:', tracks.map(t => t.kind + ':' + t.label));
        } catch (e) {
            console.warn('ImageCaptureManager: unable to read stream tracks', e);
        }
        const playPromise = this.video.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise.then(() => {
                console.log('ImageCaptureManager: video.play() succeeded');
            }).catch(err => {
                console.warn('ImageCaptureManager: video.play() rejected', err);
            });
        }
        return new Promise((resolve) => {
            this.video.onloadedmetadata = () => {
                console.log('ImageCaptureManager: video onloadedmetadata, videoWidth=', this.video.videoWidth, 'videoHeight=', this.video.videoHeight);
                resolve();
            };
            // Fallback: resolve after a short timeout if metadata doesn't fire
            setTimeout(() => {
                console.log('ImageCaptureManager: onloadedmetadata timeout, resolving');
                resolve();
            }, 1000);
        });
    }
    
    /**
     * Capture image from video stream
     */
    captureImage() {
        if (!this.video) {
            throw new Error('Video not setup');
        }
        
        // Create canvas if not exists
        if (!this.canvas) {
            this.canvas = document.createElement('canvas');
            this.context = this.canvas.getContext('2d');
        }
        
        // Set canvas dimensions to match video
        this.canvas.width = this.video.videoWidth;
        this.canvas.height = this.video.videoHeight;
        
        // Draw current video frame to canvas
        this.context.drawImage(this.video, 0, 0);
        
        // Convert canvas to blob
        return new Promise((resolve) => {
            this.canvas.toBlob((blob) => {
                const file = new File([blob], `health-scan-${Date.now()}.jpg`, {
                    type: 'image/jpeg'
                });
                resolve(file);
            }, 'image/jpeg', 0.9);
        });
    }
    
    /**
     * Process uploaded image file
     */
    async processUploadedImage(file) {
        return new Promise((resolve, reject) => {
            // Validate file type
            if (!file.type.startsWith('image/')) {
                reject(new Error('Please select a valid image file'));
                return;
            }
            
            // Validate file size (max 10MB)
            const maxSize = 10 * 1024 * 1024;
            if (file.size > maxSize) {
                reject(new Error('Image file too large. Please select a file under 10MB'));
                return;
            }
            
            // Create image element to validate and resize if needed
            const img = new Image();
            img.onload = () => {
                // Resize image if too large
                const resizedFile = this.resizeImage(img, file);
                resolve(resizedFile);
            };
            img.onerror = () => {
                reject(new Error('Invalid image file'));
            };
            img.src = URL.createObjectURL(file);
        });
    }
    
    /**
     * Resize image if needed
     */
    resizeImage(img, originalFile) {
        const maxWidth = 1280;
        const maxHeight = 720;
        
        // Check if resize is needed
        if (img.width <= maxWidth && img.height <= maxHeight) {
            return originalFile;
        }
        
        // Calculate new dimensions
        let { width, height } = img;
        
        if (width > height) {
            if (width > maxWidth) {
                height = (height * maxWidth) / width;
                width = maxWidth;
            }
        } else {
            if (height > maxHeight) {
                width = (width * maxHeight) / height;
                height = maxHeight;
            }
        }
        
        // Create canvas for resizing
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        canvas.width = width;
        canvas.height = height;
        
        // Draw resized image
        ctx.drawImage(img, 0, 0, width, height);
        
        // Convert to blob
        return new Promise((resolve) => {
            canvas.toBlob((blob) => {
                const resizedFile = new File([blob], originalFile.name, {
                    type: 'image/jpeg'
                });
                resolve(resizedFile);
            }, 'image/jpeg', 0.9);
        });
    }
    
    /**
     * Switch camera (front/back)
     */
    async switchCamera() {
        if (!this.isInitialized) {
            throw new Error('Camera not initialized');
        }
        
        // Toggle facing mode
        const currentFacingMode = this.constraints.video.facingMode;
        this.constraints.video.facingMode = currentFacingMode === 'user' ? 'environment' : 'user';
        
        // Stop current stream
        this.stopCamera();
        
        // Restart with new constraints
        return await this.initializeCamera();
    }
    
    /**
     * Stop camera stream
     */
    stopCamera() {
        if (this.stream) {
            this.stream.getTracks().forEach(track => {
                track.stop();
            });
            this.stream = null;
        }
        
        if (this.video) {
            this.video.srcObject = null;
        }
        
        this.isInitialized = false;
        console.log('Camera stopped');
    }
    
    /**
     * Handle camera errors
     */
    handleCameraError(error) {
        let errorMessage = 'Camera access failed';
        
        switch (error.name) {
            case 'NotAllowedError':
                errorMessage = 'Camera permission denied. Please allow camera access and try again.';
                break;
            case 'NotFoundError':
                errorMessage = 'No camera found on this device.';
                break;
            case 'NotSupportedError':
                errorMessage = 'Camera not supported in this browser.';
                break;
            case 'OverconstrainedError':
                errorMessage = 'Camera constraints not supported.';
                break;
            default:
                errorMessage = `Camera error: ${error.message}`;
        }
        
        // Show error to user
        this.showCameraError(errorMessage);
    }
    
    /**
     * Show camera error to user
     */
    showCameraError(message) {
        // Create error notification
        const errorDiv = document.createElement('div');
        errorDiv.className = 'camera-error-notification';
        errorDiv.innerHTML = `
            <div class="error-content">
                <i class="fas fa-exclamation-triangle"></i>
                <p>${message}</p>
                <button onclick="this.parentElement.parentElement.remove()">Dismiss</button>
            </div>
        `;
        
        // Add styles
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
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentElement) {
                errorDiv.remove();
            }
        }, 5000);
    }
    
    /**
     * Get available cameras
     */
    async getAvailableCameras() {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices.filter(device => device.kind === 'videoinput');
        } catch (error) {
            console.error('Failed to get camera devices:', error);
            return [];
        }
    }
    
    /**
     * Check camera permissions
     */
    async checkCameraPermission() {
        try {
            const permission = await navigator.permissions.query({ name: 'camera' });
            return permission.state;
        } catch (error) {
            console.error('Failed to check camera permission:', error);
            return 'unknown';
        }
    }
    
    /**
     * Cleanup resources
     */
    dispose() {
        this.stopCamera();
        
        if (this.canvas) {
            this.canvas = null;
            this.context = null;
        }
        
        console.log('Image capture manager disposed');
    }
}

// Export for use in other modules
window.ImageCaptureManager = ImageCaptureManager;