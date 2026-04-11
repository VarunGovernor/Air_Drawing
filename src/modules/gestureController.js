export const GESTURES = {
  IDLE:         'IDLE',
  DRAW:         'DRAW',
  ERASE:        'ERASE',
  CLEAR:        'CLEAR',
  ZOOM:         'ZOOM',
  FINGER_HEART: 'FINGER_HEART',
  THUMBS_UP:    'THUMBS_UP',
  L_SHAPE:      'L_SHAPE',
};

export class GestureController {
  constructor() {
    this.currentGesture  = GESTURES.IDLE;
    this.lastGesture     = GESTURES.IDLE;
    this.gestureStartTime = Date.now();

    this.pinchDelta    = 0;
    this._lastZoomDist = null;
  }

  detectGesture(landmarks) {
    if (!landmarks) {
      this.pinchDelta    = 0;
      this._lastZoomDist = null;
      return GESTURES.IDLE;
    }

    this.pinchDelta = 0;

    // ── Helpers ──────────────────────────────────────────────────────────────

    // For fingers 1–4: tip above the PIP joint = finger extended.
    const isFingerUp = (fi) => {
      const tip = landmarks[fi * 4 + 4];
      const pip = landmarks[fi * 4 + 2];
      return tip.y < pip.y;
    };

    // Thumb folds sideways so we measure tip↔MCP distance instead of y-axis.
    const isThumbExtended = () => {
      const tip = landmarks[4];
      const mcp = landmarks[2];
      return Math.sqrt((tip.x - mcp.x) ** 2 + (tip.y - mcp.y) ** 2) > 0.06;
    };

    const thumbExt = isThumbExtended();
    const indexUp  = isFingerUp(1);
    const middleUp = isFingerUp(2);
    const ringUp   = isFingerUp(3);
    const pinkyUp  = isFingerUp(4);

    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const wrist    = landmarks[0];

    const twoFingerDist = Math.sqrt(
      (thumbTip.x - indexTip.x) ** 2 + (thumbTip.y - indexTip.y) ** 2
    );

    // ── 1. FIST → CLEAR ──────────────────────────────────────────────────────
    if (!thumbExt && !indexUp && !middleUp && !ringUp && !pinkyUp) {
      this._lastZoomDist = null;
      return GESTURES.CLEAR;
    }

    // ── 2. FIVE-FINGER PINCH → ERASE ─────────────────────────────────────────
    const tips5   = [landmarks[4], landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
    const cx5     = tips5.reduce((s, t) => s + t.x, 0) / 5;
    const cy5     = tips5.reduce((s, t) => s + t.y, 0) / 5;
    const spread5 = tips5.reduce(
      (s, t) => s + Math.sqrt((t.x - cx5) ** 2 + (t.y - cy5) ** 2), 0
    ) / 5;
    if (spread5 < 0.07) {
      this._lastZoomDist = null;
      return GESTURES.ERASE;
    }

    // ── 3. INDEX FINGER ONLY → DRAW ──────────────────────────────────────────
    // Classic pointing gesture: only index up, thumb NOT extended, others curled.
    // Thumb must be relaxed so this doesn't conflict with L-shape or zoom.
    if (indexUp && !thumbExt && !middleUp && !ringUp && !pinkyUp) {
      this._lastZoomDist = null;
      return GESTURES.DRAW;
    }

    // ── 4. THUMBS UP ─────────────────────────────────────────────────────────
    // Only thumb extended, all fingers curled, tip above wrist.
    if (thumbExt && !indexUp && !middleUp && !ringUp && !pinkyUp) {
      if ((wrist.y - thumbTip.y) > 0.05) {
        this._lastZoomDist = null;
        return GESTURES.THUMBS_UP;
      }
    }

    // ── 5. Thumb + Index combos (middle / ring / pinky all curled) ───────────
    if (!middleUp && !ringUp && !pinkyUp) {

      // FINGER HEART: tips nearly touching / lightly crossing
      if (twoFingerDist >= 0.03 && twoFingerDist <= 0.12) {
        this._lastZoomDist = null;
        return GESTURES.FINGER_HEART;
      }

      // L-SHAPE: index pointing up AND thumb extended sideways, tips wide apart.
      // Requires BOTH to be active so a plain pointing index doesn't trigger this
      // (plain pointing is caught above with !thumbExt guard).
      if (indexUp && thumbExt && twoFingerDist >= 0.12) {
        this._lastZoomDist = null;
        return GESTURES.L_SHAPE;
      }

      // ZOOM: thumb extended, any spread — spreading = zoom in, pinching = zoom out.
      if (thumbExt) {
        if (this._lastZoomDist !== null) {
          this.pinchDelta = twoFingerDist - this._lastZoomDist;
        }
        this._lastZoomDist = twoFingerDist;
        return GESTURES.ZOOM;
      }
    }

    this._lastZoomDist = null;
    return GESTURES.IDLE;
  }

  update(landmarks) {
    const detected = this.detectGesture(landmarks);
    if (detected !== this.currentGesture) {
      this.lastGesture      = this.currentGesture;
      this.currentGesture   = detected;
      this.gestureStartTime = Date.now();
    }
    return this.currentGesture;
  }
}
