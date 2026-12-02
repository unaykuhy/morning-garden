// A self-contained WebGL garden renderer. All geometry and shaders are made here;
// no textures, libraries, browser requests, or two-dimensional drawing contexts.
const TAU = Math.PI * 2;
const identity = () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = a => {const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
function multiply(a,b) {
  const out=new Float32Array(16);
  for(let col=0;col<4;col++)for(let row=0;row<4;row++)
    out[col*4+row]=a[row]*b[col*4]+a[4+row]*b[col*4+1]+a[8+row]*b[col*4+2]+a[12+row]*b[col*4+3];
  return out;
}
function transform(m,p) {
  return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
}
function compose(position,rotation,scale) {
  const [x,y,z]=rotation,[a,b,c]=[Math.cos(x),Math.cos(y),Math.cos(z)],[d,e,f]=[Math.sin(x),Math.sin(y),Math.sin(z)];
  // Rz * Ry * Rx: rotations around the object's local X, then Y, then Z.
  return new Float32Array([
    c*b*scale[0],f*b*scale[0],-e*scale[0],0,
    (c*e*d-f*a)*scale[1],(f*e*d+c*a)*scale[1],b*d*scale[1],0,
    (c*e*a+f*d)*scale[2],(f*e*a-c*d)*scale[2],b*a*scale[2],0,
    position[0],position[1],position[2],1
  ]);
}
function normalMatrix(m) {
  const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10];
  const det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g),q=1/(Math.abs(det)>1e-12?det:det<0?-1:1);
  return new Float32Array([(e*i-f*h)*q,(b*i-c*h)*-q,(b*f-c*e)*q,(d*i-f*g)*-q,(a*i-c*g)*q,(a*f-c*d)*-q,(d*h-e*g)*q,(a*h-b*g)*-q,(a*e-b*d)*q]);
}
function lookAt(eye,target) {
  const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
}
function orthographic(width,height,near=.1,far=100) {
  return new Float32Array([2/width,0,0,0,0,2/height,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1]);
}
function cameraMatrix(camera) {
  return multiply(orthographic(camera.span,camera.span/(camera.aspect||1280/720)),lookAt(camera.eye,camera.target));
}
function rgb(value) {
  if(Array.isArray(value))return value;
  let s=String(value??'#ffffff').replace('#','');
  if(s.length===3)s=s.split('').map(c=>c+c).join('');
  const n=parseInt(s.slice(0,6),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
}
function geometry(type) {
  const p=[],n=[],idx=[];
  const vertex=(x,y,z,nx,ny,nz)=>{p.push(x,y,z);n.push(nx,ny,nz);return p.length/3-1;};
  const quad=(a,b,c,d)=>idx.push(a,b,c,a,c,d);
  if(type==='sphere') {
    const rows=16,cols=24;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++) {
      const t=j/rows*Math.PI,a=i/cols*TAU,x=Math.sin(t)*Math.cos(a),y=Math.cos(t),z=Math.sin(t)*Math.sin(a);
      vertex(x,y,z,x,y,z);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i;quad(a,a+1,a+cols+2,a+cols+1);}
  } else if(type==='pebble') {
    // Smooth enough for stones and soil clods, without a full fruit sphere's cost.
    const rows=5,cols=8;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const t=j/rows*Math.PI,a=i/cols*TAU,r=1+.09*Math.sin(a*3+t*2),x=Math.sin(t)*Math.cos(a),y=Math.cos(t),z=Math.sin(t)*Math.sin(a);
      vertex(x*r,y,z*r,x,y,z);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i;quad(a,a+1,a+cols+2,a+cols+1);}
  } else if(type==='disc') {
    const count=32,center=vertex(0,0,0,0,1,0);
    for(let i=0;i<=count;i++){const a=i/count*TAU;vertex(Math.cos(a),0,Math.sin(a),0,1,0);}
    for(let i=0;i<count;i++)idx.push(center,i+2,i+1);
  } else if(type==='blade') {
    // A narrow curved ribbon rooted at y=0, with a tapered, leaning tip.
    const rows=5;
    for(let j=0;j<=rows;j++){
      const t=j/rows,w=.07*(1-t)*(.75+.4*Math.sin(t*Math.PI)),bend=.2*t*t,normal=norm([0,-.4*t,1]);
      vertex(-w+.12*t*t,t,bend,...normal);vertex(w+.12*t*t,t,bend,...normal);
    }
    for(let j=0;j<rows;j++)quad(j*2,j*2+1,j*2+3,j*2+2);
  } else if(type==='cube') {
    const faces=[[[1,0,0],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]],[[-1,0,0],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]],[[0,1,0],[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]],[[0,-1,0],[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]],[[0,0,1],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[-.5,-.5,.5]],[[0,0,-1],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[.5,-.5,-.5]]];
    for(const [normal,...points] of faces){const a=p.length/3;for(const point of points)vertex(...point,...normal);quad(a,a+1,a+2,a+3);}
  } else if(type==='cylinder'||type==='cone') {
    const count=24,top=type==='cone'?0:1,slope=type==='cone'?1:0;
    for(let i=0;i<=count;i++){const a=i/count*TAU,x=Math.cos(a),z=Math.sin(a),v=norm([x,slope,z]);vertex(x,-.5,z,...v);vertex(x*top,.5,z*top,...v);}
    for(let i=0;i<count;i++)quad(i*2,i*2+1,i*2+3,i*2+2);
    for(const [y,r,ny] of [[-.5,1,-1],[.5,top,1]]) {
      const center=vertex(0,y,0,0,ny,0),start=p.length/3;
      for(let i=0;i<=count;i++){const a=i/count*TAU;vertex(Math.cos(a)*r,y,Math.sin(a)*r,0,ny,0);}
      for(let i=0;i<count;i++)idx.push(center,start+i+(ny===1?1:0),start+i+(ny===1?0:1));
    }
  } else if(type==='torus') {
    const rows=32,cols=8;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const a=j/rows*TAU,b=i/cols*TAU,nx=Math.cos(a)*Math.cos(b),ny=Math.sin(a)*Math.cos(b),nz=Math.sin(b);vertex(Math.cos(a)+nx*.16,Math.sin(a)+ny*.16,nz*.16,nx,ny,nz);}
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i;quad(a,a+cols+1,a+cols+2,a+1);}
  } else if(type==='leaf') {
    // A pointed, cupped leaf with a raised central rib, rather than a billboard.
    const rows=12,cols=8;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++) {
      const t=j/rows,u=i/cols*2-1,w=Math.pow(Math.sin(t*Math.PI),.85)*.29;
      const x=u*w,y=t,z=.17*Math.sin(t*Math.PI)+.12*u*u*Math.sin(t*Math.PI)-.1*t*t;
      const dzdy=(.17+.12*u*u)*Math.PI*Math.cos(t*Math.PI)-.2*t;
      const dzdx=w>.001?.24*u*Math.sin(t*Math.PI)/w:0,normal=norm([-dzdx,-dzdy,1]);
      vertex(x,y,z,...normal);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i;quad(a,a+1,a+cols+2,a+cols+1);}
  } else if(type!=='group')throw new Error(`Unknown garden geometry: ${type}`);
  return {positions:new Float32Array(p),normals:new Float32Array(n),indices:new Uint16Array(idx)};
}

