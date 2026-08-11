import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function LandingPage({ onStartGame }) {
  const containerRef = useRef(null);

  useEffect(() => {
    // -------------------------------------------------------------
    // 1. Audio Synth (Web Audio API)
    // -------------------------------------------------------------
    let audioCtx = null;
    let isMuted = false;

    function initAudio() {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
    }

    const sounds = {
      playLaserBeep() {
        if (isMuted) return;
        initAudio();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.08);
        gainNode.gain.setValueAtTime(0.18, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.08);
      },
      playExplosion() {
        if (isMuted) return;
        initAudio();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        const bufferSize = audioCtx.sampleRate * 1.5;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noiseSource = audioCtx.createBufferSource();
        noiseSource.buffer = buffer;
        const osc = audioCtx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.linearRampToValueAtTime(10, now + 1.2);
        const oscGain = audioCtx.createGain();
        oscGain.gain.setValueAtTime(0.4, now);
        oscGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.exponentialRampToValueAtTime(30, now + 1.2);
        filter.Q.setValueAtTime(8, now);
        const mainGain = audioCtx.createGain();
        mainGain.gain.setValueAtTime(0.6, now);
        mainGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
        noiseSource.connect(filter);
        filter.connect(mainGain);
        osc.connect(oscGain);
        oscGain.connect(mainGain);
        mainGain.connect(audioCtx.destination);
        noiseSource.start(now);
        osc.start(now);
        noiseSource.stop(now + 1.5);
        osc.stop(now + 1.5);
      },
      playClick() {
        if (isMuted) return;
        initAudio();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(120, audioCtx.currentTime);
        osc.frequency.setValueAtTime(600, audioCtx.currentTime + 0.01);
        gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
      }
    };

    // -------------------------------------------------------------
    // 2. Three.js Scene Setup
    // -------------------------------------------------------------
    const container = document.getElementById('canvas-container');
    if (!container) return;
    
    // Clear previous renders if any (strict mode)
    while(container.firstChild) {
      container.removeChild(container.firstChild);
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 12;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    const textureLoader = new THREE.TextureLoader();
    const faceTex = textureLoader.load('/granny_face_no_eyes.png');
    faceTex.magFilter = THREE.NearestFilter;
    faceTex.minFilter = THREE.NearestFilter;
    const eyeLeftTex = textureLoader.load('/granny_eye_left.png');
    eyeLeftTex.magFilter = THREE.NearestFilter;
    eyeLeftTex.minFilter = THREE.NearestFilter;
    const eyeRightTex = textureLoader.load('/granny_eye_right.png');
    eyeRightTex.magFilter = THREE.NearestFilter;
    eyeRightTex.minFilter = THREE.NearestFilter;

    const headGroup = new THREE.Group();
    scene.add(headGroup);

    const planeSize = 7.0;
    const pixelToUnit = planeSize / 1024;

    const faceGeo = new THREE.PlaneGeometry(planeSize, planeSize);
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, side: THREE.DoubleSide });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    headGroup.add(faceMesh);

    const leftEyeBase = { x: -118 * pixelToUnit, y: -33 * pixelToUnit, z: -0.06 };
    const rightEyeBase = { x: 115 * pixelToUnit, y: -34 * pixelToUnit, z: -0.06 };

    const eyeGeo = new THREE.PlaneGeometry(100 * pixelToUnit, 100 * pixelToUnit);
    const leftEyeMat = new THREE.MeshBasicMaterial({ map: eyeLeftTex, transparent: true, side: THREE.DoubleSide });
    const leftEyeball = new THREE.Mesh(eyeGeo, leftEyeMat);
    leftEyeball.position.set(leftEyeBase.x, leftEyeBase.y, leftEyeBase.z);
    headGroup.add(leftEyeball);

    const rightEyeMat = new THREE.MeshBasicMaterial({ map: eyeRightTex, transparent: true, side: THREE.DoubleSide });
    const rightEyeball = new THREE.Mesh(eyeGeo, rightEyeMat);
    rightEyeball.position.set(rightEyeBase.x, rightEyeBase.y, rightEyeBase.z);
    headGroup.add(rightEyeball);

    const eyelidMat = new THREE.MeshBasicMaterial({ color: 0xa2654b, transparent: true });
    const eyelidGeo = new THREE.PlaneGeometry(90 * pixelToUnit, 70 * pixelToUnit);
    const leftEyelid = new THREE.Mesh(eyelidGeo, eyelidMat);
    leftEyelid.position.set(leftEyeBase.x, leftEyeBase.y + 0.48, leftEyeBase.z + 0.02);
    headGroup.add(leftEyelid);
    const rightEyelid = new THREE.Mesh(eyelidGeo, eyelidMat);
    rightEyelid.position.set(rightEyeBase.x, rightEyeBase.y + 0.48, rightEyeBase.z + 0.02);
    headGroup.add(rightEyelid);

    let mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    let headAnimationState = { recoilZ: 0, recoilRotX: 0, isSurprised: false };

    const laserDot = document.getElementById('laser-dot');
    const laserLine = document.getElementById('laser-line');

    const handleMouseMove = (e) => {
      const containerRect = container.getBoundingClientRect();
      const cCenterX = containerRect.left + containerRect.width / 2;
      const cCenterY = containerRect.top + containerRect.height / 2;
      // mouse.targetX = (e.clientX - cCenterX) / (window.innerWidth / 2);
      // mouse.targetY = -(e.clientY - cCenterY) / (window.innerHeight / 2);
      mouse.targetX = Math.max(-0.25, Math.min(0.25, (e.clientX - cCenterX) / (window.innerWidth / 2)));
      mouse.targetY = Math.max(-0.25, Math.min(0.25, -(e.clientY - cCenterY) / (window.innerHeight / 2)));
      
      
      if (laserDot) {
        laserDot.style.left = `${e.clientX}px`;
        laserDot.style.top = `${e.clientY}px`;
        laserDot.classList.add('active');
      }
      if (laserLine) {
        laserLine.setAttribute('x1', window.innerWidth.toString());
        laserLine.setAttribute('y1', window.innerHeight.toString());
        laserLine.setAttribute('x2', e.clientX.toString());
        laserLine.setAttribute('y2', e.clientY.toString());
        laserLine.style.opacity = '1';
      }
    };
    
    const handleMouseLeave = () => {
      mouse.targetX = 0;
      mouse.targetY = 0;
      if (laserDot) laserDot.classList.remove('active');
      if (laserLine) laserLine.style.opacity = '0';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);

    let isBlinking = false;
    let blinkProgress = 0;
    let nextBlinkTime = 3000;

    function updateBlinking(deltaTime) {
      nextBlinkTime -= deltaTime;
      if (nextBlinkTime <= 0 && !isBlinking && !headAnimationState.isSurprised) {
        isBlinking = true;
        blinkProgress = 0;
      }
      if (isBlinking) {
        blinkProgress += deltaTime * 0.012;
        let eyelidOffset = 0.48;
        if (blinkProgress < 0.5) {
          eyelidOffset = THREE.MathUtils.lerp(0.48, -0.05, blinkProgress * 2);
        } else if (blinkProgress < 1.0) {
          eyelidOffset = THREE.MathUtils.lerp(-0.05, 0.48, (blinkProgress - 0.5) * 2);
        } else {
          isBlinking = false;
          nextBlinkTime = 3000 + Math.random() * 3000;
        }
        leftEyelid.position.y = leftEyeBase.y + eyelidOffset;
        rightEyelid.position.y = rightEyeBase.y + eyelidOffset;
      }
    }

    let isTransitioning = false;
    function startCinematicTransition() {
      if (isTransitioning) return;
      isTransitioning = true;
      if (laserDot) laserDot.classList.add('firing');
      
      const rocket = document.createElement('div');
      rocket.innerHTML = '🚀';
      rocket.style.position = 'fixed';
      rocket.style.fontSize = '3.5rem';
      rocket.style.zIndex = '98';
      rocket.style.pointerEvents = 'none';
      const startX = window.innerWidth;
      const startY = window.innerHeight;
      const containerRect = container.getBoundingClientRect();
      const destX = containerRect.left + containerRect.width / 2 - 25;
      const destY = containerRect.top + containerRect.height / 2 - 25;
      rocket.style.left = `${startX}px`;
      rocket.style.top = `${startY}px`;
      document.body.appendChild(rocket);
      
      const startTime = performance.now();
      function animateRocket(now) {
        const progress = Math.min((now - startTime) / 300, 1);
        const x = startX + (destX - startX) * progress;
        const y = startY + (destY - startY) * progress;
        rocket.style.left = `${x}px`;
        rocket.style.top = `${y}px`;
        const angle = Math.atan2(destY - startY, destX - startX) * (180 / Math.PI);
        rocket.style.transform = `rotate(${angle + 45}deg) scale(${1.5 - progress * 0.5})`;
        if (progress < 1) requestAnimationFrame(animateRocket);
        else {
          rocket.remove();
          triggerExplosionAndTransition();
        }
      }
      requestAnimationFrame(animateRocket);
    }

    function triggerExplosionAndTransition() {
      sounds.playExplosion();
      document.body.classList.add('shake');
      setTimeout(() => document.body.classList.remove('shake'), 400);
      
      headAnimationState.isSurprised = true;
      headAnimationState.recoilZ = -2.5;
      headAnimationState.recoilRotX = 0.45;
      leftEyelid.position.y = leftEyeBase.y + 0.65;
      rightEyelid.position.y = rightEyeBase.y + 0.65;
      
      const pCount = 30;
      const colors = ['#FF3344', '#FFAA00', '#FFD700', '#ffffff', '#121214'];
      const cRect = container.getBoundingClientRect();
      const cX = cRect.left + cRect.width / 2;
      const cY = cRect.top + cRect.height / 2;
      for (let i = 0; i < pCount; i++) {
        const p = document.createElement('div');
        p.style.position = 'fixed';
        p.style.width = `${Math.random() * 15 + 8}px`;
        p.style.height = p.style.width;
        p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        p.style.borderRadius = '50%';
        p.style.zIndex = '150';
        p.style.left = `${cX}px`;
        p.style.top = `${cY}px`;
        p.style.pointerEvents = 'none';
        const angle = Math.random() * Math.PI * 2;
        const velocity = Math.random() * 300 + 150;
        const dx = Math.cos(angle) * velocity;
        const dy = Math.sin(angle) * velocity;
        document.body.appendChild(p);
        const st = performance.now();
        function animateP(now) {
          const elapsed = (now - st) / 1000;
          if (elapsed < 0.6) {
            p.style.transform = `translate(${dx * elapsed}px, ${dy * elapsed + (elapsed * elapsed * 200)}px) scale(${1 - elapsed / 0.6})`;
            p.style.opacity = (1 - elapsed / 0.6).toString();
            requestAnimationFrame(animateP);
          } else {
            p.remove();
          }
        }
        requestAnimationFrame(animateP);
      }
      
      setTimeout(() => { if (laserDot) laserDot.classList.remove('firing'); }, 200);
      setTimeout(() => {
        document.querySelectorAll('.landing-element').forEach(el => el.classList.add('landing-fade-out'));
      }, 250);
      setTimeout(() => {
        onStartGame();
      }, 850);
    }

    const fireBtn = document.getElementById('fire-btn');
    const soundBtn = document.getElementById('sound-btn');
    const soundOn = document.getElementById('sound-on');
    const soundOff = document.getElementById('sound-off');
    
    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        isMuted = !isMuted;
        if (isMuted) {
          if (soundOn) soundOn.classList.add('hidden');
          if (soundOff) soundOff.classList.remove('hidden');
        } else {
          if (soundOn) soundOn.classList.remove('hidden');
          if (soundOff) soundOff.classList.add('hidden');
          initAudio();
        }
      });
    }

    const handleFire = () => { if (!isTransitioning) startCinematicTransition(); };
    if (fireBtn) fireBtn.addEventListener('click', handleFire);

    const handleContainerClick = (e) => {
      if (headAnimationState.isSurprised) return;
      sounds.playClick();
      if (!isTransitioning) startCinematicTransition();
    };
    container.addEventListener('click', handleContainerClick);
    container.addEventListener('touchstart', (e) => {
      if (headAnimationState.isSurprised) return;
      // e.preventDefault(); // allow scrolling if needed, but maybe better to prevent? Let's just listen
      sounds.playClick();
      if (!isTransitioning) startCinematicTransition();
    }, { passive: true });

    // Hover sounds on nav links and login button
    const hoverTargets = document.querySelectorAll('.nav-link, #auth-btn');
    hoverTargets.forEach(el => el.addEventListener('mouseenter', () => sounds.playLaserBeep()));

    const handleKeydown = (e) => {
      if (!isTransitioning && e.code === 'Space') {
        e.preventDefault();
        startCinematicTransition();
      }
    };
    window.addEventListener('keydown', handleKeydown);

    let prevTime = performance.now();
    let animationId;
    function animate(time) {
      animationId = requestAnimationFrame(animate);
      const frameDelta = time - prevTime;
      prevTime = time;

      mouse.x = THREE.MathUtils.lerp(mouse.x, mouse.targetX, 0.08);
      mouse.y = THREE.MathUtils.lerp(mouse.y, mouse.targetY, 0.08);
      

      const tiltFactor = headAnimationState.isSurprised ? 0.05 : 1.0;
      headGroup.rotation.y = mouse.x * 0.18 * tiltFactor;
      headGroup.rotation.x = -mouse.y * 0.14 * tiltFactor;
      

      const eyeOffsetScaleX = 0.08 * tiltFactor;
      const eyeOffsetScaleY = 0.05 * tiltFactor;
      leftEyeball.position.x = leftEyeBase.x + mouse.x * eyeOffsetScaleX;
      leftEyeball.position.y = leftEyeBase.y + mouse.y * eyeOffsetScaleY;
      rightEyeball.position.x = rightEyeBase.x + mouse.x * eyeOffsetScaleX;
      rightEyeball.position.y = rightEyeBase.y + mouse.y * eyeOffsetScaleY;
      

      if (headAnimationState.isSurprised) {
        leftEyelid.position.y = leftEyeBase.y + 0.65;
        rightEyelid.position.y = rightEyeBase.y + 0.65;
        headGroup.position.z = THREE.MathUtils.lerp(headGroup.position.z, headAnimationState.recoilZ, 0.15);
        headGroup.rotation.x += headAnimationState.recoilRotX * 0.15;
      } else {
        updateBlinking(frameDelta);
        headGroup.position.z = THREE.MathUtils.lerp(headGroup.position.z, 0, 0.06);
        const floatOffset = Math.sin(time * 0.0015) * 0.12;
        const rollOffset = Math.cos(time * 0.0009) * 0.035;
        headGroup.position.y = THREE.MathUtils.lerp(headGroup.position.y, floatOffset, 0.08);
        headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, rollOffset, 0.08);
      }

      renderer.render(scene, camera);
    }
    animationId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('keydown', handleKeydown);
      hoverTargets.forEach(el => el.removeEventListener('mouseenter', () => sounds.playLaserBeep()));
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      if (fireBtn) fireBtn.removeEventListener('click', handleFire);
      container.removeEventListener('click', handleContainerClick);
      resizeObserver.disconnect();
      renderer.dispose();
      while(container.firstChild) container.removeChild(container.firstChild);
    };
  }, [onStartGame]);

  useEffect(() => {
    let currentUser = null;
    let isGuest = true;
    let highScore = 0;
    let activeLeaderboardTab = 'global';

    const authBtn = document.getElementById('auth-btn');
    const authModal = document.getElementById('auth-modal');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const guestPlayLink = document.getElementById('guest-play-link');

    const modalTabLogin = document.getElementById('modal-tab-login');
    const modalTabSignup = document.getElementById('modal-tab-signup');
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');

    const loginError = document.getElementById('login-error');
    const signupError = document.getElementById('signup-error');

    const tabGlobal = document.getElementById('tab-global');
    const tabPersonal = document.getElementById('tab-personal');

    const hudScore = document.getElementById('hud-score');
    const hudHighscore = document.getElementById('hud-highscore');
    const hudPlayerStatus = document.getElementById('hud-player-status');

    function escapeHTML(str) {
      return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
      }[tag] || tag));
    }

    async function fetchLeaderboard() {
      const tbody = document.getElementById('leaderboard-body');
      if (!tbody) return;
      
      if (activeLeaderboardTab === 'global') {
        try {
          tbody.innerHTML = `<tr><td colspan="4" class="loading-row">Loading standings...</td></tr>`;
          const res = await fetch("/api/scores/top");
          if (!res.ok) throw new Error("Failed to fetch standings");
          const scores = await res.json();
          
          tbody.innerHTML = "";
          if (scores.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="loading-row">No scores yet. Be the first to claim a rank!</td></tr>`;
            return;
          }
          
          scores.forEach((entry, idx) => {
            const rank = idx + 1;
            let rankBadgeClass = "rank-other";
            if (rank === 1) rankBadgeClass = "rank-1";
            else if (rank === 2) rankBadgeClass = "rank-2";
            else if (rank === 3) rankBadgeClass = "rank-3";
            
            const isSelf = currentUser && entry.playerName === currentUser.username;
            tbody.innerHTML += `
              <tr class="${isSelf ? 'my-row' : ''}">
                <td><span class="rank-badge ${rankBadgeClass}">${rank}</span></td>
                <td>${escapeHTML(entry.playerName)} ${isSelf ? '<strong>(You)</strong>' : ''}</td>
                <td>${entry.distance}m</td>
                <td> ${entry.coins || Math.floor(entry.distance / 10)}</td>
              </tr>
            `;
          });
        } catch (err) {
          tbody.innerHTML = `<tr><td colspan="4" class="loading-row">Failed to load global standings. Check server connection!</td></tr>`;
          console.error(err);
        }
      } else {
        tbody.innerHTML = "";
        if (isGuest) {
          // Guest: show single session best score row
          const sessionBest = Number(sessionStorage.getItem('granny_best')) || 0;
          const sessionCoins = Number(sessionStorage.getItem('granny_best_coins')) || 0;
          if (sessionBest === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="loading-row">No run yet this session. Start playing!</td></tr>`;
          } else {
            tbody.innerHTML = `
              <tr class="my-row">
                <td><span class="rank-badge rank-1">—</span></td>
                <td><strong>You</strong></td>
                <td>${sessionBest}m</td>
                <td> ${sessionCoins}</td>
              </tr>
            `;
          }
        } else {
          // Logged-in: fetch their best score from DB
          try {
            tbody.innerHTML = `<tr><td colspan="4" class="loading-row">Loading your score...</td></tr>`;
            const res = await fetch(`/api/scores/user/${encodeURIComponent(currentUser.username)}`);
            const userScore = await res.json();
            tbody.innerHTML = "";
            if (!userScore || userScore.distance == null) {
              tbody.innerHTML = `<tr><td colspan="4" class="loading-row">No runs recorded yet. Start playing!</td></tr>`;
            } else {
              tbody.innerHTML = `
                <tr class="my-row">
                  <td>—</td>
                  <td>${escapeHTML(userScore.playerName)} <strong>(You)</strong></td>
                  <td>${userScore.distance}m</td>
                  <td>${userScore.coins}</td>
                </tr>
              `;
            }
          } catch (err) {
            tbody.innerHTML = `<tr><td colspan="4" class="loading-row">Failed to load your score.</td></tr>`;
          }
        }
      }
    }

    async function submitScoreToServer(username, score) {
      try {
        const res = await fetch("/api/scores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            playerName: username,
            distance: score,
            coins: Math.floor(score / 10)
          })
        });
        if (res.ok) fetchLeaderboard();
      } catch (err) {
        console.error("Error submitting score to server:", err);
      }
    }

    function initSession() {
      const savedSession = localStorage.getItem('granny_user_session');
      if (savedSession) {
        try {
          const session = JSON.parse(savedSession);
          currentUser = session.user;
          isGuest = false;
          
          if (authBtn) authBtn.textContent = `LOGOUT (${currentUser.username.toUpperCase()})`;
          if (hudPlayerStatus) hudPlayerStatus.textContent = `Player: ${currentUser.username}`;
          
          fetchPlayerHighScore(currentUser.username);
        } catch (e) {
          localStorage.removeItem('granny_user_session');
          setGuestSession();
        }
      } else {
        setGuestSession();
      }
      fetchLeaderboard();
    }

    async function fetchPlayerHighScore(username) {
      try {
        const res = await fetch("/api/scores/top");
        if (res.ok) {
          const topScores = await res.json();
          const userRecord = topScores.find(s => s.playerName === username);
          if (userRecord) {
            highScore = userRecord.distance;
            if (hudHighscore) hudHighscore.textContent = `${highScore}m`;
            sessionStorage.setItem("granny_best", userRecord.distance);
            sessionStorage.setItem("granny_best_coins", userRecord.coins || 0);
          } else {
            highScore = 0;
            if (hudHighscore) hudHighscore.textContent = "0m";
            sessionStorage.setItem("granny_best", 0);
            sessionStorage.setItem("granny_best_coins", 0);
          }
        }
      } catch (err) {
        console.error("Error fetching player highscore:", err);
      }
    }

    function setGuestSession() {
      currentUser = null;
      isGuest = true;
      if (authBtn) authBtn.textContent = "LOGIN / SIGN UP";
      if (hudPlayerStatus) hudPlayerStatus.textContent = "Guest Session";
      
      // Use sessionStorage so the guest score resets if a new tab is opened
      highScore = parseInt(sessionStorage.getItem('granny_best') || '0', 10);
      if (hudHighscore) hudHighscore.textContent = `${highScore}m`;
    }

    const handleAuthBtnClick = () => {
      if (!isGuest) {
        if (window.confirm("Are you sure you want to log out? Your guest scores will not merge with this account.")) {
          localStorage.removeItem('granny_user_session');
          // Clear the session storage so the new guest session starts from 0
          sessionStorage.removeItem('granny_best');
          sessionStorage.removeItem('granny_best_coins');
          setGuestSession();
          fetchLeaderboard();
        }
      } else {
        if (authModal) authModal.classList.remove('hidden');
        if (loginError) loginError.classList.add('hidden');
        if (signupError) signupError.classList.add('hidden');
      }
    };
    if (authBtn) authBtn.addEventListener('click', handleAuthBtnClick);

    const handleModalClose = () => { if (authModal) authModal.classList.add('hidden'); };
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', handleModalClose);
    if (guestPlayLink) guestPlayLink.addEventListener('click', (e) => { e.preventDefault(); handleModalClose(); });

    const handleModalTabLogin = () => {
      if (modalTabLogin) modalTabLogin.classList.add('active');
      if (modalTabSignup) modalTabSignup.classList.remove('active');
      if (loginForm) loginForm.classList.remove('hidden');
      if (signupForm) signupForm.classList.add('hidden');
    };
    if (modalTabLogin) modalTabLogin.addEventListener('click', handleModalTabLogin);

    const handleModalTabSignup = () => {
      if (modalTabSignup) modalTabSignup.classList.add('active');
      if (modalTabLogin) modalTabLogin.classList.remove('active');
      if (signupForm) signupForm.classList.remove('hidden');
      if (loginForm) loginForm.classList.add('hidden');
    };
    if (modalTabSignup) modalTabSignup.addEventListener('click', handleModalTabSignup);

    const handleLoginFormSubmit = async (e) => {
      e.preventDefault();
      if (loginError) loginError.classList.add('hidden');
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      if (!username || username.length < 3) {
  if (loginError) { loginError.textContent = "Username must be at least 3 characters."; loginError.classList.remove('hidden'); }
  return;
}
if (password.length < 6) {
  if (loginError) { loginError.textContent = "Password must be at least 6 characters."; loginError.classList.remove('hidden'); }
  return;
}
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Login failed");
        
        localStorage.setItem('granny_user_session', JSON.stringify(data));
        currentUser = data.user;
        isGuest = false;
        
        if (authBtn) authBtn.textContent = `LOGOUT (${currentUser.username.toUpperCase()})`;
        if (hudPlayerStatus) hudPlayerStatus.textContent = `Player: ${currentUser.username}`;
        
        await fetchPlayerHighScore(currentUser.username);
        
        if (authModal) authModal.classList.add('hidden');
        if (loginForm) loginForm.reset();
        fetchLeaderboard();
      } catch (err) {
        if (loginError) {
          loginError.textContent = err.message;
          loginError.classList.remove('hidden');
        }
      }
    };
    
    
    if (loginForm) loginForm.addEventListener('submit', handleLoginFormSubmit);

    const handleSignupFormSubmit = async (e) => {
      e.preventDefault();
      if (signupError) signupError.classList.add('hidden');
      const username = document.getElementById('signup-username').value.trim();
      const email = document.getElementById('signup-email').value.trim();
      const password = document.getElementById('signup-password').value;
      if (!username || username.length < 3) {
  if (signupError) { signupError.textContent = "Username must be at least 3 characters."; signupError.classList.remove('hidden'); }
  return;
}
if (/\s/.test(username)) {
  if (signupError) { signupError.textContent = "Username cannot contain spaces."; signupError.classList.remove('hidden'); }
  return;
}
if (!email.includes('@') || !email.includes('.')) {
  if (signupError) { signupError.textContent = "Please enter a valid email address."; signupError.classList.remove('hidden'); }
  return;
}
if (password.length < 6) {
  if (signupError) { signupError.textContent = "Password must be at least 6 characters."; signupError.classList.remove('hidden'); }
  return;
}
if (!/[A-Z]/.test(password)) {
  if (signupError) { signupError.textContent = "Password must contain at least one uppercase letter."; signupError.classList.remove('hidden'); }
  return;
}
if (!/[0-9]/.test(password)) {
  if (signupError) { signupError.textContent = "Password must contain at least one number."; signupError.classList.remove('hidden'); }
  return;
}
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, email, password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Registration failed");
        
        localStorage.setItem('granny_user_session', JSON.stringify(data));
        currentUser = data.user;
        isGuest = false;
        
        if (authBtn) authBtn.textContent = `LOGOUT (${currentUser.username.toUpperCase()})`;
        if (hudPlayerStatus) hudPlayerStatus.textContent = `Player: ${currentUser.username}`;
        
        highScore = 0;
        if (hudHighscore) hudHighscore.textContent = "0m";
        sessionStorage.setItem("granny_best", 0);
        sessionStorage.setItem("granny_best_coins", 0);
        
        if (authModal) authModal.classList.add('hidden');
        if (signupForm) signupForm.reset();
        fetchLeaderboard();
      } catch (err) {
        if (signupError) {
          signupError.textContent = err.message;
          signupError.classList.remove('hidden');
        }
      }
    };
    if (signupForm) signupForm.addEventListener('submit', handleSignupFormSubmit);

    const handleTabGlobal = () => {
  if (tabGlobal) tabGlobal.classList.add('active');
  if (tabPersonal) tabPersonal.classList.remove('active');
  // swap wrapper classes
  document.getElementById('wrap-global')?.classList.replace('inactive', 'active-wrap');
  document.getElementById('wrap-personal')?.classList.replace('active-wrap', 'inactive');
  activeLeaderboardTab = 'global';
  fetchLeaderboard();
};
if (tabGlobal) tabGlobal.addEventListener('click', handleTabGlobal);

