function perspectiveA(fovy, aspect, near, far) { // standard GL, col-major
  var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
}
function perspectiveB(fovy, aspect, near, far) { // swapped slots
  var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,2*far*near*nf, 0,0,-1,0]);
}
function lookAt(eye, target, up) {
  var zx = eye.x - target.x, zy = eye.y - target.y, zz = eye.z - target.z;
  var zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
  var xx = up.y*zz - up.z*zy, xy = up.z*zx - up.x*zz, xz = up.x*zy - up.y*zx;
  var xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
  var yx = zy*xz - zz*xy, yy = zz*xx - zx*xz, yz = zx*xy - zy*xx;
  return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
    -(xx*eye.x + xy*eye.y + xz*eye.z), -(yx*eye.x + yy*eye.y + yz*eye.z), -(zx*eye.x + zy*eye.y + zz*eye.z), 1]);
}
function mul(a, b) {
  var o = new Float32Array(16);
  for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
    o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
  return o;
}
function project(m, p, W, H) {
  var cx = m[0]*p.x + m[4]*p.y + m[8]*p.z + m[12];
  var cy = m[1]*p.x + m[5]*p.y + m[9]*p.z + m[13];
  var cw = m[3]*p.x + m[7]*p.y + m[11]*p.z + m[15];
  if (!(cw > 0.0001)) return null;
  return { x: (cx/cw*0.5+0.5)*728, y: (0.5-cy/cw*0.5)*800, w: cw };
}
var eye = { x: 0, y: 4.2, z: 9 };
var view = lookAt(eye, { x: 0, y: 1.2, z: -10 }, { x: 0, y: 1, z: 0 });
for (const [name, P] of [['A standard', perspectiveA(70*Math.PI/180, 728/800, 0.1, 200)], ['B swapped', perspectiveB(70*Math.PI/180, 728/800, 0.1, 200)]]) {
  var m = mul(P, view);
  console.log('---', name);
  for (const pt of [{x:0,y:1.72,z:-6},{x:0,y:0,z:-6},{x:0,y:1.72,z:-14},{x:6.2,y:1.72,z:-14},{x:0,y:0,z:-24}]) {
    console.log(JSON.stringify(pt), '->', JSON.stringify(project(m, pt, 728, 800)));
  }
}