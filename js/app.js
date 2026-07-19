/**
 * FIFA World Cup 2026 Stadium Operations & Fan Companion
 * Finalist-Level Google GenAI Hackathon Submission
 * Core Application & Simulation Logic
 */

// ==========================================
// 1. SOUND SYNTHESIZER (Web Audio API)
// ==========================================
let audioCtx = null;
let soundEnabled = true;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playSynthTone(freq, type = 'sine', duration = 0.1, volume = 0.1) {
  if (!soundEnabled) return;
  try {
    initAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    // Smooth exponential decay
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    console.warn("Audio Context blocked or not supported:", e);
  }
}

// UI Sound Cues
const sounds = {
  click: () => playSynthTone(587.33, 'sine', 0.08, 0.08), // D5 short
  keypress: () => playSynthTone(880, 'sine', 0.02, 0.03), // A5 tiny
  success: () => {
    playSynthTone(523.25, 'sine', 0.12, 0.08); // C5
    setTimeout(() => playSynthTone(659.25, 'sine', 0.15, 0.08), 80); // E5
  },
  warning: () => {
    playSynthTone(349.23, 'triangle', 0.15, 0.1); // F4
    setTimeout(() => playSynthTone(293.66, 'triangle', 0.2, 0.1), 100); // D4
  },
  alert: () => {
    // Pitch sweep alert
    try {
      initAudio();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(800, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch(e) {}
  }
};

function dismissSoundToast() {
  sounds.click();
  document.getElementById('sound-toast').style.display = 'none';
}


// ==========================================
// 1.5 GEMINI API CONFIGURATION
// ==========================================
let GEMINI_API_KEY = localStorage.getItem('gemini_api_key') || '';
let GEMINI_MODEL = localStorage.getItem('gemini_model') || 'gemini-2.5-flash';


// ==========================================
// 1.8 GENAI TELEMETRY HELPERS (DRY Principles)
// ==========================================
/**
 * Extract current fan profile information from simulation state.
 * @returns {Object} Seating Section, Entry Gate, and Arrival Mode details.
 */
function getFanProfileContext() {
  return {
    sec: SIM_STATE.fanProfile.section || 105,
    gate: SIM_STATE.fanProfile.gate || 'Gate A',
    arr: SIM_STATE.fanProfile.arrivalMode || 'train'
  };
}

/**
 * Serialize gate queue states into a structured telemetry log.
 * @param {string} prefix - Descriptor prefix for queues.
 * @returns {string} Text summary of gate capacities.
 */
function getGatesTelemetrySummary(prefix = 'Queue') {
  return Object.keys(SIM_STATE.gates)
    .map(g => `${g} ${prefix}: ${SIM_STATE.gates[g].queue}`)
    .join(', ');
}

/**
 * Compile a listing of all currently active incidents.
 * @returns {string} Separated details of active alerts.
 */
function getActiveIncidentsSummary() {
  return SIM_STATE.incidents
    .filter(inc => inc.status !== 'resolved')
    .map(inc => `${inc.title} at ${inc.location}`)
    .join(', ') || 'None';
}


// ==========================================
// 2. SIMULATOR STATE & CONSTANTS
// ==========================================
const SIM_STATE = {
  currentRole: 'ops', // 'ops' or 'fan'
  activeScenario: 'normal', // 'normal', 'rush', 'rain', 'medical'
  weather: 'clear', // 'clear', 'rain', 'heatwave', 'windy'
  speedMultiplier: 1,
  timeSec: 18 * 3600 + 45 * 60, // Start at 18:45:00
  lastUpdate: Date.now(),
  
  // Real-time Metrics
  metrics: {
    entryRate: 1240,
    activeIncidents: 0,
    concourseCongestion: 42,
    fanSatisfaction: 94.8,
    
    // Sparkline history buffers
    history: {
      entryRate: [1100, 1150, 1200, 1180, 1220, 1250, 1240],
      activeIncidents: [0, 1, 1, 0, 0, 1, 0],
      concourseCongestion: [35, 38, 40, 41, 43, 42, 42],
      fanSatisfaction: [93.5, 93.8, 94.2, 94.5, 94.6, 94.7, 94.8]
    }
  },
  
  // Stadium infrastructure status
  gates: {
    'Gate A': { x: 340, y: 55, queue: 15, capacity: 80, flowRate: 350, redirectSignage: false },
    'Gate B': { x: 575, y: 230, queue: 8, capacity: 80, flowRate: 280, redirectSignage: false },
    'Gate C': { x: 340, y: 405, queue: 12, capacity: 80, flowRate: 310, redirectSignage: false },
    'Gate D': { x: 105, y: 230, queue: 10, capacity: 80, flowRate: 300, redirectSignage: false }
  },
  
  concessions: {
    'Tacos & Beer': { x: 260, y: 170, queue: 28, label: 'Empire Tacos & Beer', waitTime: 12 },
    'Gridiron Grill': { x: 420, y: 170, queue: 12, label: 'Gridiron Grill', waitTime: 5 },
    'World Cup Cafe': { x: 340, y: 310, queue: 18, label: 'World Cup Café', waitTime: 7 }
  },

  restrooms: {
    'Restroom North': { x: 340, y: 110, queue: 8, waitTime: 3 },
    'Restroom East': { x: 490, y: 230, queue: 15, waitTime: 6 },
    'Restroom South': { x: 340, y: 350, queue: 4, waitTime: 2 },
    'Restroom West': { x: 190, y: 230, queue: 9, waitTime: 4 }
  },

  // Active incidents list
  incidents: [
    {
      id: 'inc-104',
      type: 'maintenance',
      priority: 'low',
      title: 'Beverage Spill',
      location: 'Sector 104 Concourse',
      description: 'Large soft drink spill near Concession A. Slip hazard.',
      status: 'active',
      timestamp: '18:42',
      assignedTo: 'Sanitation Team 3'
    }
  ],

  // AI recommendations
  recommendations: [],
  
  // Fan simulation profile
  fanProfile: {
    gate: 'Gate A',
    section: 105,
    arrivalMode: 'train',
    timelineGenerated: false
  }
};

// ==========================================
// 3. CANVAS STADIUM VISUALIZER
// ==========================================
const canvas = document.getElementById('stadium-canvas');
const ctx = canvas.getContext('2d');

// Crowd Particles
class Particle {
  constructor(state = 'approaching', startGate = 'Gate A') {
    this.state = state; // 'approaching', 'queuing', 'concourse', 'seated'
    this.startGate = startGate;
    this.targetGate = startGate;
    
    // Spawn points based on arrival
    const spawnSide = Math.random();
    if (spawnSide < 0.25) {
      // North
      this.x = 200 + Math.random() * 280;
      this.y = -10 - Math.random() * 40;
    } else if (spawnSide < 0.5) {
      // South
      this.x = 200 + Math.random() * 280;
      this.y = 470 + Math.random() * 40;
    } else if (spawnSide < 0.75) {
      // West
      this.x = -10 - Math.random() * 40;
      this.y = 120 + Math.random() * 220;
    } else {
      // East
      this.x = 690 + Math.random() * 40;
      this.y = 120 + Math.random() * 220;
    }

    this.vx = 0;
    this.vy = 0;
    this.speed = 1.0 + Math.random() * 0.8;
    this.size = 1.5 + Math.random() * 1.5;
    this.color = 'rgba(79, 172, 254, 0.6)'; // default cyan-ish
    
    // Seat coordinates in stadium bowl
    const angle = Math.random() * Math.PI * 2;
    const radius = 90 + Math.random() * 50; // Inner bowl radius
    this.seatX = 340 + Math.cos(angle) * radius;
    this.seatY = 230 + Math.sin(angle) * radius;
    
    // Wander parameters for concourse
    this.wanderAngle = Math.random() * Math.PI * 2;
    
    // Path routing
    this.currentPathNode = 0;
    this.patience = 40 + Math.random() * 60; // time in queue
  }

  update() {
    const simSpeed = SIM_STATE.speedMultiplier;
    
    switch (this.state) {
      case 'approaching': {
        const gate = SIM_STATE.gates[this.targetGate];
        // Move towards gate queue entry point (slightly outside the actual gate coordinates)
        let targetX = gate.x;
        let targetY = gate.y;
        
        // Offset queue position
        if (this.targetGate === 'Gate A') targetY -= 25;
        if (this.targetGate === 'Gate B') targetX += 25;
        if (this.targetGate === 'Gate C') targetY += 25;
        if (this.targetGate === 'Gate D') targetX -= 25;
        
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 15) {
          this.state = 'queuing';
          SIM_STATE.gates[this.targetGate].queue++;
        } else {
          this.vx = (dx / dist) * this.speed * simSpeed;
          this.vy = (dy / dist) * this.speed * simSpeed;
          this.x += this.vx;
          this.y += this.vy;
        }
        break;
      }
      
      case 'queuing': {
        const gate = SIM_STATE.gates[this.targetGate];
        
        // Dynamic rerouting mid-queue if gate signage active
        if (gate.redirectSignage && Math.random() < 0.02 * simSpeed) {
          // Re-route to adjacent gate
          const otherGates = Object.keys(SIM_STATE.gates).filter(g => g !== this.targetGate && !SIM_STATE.gates[g].redirectSignage);
          if (otherGates.length > 0) {
            gate.queue = Math.max(0, gate.queue - 1);
            this.targetGate = otherGates[Math.floor(Math.random() * otherGates.length)];
            this.state = 'approaching';
            break;
          }
        }

        // Standard turnstile throughput simulation
        this.patience -= 0.15 * simSpeed;
        if (this.patience <= 0 || Math.random() < 0.008 * simSpeed) {
          // Successfully scanned ticket!
          gate.queue = Math.max(0, gate.queue - 1);
          this.state = 'concourse';
          // Trigger keypress audio occasionally for ticket gate beeps
          if (Math.random() < 0.1 && SIM_STATE.currentRole === 'ops') {
            playSynthTone(1046.50, 'sine', 0.03, 0.02); // C6 tiny beep
          }
          // Concourse target: pick a concession or walk around concourse ring
          this.concourseTimer = 100 + Math.random() * 200;
          
          // Random concourse ring target
          const angle = Math.random() * Math.PI * 2;
          this.concourseX = 340 + Math.cos(angle) * 75;
          this.concourseY = 230 + Math.sin(angle) * 75;
        } else {
          // Stay in queue, jitter slightly
          this.vx = (Math.random() - 0.5) * 0.2;
          this.vy = (Math.random() - 0.5) * 0.2;
          this.x += this.vx;
          this.y += this.vy;
        }
        break;
      }
      
      case 'concourse': {
        // Concourse ring behavior or concession queueing
        this.concourseTimer -= 1 * simSpeed;
        
        // In rain scenario, head straight to concourse covered zones, avoid seating bowl
        if (SIM_STATE.activeScenario === 'rain') {
          // Gather closer to covered concourse ring
          const rx = 340 - this.x;
          const ry = 230 - this.y;
          const rd = Math.sqrt(rx * rx + ry * ry);
          // Retain radius between 65 and 85
          if (rd < 65 || rd > 85) {
            const angle = Math.atan2(ry, rx) + Math.PI;
            const targetR = 75 + (Math.random() - 0.5) * 10;
            this.concourseX = 340 + Math.cos(angle) * targetR;
            this.concourseY = 230 + Math.sin(angle) * targetR;
          }
        }

        const dx = this.concourseX - this.x;
        const dy = this.concourseY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 10) {
          if (this.concourseTimer <= 0 && SIM_STATE.activeScenario !== 'rain') {
            // Finished buying concessions or wandering, head to seat
            this.state = 'seated';
          } else {
            // Keep wandering/queuing at concessions
            const angle = Math.random() * Math.PI * 2;
            const radius = 65 + Math.random() * 20; // Concourse ring width
            this.concourseX = 340 + Math.cos(angle) * radius;
            this.concourseY = 230 + Math.sin(angle) * radius;
          }
        } else {
          this.vx = (dx / dist) * this.speed * 1.2 * simSpeed;
          this.vy = (dy / dist) * this.speed * 1.2 * simSpeed;
          this.x += this.vx;
          this.y += this.vy;
        }
        break;
      }
      
      case 'seated': {
        // Move towards assigned stadium seat
        const dx = this.seatX - this.x;
        const dy = this.seatY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 5) {
          // Stay seated, vibrate very minutely to feel alive
          this.x = this.seatX + (Math.random() - 0.5) * 0.5;
          this.y = this.seatY + (Math.random() - 0.5) * 0.5;
          
          // Downpour makes seated fans rush back to concourses
          if (SIM_STATE.activeScenario === 'rain' && Math.random() < 0.05 * simSpeed) {
            this.state = 'concourse';
            this.concourseTimer = 300;
            const angle = Math.random() * Math.PI * 2;
            this.concourseX = 340 + Math.cos(angle) * 75;
            this.concourseY = 230 + Math.sin(angle) * 75;
          }
        } else {
          this.vx = (dx / dist) * this.speed * simSpeed;
          this.vy = (dy / dist) * this.speed * simSpeed;
          this.x += this.vx;
          this.y += this.vy;
        }
        break;
      }
    }
  }

  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    
    // Set color based on state/scenarios
    if (this.state === 'queuing') {
      this.color = 'rgba(245, 158, 11, 0.8)'; // amber
    } else if (this.state === 'concourse') {
      this.color = SIM_STATE.activeScenario === 'rain' ? 'rgba(168, 85, 247, 0.85)' : 'rgba(59, 130, 246, 0.7)'; // purple or blue
    } else if (this.state === 'seated') {
      this.color = 'rgba(16, 185, 129, 0.5)'; // green seat representation
    } else {
      this.color = 'rgba(0, 242, 254, 0.6)'; // cyan approaching
    }
    
    ctx.fillStyle = this.color;
    ctx.fill();
  }
}