const handleTabPersonal = () => {
  if (tabPersonal) tabPersonal.classList.add('active');
  if (tabGlobal) tabGlobal.classList.remove('active');
  // swap wrapper classes
  document.getElementById('wrap-personal')?.classList.replace('inactive', 'active-wrap');
  document.getElementById('wrap-global')?.classList.replace('active-wrap', 'inactive');
  activeLeaderboardTab = 'personal';
  fetchLeaderboard();
};
if (tabPersonal) tabPersonal.addEventListener('click', handleTabPersonal);

    // New Modal Listeners
    const navLeaderboard = document.getElementById('nav-leaderboard');
    const leaderboardModal = document.getElementById('leaderboard-modal');
    const modalCloseLeaderboard = document.getElementById('modal-close-leaderboard');

    if (navLeaderboard) {
      navLeaderboard.addEventListener('click', (e) => {
        e.preventDefault();
        if (leaderboardModal) leaderboardModal.classList.remove('hidden');
      });
    }
    if (modalCloseLeaderboard) {
      modalCloseLeaderboard.addEventListener('click', () => {
        if (leaderboardModal) leaderboardModal.classList.add('hidden');
      });
    }

    const navLevels = document.getElementById('nav-levels');
    const levelsModal = document.getElementById('levels-modal');
    const modalCloseLevels = document.getElementById('modal-close-levels');

    if (navLevels) {
      navLevels.addEventListener('click', (e) => {
        e.preventDefault();
        if (levelsModal) levelsModal.classList.remove('hidden');
      });
    }
    if (modalCloseLevels) {
      modalCloseLevels.addEventListener('click', () => {
        if (levelsModal) levelsModal.classList.add('hidden');
      });
    }

    initSession();

    if (window.location.hash === '#leaderboard') {
      if (leaderboardModal) leaderboardModal.classList.remove('hidden');
      // Clean up the hash to prevent reopening on reload
      window.history.replaceState(null, null, window.location.pathname);
    }

    // Neighborhood scroll animation
