export function configureThreeCamera(camera,basis,rig,aspect){
  const halfHeight=rig.height/2, halfWidth=halfHeight*aspect;
  camera.left=-halfWidth;
  camera.right=halfWidth;
  camera.top=halfHeight;
  camera.bottom=-halfHeight;
  camera.near=1;
  camera.far=4000;
  camera.position.fromArray(rig.eye);
  const [rx,ry,rz]=rig.right,[ux,uy,uz]=rig.up,[bx,by,bz]=rig.back;
  camera.quaternion.setFromRotationMatrix(basis.set(rx,ux,bx,0,ry,uy,by,0,rz,uz,bz,0,0,0,0,1));
  camera.updateProjectionMatrix();
}
