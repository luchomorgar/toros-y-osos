(() => {
  const k = location.hash.slice(1) || 'valle';
  G.loadMap(k); document.querySelector('#menu').classList.add('hidden');
  G.S.mode = 'view'; G.cam.yaw = -0.32; G.cam.tx = G.W / 2; G.cam.tz = G.cam.homeZ; G.cam.zoom = 1; G.fitCamera(); G.cam.tz = G.cam.homeZ;
  const W = G.world; let b = 0; for (let z = 0; z < G.H; z++) for (let x = 0; x < G.W; x++) if (W.buildable(x, z)) b++;
  return { map: G.map.name, buildable: b, lenN: Math.round(W.paths.N.len), lenS: Math.round(W.paths.S.len) };
})()
