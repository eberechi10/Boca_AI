/**
 * Health Image Analyzer using TensorFlow.js
 * Provides local, privacy-focused health analysis
 */

class HealthImageAnalyzer {
    constructor() {
        this.model = null;
        this.isModelLoaded = false;
        this.analysisHistory = [];
        
        // Mock health conditions for demonstration
        this.healthConditions = [
            'pregnancy',
            'anemia',
            'bloodSugar',
            'mentalHealth',
            'skinCondition',
            'eyeHealth',
            'oralHealth',
            'nutritionalStatus'
        ];
        
        this.confidenceThresholds = {
            high: 0.8,
            medium: 0.6,
            low: 0.4
        };
    }
    
    /**
     * Initialize TensorFlow.js and load the health analysis model
     */
    async initialize() {
        try {
            console.log('Initializing TensorFlow.js...');
            
            // Set backend to WebGL for better performance
            await tf.setBackend('webgl');
            await tf.ready();
            
            console.log('TensorFlow.js backend:', tf.getBackend());
            
            // For demo purposes, we'll create a mock model
            // In production, you would load a real trained model
            await this.loadMockModel();
            
            this.isModelLoaded = true;
            console.log('Health analysis model loaded successfully');
            
            return true;
        } catch (error) {
            console.error('Failed to initialize AI model:', error);
            this.isModelLoaded = false;
            return false;
        }
    }
    
    /**
     * Create a mock model for demonstration
     * In production, replace with: tf.loadLayersModel('/path/to/your/model.json')
     */
    async loadMockModel() {
        // Create a simple mock model for demonstration
        this.model = tf.sequential({
            layers: [
                tf.layers.conv2d({
                    inputShape: [224, 224, 3],
                    filters: 32,
                    kernelSize: 3,
                    activation: 'relu'
                }),
                tf.layers.maxPooling2d({ poolSize: 2 }),
                tf.layers.conv2d({
                    filters: 64,
                    kernelSize: 3,
                    activation: 'relu'
                }),
                tf.layers.maxPooling2d({ poolSize: 2 }),
                tf.layers.flatten(),
                tf.layers.dense({ units: 128, activation: 'relu' }),
                tf.layers.dropout({ rate: 0.5 }),
                tf.layers.dense({ 
                    units: this.healthConditions.length, 
                    activation: 'sigmoid' 
                })
            ]
        });
        
        // Compile the model
        this.model.compile({
            optimizer: 'adam',
            loss: 'binaryCrossentropy',
            metrics: ['accuracy']
        });
        
        console.log('Mock health analysis model created');
    }
    
    /**
     * Preprocess image for analysis
     */
    preprocessImage(imageElement) {
        return tf.tidy(() => {
            // Convert image to tensor
            let tensor = tf.browser.fromPixels(imageElement);
            
            // Resize to model input size (224x224)
            tensor = tf.image.resizeBilinear(tensor, [224, 224]);
            
            // Normalize pixel values to [0, 1]
            tensor = tensor.div(255.0);
            
            // Add batch dimension
            tensor = tensor.expandDims(0);
            
            return tensor;
        });
    }
    
