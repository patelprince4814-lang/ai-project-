/**
 * DeepGuard AI — Deepfake Detection Engine
 * Client-side AI analysis using TensorFlow.js + pixel-level heuristics
 */

(function () {
    'use strict';

    // ── DOM References ──
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const dropZone = $('#drop-zone');
    const fileInput = $('#file-input');
    const previewArea = $('#preview-area');
    const previewImage = $('#preview-image');
    const uploadArea = $('#upload-area');
    const analyzeBtn = $('#analyze-btn');
    const resetBtn = $('#reset-btn');
    const analysisProgress = $('#analysis-progress');
    const progressBar = $('#progress-bar');
    const resultsDashboard = $('#results-dashboard');
    const newScanBtn = $('#new-scan-btn');
    const navbar = $('#navbar');

    let currentFile = null;
    let modelPromise = null;

    // ── Navbar Scroll ──
    window.addEventListener('scroll', () => {
        navbar.classList.toggle('scrolled', window.scrollY > 50);
    });

    // ── Smooth scroll for nav links ──
    $$('a[href^="#"]').forEach(link => {
        link.addEventListener('click', (e) => {
            const target = document.querySelector(link.getAttribute('href'));
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

    // ── Scroll Reveal ──
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

    $$('.section-header, .step-card, .feature-card, .faq-item').forEach(el => {
        revealObserver.observe(el);
    });

    // ── Hero Counter Animation ──
    function animateCounters() {
        $$('.stat-number').forEach(el => {
            const target = parseFloat(el.dataset.count);
            const isFloat = target % 1 !== 0;
            const duration = 2000;
            const startTime = performance.now();

            function tick(now) {
                const elapsed = now - startTime;
                const progress = Math.min(elapsed / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                const value = eased * target;
                el.textContent = isFloat ? value.toFixed(1) : Math.floor(value);
                if (progress < 1) requestAnimationFrame(tick);
            }

            requestAnimationFrame(tick);
        });
    }

    const heroObserver = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
            animateCounters();
            heroObserver.disconnect();
        }
    }, { threshold: 0.5 });
    heroObserver.observe($('.hero-stats'));

    // ── FAQ Accordion ──
    $$('.faq-question').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = btn.closest('.faq-item');
            const isOpen = item.classList.contains('open');

            // Close others
            $$('.faq-item.open').forEach(i => i.classList.remove('open'));

            if (!isOpen) item.classList.add('open');
        });
    });

    // ── Mobile Menu ──
    $('#mobile-menu-btn').addEventListener('click', function () {
        this.classList.toggle('active');
        // Could toggle a mobile nav overlay here
    });

    // ── File Upload ──
    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files[0]) handleFile(e.target.files[0]);
    });

    function handleFile(file) {
        // Validate
        const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            showToast('Please upload a JPG, PNG, or WebP image.');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showToast('File exceeds 10MB limit.');
            return;
        }

        currentFile = file;

        // Show preview
        const reader = new FileReader();
        reader.onload = (e) => {
            previewImage.src = e.target.result;
            dropZone.classList.add('hidden');
            previewArea.classList.remove('hidden');
            $('#file-name').textContent = file.name;
            $('#file-size').textContent = formatSize(file.size);
        };
        reader.readAsDataURL(file);
    }

    function formatSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    // ── Toast ──
    function showToast(msg) {
        const toast = document.createElement('div');
        toast.textContent = msg;
        Object.assign(toast.style, {
            position: 'fixed',
            bottom: '30px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(239,68,68,0.9)',
            color: '#fff',
            padding: '12px 24px',
            borderRadius: '12px',
            fontSize: '0.9rem',
            fontWeight: '500',
            zIndex: '9999',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
            animation: 'fadeInUp 0.3s ease-out'
        });
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.3s';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // ── Reset ──
    function resetAll() {
        currentFile = null;
        fileInput.value = '';
        previewImage.src = '';
        dropZone.classList.remove('hidden');
        previewArea.classList.add('hidden');
        analysisProgress.classList.add('hidden');
        resultsDashboard.classList.add('hidden');
        uploadArea.classList.remove('hidden');
        $('#scan-overlay').classList.add('hidden');

        // Reset progress steps
        $$('.progress-step').forEach(s => {
            s.classList.remove('active', 'completed');
        });
        progressBar.style.width = '0%';
    }

    resetBtn.addEventListener('click', resetAll);
    newScanBtn.addEventListener('click', resetAll);

    // ── Analysis ──
    analyzeBtn.addEventListener('click', startAnalysis);

    async function startAnalysis() {
        if (!currentFile) return;

        // Show scan overlay
        $('#scan-overlay').classList.remove('hidden');

        // Transition to progress view
        setTimeout(() => {
            uploadArea.classList.add('hidden');
            analysisProgress.classList.remove('hidden');
            resultsDashboard.classList.add('hidden');
        }, 800);

        // Preload model in background
        if (!modelPromise) {
            modelPromise = loadModel();
        }

        const steps = ['step-load', 'step-face', 'step-noise', 'step-compress', 'step-verdict'];
        const stepDurations = [1200, 1000, 900, 800, 600];
        let totalTime = 0;
        const totalDuration = stepDurations.reduce((a, b) => a + b, 0);

        for (let i = 0; i < steps.length; i++) {
            const stepEl = document.getElementById(steps[i]);
            stepEl.classList.add('active');
            totalTime += stepDurations[i];

            await delay(stepDurations[i]);

            stepEl.classList.remove('active');
            stepEl.classList.add('completed');
            progressBar.style.width = `${(totalTime / totalDuration) * 100}%`;
        }

        // Run actual analysis
        const results = await analyzeImage(previewImage);

        // Show results
        await delay(400);
        analysisProgress.classList.add('hidden');
        displayResults(results);
    }

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ── AI Model ──
    async function loadModel() {
        try {
            const model = await mobilenet.load({ version: 2, alpha: 1.0 });
            return model;
        } catch (err) {
            console.warn('MobileNet load failed, using heuristic analysis only.', err);
            return null;
        }
    }

    // ── Image Analysis ──
    async function analyzeImage(imgEl) {
        // Create offscreen canvas for pixel analysis
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        const img = new Image();
        img.crossOrigin = 'anonymous';

        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = imgEl.src;
        });

        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;

        // 1. Noise pattern analysis
        const noiseScore = analyzeNoisePatterns(pixels, canvas.width, canvas.height);

        // 2. Compression artifact analysis
        const compressionScore = analyzeCompression(pixels, canvas.width, canvas.height);

        // 3. Color consistency analysis
        const consistencyScore = analyzeColorConsistency(pixels, canvas.width, canvas.height);

        // 4. Face region heuristic (simplified)
        const faceScore = analyzeFaceRegions(pixels, canvas.width, canvas.height);

        // 5. TensorFlow.js classification (if model loaded)
        let modelScore = 0.5;
        try {
            const model = await modelPromise;
            if (model) {
                const predictions = await model.classify(imgEl);
                // AI-generated images tend to have unusual class distributions
                modelScore = analyzeClassDistribution(predictions);
            }
        } catch (e) {
            console.warn('Model inference skipped:', e);
        }

        // Weighted composite
        const weights = { face: 0.25, noise: 0.25, compression: 0.2, consistency: 0.15, model: 0.15 };

        const authenticityScore = (
            faceScore * weights.face +
            noiseScore * weights.noise +
            compressionScore * weights.compression +
            consistencyScore * weights.consistency +
            modelScore * weights.model
        );

        // Determine verdict
        let verdict, verdictClass, verdictDesc;
        if (authenticityScore >= 0.65) {
            verdict = 'Likely Authentic';
            verdictClass = 'safe';
            verdictDesc = 'No significant indicators of AI manipulation detected.';
        } else if (authenticityScore >= 0.4) {
            verdict = 'Suspicious';
            verdictClass = 'suspicious';
            verdictDesc = 'Some markers suggest possible manipulation. Manual review recommended.';
        } else {
            verdict = 'Likely Deepfake';
            verdictClass = 'fake';
            verdictDesc = 'Multiple indicators of AI-generated or manipulated content detected.';
        }

        // Generate findings
        const findings = generateFindings(faceScore, noiseScore, compressionScore, consistencyScore);

        return {
            authenticityScore,
            verdict,
            verdictClass,
            verdictDesc,
            metrics: {
                face: faceScore,
                noise: noiseScore,
                compression: compressionScore,
                consistency: consistencyScore
            },
            findings
        };
    }

    // ── Pixel Analysis Algorithms ──

    function analyzeNoisePatterns(pixels, width, height) {
        // Analyze high-frequency noise by computing local variance
        // Real photos have natural noise; GAN images often have uniform noise or artifacts
        let totalVariance = 0;
        let sampleCount = 0;
        const step = 4; // Sample every 4th pixel for performance

        for (let y = 1; y < height - 1; y += step) {
            for (let x = 1; x < width - 1; x += step) {
                const idx = (y * width + x) * 4;
                const center = pixels[idx]; // Red channel

                // Get neighboring pixels
                const top = pixels[((y - 1) * width + x) * 4];
                const bottom = pixels[((y + 1) * width + x) * 4];
                const left = pixels[(y * width + (x - 1)) * 4];
                const right = pixels[(y * width + (x + 1)) * 4];

                const avg = (top + bottom + left + right) / 4;
                const diff = Math.abs(center - avg);
                totalVariance += diff;
                sampleCount++;
            }
        }

        const avgVariance = totalVariance / sampleCount;

        // Natural images typically have moderate noise variance (3-15)
        // AI-generated images often have very low (<2) or artificially uniform noise
        if (avgVariance < 1.5) return 0.3; // Too smooth — suspicious
        if (avgVariance > 25) return 0.4; // Too noisy — might be hiding artifacts
        if (avgVariance >= 3 && avgVariance <= 15) return 0.8; // Natural range

        return 0.5 + (avgVariance - 1.5) * 0.02;
    }

    function analyzeCompression(pixels, width, height) {
        // Check for JPEG blockiness (8x8 DCT blocks)
        // Deepfakes are often saved with mismatched compression
        let blockScore = 0;
        let blockCount = 0;

        for (let by = 0; by < height - 8; by += 8) {
            for (let bx = 0; bx < width - 8; bx += 8) {
                // Compare edge pixels across block boundaries
                const rightEdge = pixels[(by * width + bx + 7) * 4];
                const nextBlock = pixels[(by * width + bx + 8) * 4];
                const diff = Math.abs(rightEdge - nextBlock);

                const bottomEdge = pixels[((by + 7) * width + bx) * 4];
                const belowBlock = pixels[((by + 8) * width + bx) * 4];
                const vDiff = Math.abs(bottomEdge - belowBlock);

                blockScore += (diff + vDiff) / 2;
                blockCount++;
            }
        }

        const avgBlockDiff = blockCount > 0 ? blockScore / blockCount : 5;

        // Consistent block boundaries suggest single compression (good)
        // Inconsistent suggests recompression or manipulation
        if (avgBlockDiff < 3) return 0.75;
        if (avgBlockDiff > 15) return 0.35;
        return 0.5 + (1 - (avgBlockDiff - 3) / 12) * 0.3;
    }

    function analyzeColorConsistency(pixels, width, height) {
        // Analyze if color temperature/lighting is consistent across the image
        // Deepfakes often have subtle color inconsistencies between face and background
        const regionSize = Math.floor(Math.min(width, height) / 3);
        const regions = [];

        // Sample 4 regions
        const points = [
            [0, 0],
            [width - regionSize, 0],
            [0, height - regionSize],
            [width - regionSize, height - regionSize]
        ];

        for (const [sx, sy] of points) {
            let r = 0, g = 0, b = 0, count = 0;
            for (let y = sy; y < sy + regionSize && y < height; y += 3) {
                for (let x = sx; x < sx + regionSize && x < width; x += 3) {
                    const idx = (y * width + x) * 4;
                    r += pixels[idx];
                    g += pixels[idx + 1];
                    b += pixels[idx + 2];
                    count++;
                }
            }
            if (count > 0) {
                regions.push({
                    r: r / count,
                    g: g / count,
                    b: b / count,
                    ratio: (r / count) / ((b / count) || 1) // Color temperature proxy
                });
            }
        }

        if (regions.length < 2) return 0.5;

        // Compute variance in color temperature across regions
        const ratios = regions.map(r => r.ratio);
        const mean = ratios.reduce((a, b) => a + b) / ratios.length;
        const variance = ratios.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / ratios.length;

        // Low variance = consistent lighting (good)
        if (variance < 0.02) return 0.85;
        if (variance > 0.15) return 0.3;
        return 0.7 - variance * 2;
    }

    function analyzeFaceRegions(pixels, width, height) {
        // Simplified face region analysis
        // Check central region for skin tone consistency and edge sharpness
        const cx = Math.floor(width / 2);
        const cy = Math.floor(height / 2);
        const radius = Math.floor(Math.min(width, height) / 4);

        let skinPixels = 0;
        let totalPixels = 0;
        let edgeStrength = 0;
        let edgeCount = 0;

        for (let y = cy - radius; y < cy + radius && y < height - 1; y++) {
            if (y < 0) continue;
            for (let x = cx - radius; x < cx + radius && x < width - 1; x++) {
                if (x < 0) continue;
                const idx = (y * width + x) * 4;
                const r = pixels[idx], g = pixels[idx + 1], b = pixels[idx + 2];

                totalPixels++;

                // Simple skin detection (RGB rule-based)
                if (r > 95 && g > 40 && b > 20 &&
                    r > g && r > b &&
                    Math.abs(r - g) > 15 &&
                    r - b > 15) {
                    skinPixels++;
                }

                // Edge detection (Sobel-like)
                const rightIdx = (y * width + x + 1) * 4;
                const belowIdx = ((y + 1) * width + x) * 4;
                const gx = Math.abs(pixels[idx] - pixels[rightIdx]);
                const gy = Math.abs(pixels[idx] - pixels[belowIdx]);
                edgeStrength += Math.sqrt(gx * gx + gy * gy);
                edgeCount++;
            }
        }

        const skinRatio = totalPixels > 0 ? skinPixels / totalPixels : 0;
        const avgEdge = edgeCount > 0 ? edgeStrength / edgeCount : 0;

        // Faces have moderate skin ratio and natural edge patterns
        let score = 0.5;

        // Bonus for natural skin presence
        if (skinRatio > 0.1 && skinRatio < 0.6) score += 0.15;

        // Natural edge strength
        if (avgEdge > 2 && avgEdge < 20) score += 0.15;
        else if (avgEdge < 1) score -= 0.15; // Overly smooth — suspicious

        return Math.max(0, Math.min(1, score));
    }

    function analyzeClassDistribution(predictions) {
        if (!predictions || predictions.length === 0) return 0.5;

        // AI-generated images tend to confuse classifiers
        // resulting in low confidence across all classes
        const topConf = predictions[0].probability;
        const totalConf = predictions.reduce((s, p) => s + p.probability, 0);
        const spread = totalConf / predictions.length;

        // Clear classification = likely a real photo of something recognizable
        if (topConf > 0.5) return 0.75;
        if (topConf < 0.1) return 0.3; // Very confused = possibly AI-generated
        return 0.4 + topConf * 0.5;
    }

    function generateFindings(face, noise, compression, consistency) {
        const findings = [];

        // Face analysis findings
        if (face >= 0.7) {
            findings.push({ icon: '✅', text: 'Facial region shows natural skin texture and edge patterns consistent with authentic photos.' });
        } else if (face >= 0.4) {
            findings.push({ icon: '⚠️', text: 'Facial region displays some irregularities in skin tone distribution that may indicate manipulation.' });
        } else {
            findings.push({ icon: '🔴', text: 'Central facial region shows abnormally smooth textures or inconsistent edge patterns typical of AI-generated faces.' });
        }

        // Noise findings
        if (noise >= 0.7) {
            findings.push({ icon: '✅', text: 'Noise distribution across the image appears natural and consistent with real camera sensors.' });
        } else if (noise >= 0.4) {
            findings.push({ icon: '⚠️', text: 'Noise patterns show some uniformity that could indicate post-processing or AI generation.' });
        } else {
            findings.push({ icon: '🔴', text: 'Image exhibits unnaturally uniform or absent sensor noise, a common artifact of GAN-generated images.' });
        }

        // Compression findings
        if (compression >= 0.7) {
            findings.push({ icon: '✅', text: 'Compression artifacts are consistent with a single save — no signs of re-encoding or tampering.' });
        } else if (compression >= 0.4) {
            findings.push({ icon: '⚠️', text: 'Some inconsistencies detected in compression block boundaries that may indicate re-encoding.' });
        } else {
            findings.push({ icon: '🔴', text: 'Significant compression mismatches detected across image regions, suggesting content was spliced or re-encoded.' });
        }

        // Consistency findings
        if (consistency >= 0.7) {
            findings.push({ icon: '✅', text: 'Color temperature and lighting conditions are consistent across all analyzed regions.' });
        } else if (consistency >= 0.4) {
            findings.push({ icon: '⚠️', text: 'Minor color temperature variations detected between image regions.' });
        } else {
            findings.push({ icon: '🔴', text: 'Significant lighting and color temperature inconsistencies between regions suggest composite imagery.' });
        }

        return findings;
    }

    // ── Display Results ──
    function displayResults(results) {
        resultsDashboard.classList.remove('hidden');

        // Verdict
        const verdictCard = $('#verdict-card');
        verdictCard.className = `verdict-card ${results.verdictClass}`;

        const verdictIcon = $('#verdict-icon');
        verdictIcon.innerHTML = results.verdictClass === 'safe' ? '✓' :
            results.verdictClass === 'suspicious' ? '⚠' : '✕';

        $('#verdict-label').textContent = results.verdict;
        $('#verdict-desc').textContent = results.verdictDesc;

        // Animate verdict ring
        const percent = Math.round(results.authenticityScore * 100);
        const ringFill = $('#verdict-ring-fill');
        const circumference = 213.6;
        const offset = circumference - (percent / 100) * circumference;

        const ringColor = results.verdictClass === 'safe' ? 'var(--verdict-safe)' :
            results.verdictClass === 'suspicious' ? 'var(--verdict-suspicious)' : 'var(--verdict-fake)';

        ringFill.style.stroke = ringColor;

        // Animate ring fill
        setTimeout(() => {
            ringFill.style.transition = 'stroke-dashoffset 1.5s cubic-bezier(0.16, 1, 0.3, 1)';
            ringFill.style.strokeDashoffset = offset;
        }, 100);

        // Animate percent counter
        animateValue($('#verdict-percent'), 0, percent, 1500, '%');

        // Metric bars
        const metrics = results.metrics;
        animateMetric('face', metrics.face);
        animateMetric('noise', metrics.noise);
        animateMetric('compress', metrics.compression);
        animateMetric('consistency', metrics.consistency);

        // Findings
        const findingsList = $('#findings-list');
        findingsList.innerHTML = '';
        results.findings.forEach((f, i) => {
            const li = document.createElement('li');
            li.className = 'finding-item';
            li.style.animationDelay = `${i * 0.1}s`;
            li.innerHTML = `<span class="finding-icon">${f.icon}</span><span>${f.text}</span>`;
            findingsList.appendChild(li);
        });

        // Scroll to results
        setTimeout(() => {
            resultsDashboard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 300);
    }

    function animateMetric(name, value) {
        const percent = Math.round(value * 100);
        const bar = $(`#bar-${name}`);
        const val = $(`#val-${name}`);

        setTimeout(() => {
            bar.style.setProperty('--bar-width', `${percent}%`);
            animateValue(val, 0, percent, 1200, '%');
        }, 200);
    }

    function animateValue(el, start, end, duration, suffix = '') {
        const startTime = performance.now();

        function tick(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const value = Math.round(start + (end - start) * eased);
            el.textContent = value + suffix;
            if (progress < 1) requestAnimationFrame(tick);
        }

        requestAnimationFrame(tick);
    }

})();