// Medical Responder Particle
class MedicParticle {
  constructor(targetX, targetY) {
    this.x = 340; // Spawns from medical dispatch center near centre
    this.y = 230;
    this.targetX = targetX;
    this.targetY = targetY;
    this.speed = 2.5;
    this.active = true;
    this.reached = false;
    this.patience = 200; // time spent treating
  }

  update() {
    const simSpeed = SIM_STATE.speedMultiplier;
    
    if (!this.reached) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist < 4) {
        this.reached = true;
        // Trigger treatment finished countdown
      } else {
        this.x += (dx / dist) * this.speed * simSpeed;
        this.y += (dy / dist) * this.speed * simSpeed;
      }
    } else {
      this.patience -= 1 * simSpeed;
      if (this.patience <= 0) {
        // Return to base
        const dx = 340 - this.x;
        const dy = 230 - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 5) {
          this.active = false; // Retired
        } else {
          this.x += (dx / dist) * this.speed * simSpeed;
          this.y += (dy / dist) * this.speed * simSpeed;
        }
      }
    }
  }

  draw() {
    // Red cross medical emblem pulsing
    const pulseSize = 7 + Math.sin(Date.now() / 100) * 2;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(this.x, this.y, pulseSize, 0, Math.PI * 2);
    ctx.fill();

    // Inner White cross
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    // vertical
    ctx.moveTo(this.x, this.y - 4);
    ctx.lineTo(this.x, this.y + 4);
    // horizontal
    ctx.moveTo(this.x - 4, this.y);
    ctx.lineTo(this.x + 4, this.y);
    ctx.stroke();
  }
}

// Particle manager instance
const crowdParticles = [];
let medicUnit = null;

function initParticles(count = 200) {
  crowdParticles.length = 0;
  medicUnit = null;
  
  // Seed initial particles in various states
  for (let i = 0; i < count; i++) {
    let state = 'approaching';
    const rand = Math.random();
    if (rand < 0.25) state = 'approaching';
    else if (rand < 0.45) state = 'queuing';
    else if (rand < 0.75) state = 'concourse';
    else state = 'seated';
    
    const gateKeys = Object.keys(SIM_STATE.gates);
    const gate = gateKeys[Math.floor(Math.random() * gateKeys.length)];
    crowdParticles.push(new Particle(state, gate));
  }
}