    /**
     * Analyze health image and return predictions
     */
    async analyzeImage(imageFile) {
        if (!this.isModelLoaded) {
            throw new Error('AI model not loaded. Please initialize first.');
        }
        
        try {
            // Create image element for processing
            const imageElement = await this.createImageElement(imageFile);
            
            // Preprocess image
            const preprocessedImage = this.preprocessImage(imageElement);
            
            // Run prediction
            const predictions = await this.model.predict(preprocessedImage).data();
            
            // Clean up tensors
            preprocessedImage.dispose();
            
            // Process predictions into health insights
            const healthInsights = this.processPredictions(predictions);
            
            // Store in analysis history
            const analysisResult = {
                id: Date.now(),
                timestamp: new Date(),
                imageFile: imageFile.name,
                insights: healthInsights,
                confidence: this.calculateOverallConfidence(healthInsights)
            };
            
            this.analysisHistory.push(analysisResult);
            
            return analysisResult;
            
        } catch (error) {
            // Log the full error and stack for diagnostics
            console.error('Image analysis failed:', error && (error.stack || error));

            // MVP-friendly fallback: return a non-diagnostic demo result instead of throwing
            // This keeps the UI usable in environments where TF.js may fail (older GPUs, denied WebGL, etc.)
            try {
                const demoPredictions = this.healthConditions.map(() => Math.random() * 0.6 + 0.2); // values ~0.2-0.8
                const healthInsights = this.processPredictions(demoPredictions);
                const analysisResult = {
                    id: Date.now(),
                    timestamp: new Date(),
                    imageFile: imageFile && imageFile.name ? imageFile.name : 'camera-capture',
                    insights: healthInsights,
                    confidence: this.calculateOverallConfidence(healthInsights),
                    isDemo: true,
                    error: (error && (error.message || String(error)))
                };
                this.analysisHistory.push(analysisResult);
                return analysisResult;
            } catch (fallbackErr) {
                // If fallback also fails, surface a clear error
                console.error('Fallback demo analysis also failed:', fallbackErr);
                throw new Error('Failed to analyze image. Please try again.');
            }
        }
    }
    
