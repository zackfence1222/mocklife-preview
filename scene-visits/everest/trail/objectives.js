import { CylinderGeometry, Group, Mesh, MeshBasicMaterial } from 'three';

export function createTrailObjectives(route, scene, label, onCheckpoint) {
 const stops = [
  { point: route[15], name: '冰壁侧坡' },
  { point: route[40], name: '冰塔转角' },
  { point: route.at(-1), name: '高处观察点' }
 ];
 const marker = new Group();
 const pole = new Mesh(new CylinderGeometry(.035, .035, 1.7, 8),
  new MeshBasicMaterial({ color: 0xffe1a1 }));
 pole.position.y = .85;
 const flag = new Mesh(new CylinderGeometry(.17, 0, .32, 3),
  new MeshBasicMaterial({ color: 0xe66333 }));
 flag.position.y = 1.65;
 flag.rotation.z = Math.PI / 2;
 flag.position.x = .19;
 marker.add(pole, flag);
 scene.add(marker);

 let index = -1;
 function setTarget(value) {
  index = value;
  const target = stops[index];
  marker.visible = !!target;
  label.dataset.progress = String(index);
  if (target) {
   marker.position.fromArray(target.point);
   label.textContent = `前往${target.name} · ${index + 1} / ${stops.length}`;
  } else {
   label.textContent = '已到达高处观察点 · 3 / 3';
  }
 }

 setTarget(0);
 return {
  update(position, grounded) {
   const target = stops[index];
   if (!target || !grounded) return;
   const [x, y, z] = target.point;
   if (Math.hypot(position.x - x, position.z - z) < 1.25 && Math.abs(position.y - y) < 1.4) {
    setTarget(index + 1);
    onCheckpoint?.({
     checkpoints: index,
     total: stops.length,
     next: stops[index]?.name ?? null,
    });
   }
  },
  reset() { setTarget(0); },
  target() { return stops[index]?.point; },
  setVisible(visible) { marker.visible = visible && Boolean(stops[index]); },
 };
}