// Main stadium renderer loop
function renderStadium() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // 1. Draw Outer Grounds / Gradients
  ctx.fillStyle = 'rgba(6, 9, 19, 0.95)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // Draw layout boundaries (subtle circular grids)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let r = 50; r < 300; r += 50) {
    ctx.beginPath();
    ctx.arc(340, 230, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  
  // 2. Draw Stadium Seating Bowl Ring
  ctx.fillStyle = 'rgba(15, 22, 42, 0.85)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(340, 230, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  
  ctx.fillStyle = '#060913';
  ctx.beginPath();
  ctx.arc(340, 230, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  
  // Draw Soccer Pitch (FIFA theme!)
  ctx.fillStyle = 'rgba(16, 185, 129, 0.15)'; // Deep grass green translucency
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(300, 200, 80, 60);
  ctx.strokeRect(300, 200, 80, 60);
  
  // Center line & circle
  ctx.beginPath();
  ctx.moveTo(340, 200);
  ctx.lineTo(340, 260);
  ctx.arc(340, 230, 15, 0, Math.PI * 2);
  ctx.stroke();
  
  // 3. Draw Concourse Ring (covered shelter area)
  ctx.fillStyle = SIM_STATE.activeScenario === 'rain' ? 'rgba(168, 85, 247, 0.08)' : 'rgba(79, 172, 254, 0.03)';
  ctx.strokeStyle = 'rgba(79, 172, 254, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(340, 230, 85, 0, Math.PI * 2);
  ctx.arc(340, 230, 65, 0, Math.PI * 2);
  ctx.stroke();
  
  // Label Seating Sectors (101-112 clockwise)
  ctx.font = '500 9px Inter';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.textAlign = 'center';
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI * 2) / 12 - Math.PI / 2;
    const sx = 340 + Math.cos(angle) * 115;
    const sy = 230 + Math.sin(angle) * 115;
    ctx.fillText(`Sec 10${i+1}`, sx, sy);
  }

  // 4. Draw Concessions / Facilities
  Object.keys(SIM_STATE.concessions).forEach(key => {
    const con = SIM_STATE.concessions[key];
    
    // Concession indicator dot
    ctx.beginPath();
    ctx.arc(con.x, con.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = con.queue > 20 ? 'var(--warning)' : 'var(--primary)';
    ctx.fill();
    
    ctx.font = '500 8px Outfit';
    ctx.fillStyle = 'var(--text-muted)';
    ctx.fillText(key, con.x, con.y - 10);
  });

  // 5. Draw Restrooms
  Object.keys(SIM_STATE.restrooms).forEach(key => {
    const res = SIM_STATE.restrooms[key];
    ctx.beginPath();
    ctx.rect(res.x - 4, res.y - 4, 8, 8);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.6)'; // Blue restroom indicator
    ctx.fill();
  });

  // 6. Draw Gates (Security Checkpoints)
  Object.keys(SIM_STATE.gates).forEach(key => {
    const gate = SIM_STATE.gates[key];
    
    // Draw Gate Circle
    ctx.beginPath();
    ctx.arc(gate.x, gate.y, 14, 0, Math.PI * 2);
    
    let gateColor = 'rgba(16, 185, 129, 0.1)';
    let gateBorder = 'rgba(16, 185, 129, 0.6)';
    if (gate.queue > 40) {
      gateColor = 'rgba(244, 63, 94, 0.2)';
      gateBorder = 'rgba(244, 63, 94, 0.8)';
    } else if (gate.queue > 20) {
      gateColor = 'rgba(245, 158, 11, 0.2)';
      gateBorder = 'rgba(245, 158, 11, 0.8)';
    }
    
    ctx.fillStyle = gateColor;
    ctx.fill();
    ctx.strokeStyle = gateBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Signage Redirect highlight
    if (gate.redirectSignage) {
      ctx.strokeStyle = 'var(--danger)';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    
    // Gate label text
    ctx.font = '600 9px Outfit';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(key.split(' ')[1], gate.x, gate.y + 3);
    
    // Show live Queue count
    ctx.font = '500 8px Inter';
    ctx.fillStyle = 'var(--text-muted)';
    let qy = gate.y + 24;
    if (key === 'Gate A') qy = gate.y - 20;
    ctx.fillText(`Q: ${gate.queue}`, gate.x, qy);
  });

  // 7. Render and Update Crowd Particles
  crowdParticles.forEach(p => {
    p.update();
    p.draw();
  });

  // Spawn new approaching particles periodically to maintain crowd flow
  if (Math.random() < 0.12 * SIM_STATE.speedMultiplier) {
    const gateKeys = Object.keys(SIM_STATE.gates);
    const chosenGate = gateKeys[Math.floor(Math.random() * gateKeys.length)];
    crowdParticles.push(new Particle('approaching', chosenGate));
    
    // Trim extra particles to save CPU/memory
    if (crowdParticles.length > 500) {
      crowdParticles.shift();
    }
  }

  // 8. Render Medical responder if active
  if (medicUnit && medicUnit.active) {
    medicUnit.update();
    medicUnit.draw();
  }

  // 9. Incident Markers (Glowing flashing points on map)
  SIM_STATE.incidents.forEach(inc => {
    if (inc.status !== 'resolved') {
      const isCritical = inc.priority === 'critical';
      const rad = 8 + Math.sin(Date.now() / 120) * 3;
      
      ctx.beginPath();
      // Sector 104 coordinates or Sector 112
      let ix = 340;
      let iy = 230;
      if (inc.id === 'inc-104') {
        // Sector 104 is North-West (135 degrees)
        ix = 340 + Math.cos(2.3) * 115;
        iy = 230 + Math.sin(2.3) * 115;
      } else if (inc.id === 'inc-112') {
        // Sector 112 is North-East (45 degrees)
        ix = 340 + Math.cos(-0.8) * 115;
        iy = 230 + Math.sin(-0.8) * 115;
      } else {
        // custom
        ix = 260;
        iy = 300;
      }
      
      ctx.arc(ix, iy, rad, 0, Math.PI * 2);
      ctx.fillStyle = isCritical ? 'rgba(244, 63, 94, 0.4)' : 'rgba(245, 158, 11, 0.4)';
      ctx.fill();
      
      ctx.beginPath();
      ctx.arc(ix, iy, 4, 0, Math.PI * 2);
      ctx.fillStyle = isCritical ? 'var(--danger)' : 'var(--warning)';
      ctx.fill();
    }
  });

  requestAnimationFrame(renderStadium);
}

// ==========================================
// 4. REAL-TIME METRICS & MINI-SPARKLINES
// ==========================================
function drawSparkline(canvasId, data, color) {
  const c = document.getElementById(canvasId);
  if (!c) return;
  const sCtx = c.getContext('2d');
  sCtx.clearRect(0, 0, c.width, c.height);
  
  if (data.length < 2) return;
  
  const min = Math.min(...data) * 0.98;
  const max = Math.max(...data) * 1.02;
  const range = max - min;
  
  sCtx.beginPath();
  sCtx.strokeStyle = color;
  sCtx.lineWidth = 1.5;
  sCtx.lineCap = 'round';
  sCtx.lineJoin = 'round';
  
  const step = c.width / (data.length - 1);
  data.forEach((val, index) => {
    const x = index * step;
    const y = c.height - ((val - min) / range) * (c.height - 8) - 4;
    
    if (index === 0) {
      sCtx.moveTo(x, y);
    } else {
      sCtx.lineTo(x, y);
    }
  });
  sCtx.stroke();
  
  // Fill gradient
  sCtx.lineTo(c.width, c.height);
  sCtx.lineTo(0, c.height);
  sCtx.closePath();
  const grad = sCtx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, color.replace('1)', '0.15)'));
  grad.addColorStop(1, color.replace('1)', '0.0)'));
  sCtx.fillStyle = grad;
  sCtx.fill();
}

function updateMetricsUI() {
  document.getElementById('val-flow').innerHTML = `${SIM_STATE.metrics.entryRate.toLocaleString()} <span class="unit">fans/min</span>`;
  document.getElementById('val-incidents').textContent = SIM_STATE.metrics.activeIncidents;
  document.getElementById('val-concessions').textContent = `${SIM_STATE.metrics.concourseCongestion}%`;
  document.getElementById('val-satisfaction').textContent = `${SIM_STATE.metrics.fanSatisfaction.toFixed(1)}%`;
  
  // Draw sparklines
  drawSparkline('sparkline-flow', SIM_STATE.metrics.history.entryRate, 'rgba(16, 185, 129, 1)'); // Green
  drawSparkline('sparkline-incidents', SIM_STATE.metrics.history.activeIncidents, 'rgba(245, 158, 11, 1)'); // Amber
  drawSparkline('sparkline-concessions', SIM_STATE.metrics.history.concourseCongestion, 'rgba(59, 130, 246, 1)'); // Blue
  drawSparkline('sparkline-satisfaction', SIM_STATE.metrics.history.fanSatisfaction, 'rgba(0, 242, 254, 1)'); // Cyan
}

// Tick metrics value buffer
function tickMetrics() {
  const metrics = SIM_STATE.metrics;
  const history = metrics.history;
  
  // Push live metric states
  history.entryRate.push(metrics.entryRate);
  history.activeIncidents.push(metrics.activeIncidents);
  history.concourseCongestion.push(metrics.concourseCongestion);
  history.fanSatisfaction.push(metrics.fanSatisfaction);
  
  // Keep arrays at max 12 elements
  if (history.entryRate.length > 12) {
    Object.keys(history).forEach(key => history[key].shift());
  }
  
  updateMetricsUI();
  
  // Update live GenAI extensions
  updateFanSentimentUI();
  updatePredictiveCongestion();
}

// ==========================================
// 5. INCIDENTS BOARD MANAGEMENT
// ==========================================
function renderIncidents() {
  const list = document.getElementById('incidents-list');
  if (!list) return;
  list.innerHTML = '';
  
  SIM_STATE.metrics.activeIncidents = SIM_STATE.incidents.filter(i => i.status !== 'resolved').length;
  
  if (SIM_STATE.incidents.length === 0) {
    list.innerHTML = `<p style="font-size:0.8rem; color:var(--text-dark); text-align:center; padding:12px 0;">No reported incidents</p>`;
    return;
  }
  
  SIM_STATE.incidents.forEach(inc => {
    const row = document.createElement('div');
    row.className = 'incident-row';
    
    let badgeClass = 'active';
    if (inc.status === 'dispatching') badgeClass = 'dispatching';
    if (inc.status === 'resolved') badgeClass = 'resolved';
    
    row.innerHTML = `
      <div class="inc-meta">
        <span class="inc-indicator priority-${inc.priority}"></span>
        <div class="inc-details">
          <span class="inc-name">${inc.title}</span>
          <span class="inc-loc">${inc.location} • Assigned: ${inc.assignedTo}</span>
        </div>
      </div>
      <div>
        <span class="inc-status-tag ${badgeClass}">${inc.status}</span>
        ${inc.status !== 'resolved' ? `<button class="btn btn-secondary btn-xs ml-auto" style="margin-left: 8px;" onclick="resolveIncident('${inc.id}')">Resolve</button>` : ''}
      </div>
    `;
    list.appendChild(row);
  });
}

function resolveIncident(id) {
  sounds.success();
  const inc = SIM_STATE.incidents.find(i => i.id === id);
  if (inc) {
    inc.status = 'resolved';
    inc.assignedTo = 'Completed';
    renderIncidents();
    
    // Add reasoning log
    addOpsReasoning('success', `Incident resolved at ${inc.location}. Operational metrics restored.`);
    
    // Trigger satisfaction spike
    SIM_STATE.metrics.fanSatisfaction = Math.min(100, SIM_STATE.metrics.fanSatisfaction + 0.9);
    updateMetricsUI();
  }
}

// Modal control
function openReportIncidentModal() {
  sounds.click();
  document.getElementById('modal-incident').classList.add('visible');
}

function closeReportIncidentModal() {
  sounds.click();
  document.getElementById('modal-incident').classList.remove('visible');
}

function submitCustomIncident() {
  const type = document.getElementById('inc-type').value;
  const loc = document.getElementById('inc-loc').value || 'Sector 102';
  const desc = document.getElementById('inc-desc').value || 'Minor issue';
  
  sounds.success();
  
  const incId = `inc-${Date.now()}`;
  const newInc = {
    id: incId,
    type: type,
    priority: type === 'medical' ? 'critical' : 'medium',
    title: type.charAt(0).toUpperCase() + type.slice(1) + ' Alert',
    location: loc,
    description: desc,
    status: 'active',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    assignedTo: 'Triage Center'
  };
  
  SIM_STATE.incidents.unshift(newInc);
  closeReportIncidentModal();
  renderIncidents();
  
  // AI reasoning dispatch flow trigger
  triggerAIIncidentTriage(newInc);
}

