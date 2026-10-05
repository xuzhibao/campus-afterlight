// Pure ground-plane camera math; angles are radians, drag deltas are pixels.
export const DEFAULT_YAW = Math.atan2(70, 100);
export const DEFAULT_PITCH = Math.atan2(110, Math.hypot(70, 100));

const TAU = Math.PI * 2;
const MIN_PITCH = 35 * Math.PI / 180;
const MAX_PITCH = 72 * Math.PI / 180;

export function clampPitch(pitch = DEFAULT_PITCH) {
  if (Number.isNaN(pitch)) return DEFAULT_PITCH;
  return Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch));
}

// Normalize for display only. Camera state can retain an unbounded yaw.
export function normalizeYaw(yaw = DEFAULT_YAW) {
  if (!Number.isFinite(yaw)) return DEFAULT_YAW;
  return ((yaw % TAU) + TAU) % TAU;
}

export function degreesYaw(yaw = DEFAULT_YAW) {
  return normalizeYaw(yaw) * 180 / Math.PI;
}

export function cameraOffset(yaw = DEFAULT_YAW, pitch = DEFAULT_PITCH, radius = 175) {
  const horizontal = Math.cos(pitch) * radius;
  return { x: Math.sin(yaw) * horizontal, y: Math.sin(pitch) * radius, z: Math.cos(yaw) * horizontal };
}

// x is screen-right; z is screen-down (forward toward the viewer on the ground).
export function screenToWorld(x, z, yaw = DEFAULT_YAW) {
  const cosine = Math.cos(yaw), sine = Math.sin(yaw);
  return { x: x * cosine + z * sine, z: -x * sine + z * cosine };
}

export function panFromDrag(dx, dy, yaw = DEFAULT_YAW, pitch = DEFAULT_PITCH, unitsPerPixel = 1) {
  // Orthographic vertical ground distances are foreshortened by sin(pitch).
  // The camera moves opposite the drag so the grabbed ground follows the mouse.
  const vertical = -dy * unitsPerPixel / Math.sin(clampPitch(pitch));
  return screenToWorld(-dx * unitsPerPixel, vertical, yaw);
}