// const sceneElements = document.querySelectorAll('.scene-element, .pole-strip');

// const onScroll = () => {
//   const neighborhoodSection = document.querySelector('.neighborhood-section');
//   if (!neighborhoodSection) return;
//   const rect = neighborhoodSection.getBoundingClientRect();
//   if (rect.top < window.innerHeight - 50) {
//     sceneElements.forEach(el => el.classList.add('visible'));
//   }
// };

// window.addEventListener('scroll', onScroll);
// onScroll(); // run once on load too


    const neighborhoodSection = document.querySelector('.neighborhood-section');
    const sceneElements = document.querySelectorAll('.scene-element, .pole-strip');
    const loreTexts = document.querySelectorAll('.lore-text');

    const onScroll = () => {
      const windowHeight = window.innerHeight;
      
      if (neighborhoodSection) {
        const rect = neighborhoodSection.getBoundingClientRect();
        const progress = Math.max(0, Math.min(1, 
          (windowHeight - rect.top) / windowHeight
        ));

        sceneElements.forEach((el, index) => {
          const delay = index * 0.08;
          const elProgress = Math.max(0, Math.min(1, (progress - delay) * 0.8));
          
          const offset = 400 * (1 - elProgress);
          el.style.transform = `translateY(${offset}px)`;
          el.style.opacity = elProgress.toString();
        });
      }

      // loreTexts.forEach((text, i) => {
      //   const rect = text.getBoundingClientRect();
      //   if (rect.top < windowHeight && rect.bottom > 0) {
      //     const scrollProgress = (windowHeight - rect.top) / (windowHeight + rect.height);
      //     // Move text up slightly faster than the scroll for parallax
      //     const offset = (scrollProgress - 0.5) * -150; 
      //     text.style.transform = `translateY(${offset}px)`;
      //     text.style.opacity = Math.max(0, Math.min(1, scrollProgress * 2)).toString();
      //   }
      // });
      
      
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();


const loreSection = document.querySelector('.lore-section');
const loreLines = document.querySelectorAll('.lore-text');

const loreObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        loreLines.forEach(line => line.classList.add('animate'));
        loreObserver.disconnect();
      }
    });
  },
  { threshold: 0.2 }
);