function triggerAIIncidentTriage(inc) {
  addOpsReasoning('system', `Incident Ingestion: [ID: ${inc.id}] detected at ${inc.location}`);
  
  // Simulate AI Multi-step reasoning triage
  setTimeout(() => {
    addOpsReasoning('info', `Triaging incident urgency. Classification: ${inc.type.toUpperCase()}.`);
    sounds.keypress();
  }, 800);

  setTimeout(() => {
    if (inc.type === 'medical') {
      addOpsReasoning('danger', `Critical Risk: Medical Emergency requires immediate response team.`);
      inc.status = 'dispatching';
      inc.assignedTo = 'Medic Team B (First-Aid Room)';
      
      // Dispatch particle
      medicUnit = new MedicParticle(260, 300); // Route toward incident coordinates
      
      sounds.alert();
    } else if (inc.type === 'security') {
      addOpsReasoning('warning', `Elevated Risk: Security response recommended. Deploy local security unit.`);
      inc.status = 'dispatching';
      inc.assignedTo = 'Zone C Security';
      sounds.warning();
    } else {
      addOpsReasoning('info', `Low Risk: Dispatched facility maintenance team.`);
      inc.status = 'dispatching';
      inc.assignedTo = 'Sanitation Unit 1';
      sounds.keypress();
    }
    renderIncidents();
  }, 1600);
}


// ==========================================
// 6. GEMINI LIVE OPS CO-PILOT FEED
// ==========================================
const opsReasoningFeed = document.getElementById('ops-reasoning-feed');

function addOpsReasoning(type, text) {
  const step = document.createElement('div');
  step.className = `step ${type}`;
  
  let icon = 'cpu';
  if (type === 'success') icon = 'check-circle-2';
  if (type === 'info') icon = 'info';
  if (type === 'warning') icon = 'alert-triangle';
  if (type === 'danger') icon = 'flame';
  
  step.innerHTML = `<i data-lucide="${icon}" class="icon-xs"></i> <span>${text}</span>`;
  opsReasoningFeed.appendChild(step);
  lucide.createIcons();
  
  // Scroll to bottom
  opsReasoningFeed.scrollTop = opsReasoningFeed.scrollHeight;
}