    /**
     * Create image element from file
     */
    createImageElement(imageFile) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = URL.createObjectURL(imageFile);
        });
    }
    
    /**
     * Process raw predictions into health insights
     */
    processPredictions(predictions) {
        const insights = [];
        
        for (let i = 0; i < this.healthConditions.length; i++) {
            const confidence = predictions[i];
            const condition = this.healthConditions[i];
            
            // Add some randomness for demo purposes
            const adjustedConfidence = Math.min(0.95, confidence + (Math.random() * 0.3 - 0.15));
            
            if (adjustedConfidence > this.confidenceThresholds.low) {
                insights.push({
                    condition: this.getConditionDisplayName(condition),
                    conditionKey: condition,
                    confidence: Math.round(adjustedConfidence * 100),
                    confidenceLevel: this.getConfidenceLevel(adjustedConfidence),
                    description: this.getConditionDescription(condition),
                    recommendations: this.getRecommendations(condition, adjustedConfidence),
                    severity: this.getSeverity(condition, adjustedConfidence),
                    nextSteps: this.getNextSteps(condition, adjustedConfidence)
                });
            }
        }
        
        // Sort by confidence (highest first)
        insights.sort((a, b) => b.confidence - a.confidence);
        
        // Limit to top 4 insights for better UX
        return insights.slice(0, 4);
    }
    
    /**
     * Get display name for condition
     */
    getConditionDisplayName(condition) {
        const displayNames = {
            pregnancy: 'Pregnancy Indicators',
            anemia: 'Anemia Risk',
            bloodSugar: 'Blood Sugar Levels',
            mentalHealth: 'Stress Indicators',
            skinCondition: 'Skin Health',
            eyeHealth: 'Eye Health',
            oralHealth: 'Oral Health',
            nutritionalStatus: 'Nutritional Status'
        };
        
        return displayNames[condition] || condition;
    }
    
    /**
     * Get condition description
     */
    getConditionDescription(condition) {
        const descriptions = {
            pregnancy: 'Analysis of facial features and skin changes that may indicate pregnancy',
            anemia: 'Assessment of pallor and other visual indicators of iron deficiency',
            bloodSugar: 'Evaluation of skin tone and facial features related to glucose levels',
            mentalHealth: 'Analysis of facial expressions and stress indicators',
            skinCondition: 'Assessment of skin health, texture, and potential conditions',
            eyeHealth: 'Evaluation of eye appearance and potential health indicators',
            oralHealth: 'Analysis of lip color and oral health indicators',
            nutritionalStatus: 'Assessment of overall nutritional health indicators'
        };
        
        return descriptions[condition] || 'Health condition analysis';
    }
    
    /**
     * Get recommendations based on condition and confidence
     */
    getRecommendations(condition, confidence) {
        const recommendations = {
            pregnancy: [
                'Consider taking a pregnancy test',
                'Schedule appointment with healthcare provider',
                'Start prenatal vitamins if confirmed',
                'Maintain healthy diet and lifestyle'
            ],
            anemia: [
                'Increase iron-rich foods in diet',
                'Consider iron supplements',
                'Get blood work done',
                'Consult with healthcare provider'
            ],
            bloodSugar: [
                'Monitor blood glucose levels',
                'Maintain balanced diet',
                'Regular exercise routine',
                'Consult with healthcare provider'
            ],
            mentalHealth: [
                'Practice stress management techniques',
                'Ensure adequate sleep',
                'Consider counseling or therapy',
                'Maintain social connections'
            ],
            skinCondition: [
                'Maintain good skincare routine',
                'Stay hydrated',
                'Protect from sun exposure',
                'Consult dermatologist if needed'
            ],
            eyeHealth: [
                'Regular eye examinations',
                'Protect eyes from UV exposure',
                'Take breaks from screen time',
                'Maintain healthy diet'
            ],
            oralHealth: [
                'Regular dental checkups',
                'Maintain good oral hygiene',
                'Limit sugary foods and drinks',
                'Use fluoride toothpaste'
            ],
            nutritionalStatus: [
                'Eat balanced, varied diet',
                'Consider nutritional supplements',
                'Stay hydrated',
                'Consult with nutritionist'
            ]
        };
        
        const conditionRecs = recommendations[condition] || [];
        
        // Return different number of recommendations based on confidence
        if (confidence > this.confidenceThresholds.high) {
            return conditionRecs.slice(0, 4);
        } else if (confidence > this.confidenceThresholds.medium) {
            return conditionRecs.slice(0, 3);
        } else {
            return conditionRecs.slice(0, 2);
        }
    }
    
    /**
     * Get severity level
     */
    getSeverity(condition, confidence) {
        if (confidence > this.confidenceThresholds.high) {
            return 'High';
        } else if (confidence > this.confidenceThresholds.medium) {
            return 'Moderate';
        } else {
            return 'Low';
        }
    }
    
    /**
     * Get next steps
     */
    getNextSteps(condition, confidence) {
        const urgentConditions = ['pregnancy', 'anemia', 'bloodSugar'];
        const isUrgent = urgentConditions.includes(condition) && confidence > this.confidenceThresholds.high;
        
        if (isUrgent) {
            return [
                'Schedule appointment with healthcare provider within 1-2 weeks',
                'Monitor symptoms closely',
                'Follow recommended lifestyle changes'
            ];
        } else {
            return [
                'Monitor condition over time',
                'Consider lifestyle modifications',
                'Consult healthcare provider if symptoms persist'
            ];
        }
    }
    
    /**
     * Get confidence level category
     */
    getConfidenceLevel(confidence) {
        if (confidence >= this.confidenceThresholds.high) {
            return 'high';
        } else if (confidence >= this.confidenceThresholds.medium) {
            return 'medium';
        } else {
            return 'low';
        }
    }
    
    /**
     * Calculate overall confidence score
     */
    calculateOverallConfidence(insights) {
        if (insights.length === 0) return 0;
        
        const totalConfidence = insights.reduce((sum, insight) => sum + insight.confidence, 0);
        return Math.round(totalConfidence / insights.length);
    }
    
    /**
     * Get analysis history
     */
    getAnalysisHistory() {
        return this.analysisHistory;
    }
    
    /**
     * Clear analysis history
     */
    clearHistory() {
        this.analysisHistory = [];
    }
    
    /**
     * Get model status
     */
    getModelStatus() {
        return {
            isLoaded: this.isModelLoaded,
            backend: tf.getBackend(),
            memory: tf.memory()
        };
    }
    
    /**
     * Dispose of model and free memory
     */
    dispose() {
        if (this.model) {
            this.model.dispose();
            this.model = null;
        }
        this.isModelLoaded = false;
        console.log('Health analyzer disposed');
    }
}

// Export for use in other modules
window.HealthImageAnalyzer = HealthImageAnalyzer;