if (loreSection) loreObserver.observe(loreSection);
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (authBtn) authBtn.removeEventListener('click', handleAuthBtnClick);
      if (modalCloseBtn) modalCloseBtn.removeEventListener('click', handleModalClose);
      if (guestPlayLink) guestPlayLink.removeEventListener('click', handleModalClose);
      if (modalTabLogin) modalTabLogin.removeEventListener('click', handleModalTabLogin);
      if (modalTabSignup) modalTabSignup.removeEventListener('click', handleModalTabSignup);
      if (loginForm) loginForm.removeEventListener('submit', handleLoginFormSubmit);
      if (signupForm) signupForm.removeEventListener('submit', handleSignupFormSubmit);
      if (tabGlobal) tabGlobal.removeEventListener('click', handleTabGlobal);
      if (tabPersonal) tabPersonal.removeEventListener('click', handleTabPersonal);
      // if (tabPersonal) tabPersonal.removeEventListener('click', handleTabPersonal);
loreObserver.disconnect();   // ← add this on line 854

    };
  }, []);

  return (
    <div className="landing-page">
      <div className="audio-control landing-element" id="audio-toggle">
        <button id="sound-btn" className="sound-btn" aria-label="Toggle Sound">
          <svg id="sound-on" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
          </svg>
          <svg id="sound-off" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 hidden">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75 19.5 12m0 0 2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6 4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
          </svg>
        </button>
      </div>

      <svg className="laser-line-svg">
        <line id="laser-line" x1="0" y1="0" x2="0" y2="0" />
      </svg>
      <div id="laser-dot" className="laser-dot"></div>

      <header className="header landing-element">
        {/* <div className="logo">
          <span>GRANNY</span><span className="logo-accent">BAZOOKA</span>
        </div> */}
        <nav className="nav">
          <a href="#about" className="nav-link" id="nav-about">About</a>
          <a href="#" className="nav-link" id="nav-leaderboard">Leaderboard</a>
          <a href="#" className="nav-link" id="nav-levels">Levels</a>
        </nav>
        <div className="cta-container">
          <button className="cta-btn primary-btn" id="auth-btn">LOGIN / SIGN UP</button>
        </div>
      </header>

      <main className="hero-section">
        <video
    autoPlay
    loop
    muted
    playsInline
    className="hero-video-bg"
  >
    <source src="/videos/sky-loop.mp4" type="video/mp4" />
  </video>
        <div className="headline-container landing-element">
          {/* <h1 className="headline row-1">granny on da run</h1> */}
           <h1 className="headline row-3">GRANNY ON DA RUN</h1>
        </div>

        <div className="canvas-container" id="canvas-container" ref={containerRef}></div>

        <div className="surprise-msg" id="surprise-msg">GRANNY DODGED IT!</div>

        <div className="hero-bottom landing-element">
          <p className="description">
          </p>
          <div className="fire-controls">
            <div className="btn-outline">
            <div className="btn-shadow">
            <button className="fire-bazooka-btn" id="fire-btn">
              <span className="btn-glow"></span>
              <span className="btn-text">FIRE BAZOOKA</span>
              <span className="btn-subtext"></span>
            </button>
            </div>
          </div>
          </div>
        </div>
      </main>

{/* <div className="neighborhood-section">
  <video
    autoPlay
    loop
    muted
    playsInline
    className="neighborhood-video-bg"
  >
    <source src="/videos/sky-loop.mp4" type="video/mp4" />
  </video>
  <div className="neighborhood-scene">
    <img src="/images/pixel-pole.png" className="pole-strip" alt="" />
    <img src="/images/pixel-tree.png" className="scene-element tree tree-1" alt="" />
    <img src="/images/pixel-tree.png" className="scene-element tree tree-2" alt="" />
    <img src="/images/pixel-tree.png" className="scene-element tree tree-3" alt="" />
    <img src="/images/pixel-house.png" className="scene-element house house-1" alt="" />
    <img src="/images/pixel-house.png" className="scene-element house house-2" alt="" />
    <img src="/images/pixel-house2.png" className="scene-element house house-4" alt="" />
    <img src="/images/pixel-house.png" className="scene-element house house-3" alt="" />
  </div>
    
</div>
<div className="pixel-ground"></div> */}
<section className="lore-section" id="about">
  <div className="lore-text-container">
    <p className="lore-text">
      <span>Heard kaboom, kablaow, kaboom.</span>
    </p>
    <p className="lore-text">
      <span>They said rest in peace, my Granny.</span>
    </p>
    <p className="lore-text">
      <span>Granny did not get the memo.</span>
    </p>
    <p className="lore-text">
      <span>She's out here dodging bazooka,and collecting coins.</span>
    </p>
    <p className="lore-text">
      <span>Still looking for whoever fired that bazooka. </span>
    </p>
    <p className="lore-text">
      <span>Still looking for whoever interrupted her peace.</span>
    </p>
    <p className="lore-text">
      <span>Rest in peace? Nah. She's got unfinished business.</span>
    </p>
  </div>
</section>

      <div className="modal-overlay hidden" id="leaderboard-modal">
        <div className="modal-card" style={{ maxWidth: '800px' }}>
          <button className="modal-close" id="modal-close-leaderboard">&times;</button>
          <div className="section-header" style={{ margin: '0 auto 30px auto' }}>
            <h2 className="section-title" style={{ fontSize: '2rem' }}>LEADERSHIP BOARD</h2>
            <p className="section-desc">Dodge heavy artillery, survive bazooka blasts, and claim your spot on the<br/>leadership board!</p>
          </div>
          <div className="leaderboard-container-wrapper" style={{ boxShadow: 'none', border: 'none', background: 'transparent', padding: '0' }}>
            <div className="leaderboard-tabs">
  <div className="tab-btn-wrap active-wrap" id="wrap-global">
    <div className="tab-shadow">
      <button className="tab-btn active" id="tab-global">Global Leadership Board</button>
    </div>
  </div>
  <div className="tab-btn-wrap inactive" id="wrap-personal">
    <div className="tab-shadow">
      <button className="tab-btn" id="tab-personal">My High Scores</button>
    </div>
  </div>
</div>
            <div className="leaderboard-table-container">
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th style={{width: '15%'}}>Rank</th>
                    <th style={{width: '45%'}}>Player</th>
                    <th style={{width: '20%'}}>Score (m)</th>
                    <th style={{width: '20%'}}>Coins</th>
                  </tr>
                </thead>
                <tbody id="leaderboard-body">
                  <tr>
                    <td colSpan="4" className="loading-row">Loading standings...</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      
      <div className="modal-overlay hidden" id="levels-modal">
        <div className="modal-card" style={{ maxWidth: '600px', textAlign: 'center' }}>
          <button className="modal-close" id="modal-close-levels">&times;</button>
          <h2 className="section-title" style={{ fontSize: '2rem', marginBottom: '20px' }}>LEVELS</h2>
          <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button style={{ padding: '20px 30px', fontSize: '1.5rem', background: '#FF3344', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontFamily: 'KatalesBroken', letterSpacing: '2px' }}>Level 1</button>
            <button style={{ padding: '20px 30px', fontSize: '1.5rem', background: '#ccc', color: '#666', border: 'none', borderRadius: '8px', cursor: 'not-allowed', fontFamily: 'KatalesBroken', letterSpacing: '2px' }}>Level 2</button>
            <button style={{ padding: '20px 30px', fontSize: '1.5rem', background: '#ccc', color: '#666', border: 'none', borderRadius: '8px', cursor: 'not-allowed', fontFamily: 'KatalesBroken', letterSpacing: '2px' }}>Level 3</button>
          </div>
        </div>
      </div>

      {/* <section className="section about-section landing-element" id="about">
        <div className="grid-layout">
          <div className="about-text">
            <span className="section-tag">THE GAMEPLAY</span>
            <h2 className="section-title">THE ULTIMATE ROCKET-JUMPING GRANDMOTHER</h2>
            <p className="paragraph">
              Granny isn't your average sweet senior. Armed with extreme agility, round spectacles, a beautiful flower crown, and an unbreakable spirit, she's taking on the neighborhood artillery head-on.
            </p>
            <p className="paragraph">
              Tilt, dodge, and jump using realistic physics to bounce off explosive shockwaves. Build up your speed multiplier and dodge direct hits to achieve the ultimate high score!
            </p>
            <div className="features-list">
              <div className="feature-item">
                <span className="feature-number">01</span>
                <div>
                  <h4>Pixar-Grade Physics</h4>
                  <p>Watch Granny's flower crown and hair sway dynamically with every rocket explosion.</p>
                </div>
              </div>
              <div className="feature-item">
                <span className="feature-number">02</span>
                <div>
                  <h4>Custom Audio Synths</h4>
                  <p>Dynamic sound design responds directly to the proximity of passing bazooka rockets.</p>
                </div>
              </div>
              <div className="feature-item">
                <span className="feature-number">03</span>
                <div>
                  <h4>Global Leaderboards</h4>
                  <p>Compete online to prove your granny is the most bulletproof in the neighborhood.</p>
                </div>
              </div>
            </div>
          </div>
          <div className="about-graphic">
            <div className="glass-panel">
              <h3>SITUATIONAL RADAR</h3>
              <div className="radar-circle">
                <div className="radar-sweep"></div>
                <div className="radar-blip granny-blip">👵</div>
                <div className="radar-blip rocket-blip">🚀</div>
              </div>
              <p className="radar-warning">WARNING: HIGH VELOCITY PROJECTILE DETECTED</p>
            </div>
          </div>
        </div>
      </section> */}

      <footer className="footer landing-element">
        <div className="footer-top">
          <div className="logo">
            <span>GRANNY</span>
            <span style={{ color: 'white' }}>X</span>
            <span className="logo-accent">BAZOOKA</span>
          </div>
          <div className="social-links">
            <a href="#" className="social-link">Discord</a>
            <a href="#" className="social-link">Steam</a>
            <a href="#" className="social-link">Twitter</a>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; 2026 Granny on da run. The developers are not responsible for any brain cells lost while playing this game.</p>
        </div>
      </footer>

      {/* <div className="game-hud landing-element" id="game-hud">
        <div className="hud-item">
          <span className="hud-label">DODGES</span>
          <span className="hud-value" id="hud-score">0</span>
        </div>
        <div className="hud-item">
          <span className="hud-label">BEST RUN</span>
          <span className="hud-value" id="hud-highscore">0m</span>
        </div>
        <div className="hud-status" id="hud-player-status">
          Guest Session
        </div>
      </div> */}

      <div className="modal-overlay hidden" id="auth-modal">
        <div className="modal-card">
          <button className="modal-close" id="modal-close-btn">&times;</button>
          <div className="modal-tabs">
            <button className="modal-tab-btn active" id="modal-tab-login">Login</button>
            <button className="modal-tab-btn" id="modal-tab-signup">Sign Up</button>
          </div>
          <form id="login-form" className="auth-form">
            <div className="form-group">
              <label htmlFor="login-username">Username</label>
              <input type="text" id="login-username" required placeholder="Enter username" />
            </div>
            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <input type="password" id="login-password" required placeholder="Enter password" />
            </div>
            <div id="login-error" className="error-msg hidden"></div>
            <button type="submit" className="auth-submit-btn">Login</button>
          </form>
          <form id="signup-form" className="auth-form hidden">
            <div className="form-group">
              <label htmlFor="signup-username">Username</label>
              <input type="text" id="signup-username" required placeholder="Choose username" />
            </div>
            <div className="form-group">
              <label htmlFor="signup-email">Email Address</label>
              <input type="email" id="signup-email" required placeholder="Enter email" />
            </div>
            <div className="form-group">
              <label htmlFor="signup-password">Password</label>
              <input type="password" id="signup-password" required placeholder="Choose password" />
            </div>
            <div id="signup-error" className="error-msg hidden"></div>
            <button type="submit" className="auth-submit-btn">Create Account</button>
          </form>
          <div className="modal-footer">
            <a href="#" id="guest-play-link">Play as Guest</a>
          </div>
        </div>
      </div>
    </div>
  );
}