function renderRecommendations() {
  const list = document.getElementById('ops-recommendations-list');
  if (!list) return;
  list.innerHTML = '';
  
  if (SIM_STATE.recommendations.length === 0) {
    list.innerHTML = `
      <div class="empty-recommendations">
        <i data-lucide="sparkles" class="icon-lg"></i>
        <p>AI Co-Pilot has no active recommendations. Stadium operations running within target limits.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }
  
  SIM_STATE.recommendations.forEach(rec => {
    const card = document.createElement('div');
    card.className = `recommendation-card ${rec.priority === 'critical' ? 'danger' : ''}`;
    
    card.innerHTML = `
      <div class="rec-header">
        <span class="rec-type">${rec.type}</span>
        <span class="rec-time">${rec.timestamp}</span>
      </div>
      <div class="rec-desc">${rec.description}</div>
      <div style="font-size:0.75rem; font-weight:700; background:rgba(139,92,246,0.1); color:var(--accent); padding:4px 10px; border-radius:20px; border:1px solid rgba(139,92,246,0.2); width:fit-content; margin-bottom:12px; display:flex; align-items:center; gap:4px;">
        <i data-lucide="sparkles" class="icon-xs" style="width:11px; height:11px;"></i>
        <span>${rec.confidence || '94%'} Confidence Score</span>
      </div>
      <div class="rec-actions">
        <button class="btn btn-primary btn-xs" onclick="applyRecommendation('${rec.id}')">Apply Recommendation</button>
        <button class="btn btn-secondary btn-xs" onclick="dismissRecommendation('${rec.id}')">Dismiss</button>
      </div>
    `;
    list.appendChild(card);
  });
  lucide.createIcons();
}

function applyRecommendation(id) {
  sounds.success();
  const index = SIM_STATE.recommendations.findIndex(r => r.id === id);
  if (index !== -1) {
    const rec = SIM_STATE.recommendations[index];
    addOpsReasoning('success', `Directive Executed: ${rec.actionMessage}`);
    
    // Execute state effects based on recommendation type
    if (rec.id === 'rec-gate-a') {
      // Set redirect signage active on Gate A
      SIM_STATE.gates['Gate A'].redirectSignage = true;
      document.getElementById('signage-status').textContent = '"Gate A Crowding. Rerouting Sectors 101-105 to Gate B (5-min walk)."';
      
      // Gradually adjust telemetry
      setTimeout(() => {
        SIM_STATE.metrics.entryRate = 1420;
        SIM_STATE.metrics.concourseCongestion = 45;
        SIM_STATE.metrics.fanSatisfaction = 96.2;
        updateMetricsUI();
      }, 2000);
    }
    
    if (rec.id === 'rec-concourse-rain') {
      // Divert staff and adjust signage
      document.getElementById('signage-status').textContent = '"Sudden Downpour. Inside concourses fully open. Concession line wait times updated."';
      SIM_STATE.metrics.fanSatisfaction = 92.5;
      updateMetricsUI();
    }
    
    SIM_STATE.recommendations.splice(index, 1);
    renderRecommendations();
  }
}

function dismissRecommendation(id) {
  sounds.click();
  const index = SIM_STATE.recommendations.findIndex(r => r.id === id);
  if (index !== -1) {
    SIM_STATE.recommendations.splice(index, 1);
    renderRecommendations();
    addOpsReasoning('info', 'Recommendation dismissed by Command Staff.');
  }
}

// ==========================================
// 7. SCENARIO SIMULATOR CORE
// ==========================================
function triggerScenario(name) {
  sounds.click();
  
  // Toggle active class in simulator panel
  const buttons = document.querySelectorAll('.scenario-btn');
  buttons.forEach(btn => btn.classList.remove('active'));
  document.getElementById(`scen-${name}`).classList.add('active');
  
  SIM_STATE.activeScenario = name;
  document.getElementById('current-scenario-label').textContent = `Scenario: ${name.charAt(0).toUpperCase() + name.slice(1)} Operations`;
  
  // Show a map overlay message loading screen
  const mapOverlay = document.getElementById('map-overlay');
  mapOverlay.textContent = `Applying ${name.toUpperCase()} telemetry state...`;
  mapOverlay.classList.add('visible');
  
  // Trigger loading animation effect on metrics
  document.querySelectorAll('.metric-card').forEach(card => card.classList.add('shimmer'));
  
  setTimeout(() => {
    mapOverlay.classList.remove('visible');
    document.querySelectorAll('.metric-card').forEach(card => card.classList.remove('shimmer'));
    
    // Load scenario specifics
    loadScenarioParameters(name);
  }, 1000);
}

function loadScenarioParameters(name) {
  // Clear any existing recommendations
  SIM_STATE.recommendations = [];
  
  switch (name) {
    case 'normal':
      // Reset variables
      SIM_STATE.metrics.entryRate = 1240;
      SIM_STATE.metrics.activeIncidents = 0;
      SIM_STATE.metrics.concourseCongestion = 42;
      SIM_STATE.metrics.fanSatisfaction = 94.8;
      
      SIM_STATE.gates['Gate A'].queue = 12;
      SIM_STATE.gates['Gate A'].redirectSignage = false;
      SIM_STATE.gates['Gate B'].queue = 8;
      SIM_STATE.gates['Gate C'].queue = 14;
      SIM_STATE.gates['Gate D'].queue = 9;
      
      // Reset sign
      document.getElementById('signage-status').textContent = '"Welcome to MetLife Stadium. All gates open. Head directly to your color-coded zone."';
      
      // Clear incidents and add normal sanitizer incident
      SIM_STATE.incidents = [
        {
          id: 'inc-104',
          type: 'maintenance',
          priority: 'low',
          title: 'Beverage Spill',
          location: 'Sector 104 Concourse',
          description: 'Large soft drink spill near Concession A. Slip hazard.',
          status: 'active',
          timestamp: '18:42',
          assignedTo: 'Sanitation Team 3'
        }
      ];
      
      // Init particles
      initParticles(220);
      
      addOpsReasoning('system', 'System Status: Normal Operations state synchronized.');
      addOpsReasoning('success', 'Ticket validation servers operating at 99.98% uptime.');
      break;
      
    case 'rush':
      // Spawn heavy gate queue simulation
      SIM_STATE.metrics.entryRate = 1580;
      SIM_STATE.metrics.concourseCongestion = 55;
      SIM_STATE.metrics.fanSatisfaction = 88.5; // satisfaction drops due to wait times
      
      SIM_STATE.gates['Gate A'].queue = 72; // Bottleneck at Gate A
      SIM_STATE.gates['Gate B'].queue = 10;
      SIM_STATE.gates['Gate C'].queue = 18;
      SIM_STATE.gates['Gate D'].queue = 14;
      
      // Force particles to crowd Gate A
      for (let i = 0; i < 80; i++) {
        crowdParticles.push(new Particle('queuing', 'Gate A'));
      }
      
      sounds.warning();
      
      // Trigger Reasoning Loop
      addOpsReasoning('warning', 'Anomaly: High Queue Volume detected at Gate A.');
      setTimeout(() => {
        addOpsReasoning('info', '[Reasoning Engine] Gate A queue capacity at 90%. Average entry latency: 22.4 mins.');
      }, 600);
      setTimeout(() => {
        addOpsReasoning('info', '[Reasoning Engine] Correlating ticket scanner logs: Scanner #2 Offline. Throughput restricted.');
      }, 1200);
      setTimeout(() => {
        addOpsReasoning('danger', '[Reasoning Engine] Critical Alert: Crowding risk at perimeter fence.');
      }, 1800);
      break;
      
    case 'rain':
      SIM_STATE.metrics.entryRate = 950;
      SIM_STATE.metrics.concourseCongestion = 82; // Concourse congestion spikes heavily
      SIM_STATE.metrics.fanSatisfaction = 85.0;
      
      SIM_STATE.gates['Gate A'].queue = 25;
      SIM_STATE.gates['Gate B'].queue = 22;
      
      // Make particles run to concourses
      crowdParticles.forEach(p => {
        if (p.state === 'seated' && Math.random() < 0.8) {
          p.state = 'concourse';
          p.concourseTimer = 800; // Stay inside
        }
      });
      
      sounds.warning();
      addOpsReasoning('warning', 'Weather Station: Precipitation alert activated. Severe downpour over MetLife Stadium.');
      
      setTimeout(() => {
        addOpsReasoning('info', '[Reasoning Engine] Seated fans evacuations to covered concourses detected.');
      }, 700);
      setTimeout(() => {
        addOpsReasoning('info', '[Reasoning Engine] Conconcouse load: 82% capacity. Queue times at Tacos concession: 24 mins.');
      }, 1400);
      setTimeout(() => {
        addOpsReasoning('warning', '[Reasoning Engine] AI Warning: Overcrowding at East Concourse zone. Risk of concourse bottleneck.');
      }, 2000);
      break;
      
    case 'medical':
      SIM_STATE.metrics.entryRate = 1240;
      SIM_STATE.metrics.activeIncidents = 1;
      SIM_STATE.metrics.fanSatisfaction = 93.9;
      
      // Trigger new medical incident at Sector 112
      const medInc = {
        id: 'inc-112',
        type: 'medical',
        priority: 'critical',
        title: 'Cardiac Emergency',
        location: 'Sector 112, Row F',
        description: 'Spectator collapsed. Unresponsive. Local fans requesting immediate paramedic assistance.',
        status: 'active',
        timestamp: '18:48',
        assignedTo: 'Dispatch Center'
      };
      
      SIM_STATE.incidents.unshift(medInc);
      renderIncidents();
      
      // Spawn flashing indicator and trigger dispatch reasoning
      triggerAIIncidentTriage(medInc);
      break;
  }
  
  updateMetricsUI();
  renderIncidents();

  // Load recommendations using real API if configured, otherwise fall back to mock
  if (name !== 'normal') {
    if (GEMINI_API_KEY) {
      // Trigger async API request to generate recommendations
      setTimeout(() => {
        queryGeminiForOpsRecommendation(name);
      }, 2100); // Trigger after thinking log chain completes
    } else {
      setTimeout(() => {
        loadMockRecommendationsForScenario(name);
      }, 2100);
    }
  }
}

function setSpeed(mult) {
  sounds.click();
  SIM_STATE.speedMultiplier = mult;
  document.querySelectorAll('.speed-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById(`btn-speed-${mult}`).classList.add('active');
  document.getElementById('sim-speed-val').textContent = `${mult}x`;
  
  addOpsReasoning('system', `Simulation clock speed set to ${mult}x.`);
}

function resetSimulationData() {
  sounds.success();
  SIM_STATE.timeSec = 18 * 3600 + 45 * 60;
  triggerScenario('normal');
  addOpsReasoning('system', 'Simulation metrics and clocks reset to default matchday state.');
}

// Clock tick logic
function updateSimClock() {
  const clockEl = document.getElementById('sim-clock');
  if (!clockEl) return;
  
  const elapsed = (Date.now() - SIM_STATE.lastUpdate) / 1000;
  SIM_STATE.lastUpdate = Date.now();
  
  // Advance simulation clock based on elapsed time and speed
  SIM_STATE.timeSec += elapsed * SIM_STATE.speedMultiplier;
  
  const hours = Math.floor(SIM_STATE.timeSec / 3600) % 24;
  const minutes = Math.floor((SIM_STATE.timeSec % 3600) / 60);
  const seconds = Math.floor(SIM_STATE.timeSec % 60);
  
  clockEl.textContent = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

// Metric variations over time
let tickCount = 0;
setInterval(() => {
  if (SIM_STATE.activeScenario === 'normal') {
    // Add small random fluctuations to metrics
    SIM_STATE.metrics.entryRate = Math.floor(1240 + (Math.random() - 0.5) * 80);
    SIM_STATE.metrics.concourseCongestion = Math.floor(42 + (Math.random() - 0.5) * 4);
    SIM_STATE.metrics.fanSatisfaction = Math.min(100, Math.max(90, SIM_STATE.metrics.fanSatisfaction + (Math.random() - 0.5) * 0.2));
  } else if (SIM_STATE.activeScenario === 'rush') {
    // Bottleneck metrics simulation
    SIM_STATE.metrics.entryRate = Math.floor(1550 + (Math.random() - 0.5) * 60);
    SIM_STATE.metrics.concourseCongestion = Math.floor(55 + (Math.random() - 0.5) * 5);
  }
  
  tickMetrics();
  
  // Update restroom wait times on UI based on state
  updateConcessionWaitTimes();
  
}, 3000);

function updateConcessionWaitTimes() {
  const rain = SIM_STATE.activeScenario === 'rain';
  const rush = SIM_STATE.activeScenario === 'rush';
  
  let tacoWait = rain ? 24 : (rush ? 16 : 12);
  let burgerWait = rain ? 11 : (rush ? 8 : 5);
  let restroomWait = rain ? 9 : (rush ? 6 : 3);
  
  const tacoEl = document.getElementById('wait-tacos');
  const burgerEl = document.getElementById('wait-burger');
  const restroomEl = document.getElementById('wait-restroom');
  
  if (tacoEl) tacoEl.textContent = `${tacoWait}-min wait`;
  if (burgerEl) burgerEl.textContent = `${burgerWait}-min wait`;
  if (restroomEl) restroomEl.textContent = `${restroomWait}-min wait`;
  
  // Update class colors and bars
  updateServiceBar('bar-tacos', 'wait-tacos', tacoWait, 20);
  updateServiceBar('bar-burger', 'wait-burger', burgerWait, 10);
  updateServiceBar('bar-restroom', 'wait-restroom', restroomWait, 8);
}

function updateServiceBar(barId, valId, wait, max) {
  const bar = document.getElementById(barId);
  const val = document.getElementById(valId);
  if (!bar || !val) return;
  
  const pct = Math.min(100, (wait / max) * 100);
  bar.style.width = `${pct}%`;
  
  bar.className = 'service-bar-fill';
  val.className = 'service-status';
  
  if (pct > 75) {
    bar.classList.add('critical');
    val.classList.add('critical');
  } else if (pct > 50) {
    bar.classList.add('crowding');
    val.classList.add('crowding');
  } else if (pct > 25) {
    bar.classList.add('normal');
    val.classList.add('normal');
  } else {
    bar.classList.add('success');
    val.classList.add('success');
  }
}

// Dock folding
let dockCollapsed = false;
function toggleDock() {
  sounds.click();
  const dock = document.getElementById('simulator-dock');
  dockCollapsed = !dockCollapsed;
  if (dockCollapsed) {
    dock.classList.add('collapsed');
  } else {
    dock.classList.remove('collapsed');
  }
}

// Navigation Role Switcher
function switchRole(role) {
  sounds.click();
  SIM_STATE.currentRole = role;
  
  document.getElementById('btn-ops').classList.remove('active');
  document.getElementById('btn-fan').classList.remove('active');
  document.getElementById('btn-ops').setAttribute('aria-selected', 'false');
  document.getElementById('btn-fan').setAttribute('aria-selected', 'false');
  
  document.getElementById('view-ops').classList.remove('active-pane');
  document.getElementById('view-fan').classList.remove('active-pane');
  
  if (role === 'ops') {
    document.getElementById('btn-ops').classList.add('active');
    document.getElementById('btn-ops').setAttribute('aria-selected', 'true');
    document.getElementById('view-ops').classList.add('active-pane');
  } else {
    document.getElementById('btn-fan').classList.add('active');
    document.getElementById('btn-fan').setAttribute('aria-selected', 'true');
    document.getElementById('view-fan').classList.add('active-pane');
  }
}


// ==========================================
// 8. FAN COMPANION SMART TIMELINE & CHAT
// ==========================================
function generateSmartTimeline() {
  sounds.success();
  
  const gate = document.getElementById('fan-gate').value;
  const section = document.getElementById('fan-section').value;
  const arrival = document.getElementById('fan-arrival').value;
  
  SIM_STATE.fanProfile = { gate, section, arrival, timelineGenerated: true };
  
  document.getElementById('planner-setup-form').classList.add('hidden');
  const out = document.getElementById('planner-timeline-output');
  out.classList.remove('hidden');
  
  // Update section labels in facilities congestion
  document.getElementById('nearby-sec-label').textContent = section;
  
  // Build timeline HTML nodes based on settings
  const list = document.getElementById('timeline-nodes-list');
  list.innerHTML = '';
  
  let arrivalTimeStr = '17:30';
  let arrivalDesc = 'Board local shuttle from parking Lot G.';
  if (arrival === 'train') {
    arrivalTimeStr = '17:40';
    arrivalDesc = 'NJ Transit train arrives at Meadowlands Station platform.';
  } else if (arrival === 'rideshare') {
    arrivalTimeStr = '17:25';
    arrivalDesc = 'Drop-off at designated rideshare zone (Lot D walk).';
  }
  
  const nodes = [
    {
      time: arrivalTimeStr,
      title: 'Stadium Perimeter Arrival',
      desc: arrivalDesc,
      status: 'completed'
    },
    {
      time: '18:10',
      title: 'Security Ticket Checkpoint',
      desc: `Head to ${gate}. Queue times predicted: under 8 minutes.`,
      status: 'completed'
    },
    {
      time: '18:30',
      title: 'Concourse & Dining',
      desc: `Shortest restroom lines located at Restroom Zone ${gate.split(' ')[1]}. Recommended concession near Section ${section}: Gridiron Grill.`,
      status: 'active'
    },
    {
      time: '19:15',
      title: 'FIFA World Cup Kickoff',
      desc: 'Be seated for World Cup pre-match anthems and laser showcase.',
      status: 'pending'
    }
  ];
  
  nodes.forEach(n => {
    const el = document.createElement('div');
    el.className = `timeline-node ${n.status}`;
    el.innerHTML = `
      <div class="node-time">${n.time}</div>
      <div class="node-title">${n.title}</div>
      <div class="node-desc">${n.desc}</div>
    `;
    list.appendChild(el);
  });
}

function resetPlannerForm() {
  sounds.click();
  document.getElementById('planner-timeline-output').classList.add('hidden');
  document.getElementById('planner-setup-form').classList.remove('hidden');
  SIM_STATE.fanProfile.timelineGenerated = false;
}

// Chat functions
const chatMessages = document.getElementById('chat-messages-container');
const chatInput = document.getElementById('chat-input');
const chatReasoningBox = document.getElementById('chat-reasoning-box');
const chatReasoningText = document.getElementById('chat-reasoning-text');

// Chat QA mapping
const chatDatabase = {
  food: (sec) => `Based on your seating in Section ${sec}, the best food options close to you are:
1. **Gridiron Grill** (Section 104, 2 min walk) - Short queue (5-min wait). Known for World Cup specialty burgers.
2. **Empire Tacos & Beer** (Section 106, 3 min walk) - Busy (12-min wait). Pre-order available!
3. **World Cup Café** (Section 110, 5 min walk) - Moderate (7-min wait). 

I recommend **Gridiron Grill** right now to avoid lines!`,
  
  gate: (gate, arr) => `To walk from your transit arrival point to your assigned **${gate}**:
- Since you arrived by **${arr === 'train' ? 'Meadowlands Train Transit' : (arr === 'rideshare' ? 'Rideshare Drop-off Lot D' : 'Parking Lot G')}**, follow the cyan illuminated banners along the main concourse plaza.
- Keep to the outer ring walkway for the fastest path.
- Current wait times at ${gate} are under 8 minutes. Proceed directly to Turnstile 5.`,
  
  bag: () => `**FIFA World Cup 2026 Bag Policy at MetLife Stadium**:
- **Clear Bags Only**: Clear plastic, vinyl, or PVC bags not exceeding 12" x 6" x 12" are permitted.
- **Small Clutches**: Non-clear bags / clutch purses smaller than 4.5" x 6.5" are allowed after physical inspection.
- Prohibited items: Backpacks, camera cases, and large luggage. Locker rentals are available outside Gate A & Gate C.`,
  
  emergency: () => `🚨 **First Aid Centers nearby**:
- **First Aid Station 2** is located immediately behind Sector 108.
- **First Aid Station 3** is located near Sector 204.
- In case of immediate distress, please look for the nearest stadium steward wearing a neon yellow FIFA jacket, or flag a security medic unit in the concourses.`,
  
  restroom: (sec) => `Checking restroom queue sensors...
The nearest restrooms to Sector ${sec} are:
- **Restroom North** (Zone A, near Sec 103) - Current wait time: **3 minutes**.
- **Restroom West** (Zone D, near Sec 118) - Current wait time: **4 minutes**.

I suggest **Restroom North (Zone A)** as the line is moving very quickly.`
};

function handleChatKeydown(e) {
  if (e.key === 'Enter') {
    sendChatMessage();
  } else {
    // Keypress synth sonification
    if (Math.random() < 0.3) {
      sounds.keypress();
    }
  }
}

function sendQuickPrompt(text) {
  chatInput.value = text;
  sendChatMessage();
}

function sendChatMessage() {
  const query = chatInput.value.trim();
  if (!query) return;
  
  sounds.click();
  
  // Render user bubble
  appendChatBubble('user', query);
  chatInput.value = '';
  
  // Trigger AI reasoning sequence before responding
  chatReasoningBox.classList.remove('hidden');
  chatReasoningText.textContent = 'Analyzing query syntax and user ticket context...';
  
  const { sec, gate, arr } = getFanProfileContext();
  
  if (GEMINI_API_KEY) {
    // Real API Call Flow
    setTimeout(async () => {
      chatReasoningText.textContent = `Connecting to Google Gemini API... [Context: Section ${sec}, Gate ${gate}]`;
      sounds.keypress();
      
      try {
        const systemInstruction = `You are Gemini, the intelligent World Cup 2026 Stadium Concierge at MetLife Stadium. Assist the fan with their stadium-related queries.
        Here is the current fan profile:
        - Assigned Entry Gate: ${gate}
        - Assigned Seating Section: Section ${sec}
        - Arrival Transit Mode: ${arr === 'train' ? 'Meadowlands Train' : (arr === 'rideshare' ? 'Rideshare Drop-off Lot D' : 'Parking Lot G')}
        Current Matchday Time: ${document.getElementById('sim-clock').textContent}. Kickoff is in 45 minutes.
        Current stadium conditions: ${SIM_STATE.activeScenario.toUpperCase()} mode (if normal, operations are smooth. If 'rush', Gate A is bottlenecked. If 'rain', it is downpouring and concourses are crowded).
        Keep your responses helpful, concise, formatting with bullet points and bold text where appropriate. Focus on stadium safety, transport guidelines, concession wait times, restroom locations, and policies.`;

        const prompt = `Fan asks: "${query}"`;
        
        chatReasoningText.textContent = `Awaiting response from ${GEMINI_MODEL}...`;
        sounds.keypress();
        
        const responseText = await callGeminiAPI(prompt, systemInstruction);
        
        chatReasoningBox.classList.add('hidden');
        appendChatBubble('bot', responseText);
        sounds.success();
      } catch (err) {
        console.error("Gemini API Chatbot Error:", err);
        chatReasoningText.textContent = `Gemini API Error: ${err.message}. Falling back to Local Mock Database...`;
        sounds.warning();
        
        // Gracefully load mock fallback after a short delay
        setTimeout(() => {
          chatReasoningBox.classList.add('hidden');
          const fallbackResponse = getFallbackMockChatResponse(query, sec, gate, arr);
          appendChatBubble('bot', `[API Error Fallback] ${fallbackResponse}`);
          sounds.success();
        }, 1500);
      }
    }, 800);
  } else {
    // Mock Reasoning Simulation
    setTimeout(() => {
      chatReasoningText.textContent = `Matching keywords. User Context: Seated Sec ${sec}, Arrival: ${arr}, Gate: ${gate}. Scanning stadium spatial data...`;
      sounds.keypress();
    }, 700);

    setTimeout(() => {
      chatReasoningText.textContent = 'Querying live IoT sensors (Concession queues, restroom line delays, signage gates)...';
      sounds.keypress();
    }, 1400);

    setTimeout(() => {
      chatReasoningText.textContent = 'Formulating context-aware stadium operations response...';
      sounds.keypress();
    }, 2100);

    setTimeout(() => {
      chatReasoningBox.classList.add('hidden');
      const responseText = getFallbackMockChatResponse(query, sec, gate, arr);
      appendChatBubble('bot', responseText);
      sounds.success();
    }, 2800);
  }
}

function getFallbackMockChatResponse(query, sec, gate, arr) {
  let responseText = '';
  const qLower = query.toLowerCase();
  
  if (qLower.includes('food') || qLower.includes('tacos') || qLower.includes('burger') || qLower.includes('eat')) {
    responseText = chatDatabase.food(sec);
  } else if (qLower.includes('gate') || qLower.includes('walk') || qLower.includes('parking') || qLower.includes('transit')) {
    responseText = chatDatabase.gate(gate, arr);
  } else if (qLower.includes('bag') || qLower.includes('clear') || qLower.includes('policy') || qLower.includes('camera')) {
    responseText = chatDatabase.bag();
  } else if (qLower.includes('first aid') || qLower.includes('medical') || qLower.includes('emergency') || qLower.includes('hospital')) {
    responseText = chatDatabase.emergency();
  } else if (qLower.includes('restroom') || qLower.includes('toilet') || qLower.includes('bathroom') || qLower.includes('wc')) {
    responseText = chatDatabase.restroom(sec);
  } else {
    responseText = `I've analyzed your query regarding stadium operations. Since you're located near Section ${sec} and entered through ${gate}, here is what I recommend:
- Proceed via the inner ring concourse corridor for walking access.
- For concession orders, navigate to the Dining tab on your dashboard.
- The weather is currently clear and pleasant, with kickoff on track for 45 minutes.

Is there any specific stadium location or policy I can verify for you?`;
  }
  return responseText;
}

// ==========================================
// 8.5 GEMINI API COMMUNICATIONS ENGINE
// ==========================================
async function callGeminiAPI(prompt, systemInstruction = '') {
  if (!GEMINI_API_KEY) {
    throw new Error("No API Key configured.");
  }
  
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  
  const requestBody = {
    contents: [
      {
        parts: [
          {
            text: prompt
          }
        ]
      }
    ]
  };
  
  if (systemInstruction) {
    requestBody.systemInstruction = {
      parts: [
        {
          text: systemInstruction
        }
      ]
    };
  }
  
  // Set json mime output constraint if prompt requests structural output
  if (prompt.includes('JSON')) {
    requestBody.generationConfig = {
      responseMimeType: 'application/json'
    };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody)
  });
  
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error?.message || `HTTP error status: ${response.status}`);
  }
  
  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("No response text candidate returned from model.");
  }
  return text;
}

async function queryGeminiForOpsRecommendation(name) {
  addOpsReasoning('system', `Ingesting telemetry feeds... Requesting weather-aware recommendations from Gemini...`);
  
  const gateInfo = getGatesTelemetrySummary('Queue');
  const incidentsSummary = getActiveIncidentsSummary();
  const weatherVal = SIM_STATE.weather || 'clear';
  
  const systemInstruction = `You are the Google Gemini Live Operations Co-Pilot for MetLife Stadium during the FIFA World Cup 2026.
  Your job is to analyze stadium telemetry and weather parameters to output exactly ONE high-impact operational recommendation card.
  Format your output as a raw JSON object (do NOT wrap it in markdown codeblocks) matching this schema exactly:
  {
    "id": "rec-gate-a" (or similar unique ID),
    "type": "Traffic Re-route" | "Concourse Management" | "Incident Dispatch",
    "priority": "critical" | "high" | "medium",
    "confidence": "94%" (or similar percentage),
    "description": "Short explanation of the problem and the AI instructions to command staff",
    "actionMessage": "Brief confirmation sentence of the command action executed"
  }`;
  
  const prompt = `Stadium telemetry logs:
  - Active Scenario: ${name.toUpperCase()}
  - Simulated Weather: ${weatherVal.toUpperCase()}
  - Entry Rate: ${SIM_STATE.metrics.entryRate} fans/min
  - Concourse Congestion: ${SIM_STATE.metrics.concourseCongestion}%
  - Active Incidents: ${incidentsSummary}
  - Fan Satisfaction: ${SIM_STATE.metrics.fanSatisfaction}%
  - Gate Queues: ${gateInfo}
  
  Provide the recommendation JSON payload:`;
  
  try {
    const resultText = await callGeminiAPI(prompt, systemInstruction);
    let cleanJson = resultText.trim();
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```json\n?/, '').replace(/```$/, '').trim();
    }
    
    const rec = JSON.parse(cleanJson);
    rec.id = rec.id || `rec-${Date.now()}`;
    rec.type = rec.type || 'Operational Advisory';
    rec.priority = rec.priority || 'medium';
    rec.confidence = rec.confidence || '93%';
    rec.timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    addOpsReasoning('success', `Gemini Co-Pilot: Generated recommendation for ${name.toUpperCase()} (Confidence: ${rec.confidence})`);
    
    SIM_STATE.recommendations = [rec];
    renderRecommendations();
  } catch (err) {
    console.error("Gemini Ops Recommendation generation failed:", err);
    addOpsReasoning('danger', `Gemini API Error: ${err.message}. Loading scenario fallback recommended models.`);
    
    loadMockRecommendationsForScenario(name);
  }
}

function loadMockRecommendationsForScenario(name) {
  if (name === 'rush') {
    SIM_STATE.recommendations.push({
      id: 'rec-gate-a',
      type: 'Traffic Re-route',
      priority: 'critical',
      confidence: '95%',
      timestamp: '18:46',
      description: 'Gate A queue is bottlenecked. Activate smart digital signage at light rail transit walk to divert fans to Gate B. Dispatch IT engineer to repair Turnstile #2 scanner.',
      actionMessage: 'Signage updated. Turnstile #2 technician dispatched. Fan routing maps updated in-app.'
    });
    renderRecommendations();
  } else if (name === 'rain') {
    SIM_STATE.recommendations.push({
      id: 'rec-concourse-rain',
      type: 'Concourse Management',
      priority: 'high',
      confidence: '91%',
      timestamp: '18:47',
      description: 'Deploy 6 concourse stewards to East Concourse zone to manage standing crowd distribution. Dynamically adjust food court digital menu prices/promotions to steer fans to underutilized concessions in the West Concourse.',
      actionMessage: 'Stewards deployed to East Concourse. Digital menu optimization active.'
    });
    renderRecommendations();
  }
}

// ==========================================
// 8.8 SETTINGS CONFIGURATION MANAGER
// ==========================================
function openSettingsModal() {
  sounds.click();
  document.getElementById('settings-key').value = GEMINI_API_KEY;
  document.getElementById('settings-model').value = GEMINI_MODEL;
  updateAPIStatusBadge();
  document.getElementById('modal-settings').classList.add('visible');
}

function closeSettingsModal() {
  sounds.click();
  document.getElementById('modal-settings').classList.remove('visible');
}

function updateAPIStatusBadge() {
  const badge = document.getElementById('api-status-badge');
  if (!badge) return;
  if (GEMINI_API_KEY) {
    badge.innerHTML = `<span class="dot green" style="width: 8px; height: 8px; border-radius: 50%; background: var(--success); box-shadow: 0 0 8px var(--success); display: inline-block;"></span> Connected to Gemini API (${GEMINI_MODEL})`;
  } else {
    badge.innerHTML = `<span class="dot grey" style="width: 8px; height: 8px; border-radius: 50%; background: #6b7280; display: inline-block;"></span> No API Key Configured (Using Mock Engine)`;
  }
}

function saveSettings() {
  sounds.success();
  GEMINI_API_KEY = document.getElementById('settings-key').value.trim();
  GEMINI_MODEL = document.getElementById('settings-model').value;
  
  localStorage.setItem('gemini_api_key', GEMINI_API_KEY);
  localStorage.setItem('gemini_model', GEMINI_MODEL);
  
  // Handle Weather environment changes
  const prevWeather = SIM_STATE.weather || 'clear';
  const newWeather = document.getElementById('settings-weather').value;
  SIM_STATE.weather = newWeather;
  
  updateAPIStatusBadge();
  closeSettingsModal();
  
  addOpsReasoning('success', `Gemini API Configurations updated. Selected model: ${GEMINI_MODEL}`);
  
  if (prevWeather !== newWeather) {
    addOpsReasoning('warning', `Weather environment changed to ${newWeather.toUpperCase()}`);
    if (newWeather === 'rain') {
      triggerScenario('rain');
    } else if (newWeather === 'clear') {
      triggerScenario('normal');
    } else {
      addOpsReasoning('info', `Simulated temperature adjusted based on ${newWeather.toUpperCase()} conditions.`);
    }
  }
}

function appendChatBubble(role, text) {
  const bubble = document.createElement('div');
  bubble.className = `chat-bubble ${role}`;
  bubble.innerHTML = `
    <div class="chat-sender"><i data-lucide="${role === 'bot' ? 'bot' : 'user'}" class="icon-xs"></i> ${role === 'bot' ? 'Gemini' : 'Fan'}</div>
    <div class="chat-content">${text}</div>
  `;
  chatMessages.appendChild(bubble);
  lucide.createIcons();
  
  // Auto scroll
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function clearChat() {
  sounds.click();
  chatMessages.innerHTML = '';
  appendChatBubble('bot', 'Welcome back! I have cleared our chat log. How can I assist you with your stadium experience now?');
}


// ==========================================
// 9. APP INITIALIZATION
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
  // Load initial icons
  lucide.createIcons();
  
  // Populate settings indicator badge state
  updateAPIStatusBadge();
  
  // Set initial simulation clock timestamp
  SIM_STATE.lastUpdate = Date.now();
  
  // Run metrics and sparkline setup
  tickMetrics();
  
  // Seed particles
  initParticles(240);
  
  // Start canvas loop
  renderStadium();
  
  // Setup clock animation loop
  setInterval(() => {
    updateSimClock();
  }, 100);
  
  // Render active incidents list
  renderIncidents();
  
  // Auto play initial greetings reasoning
  setTimeout(() => {
    addOpsReasoning('info', 'Google Gemini-3.5-Flash stadium assistant ready for user interaction.');
  }, 3000);
  
  // Interaction sound initialization triggers
  document.body.addEventListener('click', () => {
    initAudio();
  }, { once: true });
});

// ==========================================
// 10. ADVANCED GENAI CAPABILITIES
// ==========================================
let activeTacticalType = '';
let activeTacticalPlanText = '';

function changeChatLanguage() {
  sounds.click();
  const lang = document.getElementById('chat-lang').value;
  let greeting = '';
  if (lang === 'es') {
    greeting = '¡Bienvenido al MetLife Stadium para la Copa Mundial de la FIFA 2026! ⚽️ Soy tu asistente de GenAI. ¿En qué puedo ayudarte hoy?';
  } else if (lang === 'pt') {
    greeting = 'Bem-vindo ao MetLife Stadium para a Copa do Mundo da FIFA 2026! ⚽️ Sou o seu guia GenAI. Como posso te ajudar hoje?';
  } else if (lang === 'fr') {
    greeting = 'Bienvenue au MetLife Stadium pour la Coupe du Monde de la FIFA 2026! ⚽️ Je suis votre guide GenAI. Comment puis-je vous aider aujourd\'hui?';
  } else {
    greeting = 'Welcome to MetLife Stadium for the FIFA World Cup 2026! ⚽️ I\'m your GenAI Matchday Guide. How can I help you today?';
  }
  
  chatMessages.innerHTML = '';
  appendChatBubble('bot', greeting);
}

function updateFanSentimentUI() {
  const breakdownEl = document.getElementById('val-sentiment-breakdown');
  if (!breakdownEl) return;
  
  const satisfaction = SIM_STATE.metrics.fanSatisfaction;
  
  // Calculate relative percentages based on satisfaction score
  const positive = Math.round(satisfaction * 0.9);
  const negative = Math.round((100 - satisfaction) * 0.7);
  const neutral = 100 - positive - negative;
  
  breakdownEl.textContent = `Pos: ${positive}% | Neu: ${neutral}% | Neg: ${negative}%`;
}

function updatePredictiveCongestion() {
  const activeScen = SIM_STATE.activeScenario;
  
  let gateAForecast = activeScen === 'rush' ? 85 : 18;
  let gateBForecast = activeScen === 'rush' ? 38 : 12;
  let gateCForecast = activeScen === 'rain' ? 44 : 20;
  let gateDForecast = activeScen === 'rain' ? 35 : 15;
  
  // Add minor jitter
  gateAForecast = Math.max(0, Math.min(100, gateAForecast + Math.floor((Math.random() - 0.5) * 6)));
  gateBForecast = Math.max(0, Math.min(100, gateBForecast + Math.floor((Math.random() - 0.5) * 4)));
  gateCForecast = Math.max(0, Math.min(100, gateCForecast + Math.floor((Math.random() - 0.5) * 5)));
  gateDForecast = Math.max(0, Math.min(100, gateDForecast + Math.floor((Math.random() - 0.5) * 4)));
  
  updateForecastLabel('forecast-gate-a', 'Gate A', gateAForecast);
  updateForecastLabel('forecast-gate-b', 'Gate B', gateBForecast);
  updateForecastLabel('forecast-gate-c', 'Gate C', gateCForecast);
  updateForecastLabel('forecast-gate-d', 'Gate D', gateDForecast);
}

function updateForecastLabel(id, label, value) {
  const el = document.getElementById(id);
  if (!el) return;
  
  let color = 'var(--success)';
  if (value > 70) color = 'var(--danger)';
  else if (value > 40) color = 'var(--warning)';
  else if (value > 25) color = 'var(--info)';
  
  el.innerHTML = `${label}: <strong style="color: ${color};">${value}%</strong>`;
}

// Tactical Plans Generation
async function generateTacticalPlan(type) {
  sounds.click();
  activeTacticalType = type;
  
  const modal = document.getElementById('modal-tactical');
  const title = document.getElementById('tactical-modal-title');
  const reasoning = document.getElementById('tactical-reasoning-text');
  const content = document.getElementById('tactical-modal-content');
  
  modal.classList.add('visible');
  content.textContent = '';
  
  let modalTitleText = 'AI Evacuation Route Plan';
  if (type === 'announcement') modalTitleText = 'AI Screen PA Announcements';
  if (type === 'staff') modalTitleText = 'AI Staff Deployment Optimization';
  title.textContent = modalTitleText;
  
  reasoning.innerHTML = `<div class="step system"><i data-lucide="cpu" class="icon-xs"></i> Initializing Gemini Tactical Node...</div>`;
  lucide.createIcons();
  
  const weatherVal = SIM_STATE.weather || 'clear';
  const gateInfo = getGatesTelemetrySummary('current queue');
  const incidentsList = getActiveIncidentsSummary();
  
  if (GEMINI_API_KEY) {
    // Live Gemini API Flow
    setTimeout(async () => {
      try {
        reasoning.innerHTML += `<div class="step info"><i data-lucide="info" class="icon-xs"></i> Ingesting telemetry data: Weather = ${weatherVal.toUpperCase()}, Incidents = ${incidentsList}...</div>`;
        reasoning.scrollTop = reasoning.scrollHeight;
        
        let prompt = '';
        let systemInstruction = `You are a Google Gemini safety and operations coordinator for MetLife Stadium during the FIFA World Cup 2026.
        Keep your plans actionable, professional, and clear. Format with bold headers and bullet points.`;
        
        if (type === 'evacuation') {
          prompt = `Generate a safe evacuation plan for the stadium given this data:
          - Active Scenario: ${SIM_STATE.activeScenario.toUpperCase()}
          - Weather Status: ${weatherVal.toUpperCase()}
          - Gate Queues: ${gateInfo}
          - Incidents active: ${incidentsList}
          Instruct staff which gates to open, which seating sectors to empty first, and what visual paths to illuminate.`;
        } else if (type === 'announcement') {
          prompt = `Draft three high-visibility announcements to be displayed on large digital screens and broadcast on the PA system under these conditions:
          - Active Scenario: ${SIM_STATE.activeScenario.toUpperCase()}
          - Weather Status: ${weatherVal.toUpperCase()}
          - Gate Queues: ${gateInfo}
          Draft them in English, Spanish (Español), and French (Français). Keep them under 30 words per announcement.`;
        } else if (type === 'staff') {
          prompt = `Provide a personnel deployment plan shifting staff (Security, Medical, Facilities) based on this telemetry:
          - Concourse congestion load: ${SIM_STATE.metrics.concourseCongestion}%
          - Incidents active: ${incidentsList}
          - Gate Queues: ${gateInfo}
          Detail exactly how many personnel to shift and where to position them to minimize delays.`;
        }
        
        reasoning.innerHTML += `<div class="step success"><i data-lucide="sparkles" class="icon-xs"></i> Querying ${GEMINI_MODEL} API endpoint...</div>`;
        reasoning.scrollTop = reasoning.scrollHeight;
        lucide.createIcons();
        
        const responseText = await callGeminiAPI(prompt, systemInstruction);
        
        reasoning.innerHTML += `<div class="step success"><i data-lucide="check-circle-2" class="icon-xs"></i> Content generated successfully.</div>`;
        reasoning.scrollTop = reasoning.scrollHeight;
        lucide.createIcons();
        
        activeTacticalPlanText = responseText;
        content.innerHTML = responseText.replace(/\n/g, '<br>');
      } catch (err) {
        console.error("Gemini Tactical Dispatch Error:", err);
        reasoning.innerHTML += `<div class="step danger"><i data-lucide="flame" class="icon-xs"></i> API Error: ${err.message}. Loading local fallback plan...</div>`;
        
        setTimeout(() => {
          loadMockTacticalPlan(type);
        }, 1000);
      }
    }, 600);
  } else {
    // Mock Reasoning Simulation
    setTimeout(() => {
      reasoning.innerHTML += `<div class="step info"><i data-lucide="info" class="icon-xs"></i> Ingesting local telemetry templates for ${SIM_STATE.activeScenario}...</div>`;
      reasoning.scrollTop = reasoning.scrollHeight;
    }, 500);
    setTimeout(() => {
      reasoning.innerHTML += `<div class="step success"><i data-lucide="check-circle-2" class="icon-xs"></i> Formulating emergency template response...</div>`;
      reasoning.scrollTop = reasoning.scrollHeight;
      loadMockTacticalPlan(type);
    }, 1200);
  }
}

function loadMockTacticalPlan(type) {
  const content = document.getElementById('tactical-modal-content');
  const weatherVal = SIM_STATE.weather || 'clear';
  const activeScen = SIM_STATE.activeScenario;
  
  let text = '';
  
  if (type === 'evacuation') {
    text = `🚨 **AI-Generated Evacuation Directive**
    - **Active Threat**: ${activeScen === 'rain' ? 'Severe Thunderstorm & Concourse Crowding' : (activeScen === 'medical' ? 'Cardiac Incident Triage Sec 112' : 'High Entry Gate Crowding Anomaly')}
    - **Evacuation Target**: Empty concourse corridors gradually starting from West sectors.
    - **Priority Exits**:
      - **Gate B & C**: Operating at optimal capacities. Direct Sectors 106-112 here.
      - **Gate A**: RED ALERT. Crowded. Reroute all exits away from Gate A.
    - **Visual Signage**: Flash green neon directional arrow graphics on all inner ring digital boards.`;
  } else if (type === 'announcement') {
    text = `📢 **AI-Generated Screen Public Announcements**
    
    **[Announcement 1 - Crowd Rerouting]**
    *   **EN**: "Gate A is busy. Please divert to Gate B or Gate C. Check your mobile app maps for visual path."
    *   **ES**: "La Puerta A está ocupada. Por favor, desvíese a la Puerta B o C. Revise los mapas de su aplicación."
    
    **[Announcement 2 - Weather Warning]**
    *   **EN**: "Rain shower active. Concourse zones are open. Keep corridors clear for emergency responders."
    *   **ES**: "Lluvia activa. Zonas de pasillos abiertos. Mantenga los pasillos despejados para emergencias."`;
  } else if (type === 'staff') {
    text = `👥 **AI-Generated Personnel Optimization Directive**
    
    - **Deployment Changes**:
      - Shift **4 Security Stewards** from Zone D (low queue) to Gate A ticket check fence.
      - Shift **2 Sanitation Members** to clean concession spill in Sector 104 concourse.
      - Dispatch **First Aid Unit B** to Sector 112, Row F to stabilize cardiac incident.
    - **Signage Coordinator**: Reassign 1 staff member to manual signage override control at Rail Station plaza.`;
  }
  
  activeTacticalPlanText = text;
  content.innerHTML = text.replace(/\n/g, '<br>');
  lucide.createIcons();
}

function closeTacticalModal() {
  sounds.click();
  document.getElementById('modal-tactical').classList.remove('visible');
}

function applyTacticalDirective() {
  sounds.success();
  closeTacticalModal();
  
  // Log applied action to operations feed
  addOpsReasoning('success', `Tactical Directive Applied: Executed AI plan for ${activeTacticalType.toUpperCase()}.`);
  
  if (activeTacticalType === 'evacuation') {
    document.getElementById('signage-status').textContent = '"EVACUATION ALERT. Move in orderly fashion towards Gate B & Gate C."';
  } else if (activeTacticalType === 'announcement') {
    document.getElementById('signage-status').textContent = '"ADVISORY: Gate A busy. Use Gate B. Restroom Zone A lines short."';
  }
}