const VERTEX=`
attribute vec3 aPosition;
attribute vec3 aNormal;
#ifdef INSTANCED
attribute vec4 aModel0;
attribute vec4 aModel1;
attribute vec4 aModel2;
attribute vec4 aModel3;
attribute vec4 aColor;
attribute vec2 aSurface;
#ifdef INSTANCE_NORMALS
attribute vec3 aNormal0;
attribute vec3 aNormal1;
attribute vec3 aNormal2;
#endif
varying vec4 vColor;
varying vec2 vSurface;
#else
uniform mat4 uModel;
uniform mat3 uNormal;
uniform vec2 uSurface;
varying vec2 vSurface;
#endif
uniform mat4 uVP;
uniform mat4 uLight;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec4 vShadow;
varying vec2 vLocal;
void main(){
#ifdef INSTANCED
  mat4 model=mat4(aModel0,aModel1,aModel2,aModel3);
  vec4 world=model*vec4(aPosition,1.0);
#ifdef INSTANCE_NORMALS
  vNormal=normalize(mat3(aNormal0,aNormal1,aNormal2)*aNormal);
#else
  vec3 c0=cross(aModel1.xyz,aModel2.xyz),c1=cross(aModel2.xyz,aModel0.xyz),c2=cross(aModel0.xyz,aModel1.xyz);
  float determinant=dot(aModel0.xyz,c0);
  vNormal=normalize((c0*aNormal.x+c1*aNormal.y+c2*aNormal.z)*(determinant<0.0?-1.0:1.0));
#endif
  vColor=aColor;vSurface=aSurface;
#else
  vec4 world=uModel*vec4(aPosition,1.0);vNormal=normalize(uNormal*aNormal);vSurface=uSurface;
#endif
  vWorld=world.xyz;vLocal=aPosition.xz;vShadow=uLight*world;gl_Position=uVP*world;
}
`;
const FRAGMENT=`
precision highp float;
#ifdef INSTANCED
varying vec4 vColor;
#else
uniform vec3 uColor;
uniform float uAlpha;
#endif
uniform vec3 uEye;
uniform vec3 uFog;
uniform float uRain;
uniform float uUnlit;
uniform float uShadowTexel;
uniform sampler2D uShadow;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec4 vShadow;
varying vec2 vSurface;
varying vec2 vLocal;
float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 cell=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(grain(cell),grain(cell+vec2(1.0,0.0)),f.x),mix(grain(cell+vec2(0.0,1.0)),grain(cell+vec2(1.0)),f.x),f.y);
}
float depth(vec4 rgba){return dot(rgba,vec4(1.0/16777216.0,1.0/65536.0,1.0/256.0,1.0));}
float visibility(vec3 n){
  vec3 q=vShadow.xyz/vShadow.w*.5+.5;
  if(q.x<.001||q.y<.001||q.x>.999||q.y>.999||q.z>1.0)return 1.0;
  float bias=.0010+.0020*(1.0-max(0.0,dot(n,normalize(vec3(-.48,.84,.28)))));
#ifdef CHEAP
  float sampled=depth(texture2D(uShadow,q.xy));
  return .42+.58*(q.z-bias<=sampled?1.0:0.0);
#else
  float lit=0.0;
  float spread=vSurface.x>.5&&vSurface.x<3.5?1.65:1.0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    float sampled=depth(texture2D(uShadow,q.xy+vec2(float(x),float(y))*spread*uShadowTexel));
    lit+=q.z-bias<=sampled?1.0:.0;
  }
  return .42+.58*lit/9.0;
#endif
}
void main(){
  vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
  vec3 light=normalize(vec3(-.48,.84,.28));
  float diffuse=max(0.0,dot(n,light));
  float shade=visibility(n);
  vec3 ambient=mix(vec3(.23,.20,.13),vec3(.49,.57,.43),n.y*.5+.5);
  vec3 sunshine=mix(vec3(1.16,.97,.68),vec3(.65,.73,.75),uRain);
#ifdef INSTANCED
  vec3 albedo=vColor.rgb;float alpha=vColor.a;
#else
  vec3 albedo=uColor;float alpha=uAlpha;
#endif
  float gloss=.075;
  if(vSurface.x>.5&&vSurface.x<3.5){
    vec2 p=vWorld.xz;
    float broad=noise(p*.43);
#ifdef CHEAP
    // Keep the broad patches, fine grain, gravel and damp-soil material. Only
    // the secondary octave and interpolated fine noise become cheaper.
    broad+=.175;
    float fine=grain(floor(p*8.5));
#else
    broad+=noise(p*1.17+vec2(13.0,7.0))*.35;
    float fine=noise(p*8.5);
#endif
    float speck=grain(floor(p*63.0));
    if(vSurface.x<1.5){
      // Broad meadow patches fade into each other; close grain breaks the fill.
      albedo*=mix(vec3(.77,.84,.69),vec3(1.09,1.06,.91),smoothstep(.18,1.04,broad));
      albedo*=.94+.10*fine+.035*(speck-.5);
      albedo=mix(albedo,albedo*vec3(1.08,.99,.82),smoothstep(.66,.92,noise(p*.8-vec2(5.0,9.0)))*.36);
      gloss=.012;
    }else if(vSurface.x<2.5){
      albedo*=mix(.80,1.12,smoothstep(.18,1.0,broad))*(.92+.15*fine);
      albedo+=vec3(.09,.067,.035)*smoothstep(.94,.995,speck);
      albedo*=1.0-.12*smoothstep(.87,.99,grain(floor(p*32.0)));
      gloss=.006;
    }else{
      float wet=clamp(vSurface.y,0.0,1.0);
      float damp=smoothstep(.72-wet*.82,.94-wet*.60,noise(p*2.1+vec2(19.0,3.0)))*wet;
      albedo*=mix(.79,1.11,smoothstep(.16,1.0,broad))*(.87+.22*fine);
      albedo*=.94+.13*speck;
      albedo=mix(albedo,albedo*vec3(.59,.62,.65),damp);
      albedo+=vec3(.055,.038,.022)*smoothstep(.965,.999,speck)*(1.0-damp*.65);
      gloss=.008+.043*damp;
    }
  }else if(vSurface.x>3.5){
    // A feathered footprint supplements the directional shadow map at contacts.
    alpha*=1.0-smoothstep(.10,1.0,length(vLocal));
  }
  vec3 base=pow(max(albedo,vec3(0.0)),vec3(2.2));
  vec3 color=base*(ambient+sunshine*diffuse*shade);
  vec3 halfVector=normalize(light+normalize(uEye-vWorld));
  color+=sunshine*pow(max(0.0,dot(n,halfVector)),35.0)*gloss*shade;
  color=mix(color,base,uUnlit);
  color=pow(max(color,vec3(0.0)),vec3(1.0/2.2));
  color=mix(color,vec3(.76,.82,.84),uRain*.075);
  float fog=smoothstep(24.0,72.0,length(vWorld-uEye))*.48;
  gl_FragColor=vec4(mix(color,uFog,fog),alpha);
}
`;
const DEPTH_VERTEX=`
attribute vec3 aPosition;
#ifdef INSTANCED
attribute vec4 aModel0;
attribute vec4 aModel1;
attribute vec4 aModel2;
attribute vec4 aModel3;
#else
uniform mat4 uModel;
#endif
uniform mat4 uVP;
void main(){
#ifdef INSTANCED
  mat4 model=mat4(aModel0,aModel1,aModel2,aModel3);
#else
  mat4 model=uModel;
#endif
  gl_Position=uVP*model*vec4(aPosition,1.0);
}`;
const DEPTH_FRAGMENT=`precision highp float;void main(){vec4 p=fract(gl_FragCoord.z*vec4(16777216.0,65536.0,256.0,1.0));p-=p.xxyz*vec4(0.0,1.0/256.0,1.0/256.0,1.0/256.0);gl_FragColor=p;}`;

