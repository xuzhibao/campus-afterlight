// CSS object-fit: contain / object-position: center. The screen-only rails
// are inert, and a pick returns a continuous native map point, not a route.
export function containedMapPoint(rect, width, height, clientX, clientY) {
  if (rect.width <= 0 || rect.height <= 0 || width <= 0 || height <= 0) return null;
  const scale = Math.min(rect.width / width, rect.height / height);
  const x = (clientX - rect.left - (rect.width - width * scale) / 2) / scale;
  const y = (clientY - rect.top - (rect.height - height * scale) / 2) / scale;
  return x >= 0 && x < width && y >= 0 && y < height ? [x, y] : null;
}
