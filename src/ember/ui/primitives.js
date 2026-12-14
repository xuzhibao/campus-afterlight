import icons from '../icons.json';

export const get = id => document.getElementById(id);
export function write(node, value) {
  if (node.textContent !== String(value)) node.textContent = String(value);
}
export function element(tag,text,style) {
  const node = document.createElement(tag);
  if (text !== undefined) write(node,text);
  if (style) node.className = style;
  return node;
}
export function key(text,action) {
  const button = element('button',text);
  button.type = 'button';
  button.onclick = action;
  return button;
}
export function stamp(id) {
  const image = element('img');
  image.src = icons[id];
  image.alt = '';
  return image;
}
export function printStamps(root) {
  for (const plate of root.querySelectorAll('[data-stamp]')) plate.src = icons[plate.dataset.stamp];
}
export function disable(button,reason,help='') {
  const blocked = Boolean(reason);
  if (button.disabled!==blocked) button.disabled = blocked;
  const title = reason || help;
  if (button.title !== title) button.title = title;
}
export function pressed(button,active) {
  if (button.getAttribute('aria-pressed')!==String(active)) button.setAttribute('aria-pressed',String(active));
}
export function visible(node,show) {
  if (node.hidden===Boolean(show)) node.hidden = !show;
}
export const quantity = n => String(Math.round(n*100)/100);
