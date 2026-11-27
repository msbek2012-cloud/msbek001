// 1) O'q yaratish va uchirish
const bGeo=new THREE.BoxGeometry(.05,.05,.7),bMat=new THREE.MeshBasicMaterial({color:0xffd23f}),bullets=[],br=new THREE.Raycaster();
function shoot(o,from,dir,dmg,speed){
  const m=new THREE.Mesh(bGeo,bMat);
  m.position.copy(from);m.lookAt(from.clone().add(dir));scene.add(m);
  bullets.push({m,owner:o,team:o.team,dmg,vel:dir.clone().multiplyScalar(speed),life:2.5});
}

// 2) Sening o'qing nishon nuqtasiga qarab ketadi (pfire ichida)
const aimP=h?h.point:ray.ray.at(100,new THREE.Vector3());
shoot(p,from,aimP.sub(from).normalize(),w.d,p.w===0?140:110);

// 3) Bot o'qi (botAI ichida)
shoot(e,f.add(d.clone().multiplyScalar(.6)),d,t.bot?12:7,90);

// 4) Har kadrda o'qlarni siljitish (update ichida)
bulletsUpdate(dt,now);