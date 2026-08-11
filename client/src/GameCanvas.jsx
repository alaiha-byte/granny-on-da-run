import { useEffect, useRef, useState } from "react";

export default function GameCanvas() {
  const canvasRef = useRef(null);
  const [bestScore, setBestScore] = useState(0);

  const sessionStr = localStorage.getItem('granny_user_session');
  const isGuest = !sessionStr;

  const isGuestRef = useRef(isGuest);
  // bestRef lets the DB fetch update 'best' even after the canvas loop has started
  const bestRef = useRef(Number(sessionStorage.getItem("granny_best")) || 0);

  // On mount, if logged in, fetch best score from DB and sync into bestRef
  useEffect(() => {
    const sessionStr = localStorage.getItem('granny_user_session');
    if (!sessionStr) return;
    try {
      const session = JSON.parse(sessionStr);
      const username = session?.user?.username;
      if (!username) return;
      fetch(`/api/scores/user/${encodeURIComponent(username)}`)
        .then(r => r.json())
        .then(data => {
          if (data && data.distance) {
            const existing = Number(sessionStorage.getItem("granny_best")) || 0;
            if (data.distance > existing) {
              sessionStorage.setItem("granny_best", data.distance);
              sessionStorage.setItem("granny_best_coins", data.coins || 0);
              bestRef.current = data.distance;
              setBestScore(data.distance);
            }
          }
        })
        .catch(() => {});
    } catch (e) {}
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    /* ========= VIRTUAL WORLD ========= */
    const V_W = 800;
    const V_H = 342;

    /* ========= GAME STATE ========= */
    let started = false;
    let gameOver = false;
    let distance = 0;
    // Read from bestRef so the DB-fetched value (from the first useEffect) is used
    let best = bestRef.current;
    setBestScore(best);
    let speed = 1;
    let bgX1 = 0;
    let bgX2 = V_W;
    let coinFrame = 0;

    let collectibles = [];
    let collected = 0;
    const GOAL = 20;

    let powerups = [];
    let shieldActive = false;
    let shieldEndTime = 0;

    let bazookas = [];
    let spawnTimer = 0;

    const GROUND_Y = V_H - 22;

    const granny = {
      width: 32, height: 32,
      x: 120, defaultX: 120, targetX: 120,
      y: V_H / 2 - 16,
      velY: 0, gravity: 0.35, tilt: 0
    };

    let scaleRatio = 1;
    let offsetX = 0;
    let offsetY = 0;
    let viewLeft = 0, viewRight = V_W, viewTop = 0, viewBottom = V_H, viewW = V_W, viewH = V_H;

    /* ========= SCREEN SETUP ========= */
    function setScreen() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";

      const scaleX = canvas.width / V_W;
      const scaleY = canvas.height / V_H;
      scaleRatio = Math.max(scaleX, scaleY);

      offsetX = (canvas.width - V_W * scaleRatio) / 2;
      offsetY = (canvas.height - V_H * scaleRatio) / 2;

      viewLeft   = -offsetX / scaleRatio;
      viewRight  = (canvas.width  - offsetX) / scaleRatio;
      viewTop    = -offsetY / scaleRatio;
      viewBottom = (canvas.height - offsetY) / scaleRatio;
      viewW = viewRight - viewLeft;
      viewH = viewBottom - viewTop;

      granny.defaultX = viewLeft + viewW * (viewW > viewH ? 0.14 : 0.08);
      granny.targetX  = granny.defaultX;
      granny.x = granny.defaultX;
      if (!started) {
        granny.y = (viewTop + viewBottom) / 2 - granny.height / 2;
      }
    }

    setScreen();
    window.addEventListener("resize", setScreen);

    /* ========= COORDINATE HELPERS ========= */
    function vx(x) { return offsetX + x * scaleRatio; }
    function vy(y) { return offsetY + y * scaleRatio; }
    function vs(s) { return s * scaleRatio; }

    function uiScale() {
      let s = Math.min(canvas.width, canvas.height) / 380;
      return Math.max(0.7, Math.min(s, 1.6));
    }
    function ui(px) { return px * uiScale(); }

    /* ========= IMAGES ========= */
    const grannyImg  = new Image(); grannyImg.src  = "/images/granny.png";
    const bgImg      = new Image(); bgImg.src      = "/images/bg_daytime.png";
    const bazookaImg = new Image(); bazookaImg.src = "/images/bazooka.png";
    const coinSpin   = new Image(); coinSpin.src   = "/images/coins.png";
    const bubbleImg  = new Image(); bubbleImg.src  = "/images/bubble.png";
    
    const homeImg    = new Image(); homeImg.src    = "/images/pixel-house.png";
    const trophyImg  = new Image(); trophyImg.src  = "/images/trophy.png"; // User provided image, expecting it to be added by user if missing.

    const homeBtn = { x: 0, y: 0, w: 40, h: 40 };
    const trophyBtn = { x: 0, y: 0, w: 40, h: 40 };


    /* ========= AUDIO ========= */
    const music = new Audio("/music.mp3");
    music.loop = true; music.volume = 0.5;

    function flap() { granny.velY = -5; }

    /* ========= SILENT SCORE SUBMIT =========
       Fires automatically on game over for logged-in users.
       No overlay, no name input — uses the username from the session. */
    async function autoSubmitScore(finalDistance, finalCoins) {
      if (isGuestRef.current) return;
      try {
        const session = JSON.parse(localStorage.getItem('granny_user_session'));
        const username = session?.user?.username;
        if (!username) return;
        await fetch("/api/scores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            playerName: username,
            distance: finalDistance,
            coins: finalCoins
          })
        });
      } catch (err) {
        console.error("Score submit failed:", err);
      }
    }

    /* ========= END GAME ========= */
    function endGame() {
      gameOver = true;
      music.pause();
      if (distance > best) {
        best = Math.floor(distance);
        bestRef.current = best;
        sessionStorage.setItem("granny_best", best);
        sessionStorage.setItem("granny_best_coins", collected);
        setBestScore(best);
      }
      autoSubmitScore(Math.floor(distance), collected);
    }

    /* ========= INPUT HANDLERS ========= */
    function handleKeydown(e) {
      if (document.activeElement.tagName === "INPUT") return;
      if (!started) { started = true; music.play(); return; }
      if (gameOver) { if (e.code === "Space" || e.code === "ArrowUp") restart(); return; }
      if (e.code === "Space" || e.code === "ArrowUp") flap();
    }
    document.addEventListener("keydown", handleKeydown);

    function handleTouchStart(e) {
      e.preventDefault();
      if (!started) { started = true; music.play(); return; }
      if (gameOver) { restart(); return; }
    }
    function handleTouchEnd(e) {
      e.preventDefault();
      
      const touch = e.changedTouches[0];
      const rect = canvas.getBoundingClientRect();
      const tx = touch.clientX - rect.left;
      const ty = touch.clientY - rect.top;

      if (tx >= homeBtn.x && tx <= homeBtn.x + homeBtn.w && ty >= homeBtn.y && ty <= homeBtn.y + homeBtn.h) {
        window.location.href = "/";
        return;
      }
      if (tx >= trophyBtn.x && tx <= trophyBtn.x + trophyBtn.w && ty >= trophyBtn.y && ty <= trophyBtn.y + trophyBtn.h) {
        window.location.href = "/#leaderboard";
        return;
      }

      if (!started || gameOver) return;
      flap();
    }
    canvas.addEventListener("touchstart", handleTouchStart, { passive: false });
    canvas.addEventListener("touchend", handleTouchEnd, { passive: false });

    function handleClick(e) {
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;

      if (cx >= homeBtn.x && cx <= homeBtn.x + homeBtn.w && cy >= homeBtn.y && cy <= homeBtn.y + homeBtn.h) {
        window.location.href = "/";
        return;
      }
      if (cx >= trophyBtn.x && cx <= trophyBtn.x + trophyBtn.w && cy >= trophyBtn.y && cy <= trophyBtn.y + trophyBtn.h) {
        window.location.href = "/#leaderboard";
        return;
      }

      if (gameOver) { restart(); return; }
      if (!started) { started = true; music.play(); return; }
      flap();
    }
    canvas.addEventListener("click", handleClick);

    /* ========= SPAWN FUNCTIONS ========= */
    function spawnBazooka() {
      const maxY = Math.min(viewBottom, GROUND_Y) - 30;
      bazookas.push({
        x: viewRight + 50,
        y: viewTop + Math.random() * (maxY - viewTop),
        width: 30, height: 30,
        remove: false
      });
    }

    function spawnCollectible() {
      const maxY = Math.min(viewBottom, GROUND_Y) - 20;
      collectibles.push({
        x: viewRight + 50,
        y: viewTop + Math.random() * (maxY - viewTop),
        width: 20, height: 20,
        remove: false
      });
    }

    function spawnPowerup() {
      const maxY = Math.min(viewBottom, GROUND_Y) - 24;
      powerups.push({
        x: viewRight + 50,
        y: viewTop + Math.random() * (maxY - viewTop),
        width: 24, height: 24,
        remove: false
      });
    }

    /* ========= COLLISION CHECK ========= */
    function hit(a, b) {
      const p = 10;
      return (
        a.x + p < b.x + b.width  &&
        a.x + a.width  - p > b.x &&
        a.y + p < b.y + b.height &&
        a.y + a.height - p > b.y
      );
    }

    /* ========= UPDATE ========= */
    function update() {
      if (!started || gameOver) return;

      coinFrame = (coinFrame + 0.08) % 6;
      distance += 0.1;
      speed = Math.min(speed + 0.0003, 4.5);

      spawnTimer++;
      const interval = Math.max(20, 80 - speed * 10);
      if (spawnTimer >= interval) { spawnTimer = 0; spawnBazooka(); }
      if (Math.random() < 0.008) spawnCollectible();
      if (Math.random() < 0.0015 && !shieldActive && powerups.length === 0) spawnPowerup();

      granny.velY += granny.gravity;
      granny.y += granny.velY;

      granny.y = Math.max(viewTop, Math.min(granny.y, viewBottom - granny.height));
      granny.x = Math.max(viewLeft, Math.min(granny.x, viewRight - granny.width));

      if (granny.y + granny.height >= GROUND_Y + 6) {
        granny.y = GROUND_Y - granny.height;
        endGame();
      }

      bgX1 -= speed;
      bgX2 -= speed;
      if (bgX1 <= -V_W) bgX1 = bgX2 + V_W;
      if (bgX2 <= -V_W) bgX2 = bgX1 + V_W;

      bazookas.forEach(b => {
        b.x -= speed * 3;
        if (hit(granny, b)) {
          if (shieldActive) {
            b.remove = true;
          } else {
            endGame();
          }
        }
      });
      bazookas = bazookas.filter(b => !b.remove && b.x > -50);

      collectibles.forEach(c => {
        c.x -= speed * 2;
        if (hit(granny, c)) { collected++; c.remove = true; }
      });
      collectibles = collectibles.filter(c => !c.remove && c.x > -50);

      powerups.forEach(p => {
        p.x -= speed * 2;
        if (hit(granny, p)) {
          p.remove = true;
          shieldActive = true;
          shieldEndTime = performance.now() + 30000;
        }
      });
      powerups = powerups.filter(p => !p.remove && p.x > -50);

      if (shieldActive && performance.now() > shieldEndTime) {
        shieldActive = false;
      }

      if (collected >= GOAL && !gameOver) {
        endGame();
      }

      granny.tilt = granny.velY * 0.06;
    }

    /* ========= DRAW ========= */
    function draw() {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();

      ctx.drawImage(bgImg, vx(bgX1), vy(0), vs(V_W), vs(V_H));
      ctx.drawImage(bgImg, vx(bgX2), vy(0), vs(V_W), vs(V_H));

      if (!started) {
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "white";
        ctx.textAlign = "center";
        ctx.font = `bold ${ui(20)}px monospace`;
        ctx.fillText("GRANNY RUN", canvas.width / 2, canvas.height / 2 - ui(30));
        ctx.font = `${ui(13)}px monospace`;
        ctx.fillText("TAP / CLICK TO FLAP", canvas.width / 2, canvas.height / 2 + ui(5));
        ctx.textAlign = "left";
        ctx.restore();
        return;
      }

      bazookas.forEach(b =>
        ctx.drawImage(bazookaImg, vx(b.x), vy(b.y), vs(b.width), vs(b.height))
      );

      collectibles.forEach(c => {
        const fw = coinSpin.width / 6;
        ctx.drawImage(coinSpin, Math.floor(coinFrame) * fw, 0, fw, coinSpin.height,
          vx(c.x), vy(c.y), vs(20), vs(20));
      });

      powerups.forEach(p =>
        ctx.drawImage(bubbleImg, vx(p.x), vy(p.y), vs(p.width), vs(p.height))
      );

      ctx.save();
      ctx.translate(vx(granny.x + granny.width / 2), vy(granny.y + granny.height / 2));
      ctx.rotate(granny.tilt);

      if (shieldActive) {
        ctx.beginPath();
        ctx.arc(0, 0, vs(22), 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(173,216,230,0.8)";
        ctx.lineWidth = vs(3);
        ctx.stroke();
      }

      ctx.drawImage(grannyImg, -vs(16), -vs(16), vs(32), vs(32));
      ctx.restore();

      /* ===== HUD ===== */
      ctx.fillStyle = "white"; ctx.strokeStyle = "black";
      ctx.lineWidth = ui(3); ctx.font = `bold ${ui(13)}px monospace`;
      [`DIST: ${Math.floor(distance)}m`, `SPEED: ${speed.toFixed(1)}x`,
       `BEST: ${best}`, `COINS: ${collected}/${GOAL}`
      ].forEach((t, i) => {
        const tx = ui(10), ty = ui(20) + i * ui(20);
        ctx.strokeText(t, tx, ty); ctx.fillText(t, tx, ty);
      });

      /* ===== BUTTONS ===== */
      homeBtn.w = ui(36);
      homeBtn.h = ui(36);
      homeBtn.x = canvas.width - ui(46);
      homeBtn.y = ui(10);
      
      trophyBtn.w = ui(36);
      trophyBtn.h = ui(36);
      trophyBtn.x = homeBtn.x - ui(46);
      trophyBtn.y = ui(10);

      // Draw Home Button
      if (homeImg.complete && homeImg.naturalWidth !== 0) {
        ctx.drawImage(homeImg, homeBtn.x, homeBtn.y, homeBtn.w, homeBtn.h);
      } else {
        ctx.fillStyle = "#444"; ctx.fillRect(homeBtn.x, homeBtn.y, homeBtn.w, homeBtn.h);
        ctx.fillStyle = "white"; ctx.font = `${ui(20)}px sans-serif`;
        ctx.fillText("🏠", homeBtn.x + ui(6), homeBtn.y + ui(26));
      }

      // Draw Trophy Button
      if (trophyImg.complete && trophyImg.naturalWidth !== 0) {
        ctx.drawImage(trophyImg, trophyBtn.x, trophyBtn.y, trophyBtn.w, trophyBtn.h);
      } else {
        ctx.fillStyle = "#444"; ctx.fillRect(trophyBtn.x, trophyBtn.y, trophyBtn.w, trophyBtn.h);
        ctx.fillStyle = "gold"; ctx.font = `${ui(20)}px sans-serif`;
        ctx.fillText("🏆", trophyBtn.x + ui(6), trophyBtn.y + ui(26));
      }

      /* ===== WIN screen ===== */
      if (collected >= GOAL) {
        ctx.fillStyle = "rgba(0,0,0,0.78)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.textAlign = "center"; ctx.fillStyle = "gold";
        ctx.font = `bold ${ui(24)}px monospace`;
        ctx.fillText("YOU WIN!", canvas.width / 2, canvas.height / 2 - ui(20));
        ctx.fillStyle = "white"; ctx.font = `${ui(14)}px monospace`;
        ctx.fillText(`DIST: ${Math.floor(distance)}m`, canvas.width / 2, canvas.height / 2 + ui(15));
        ctx.fillText("TAP TO PLAY AGAIN", canvas.width / 2, canvas.height / 2 + ui(38));
        ctx.textAlign = "left"; ctx.restore(); return;
      }

      /* ===== GAME OVER screen ===== */
      if (gameOver) {
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "black"; ctx.textAlign = "center";
        ctx.font = `bold ${ui(18)}px monospace`;
        ctx.fillText("GRANNY GOT HIT", canvas.width / 2, canvas.height / 2 - ui(40));
        ctx.font = `${ui(15)}px monospace`;
        ctx.fillText(`DIST: ${Math.floor(distance)}m`, canvas.width / 2, canvas.height / 2);
        ctx.fillText(`BEST: ${best}`, canvas.width / 2, canvas.height / 2 + ui(25));
        ctx.font = `${ui(13)}px monospace`;
        ctx.fillText("TAP TO RESTART", canvas.width / 2, canvas.height / 2 + ui(55));
        ctx.textAlign = "left";
      }
// Draw Home Button
      if (homeImg.complete && homeImg.naturalWidth !== 0) {
        ctx.drawImage(homeImg, homeBtn.x, homeBtn.y, homeBtn.w, homeBtn.h);
      } else {
        ctx.fillStyle = "#444"; ctx.fillRect(homeBtn.x, homeBtn.y, homeBtn.w, homeBtn.h);
        ctx.fillStyle = "white"; ctx.font = `${ui(20)}px sans-serif`;
        ctx.fillText("🏠", homeBtn.x + ui(6), homeBtn.y + ui(26));
      }

      // Draw Trophy Button
      if (trophyImg.complete && trophyImg.naturalWidth !== 0) {
        ctx.drawImage(trophyImg, trophyBtn.x, trophyBtn.y, trophyBtn.w, trophyBtn.h);
      } else {
        ctx.fillStyle = "#444"; ctx.fillRect(trophyBtn.x, trophyBtn.y, trophyBtn.w, trophyBtn.h);
        ctx.fillStyle = "gold"; ctx.font = `${ui(20)}px sans-serif`;
        ctx.fillText("🏆", trophyBtn.x + ui(6), trophyBtn.y + ui(26));
      }
      ctx.restore();
    }

    /* ========= RESTART ========= */
    function restart() {
      distance = 0; speed = 1; collected = 0;
      collectibles = []; bazookas = []; gameOver = false;
      started = false; spawnTimer = 0; coinFrame = 0;
      bgX1 = 0; bgX2 = V_W;
      granny.y = (viewTop + viewBottom) / 2 - 16; granny.x = granny.defaultX;
      granny.velY = 0; granny.targetX = granny.defaultX;
      powerups = [];
      shieldActive = false;
      shieldEndTime = 0;
      music.currentTime = 0; music.play();
    }

    /* ========= GAME LOOP ========= */
    let animationId;
    (function loop() {
      update();
      draw();
      animationId = requestAnimationFrame(loop);
    })();

    /* ========= CLEANUP ========= */
    return () => {
      window.removeEventListener("resize", setScreen);
      document.removeEventListener("keydown", handleKeydown);
      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchend", handleTouchEnd);
      canvas.removeEventListener("click", handleClick);
      cancelAnimationFrame(animationId);
      music.pause();
    };
  }, []);

  return <canvas ref={canvasRef} id="granny" />;
}