export class GardenGL {
  constructor(canvas) {
    this.canvas=canvas;
    const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:true})||canvas.getContext('experimental-webgl',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:true});
    if(!gl)throw new Error('Morning Garden needs WebGL. Enable hardware acceleration and reload.');
    // Full resolution by default, as the game was first approved: the garden
    // renders at 1280x720 with the full shader and a 1024 shadow map.
    this.gl=gl;this.meshes=[];this.geometries=new Map();this.cheap=false;
    this.shadowSize=1024;this.shadowMatrices=new Map();this.shadowReady=false;
    this.performanceStats={quality:'full',width:1280,height:720,shadowSize:1024,shadowTaps:9,frames:0,shadowPasses:0,sceneEntries:0,visibleMeshes:0,shadowCasters:0};
    this.program=this.colorProgram(false);
    this.programVariants=new Map([[false,this.program]]);
    this.depthProgram=this.compile(DEPTH_VERTEX,DEPTH_FRAGMENT,['aPosition'],['uModel','uVP']);
    const extension=gl.getExtension('ANGLE_instanced_arrays'),maxAttributes=gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
    this.instancing=extension&&maxAttributes>=8?extension:null;
    this.instanceNormals=Boolean(this.instancing&&maxAttributes>=11);
    this.instanceBatches=new Map();
    if(this.instancing){
      const attributes=['aPosition','aNormal','aModel0','aModel1','aModel2','aModel3','aColor','aSurface'];
      this.instanceProgram=this.colorProgram(true);
      this.instanceProgramVariants=new Map([[false,this.instanceProgram]]);
      this.instanceDepthProgram=this.compile('#define INSTANCED\n'+DEPTH_VERTEX,DEPTH_FRAGMENT,attributes.filter(a=>!['aNormal','aColor','aSurface'].includes(a)),['uVP']);
    }
    this.light=multiply(orthographic(39,34,1,90),lookAt([-20,35,12],[0,0,0]));
    this.shadowTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.shadowTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,this.shadowSize,this.shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.shadowFramebuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.shadowTexture,0);
    const renderbuffer=this.shadowRenderbuffer=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,renderbuffer);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,this.shadowSize,this.shadowSize);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,renderbuffer);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Garden shadow framebuffer could not be created.');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    canvas.width=1280;canvas.height=720;
  }
  setQuality(quality) {
    const cheap=quality!=='full';
    const width=cheap?640:1280,height=cheap?360:720,shadowSize=cheap?256:1024;
    if(this.cheap===cheap&&this.canvas.width===width&&this.canvas.height===height&&this.shadowSize===shadowSize)return;
    this.cheap=cheap;
    if(!this.programVariants.has(cheap))this.programVariants.set(cheap,this.colorProgram(false));
    this.program=this.programVariants.get(cheap);
    if(this.instancing){
      if(!this.instanceProgramVariants.has(cheap))this.instanceProgramVariants.set(cheap,this.colorProgram(true));
      this.instanceProgram=this.instanceProgramVariants.get(cheap);
    }
    const gl=this.gl;this.shadowSize=shadowSize;
    gl.bindTexture(gl.TEXTURE_2D,this.shadowTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,shadowSize,shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,this.shadowRenderbuffer);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadowSize,shadowSize);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFramebuffer);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Garden shadow framebuffer could not be resized.');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.canvas.width=width;this.canvas.height=height;
    this.shadowReady=false;this.shadowDirty=true;this.shadowMatrices.clear();
    Object.assign(this.performanceStats,{quality:cheap?'cheap':'full',width,height,shadowSize,shadowTaps:cheap?1:9});
  }
  colorProgram(instanced) {
    const prefix=(instanced?'#define INSTANCED\n':'')+(instanced&&this.instanceNormals?'#define INSTANCE_NORMALS\n':'')+(this.cheap?'#define CHEAP\n':'');
    const attributes=instanced?['aPosition','aNormal','aModel0','aModel1','aModel2','aModel3','aColor','aSurface']:['aPosition','aNormal'];
    if(instanced&&this.instanceNormals)attributes.push('aNormal0','aNormal1','aNormal2');
    const uniforms=['uVP','uLight','uEye','uFog','uRain','uUnlit','uShadow','uShadowTexel'];
    if(!instanced)uniforms.push('uModel','uNormal','uColor','uAlpha','uSurface');
    return this.compile(prefix+VERTEX,prefix+FRAGMENT,attributes,uniforms);
  }
  compile(vertex,fragment,attributes,uniforms) {
    const gl=this.gl,p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(`Garden shader: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(p,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(`Garden program: ${gl.getProgramInfoLog(p)}`);
    return {program:p,attributes:Object.fromEntries(attributes.map(name=>[name,gl.getAttribLocation(p,name)])),uniforms:Object.fromEntries(uniforms.map(name=>[name,gl.getUniformLocation(p,name)]))};
  }
  add(type,position=[0,0,0],scale=[1,1,1],color='#ffffff',options={}) {
    const mesh={type,position:[...position],scale:[...scale],rotation:[...(options.rotation||[0,0,0])],color,visible:true,parent:options.parent||null,alpha:options.alpha??options.opacity??1,shadow:options.shadow!==false,unlit:options.unlit?1:0,surface:options.surface??0,wetness:options.wetness??0};
    if(type!=='group'&&!this.geometries.has(type)) {
      const gl=this.gl,data=geometry(type),buffers={count:data.indices.length};
      for(const [key,array] of Object.entries(data)) {
        const buffer=gl.createBuffer(),target=key==='indices'?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
        gl.bindBuffer(target,buffer);gl.bufferData(target,array,gl.STATIC_DRAW);buffers[key]=buffer;
      }
      this.geometries.set(type,buffers);
    }
    this.meshes.push(mesh);return mesh;
  }
  remove(mesh) {
    const removed=new Set([mesh]);let changed=true;
    while(changed){changed=false;for(const item of this.meshes)if(item.parent&&removed.has(item.parent)&&!removed.has(item)){removed.add(item);changed=true;}}
    this.meshes=this.meshes.filter(item=>!removed.has(item));
  }
  project(point,camera) {
    const p=transform(cameraMatrix(camera),point);return {x:(p[0]+1)*640,y:(1-p[1])*360};
  }
  ray(x,y,camera) {
    const direction=norm(sub(camera.target,camera.eye)),right=norm(cross(direction,[0,1,0])),up=cross(right,direction),dx=(x/1280-.5)*camera.span,dy=(.5-y/720)*camera.span/(camera.aspect||1280/720);
    return {origin:camera.eye.map((v,i)=>v+right[i]*dx+up[i]*dy),direction};
  }
  draw(camera,weather='Sunny',time=0,options={}) {
    const gl=this.gl,matrices=new Map(),hidden=new Set();
    const world=mesh=>{if(matrices.has(mesh))return matrices.get(mesh);const m=compose(mesh.position,mesh.rotation,mesh.scale),out=mesh.parent?multiply(world(mesh.parent),m):m;matrices.set(mesh,out);if(!mesh.visible||(mesh.parent&&hidden.has(mesh.parent)))hidden.add(mesh);return out;};
    for(const mesh of this.meshes)world(mesh);
    const visible=this.meshes.filter(mesh=>mesh.type!=='group'&&!hidden.has(mesh));
    const casters=visible.filter(mesh=>mesh.shadow&&mesh.alpha>.95);
    Object.assign(this.performanceStats,{sceneEntries:this.meshes.length,visibleMeshes:visible.length,shadowCasters:casters.length});
    // Reuse only an exactly matching shadow pass. Sway, wings, crop changes,
    // Maya movement and can poses all invalidate through their world matrices.
    const shadowChanged=!options.cacheShadow||!this.shadowReady||this.shadowDirty||casters.length!==this.shadowMatrices.size||casters.some(mesh=>{
      const before=this.shadowMatrices.get(mesh),after=matrices.get(mesh);
      return !before||after.some((value,i)=>value!==before[i]);
    });
    if(shadowChanged){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFramebuffer);gl.viewport(0,0,this.shadowSize,this.shadowSize);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);gl.depthMask(true);const depth=this.instancing?this.instanceDepthProgram:this.depthProgram;gl.useProgram(depth.program);gl.uniformMatrix4fv(depth.uniforms.uVP,false,this.light);
      if(this.instancing)this.drawBatches(casters,matrices,depth,true);
      else for(const mesh of casters)this.drawMesh(mesh,matrices.get(mesh),depth,true);
      this.shadowMatrices=new Map(casters.map(mesh=>[mesh,matrices.get(mesh)]));
      this.shadowReady=true;this.shadowDirty=false;this.performanceStats.shadowPasses++;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.canvas.width,this.canvas.height);
    const rainy=weather==='Rainy'||weather?.name==='Rainy',fog=rainy?[.70,.77,.73]:[.85,.88,.70];
    gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.BLEND);
    const prepare=program=>{gl.useProgram(program.program);const u=program.uniforms;
      gl.uniformMatrix4fv(u.uVP,false,cameraMatrix(camera));gl.uniformMatrix4fv(u.uLight,false,this.light);gl.uniform3fv(u.uEye,camera.eye);gl.uniform3fv(u.uFog,fog);gl.uniform1f(u.uRain,rainy?1:0);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.shadowTexture);gl.uniform1i(u.uShadow,0);gl.uniform1f(u.uShadowTexel,1/this.shadowSize);
    };
    const opaque=visible.filter(m=>m.alpha>=.99),transparent=visible.filter(m=>m.alpha<.99).sort((a,b)=>Math.hypot(...sub(transform(matrices.get(b),[0,0,0]),camera.eye))-Math.hypot(...sub(transform(matrices.get(a),[0,0,0]),camera.eye)));
    if(this.instancing){prepare(this.instanceProgram);this.drawBatches(opaque,matrices,this.instanceProgram,false);}
    else {prepare(this.program);for(const mesh of opaque)this.drawMesh(mesh,matrices.get(mesh),this.program,false);}
    prepare(this.program);gl.depthMask(false);for(const mesh of transparent)this.drawMesh(mesh,matrices.get(mesh),this.program,false);gl.depthMask(true);
    this.performanceStats.frames++;
  }
  drawBatches(meshes,matrices,program,depth) {
    const gl=this.gl,extension=this.instancing,prefix=depth?'depth:':'color:';
    // The color pass can consume a CPU-computed inverse-transpose once per
    // instance instead of recomputing three cross products for every vertex.
    // Eight-attribute devices retain the original shader and 22-float layout;
    // depth instances never carry normal attributes.
    const instanceNormals=!depth&&this.instanceNormals,stride=instanceNormals?31:22,strideBytes=stride*4;
    for(const [key,batch] of this.instanceBatches)if(key.startsWith(prefix))batch.meshes.length=0;
    for(const mesh of meshes){
      const key=prefix+mesh.type+(depth?'':`:${mesh.unlit}`);
      let batch=this.instanceBatches.get(key);
      if(!batch){batch={meshes:[],buffer:gl.createBuffer(),capacity:0,type:mesh.type,unlit:mesh.unlit};this.instanceBatches.set(key,batch);}
      batch.meshes.push(mesh);
    }
    const a=program.attributes;
    for(const [key,batch] of this.instanceBatches){
      if(!key.startsWith(prefix)||!batch.meshes.length)continue;
      const count=batch.meshes.length,g=this.geometries.get(batch.type);
      gl.bindBuffer(gl.ARRAY_BUFFER,batch.buffer);
      if(count>batch.capacity||batch.stride!==stride){batch.capacity=2**Math.ceil(Math.log2(count));batch.stride=stride;batch.data=new Float32Array(batch.capacity*stride);gl.bufferData(gl.ARRAY_BUFFER,batch.data.byteLength,gl.DYNAMIC_DRAW);}
      for(let i=0;i<count;i++){
        const mesh=batch.meshes[i],offset=i*stride,matrix=matrices.get(mesh);batch.data.set(matrix,offset);
        if(mesh._colorValue!==mesh.color){mesh._colorValue=mesh.color;mesh._rgb=rgb(mesh.color);}
        batch.data.set(mesh._rgb,offset+16);batch.data[offset+19]=mesh.alpha;
        batch.data[offset+20]=mesh.surface;batch.data[offset+21]=mesh.wetness;
        if(instanceNormals)batch.data.set(normalMatrix(matrix),offset+22);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER,0,batch.data);
      for(let i=0;i<4;i++){const location=a[`aModel${i}`];gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,4,gl.FLOAT,false,strideBytes,i*16);extension.vertexAttribDivisorANGLE(location,1);}
      if(!depth){gl.enableVertexAttribArray(a.aColor);gl.vertexAttribPointer(a.aColor,4,gl.FLOAT,false,strideBytes,64);extension.vertexAttribDivisorANGLE(a.aColor,1);gl.uniform1f(program.uniforms.uUnlit,batch.unlit);
        if(a.aSurface>=0){gl.enableVertexAttribArray(a.aSurface);gl.vertexAttribPointer(a.aSurface,2,gl.FLOAT,false,strideBytes,80);extension.vertexAttribDivisorANGLE(a.aSurface,1);}
        if(instanceNormals)for(let i=0;i<3;i++){const location=a[`aNormal${i}`];if(location>=0){gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,3,gl.FLOAT,false,strideBytes,88+i*12);extension.vertexAttribDivisorANGLE(location,1);}}
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,g.positions);gl.enableVertexAttribArray(a.aPosition);gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,0,0);
      if(!depth){gl.bindBuffer(gl.ARRAY_BUFFER,g.normals);gl.enableVertexAttribArray(a.aNormal);gl.vertexAttribPointer(a.aNormal,3,gl.FLOAT,false,0,0);}
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.indices);extension.drawElementsInstancedANGLE(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,count);
    }
    // Attribute slots may be reused by the transparent program or the next pass.
    for(const name of ['aModel0','aModel1','aModel2','aModel3','aColor','aSurface','aNormal0','aNormal1','aNormal2'])if(a[name]!==undefined&&a[name]>=0){extension.vertexAttribDivisorANGLE(a[name],0);gl.disableVertexAttribArray(a[name]);}
  }
  drawMesh(mesh,matrix,program,depth) {
    const gl=this.gl,g=this.geometries.get(mesh.type),a=program.attributes,u=program.uniforms;
    gl.bindBuffer(gl.ARRAY_BUFFER,g.positions);gl.enableVertexAttribArray(a.aPosition);gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,0,0);
    if(!depth){gl.bindBuffer(gl.ARRAY_BUFFER,g.normals);gl.enableVertexAttribArray(a.aNormal);gl.vertexAttribPointer(a.aNormal,3,gl.FLOAT,false,0,0);gl.uniformMatrix3fv(u.uNormal,false,normalMatrix(matrix));gl.uniform3fv(u.uColor,rgb(mesh.color));gl.uniform1f(u.uAlpha,mesh.alpha);gl.uniform1f(u.uUnlit,mesh.unlit);gl.uniform2fv(u.uSurface,[mesh.surface,mesh.wetness]);}
    gl.uniformMatrix4fv(u.uModel,false,matrix);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.indices);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0);
  }
}
