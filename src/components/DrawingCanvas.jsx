import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { DrawingEngine } from '../modules/drawingEngine';
import { StrokeManager } from '../modules/strokeManager';
import { InteractionEngine } from '../modules/interactionEngine';
import { TransformEngine } from '../modules/transformEngine';
import { simplifyPath, chaikinSmooth } from '../modules/pathProcessor';

const DrawingCanvas = forwardRef(({
  settings, gesture, landmark, primaryPinchDelta,
  controlGesture, controlLandmark, controlPinchDelta, controlAngleDelta
}, ref) => {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const managerRef = useRef(null);
  const interactionRef = useRef(null);
  const transformRef = useRef(null);

  // Current in-progress path
  const currentPathRef = useRef(null);
  const lastPointRef = useRef(null);

  // Canvas zoom level — modified by the ZOOM gesture
  const zoomRef = useRef(1.0);

  // Track control gesture for rendering
  const controlGestureRef = useRef('CTRL_IDLE');

  useImperativeHandle(ref, () => ({
    clear: () => managerRef.current?.clear(),
    undo: () => managerRef.current?.undo(),
    redo: () => managerRef.current?.redo(),
    save: () => engineRef.current?.saveAsImage(),
    resetZoom: () => { zoomRef.current = 1.0; },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    managerRef.current = new StrokeManager();
    interactionRef.current = new InteractionEngine(managerRef.current);
    transformRef.current = new TransformEngine(managerRef.current);
    engineRef.current = new DrawingEngine(canvas);

    let animationFrameId;
    const renderLoop = () => {
      if (engineRef.current && managerRef.current) {
        const selectedId = transformRef.current?.getSelectedStrokeId() 
          ?? interactionRef.current?.getSelectedStrokeId() 
          ?? null;
        engineRef.current.draw(
          managerRef.current.getAllStrokes(),
          currentPathRef.current,
          selectedId,
          controlGestureRef.current,
          zoomRef.current
        );
      }
      animationFrameId = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  const saveCurrentPath = () => {
    if (currentPathRef.current) {
      const raw = currentPathRef.current.points;
      if (raw.length === 0) { currentPathRef.current = null; lastPointRef.current = null; return; }

      // ── Dynamic stroke adjustment pipeline ────────────────────────────
      // 1. RDP simplification — strips out noise/tremor points that deviate
      //    less than 5px from the simplified path. Reduces a noisy cloud of
      //    hundreds of raw points to a lean skeleton that keeps every
      //    intentional curve and corner.
      const simplified = raw.length > 2 ? simplifyPath(raw, 5.0) : raw;

      // 2. Chaikin corner-cutting (2 passes) — takes that skeleton and rounds
      //    every corner into a smooth bezier-like curve. Two passes is enough
      //    to make handwriting look clean without losing the letter shapes.
      //    Short strokes (dots / tiny marks) skip this — nothing to smooth.
      const polished = simplified.length > 3 ? chaikinSmooth(simplified, 2) : simplified;
      // ──────────────────────────────────────────────────────────────────

      managerRef.current.addStroke(
        polished,
        currentPathRef.current.color,
        currentPathRef.current.lineWidth,
        currentPathRef.current.glowIntensity
      );
      currentPathRef.current = null;
      lastPointRef.current   = null;
    }
  };

  // === PRIMARY HAND: Drawing gestures ===
  useEffect(() => {
    if (!managerRef.current || !interactionRef.current) return;

    // ZOOM: handled without a landmark — adjust zoom from pinch delta
    if (gesture === 'ZOOM') {
      saveCurrentPath();
      if (primaryPinchDelta !== 0) {
        // Spreading fingers (positive delta) = zoom in; pinching = zoom out
        const sensitivity = 5;
        zoomRef.current = Math.max(0.25, Math.min(5.0,
          zoomRef.current * (1 + primaryPinchDelta * sensitivity)
        ));
      }
      return;
    }

    if (!landmark) return;

    // Raw screen-pixel position of the landmark
    const screenX = (1 - landmark.x) * canvasRef.current.width;
    const screenY = landmark.y * canvasRef.current.height;

    // Inverse-transform from screen space to canvas (stored-point) space.
    // The drawing engine applies: translate-to-center → scale → translate-back,
    // so we invert that here so stored points sit in the unzoomed coordinate frame.
    const W = canvasRef.current.width;
    const H = canvasRef.current.height;
    const zoom = zoomRef.current;
    const x = (screenX - W / 2) / zoom + W / 2;
    const y = (screenY - H / 2) / zoom + H / 2;

    switch (gesture) {
      case 'DRAW':
        if (!currentPathRef.current) {
          currentPathRef.current = {
            points: [{ x, y }],
            color: settings.color,
            lineWidth: settings.lineWidth,
            glowIntensity: settings.glowIntensity,
          };
          lastPointRef.current = { x, y };
        } else {
          // Minimum distance gate: skip frames where the finger barely moved.
          // 8px threshold eliminates hand-tremor noise without feeling laggy.
          const minMovePx = 8;
          const moveDx = x - lastPointRef.current.x;
          const moveDy = y - lastPointRef.current.y;
          if (moveDx * moveDx + moveDy * moveDy < minMovePx * minMovePx) break;

          // Heavy exponential smoothing: 65% old position, 35% new.
          const smoothFactor = 0.65;
          const smoothedX = lastPointRef.current.x * smoothFactor + x * (1 - smoothFactor);
          const smoothedY = lastPointRef.current.y * smoothFactor + y * (1 - smoothFactor);
          currentPathRef.current.points.push({ x: smoothedX, y: smoothedY });
          lastPointRef.current = { x: smoothedX, y: smoothedY };
        }
        break;

      case 'ERASE':
        saveCurrentPath();
        interactionRef.current.handleErase(x, y);
        break;

      case 'CLEAR':
        saveCurrentPath();
        managerRef.current.clear();
        break;

      default:
        saveCurrentPath();
        break;
    }
  }, [gesture, landmark, primaryPinchDelta, settings]);

  // === SECONDARY HAND: Control gestures (move/scale/rotate) ===
  useEffect(() => {
    if (!transformRef.current) return;
    controlGestureRef.current = controlGesture || 'CTRL_IDLE';

    if (!controlLandmark) {
      transformRef.current.releaseAll();
      return;
    }

    const x = (1 - controlLandmark.x) * canvasRef.current.width;
    const y = controlLandmark.y * canvasRef.current.height;

    switch (controlGesture) {
      case 'CTRL_MOVE':
        transformRef.current.handleMove(x, y);
        break;

      case 'CTRL_SCALE':
        // First, select nearest if not already selected
        transformRef.current.selectNearest(x, y);
        transformRef.current.handleScale(controlPinchDelta || 0);
        break;

      case 'CTRL_ROTATE':
        transformRef.current.selectNearest(x, y);
        transformRef.current.handleRotate(controlAngleDelta || 0);
        break;

      default:
        transformRef.current.releaseAll();
        break;
    }
  }, [controlGesture, controlLandmark, controlPinchDelta, controlAngleDelta]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 10,
        pointerEvents: 'none',
      }}
    />
  );
});

export default DrawingCanvas;
