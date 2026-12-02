import { useEffect, useRef } from 'react'

interface LiquidGlassCanvasProps {
  /** Extra-restrained opacity for long-form legal reading pages */
  subdued?: boolean
}

const VERT_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`

// Liquid Glass Caustics shader — directly descended from Clause's native WelcomeGlass.metal.
// Renders slow-breathing refractive silk ribbons with genuine RGB prism dispersion at the
// sharpest specular crests, responsive hover glass-lens bending, and physical meniscus
// ripples on click. Harmonizes natively with both warm light paper (#efefed) and dark ink (#0e0e0e).
const FRAG_SRC = `
  precision highp float;

  varying vec2 v_uv;

  uniform vec2 u_res;
  uniform float u_time;
  uniform vec2 u_pointer;     // normalized 0..1 (y up)
  uniform vec2 u_vel;         // smoothed pointer velocity
  uniform float u_presence;   // 0..1 smooth hover presence
  uniform float u_dark;       // 0 = light paper, 1 = dark obsidian
  uniform float u_subdued;    // 0 = home, 1 = legal pages
  uniform vec4 u_clicks[6];   // xy = normalized pos (y up), z = age in seconds (<0 inactive), w = strength

  float hashDither(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  // Evaluates the multi-layered liquid glass silk caustic field at coordinate p.
  // Returns vec4(bodyDepth, sharpCrest, secondaryRim, interferenceRipple).
  vec4 evaluateSilk(vec2 uv, float t, float xShift) {
    float x = uv.x + xShift;
    float y = 1.0 - uv.y; // top-down to mirror WelcomeGlass.metal orientation

    float t1 = t * 0.24;
    float t2 = t * 0.17;
    float t3 = t * 0.13;

    // Primary lower-diagonal liquid glass ribbon (WelcomeGlass.metal lip1)
    float lip1 = 0.77 - 0.28 * x
      + 0.095 * sin(4.6 * x - 0.55 + t1)
      + 0.026 * cos(8.4 * x - t2 * 1.35);
    float w1 = 0.064 + 0.095 * (0.5 + 0.5 * cos(3.3 * x + 0.35 - t2));
    float d1 = (y - lip1) / w1;

    float body1 = smoothstep(-0.08, 0.22, d1) * (1.0 - smoothstep(0.22, 1.25, d1));
    float crest1 = exp(-abs(d1) * 26.0);
    float rim1 = exp(-abs(d1 - 0.92) * 16.0);
    float rip1 = (0.5 + 0.5 * cos(32.0 * d1 + 7.2 * x - t1 * 2.1)) * body1;

    // Secondary upper counter-flowing translucent veil (WelcomeGlass.metal lip2)
    float lip2 = 0.22 + 0.16 * x
      + 0.068 * cos(4.1 * x + 0.9 - t2 * 1.1)
      + 0.020 * sin(7.6 * x + t1 * 0.85);
    float w2 = 0.062 + 0.078 * (0.5 + 0.5 * sin(2.9 * x + 1.0 + t3 * 1.2));
    float d2 = (y - lip2) / w2;

    float body2 = smoothstep(-0.08, 0.24, d2) * (1.0 - smoothstep(0.26, 1.18, d2));
    float crest2 = exp(-abs(d2) * 24.0);
    float rim2 = exp(-abs(d2 - 0.88) * 14.0);

    // Subtle third lower filament framing the bottom edge
    float lip3 = 0.90 + 0.048 * sin(3.5 * x + t3 * 1.4 + 1.6) - 0.045 * x;
    float d3 = (y - lip3) / 0.072;
    float crest3 = exp(-abs(d3) * 18.0);

    float body = clamp(body1 * 0.78 + body2 * 0.55, 0.0, 1.25);
    float crest = crest1 * 0.88 + crest2 * 0.56 + crest3 * 0.34;
    float rim = rim1 * 0.52 + rim2 * 0.36;
    return vec4(body, crest, rim, rip1);
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_res.x / max(u_res.y, 1.0);
    float t = u_time;

    // --- 1. Interactive Hover Glass-Lens Refraction ---
    vec2 pDelta = (uv - u_pointer) * vec2(aspect, 1.0);
    float pDist = length(pDelta);
    vec2 pDir = pDelta / max(pDist, 0.0001);

    // Smooth convex glass lens warp around cursor + gentle velocity wake
    float lensFalloff = exp(-pDist * pDist * 7.8) * u_presence * (1.0 - u_subdued * 0.7);
    float lensRing = exp(-pow((pDist - 0.15) / 0.095, 2.0)) * u_presence * (1.0 - u_subdued * 0.7);
    vec2 hoverDisp = -pDir * (0.022 * lensFalloff) + u_vel * (0.28 * lensFalloff);
    hoverDisp.x /= aspect;

    // --- 2. Physical Meniscus Click Ripples (up to 6 overlapping waves) ---
    vec2 clickDisp = vec2(0.0);
    float clickCaustic = 0.0;
    float clickChroma = 0.0;

    for (int i = 0; i < 6; i++) {
      vec4 clk = u_clicks[i];
      float age = clk.z;
      if (age >= 0.0 && age < 3.6) {
        vec2 cDelta = (uv - clk.xy) * vec2(aspect, 1.0);
        float cDist = length(cDelta);
        vec2 cDir = cDelta / max(cDist, 0.0001);

        // Decelerating physical water/glass front
        float waveFront = 0.44 * pow(age, 0.80);
        float diff = cDist - waveFront;
        float env = exp(-diff * diff * 260.0);
        float decay = exp(-age * 1.25) * smoothstep(0.0, 0.06, age) * clk.w;

        // Meniscus wave packet: primary refraction + razor-fine glass edge glint
        float wave = sin(diff * 46.0) * env * decay;
        float crest = exp(-diff * diff * 980.0) * decay;

        vec2 localDisp = cDir * (wave * 0.028);
        localDisp.x /= aspect;
        clickDisp += localDisp;

        clickCaustic += crest * 0.68 + max(0.0, wave) * 0.16;
        clickChroma += crest;
      }
    }

    vec2 totalDisp = hoverDisp + clickDisp;
    vec2 warpedUv = uv + totalDisp;

    // --- 3. True Optical Chromatic Dispersion (tight pearl prism, never harsh RGB split) ---
    float dispStrength = 0.0018 + 0.0036 * (lensFalloff + lensRing * 0.6) + 0.0042 * clamp(clickChroma, 0.0, 1.0);
    vec2 chromaOffset = vec2(dispStrength / aspect, dispStrength * 0.42);

    vec4 silkR = evaluateSilk(warpedUv + chromaOffset, t, 0.0);
    vec4 silkG = evaluateSilk(warpedUv, t, 0.0);
    vec4 silkB = evaluateSilk(warpedUv - chromaOffset, t, 0.0);

    // Traveling slow studio caustic light (WelcomeGlass.metal livingLight)
    float driftPos = 0.5 + 0.42 * sin(t * 0.14 - 0.6);
    float travelLight = 0.58 * exp(-pow((uv.x - driftPos) / 0.36, 2.0))
                      + 0.32 * exp(-pow((uv.x - (1.0 - driftPos)) / 0.44, 2.0));
    float hoverLight = 0.85 * lensFalloff + 0.45 * lensRing;
    float lum = clamp(0.45 + 0.55 * travelLight + hoverLight * 0.85, 0.0, 1.85);

    // Expanded quiet center sanctuary so Clause icon, title, and button own undisputed priority
    vec2 centerDelta = (uv - vec2(0.5, 0.52)) * vec2(aspect * 0.82, 1.0);
    float centerDist = length(centerDelta);
    float sanctuary = mix(0.24, 1.0, smoothstep(0.18, 0.62, centerDist));
    float restraint = (1.0 - u_subdued * 0.62) * sanctuary;

    // Softly desaturated pearl dispersion (keeps pure silver-pearl elegance without raw green/red fringes)
    vec3 crestRGB = mix(vec3(silkG.y), vec3(silkR.y, silkG.y, silkB.y), 0.42);
    vec3 rimRGB = mix(vec3(silkG.z), vec3(silkR.z, silkG.z, silkB.z), 0.36);
    float body = silkG.x;
    float rip = silkG.w;

    // Delicate prism tint (whisper of ice-pearl <-> warm rose-pearl from WelcomeGlass.metal)
    float prismMix = smoothstep(0.15, 0.88, uv.x + 0.08 * sin(t * 0.15 + uv.y * 2.0));
    vec3 icePearl = vec3(0.76, 0.89, 1.00);
    vec3 warmPearl = vec3(0.99, 0.86, 0.90);
    vec3 prismTint = mix(icePearl, warmPearl, prismMix);

    // === LIGHT MODE: Morning sunlight refracting through crystal glass onto warm paper (#efefed) ===
    vec3 lightPaper = vec3(0.9373, 0.9373, 0.9294); // exact #efefed
    // Subtle cool-mineral trough shadow carved by glass curvature
    vec3 glassShadowTint = vec3(0.848, 0.860, 0.882);
    vec3 lightCol = mix(lightPaper, glassShadowTint, clamp(body * 0.40 * restraint, 0.0, 0.44));

    // Bright pure-sunlight specular ridges (brighter than #efefed so they genuinely gleam!)
    vec3 sunlitCrest = mix(vec3(1.0), mix(vec3(1.0), prismTint, 0.32), 0.55);
    lightCol += (sunlitCrest - lightCol) * clamp(crestRGB * (0.46 + 0.34 * lum) * restraint, 0.0, 0.84);
    lightCol += (vec3(1.0) - lightCol) * clamp(rimRGB * 0.32 * restraint, 0.0, 0.42);
    lightCol += (prismTint - lightPaper) * (rip * 0.15 * restraint);

    // Cursor optical lens glow + soft prismatic ring on light paper
    lightCol += (vec3(1.0) - lightCol) * (lensFalloff * 0.42);
    lightCol = mix(lightCol, mix(lightPaper, prismTint, 0.36), lensRing * 0.16 * (1.0 - u_subdued));

    // Click meniscus highlight: subtle refractive shadow edge + gleaming white-pearl wave crest
    vec3 clickLightTint = mix(vec3(1.0), prismTint, 0.40);
    lightCol += (clickLightTint - lightCol) * clamp(clickCaustic * 0.52, 0.0, 0.68);
    lightCol = mix(lightCol, glassShadowTint, clamp(clickChroma * 0.20, 0.0, 0.24));

    // === DARK MODE (near-invisible deep obsidian at rest; wakes softly only on hover & click) ===
    vec3 darkPaper = vec3(0.0275, 0.0275, 0.0353); // exact #070709
    vec3 darkBodyTint = vec3(0.052, 0.058, 0.074);
    vec3 darkCyan = vec3(0.62, 0.74, 0.88);
    vec3 darkRose = vec3(0.80, 0.70, 0.77);
    vec3 darkPearl = mix(darkCyan, darkRose, prismMix);

    // At rest: barely perceptible (~0.18); interactive lens & click wave smoothly reveal the silk
    float darkActivity = 0.18 + 0.92 * lensFalloff + 0.38 * lensRing + 0.85 * clamp(clickChroma, 0.0, 1.0);
    float darkRestraint = restraint * darkActivity;

    vec3 darkCol = mix(darkPaper, darkBodyTint, clamp(body * 0.48 * darkRestraint, 0.0, 0.28));
    darkCol += mix(vec3(0.72, 0.74, 0.80), darkPearl, 0.30) * crestRGB * (0.045 + 0.065 * lum) * darkRestraint;
    darkCol += darkPearl * rimRGB * 0.028 * darkRestraint;
    darkCol += darkCyan * rip * 0.014 * darkRestraint;

    // Subtle local hover glass light
    darkCol += mix(vec3(0.80), darkPearl, 0.25) * (lensFalloff * 0.032 + lensRing * 0.015);

    // Delicate click meniscus wave in dark mode
    darkCol += mix(vec3(0.84), darkPearl, 0.34) * clamp(clickCaustic * 0.075, 0.0, 0.14);

    // Smooth crossfade between light and dark themes
    vec3 color = mix(lightCol, darkCol, u_dark);

    // Subpixel dither prevents any 8-bit gradient banding
    float grain = (hashDither(gl_FragCoord.xy) - 0.5) / 255.0;
    color = clamp(color + grain, 0.0, 1.0);

    gl_FragColor = vec4(color, 1.0);
  }
`

interface ClickWave {
  x: number
  y: number
  startTime: number // seconds, -1 means inactive
  strength: number
}

export function LiquidGlassCanvas({ subdued = false }: LiquidGlassCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const subduedRef = useRef(subdued)
  subduedRef.current = subdued

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    })
    if (!gl) return

    const compile = (type: number, source: string) => {
      const s = gl.createShader(type)
      if (!s) return null
      gl.shaderSource(s, source)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s)
        return null
      }
      return s
    }

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC)
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC)
    if (!vs || !fs) return

    const program = gl.createProgram()
    if (!program) return
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return

    gl.useProgram(program)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    )

    const posLoc = gl.getAttribLocation(program, 'a_pos')
    gl.enableVertexAttribArray(posLoc)
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

    const uRes = gl.getUniformLocation(program, 'u_res')
    const uTime = gl.getUniformLocation(program, 'u_time')
    const uPointer = gl.getUniformLocation(program, 'u_pointer')
    const uVel = gl.getUniformLocation(program, 'u_vel')
    const uPresence = gl.getUniformLocation(program, 'u_presence')
    const uDark = gl.getUniformLocation(program, 'u_dark')
    const uSubdued = gl.getUniformLocation(program, 'u_subdued')
    const uClicks = gl.getUniformLocation(program, 'u_clicks[0]')

    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let darkTarget = darkQuery.matches ? 1 : 0
    let darkCurrent = darkTarget
    let reducedMotion = motionQuery.matches
    let subduedCurrent = subduedRef.current ? 1 : 0

    const pointer = {
      tx: 0.5,
      ty: 0.5,
      x: 0.5,
      y: 0.5,
      vx: 0,
      vy: 0,
      active: false,
      presence: 0,
    }

    const clicks: ClickWave[] = Array.from({ length: 6 }, () => ({
      x: 0.5,
      y: 0.5,
      startTime: -10,
      strength: 0,
    }))
    let clickCursor = 0
    const clickFloatData = new Float32Array(6 * 4)

    const startTime = performance.now()
    let currentElapsed = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      const w = Math.max(1, Math.floor(window.innerWidth * dpr))
      const h = Math.max(1, Math.floor(window.innerHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = e.clientX / Math.max(window.innerWidth, 1)
      pointer.ty = 1 - e.clientY / Math.max(window.innerHeight, 1)
      pointer.active = true
    }

    const onPointerLeave = () => {
      pointer.active = false
    }

    const onPointerDown = (e: PointerEvent) => {
      if (reducedMotion) return
      const nx = e.clientX / Math.max(window.innerWidth, 1)
      const ny = 1 - e.clientY / Math.max(window.innerHeight, 1)
      pointer.tx = nx
      pointer.ty = ny
      pointer.active = true

      clicks[clickCursor] = {
        x: nx,
        y: ny,
        startTime: currentElapsed,
        strength: subduedRef.current ? 0.45 : 1.0,
      }
      clickCursor = (clickCursor + 1) % clicks.length
    }

    const onDarkChange = (e: MediaQueryListEvent) => {
      darkTarget = e.matches ? 1 : 0
    }
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches
    }

    resize()
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    document.addEventListener('pointerleave', onPointerLeave, { passive: true })
    darkQuery.addEventListener('change', onDarkChange)
    motionQuery.addEventListener('change', onMotionChange)

    let raf = 0
    let hidden = document.hidden

    const render = (now: number) => {
      currentElapsed = reducedMotion ? 1.8 : (now - startTime) / 1000

      // Smooth spring-damped pointer & velocity
      const prevX = pointer.x
      const prevY = pointer.y
      pointer.x += (pointer.tx - pointer.x) * 0.085
      pointer.y += (pointer.ty - pointer.y) * 0.085
      const dvx = pointer.x - prevX
      const dvy = pointer.y - prevY
      pointer.vx = pointer.vx * 0.86 + dvx * 0.9
      pointer.vy = pointer.vy * 0.86 + dvy * 0.9
      pointer.presence += ((pointer.active ? 1 : 0) - pointer.presence) * 0.055

      darkCurrent += (darkTarget - darkCurrent) * 0.09
      subduedCurrent += ((subduedRef.current ? 1 : 0) - subduedCurrent) * 0.08

      for (let i = 0; i < clicks.length; i++) {
        const c = clicks[i]
        const age = c.startTime < 0 ? -1 : currentElapsed - c.startTime
        clickFloatData[i * 4 + 0] = c.x
        clickFloatData[i * 4 + 1] = c.y
        clickFloatData[i * 4 + 2] = age
        clickFloatData[i * 4 + 3] = c.strength
      }

      gl.uniform2f(uRes, canvas.width, canvas.height)
      gl.uniform1f(uTime, currentElapsed)
      gl.uniform2f(uPointer, pointer.x, pointer.y)
      gl.uniform2f(uVel, pointer.vx, pointer.vy)
      gl.uniform1f(uPresence, pointer.presence)
      gl.uniform1f(uDark, darkCurrent)
      gl.uniform1f(uSubdued, subduedCurrent)
      gl.uniform4fv(uClicks, clickFloatData)

      gl.drawArrays(gl.TRIANGLES, 0, 6)

      if (!reducedMotion && !hidden) {
        raf = requestAnimationFrame(render)
      }
    }

    const onVisibility = () => {
      hidden = document.hidden
      if (!hidden && !reducedMotion) {
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(render)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    raf = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      darkQuery.removeEventListener('change', onDarkChange)
      motionQuery.removeEventListener('change', onMotionChange)
      gl.deleteBuffer(buf)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [])

  return <canvas ref={canvasRef} className="ambient-field" aria-hidden="true" />
}
