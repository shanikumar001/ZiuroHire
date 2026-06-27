class JarvisOrb {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.width = 300;
        this.height = 300;
        this.canvas.width = this.width;
        this.canvas.height = this.height;

        // States: idle, listening, thinking, speaking, activated
        this.state = 'idle';
        this.particles = [];
        this.rings = [
            { radius: 60, speed: 0.02, color: '#00f2ff', width: 2, dash: [5, 15] },
            { radius: 80, speed: -0.015, color: '#008cff', width: 1, dash: [20, 10] },
            { radius: 100, speed: 0.01, color: '#00f2ff', width: 0.5, dash: [2, 8] }
        ];
        
        this.rotation = 0;
        this.pulse = 0;
        this.volume = 0;
        this.activatedFlash = 0; // flash intensity for "activated" state
        
        this.init();
        this.animate();
    }

    init() {
        for (let i = 0; i < 50; i++) {
            this.particles.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                vx: (Math.random() - 0.5) * 0.5,
                vy: (Math.random() - 0.5) * 0.5,
                size: Math.random() * 2,
                alpha: Math.random()
            });
        }
    }

    setState(state) {
        console.log(`Orb state changed to: ${state}`);
        if (state === 'activated' && this.state !== 'activated') {
            this.activatedFlash = 1.0; // trigger flash
        }
        this.state = state;
    }

    setVolume(vol) {
        this.volume = vol;
    }

    getStateColor() {
        switch (this.state) {
            case 'listening': return '#00f2ff';
            case 'activated': return '#00ff88';
            case 'thinking': return '#008cff';
            case 'speaking': return '#ffaa00';
            default: return '#00f2ff';
        }
    }

    drawRing(ring) {
        const { ctx, width, height, rotation, pulse } = this;
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.rotate(rotation * ring.speed * 50);
        
        ctx.beginPath();
        let currentRadius = ring.radius;
        
        if (this.state === 'listening') {
            currentRadius += Math.sin(Date.now() * 0.01) * 10;
        } else if (this.state === 'speaking') {
            currentRadius += this.volume * 30;
        } else if (this.state === 'thinking') {
            currentRadius += Math.sin(Date.now() * 0.005) * 5;
        } else if (this.state === 'activated') {
            // Quick expand pop
            currentRadius += 15 + Math.sin(Date.now() * 0.015) * 8;
        } else {
            currentRadius += Math.sin(pulse) * 5;
        }

        ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);

        // Use state-specific color for rings when in activated state
        const ringColor = this.state === 'activated' ? '#00ff88' :
                          this.state === 'speaking' ? '#ffaa00' : ring.color;
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = ring.width;
        ctx.setLineDash(ring.dash);
        ctx.stroke();
        
        // Add glow for active states
        if (this.state !== 'idle') {
            ctx.shadowBlur = this.state === 'activated' ? 25 : 15;
            ctx.shadowColor = ringColor;
            ctx.stroke();
        }
        
        ctx.restore();
    }

    drawCore() {
        const { ctx, width, height, pulse } = this;

        // Determine core color based on state
        let color;
        switch (this.state) {
            case 'listening': color = '#ff3b3b'; break;
            case 'activated': color = '#00ff88'; break;
            case 'speaking': color = '#ffaa00'; break;
            case 'thinking': color = '#008cff'; break;
            default: color = '#00f2ff';
        }
        
        ctx.save();
        ctx.translate(width / 2, height / 2);
        
        let coreSize = 40;
        if (this.state === 'speaking') {
            coreSize += this.volume * 20;
        } else if (this.state === 'activated') {
            coreSize += 8 + this.activatedFlash * 15;
        }

        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, coreSize + Math.sin(pulse) * 5);
        gradient.addColorStop(0, color);

        // Secondary gradient color
        const glowColor = this.state === 'activated' ? 'rgba(0, 255, 136, 0.25)' :
                          this.state === 'speaking' ? 'rgba(255, 170, 0, 0.2)' :
                          'rgba(0, 242, 255, 0.2)';
        gradient.addColorStop(0.5, glowColor);
        gradient.addColorStop(1, 'transparent');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, coreSize, 0, Math.PI * 2);
        ctx.fill();

        // Activated flash overlay
        if (this.activatedFlash > 0.01) {
            ctx.fillStyle = `rgba(0, 255, 136, ${this.activatedFlash * 0.3})`;
            ctx.beginPath();
            ctx.arc(0, 0, coreSize + 20, 0, Math.PI * 2);
            ctx.fill();
        }

        // Thinking spinner
        if (this.state === 'thinking') {
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.rotate(Date.now() * 0.005);
            ctx.strokeRect(-20, -20, 40, 40);
        }

        ctx.restore();
    }

    drawParticles() {
        const { ctx, width, height } = this;
        const particleColor = this.state === 'activated' ? '0, 255, 136' :
                              this.state === 'speaking' ? '255, 170, 0' :
                              '0, 242, 255';

        this.particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;

            if (p.x < 0 || p.x > width) p.vx *= -1;
            if (p.y < 0 || p.y > height) p.vy *= -1;

            ctx.fillStyle = `rgba(${particleColor}, ${p.alpha})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    animate() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        this.rotation += 0.01;
        this.pulse += 0.05;

        // Decay activated flash
        if (this.activatedFlash > 0) {
            this.activatedFlash *= 0.94;
        }

        this.drawParticles();
        this.rings.forEach(ring => this.drawRing(ring));
        this.drawCore();

        requestAnimationFrame(() => this.animate());
    }
}

// Initialize orb when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.jarvisOrb = new JarvisOrb('orb-canvas');
});
