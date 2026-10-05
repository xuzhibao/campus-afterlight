import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_YAW, DEFAULT_PITCH, clampPitch, cameraOffset, screenToWorld,
  panFromDrag, normalizeYaw, degreesYaw } from '../src/camera-math.js';

const near = (actual, expected, epsilon = 1e-10) => assert.ok(Math.abs(actual - expected) < epsilon,
  `${actual} should be approximately ${expected}`);
const pointNear = (actual, expected) => { near(actual.x, expected.x); near(actual.z, expected.z); };

test('screen-relative movement follows yaw at the four cardinal camera positions', () => {
  const cases = [
    [0, { x: 1, z: 0 }, { x: 0, z: 1 }],
    [Math.PI / 2, { x: 0, z: -1 }, { x: 1, z: 0 }],
    [Math.PI, { x: -1, z: 0 }, { x: 0, z: -1 }],
    [Math.PI * 1.5, { x: 0, z: 1 }, { x: -1, z: 0 }],
  ];
  for (const [yaw, right, down] of cases) {
    pointNear(screenToWorld(1, 0, yaw), right);
    pointNear(screenToWorld(0, 1, yaw), down);
    pointNear(screenToWorld(-1, 0, yaw), { x: -right.x, z: -right.z });
    pointNear(screenToWorld(0, -1, yaw), { x: -down.x, z: -down.z });
  }
});

test('rotated WASD vectors preserve speed, including diagonal movement', () => {
  for (const yaw of [-7.6, 0, DEFAULT_YAW, 1.7, 14.2]) {
    for (const [x, z] of [[1, 0], [0, -1], [1, 1], [-0.4, 0.8]]) {
      const world = screenToWorld(x, z, yaw);
      near(Math.hypot(world.x, world.z), Math.hypot(x, z));
    }
  }
});

test('pitch clamps to a readable 35–72 degree range', () => {
  near(clampPitch(-9), 35 * Math.PI / 180);
  near(clampPitch(9), 72 * Math.PI / 180);
  near(clampPitch(DEFAULT_PITCH), DEFAULT_PITCH);
  near(clampPitch(NaN), DEFAULT_PITCH);
  near(clampPitch(Infinity), 72 * Math.PI / 180);
});

test('drag reverses camera motion and compensates vertical ground foreshortening', () => {
  pointNear(panFromDrag(10, 0, 0, Math.PI / 4, 0.2), { x: -2, z: 0 });
  pointNear(panFromDrag(0, 10, 0, Math.PI / 4, 0.2), { x: 0, z: -2 / Math.sin(Math.PI / 4) });
  pointNear(panFromDrag(10, 0, Math.PI / 2, Math.PI / 4, 0.2), { x: 0, z: 2 });
  pointNear(panFromDrag(0, 10, Math.PI / 2, Math.PI / 4, 0.2), { x: -2 / Math.sin(Math.PI / 4), z: 0 });
  for (const yaw of [0, DEFAULT_YAW, Math.PI, 10]) {
    const forward = panFromDrag(17, -8, yaw, 0.8, 0.12);
    const reverse = panFromDrag(-17, 8, yaw, 0.8, 0.12);
    pointNear(forward, { x: -reverse.x, z: -reverse.z });
  }
  const shallow = panFromDrag(0, 10, 0, 35 * Math.PI / 180, 1);
  const steep = panFromDrag(0, 10, 0, 72 * Math.PI / 180, 1);
  assert.ok(Math.abs(shallow.z) > Math.abs(steep.z));
});

test('camera orbit maintains radius and the default restores the original viewpoint', () => {
  for (const yaw of [-10, 0, DEFAULT_YAW, Math.PI / 2, 12]) {
    for (const pitch of [35 * Math.PI / 180, DEFAULT_PITCH, 72 * Math.PI / 180]) {
      const offset = cameraOffset(yaw, pitch, 175);
      near(Math.hypot(offset.x, offset.y, offset.z), 175);
      assert.ok(offset.y > 0);
    }
  }
  const offset = cameraOffset();
  const scale = 175 / Math.hypot(70, 110, 100);
  near(offset.x, 70 * scale); near(offset.y, 110 * scale); near(offset.z, 100 * scale);
  const defaultMovement = screenToWorld(1, 0);
  pointNear(defaultMovement, { x: 100 / Math.hypot(70, 100), z: -70 / Math.hypot(70, 100) });
});

test('unbounded orbit angles remain equivalent and display normalized degrees', () => {
  for (const turns of [-100, -2, 0, 4, 100]) {
    const yaw = DEFAULT_YAW + turns * Math.PI * 2;
    pointNear(screenToWorld(0.5, -0.7, yaw), screenToWorld(0.5, -0.7, DEFAULT_YAW));
    const actual = cameraOffset(yaw), expected = cameraOffset(DEFAULT_YAW);
    pointNear(actual, expected); near(actual.y, expected.y);
    near(normalizeYaw(yaw), DEFAULT_YAW);
  }
  near(degreesYaw(-Math.PI / 2), 270);
  near(degreesYaw(Math.PI * 4), 0);
  near(normalizeYaw(-Math.PI * 2), 0);
});
