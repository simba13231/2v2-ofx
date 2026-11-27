function perspective(fovy, aspect, near, far) {
  var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
}
function lookAt(eye, target, up) {
  var zx = eye.x-target.x, zy = eye.y-target.y, zz = eye.z-target.z;
  var zl = Math.hypot(zx,zy,zz)||1; zx/=zl; zy/=zl; zz/=zl;
  var xx = up.y*zz-up.z*zy, xy = up.z*zx-up.x*zz, xz = up.x*zy-up.y*zx;
  var xl = Math.hypot(xx,xy,xz)||1; xx/=xl; xy/=xl; xz/=xl;
  var yx = zy*xz-zz*xy, yy = zz*xx-zx*xz, yz = zx*xy-zy*xx;
  return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
    -(xx*eye.x+xy*eye.y+xz*eye.z), -(yx*eye.x+yy*eye.y+yz*eye.z), -(zx*eye.x+zy*eye.y+zz*eye.z), 1]);
}
function mul(a,b){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
function sx(m,x,y,z){
  var cx=m[0]*x+m[4]*y+m[8]*z+m[12], cw=m[3]*x+m[7]*y+m[11]*z+m[15];
  return ((cx/cw)*0.5+0.5)*728;
}
var eye={x:0,y:2.3,z:5};
var m=mul(perspective(70*Math.PI/180,728/800,0.1,200), lookAt(eye,{x:5,y:1.25,z:-9},{x:0,y:1,z:0}));
// sx is affine in x at fixed depth: solve x for a target screen column
function solveX(y,z,target){
  var a=sx(m,0,y,z), b=sx(m,1,y,z), slope=b-a;
  return (target-a)/slope;
}
var plan=[['sprout',-0.0,1.72,-5.0,52],['crisper',0,1.72,-9.5,146],['three-eyes',0,1.72,-7.5,238]];
for (const [n,_,y,z,target] of plan) console.log(n, z, 'x=', solveX(y,z,target).toFixed(2));