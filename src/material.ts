// Periodic, mip-filtered pigment, fibre and micro-normal field, shared by all stock.
export function fibres() {
  const size = 512,
    pixels = new Uint8Array(size * size * 4)
  let state = 348927
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647
  const field = new Float32Array(size * size)
  for (let i = 0; i < field.length; i++) field[i] = rand() - 0.5
  for (let i = 0; i < 29000; i++) {
    const x = rand() * size,
      y = rand() * size,
      a = rand() * Math.PI
    const len = rand() * 14 + 2,
      amp = (rand() - 0.5) * 1.24
    for (let j = 0; j < len; j++) {
      const u = Math.floor(x + j * Math.cos(a)) & 511,
        v = Math.floor(y + j * Math.sin(a) * 0.52) & 511
      field[u + size * v] += amp * Math.sin((Math.PI * j) / len)
    }
  }
  // Sparse anisotropic Gabor kernels on a torus. Seed and phase stay
  // fixed across all mip levels and frames.
  for (let i = 0; i < 3100; i++) {
    const x = Math.floor(rand() * size),
      y = Math.floor(rand() * size)
    const a = (rand() - 0.5) * 0.9,
      c = Math.cos(a),
      s = Math.sin(a),
      phase = rand() * Math.PI * 2
    for (let u = -10; u <= 10; u++)
      for (let v = -6; v <= 6; v++) {
        const l = c * u + s * v,
          d = c * v - s * u
        field[((x + u) & 511) + size * ((y + v) & 511)] +=
          0.28 * Math.exp(-0.025 * l * l - 0.32 * d * d) * Math.cos(1.12 * d + phase)
      }
  }
  const byte = (x: number) => Math.max(0, Math.min(255, x))
  for (let i = 0; i < field.length; i++) {
    pixels[i * 4] = Math.max(0, Math.min(255, 127 + field[i] * 94))
    pixels[i * 4 + 1] = byte(128 + (field[(i & ~511) | ((i + 1) & 511)] - field[i]) * 34)
    pixels[i * 4 + 2] = byte(128 + (field[(i + 512) % field.length] - field[i]) * 34)
    pixels[i * 4 + 3] = rand() * 255
  }
  return pixels
}

export const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 paper;
layout(location=3) in vec2 error;
layout(location=4) in float support;
layout(location=5) in vec2 displacementAO;
out float visibility,gap;
uniform vec2 size,padding,light;
uniform float pitch,elevation,thickness;
uniform int pass;
uniform float grid;
out vec2 cell;
flat out int layer;
out vec2 uv,metric;
out vec3 N,world;
void main(){
 float c=cos(pitch),s=sin(pitch);
 float y=point.y-size.y*.5;
 float z=point.z+displacementAO.x;
 visibility=displacementAO.y;
 world=vec3(point.x,y*c-z*s+size.y*.5,z*c+y*s+elevation);
 gap=max(0.,world.z-support);
 N=vec3(normal.x,normal.y*c-normal.z*s,normal.z*c+normal.y*s);
 uv=paper; metric=error;
 cell=vec2(mod(float(gl_VertexID),grid+1.),floor(float(gl_VertexID)/(grid+1.)));
 vec2 p=world.xy;
 if(pass==1)p+=light*(gap+thickness);
 layer=pass==2&&gl_InstanceID==1?0:pass;
 if(layer==2)p+=normalize(light)*thickness;
 gl_Position=vec4((p-size*.5)*vec2(2.,-2.)/(size+2.*padding),(layer==2?.95:-world.z/900.),1.);
}`

export const cutout = `
uniform int format;
uniform vec2 size;
float boundary(vec2 p){
 vec2 margin=min(p,size-p);
 float d=min(margin.x,margin.y);
 if(format==1){
   float a=.18*size.x/size.y;
   d=min(d,(size.x-p.x)-.09*size.x+a*abs(p.y-size.y*.5));
 }
 if(format==2)d=min(d,size.y*.89+.22*size.y/size.x*abs(p.x-size.x*.5)-p.y);
 if(format==3)d=min(d,max(p.y-29.,min(p.x-25.+p.y*.31,116.+p.y*.31-p.x)));
 return d;
}
`
export const fragment = `#version 300 es
precision highp float;
precision highp int;
flat in int layer;
in vec2 uv,metric,cell;
in vec3 N,world;
in float visibility,gap;
uniform float exposure,fiberAngle,occlusion;
uniform vec2 medium;
${cutout}
uniform vec2 padding,light;
uniform vec3 color;
uniform float glue,depth,seed,grain,intensity,roughness,ambient,penumbra,grid,thickness;
uniform bool flip,shadow;
uniform int material,pattern,debug,pass;
uniform sampler2D ink,fiber,blocker;
out vec4 outColor;
vec3 linear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 encode(vec3 c){
 c=max(vec3(0.),c);
 return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
}
// Finite Kubelka–Munk slab over a black backing. Infer K/S from the
// optically thick stock reflectance. The exponential form avoids sinh overflow.
vec3 slab(vec3 R,float optical,out vec3 T){
 R=clamp(R,vec3(.004),vec3(.9999));
 vec3 a=1.+medium.x*(1.-R)*(1.-R)/(2.*R*max(.02,medium.y));
 vec3 b=sqrt(max(vec3(1.e-7),a*a-1.));
 vec3 e=exp(-b*optical*medium.y);
 vec3 denom=a*(1.-e*e)+b*(1.+e*e);
 T=2.*b*e/denom;
 return (1.-e*e)/denom;
}
vec2 jitter(vec2 id){
 vec3 h=fract(id.xyx*vec3(.1031,.103,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.xx+h.yz)*h.zy);
}
vec4 stochastic(vec2 p){
 vec2 i=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
 vec2 dx=dFdx(p),dy=dFdy(p);
 return mix(mix(textureGrad(fiber,p+jitter(i),dx,dy),textureGrad(fiber,p+jitter(i+vec2(1,0)),dx,dy),f.x),
            mix(textureGrad(fiber,p+jitter(i+vec2(0,1)),dx,dy),textureGrad(fiber,p+jitter(i+vec2(1)),dx,dy),f.x),f.y);
}
// Projected solid angle of a circular emitter. Smooth the horizon over
// the angular radius when the disk is partially visible.
float disk(float cosine,float radius){
 float s=radius*inversesqrt(1.+radius*radius);
 float u=clamp(.5+.5*cosine/max(.001,s),0.,1.);
 return cosine>=s?cosine:s*u*u;
}
float line(float x,float halfWidth){return 1.-smoothstep(halfWidth,halfWidth+max(.25,fwidth(x)),abs(x));}
void main(){
 vec2 p=uv*size;
 float sdf=boundary(p);
 float coverage=clamp(.5+sdf/max(.001,fwidth(sdf)),0.,1.);
 if(coverage<=0.)discard;
 float z=gap;
 if(layer==1){outColor=vec4(sqrt(z/900.)*coverage,0.,0.,coverage);return;}
 if(layer==2){outColor=vec4(color*.72,1.)*coverage;return;}
 vec3 normal=normalize(N);
 bool back=normal.z<0.;
 if(back)normal=-normal;
 vec3 geom=cross(dFdy(world),dFdx(world));
 geom/=max(.00001,length(geom));
 normal=normalize(mix(normal,geom,.38));
 if(debug==11){outColor=vec4(vec3(visibility),1.);return;}
 if(debug==1){
   vec2 f=fract(cell);
   vec2 dist=min(f,1.-f)/max(fwidth(cell),vec2(.001));
   float edge=min(min(dist.x,dist.y),abs(1.-f.x-f.y)/max(.001,fwidth(cell.x+cell.y)));
   outColor=vec4(mix(vec3(.08,.18,.23),vec3(.72,.91,.89),smoothstep(.25,1.,edge)),1.);return;
 }
 if(debug==2){outColor=vec4((back?-normal:normal)*.5+.5,1.);return;}
 if(debug==3){outColor=vec4(uv,.3,1.);return;}
 if(debug==4){outColor=vec4(vec3(.1,.28,.6)+vec3(.88,.67,-.35)*clamp(z/18.,0.,1.),1.);return;}
 if(debug==5){outColor=vec4(uv.y<glue?(z<.1?vec3(.12,.73,.53):vec3(.99,.48,.18)):vec3(.28,.31,.34),1.);return;}
 if(debug==6||debug==7){float loss=debug==6?metric.x*100.:metric.y*7.;outColor=vec4(mix(vec3(.05,.28,.34),vec3(1.,.26,.09),clamp(loss,0.,1.)),1.);return;}
 if(debug==9){float contact=1.-smoothstep(0.,1.,z);
    float edge=min(min(p.x,p.y),min(size.x-p.x,size.y-p.y));
    outColor=vec4(edge<1.5?vec3(1.,.1,.05):mix(vec3(.32,.34,.39),vec3(.08,.8,.63),contact),1.);return;}
 // Material-space grain in three frequency bands. Derivatives choose mip level.
 float cs=cos(fiberAngle),sn=sin(fiberAngle);
 mat2 rotation=mat2(cs,-sn,sn,cs);
 vec2 tc=rotation*p/(grain*176.)+vec2(seed,seed*7.);
 vec4 fine=stochastic(tc);
 float pulp=(fine.r-.5)*2.1+(texture(fiber,tc*.36).r-.5)*.94+(texture(fiber,tc*.095).r-.5)*.47;
 float weight=material==1||material==2?1.85:(material>=4?.24:1.);
 vec3 base=linear(color);
 if(material==2)base=mix(base,linear(vec3(.7,.49,.26)),.63);
 if(back!=flip)base=mix(base,vec3(1.),.074);
 float optical=material==3?2.15:(material==4?.77:(material==5?20.:14.));
 optical*=max(.15,thickness/.42);
 vec3 trans;
 vec3 R=slab(base,optical,trans);
 // Unassociate reflectance before output to the premultiplied canvas.
 float tau=dot(trans,vec3(.2126,.7152,.0722));
 float alpha=material==3||material==4?1.-tau:1.;
 base=R/max(vec3(.001),1.-trans);
 if(debug==12){outColor=vec4(trans,1.);return;}
 if(uv.y<glue) {
   if(back!=flip){
     float bead=texture(fiber,tc*.24).a;
     base=base*(1.+.18*(bead-.5))+vec3(.016,.012,-.035);
     alpha=min(1.,alpha+.28);
   }else base*=1.-.028*depth;
 }
 if(back==flip){
   float rule=0.;
   if(pattern==1)rule=line(mod(p.y+4.5,29.)-14.5,.22);
   if(pattern==2)rule=line(min(abs(mod(p.x+9.,18.)-9.),abs(mod(p.y+9.,18.)-9.)),.24);
   if(pattern==3)rule=line(length(mod(p,16.)-8.),.78);
   base*=1.-.25*rule;
   vec4 pen=texture(ink,uv);
   // Optical coverage of absorbed ink, including antialiased glyph boundaries.
   float absorb=clamp(medium.x*(1.+pulp*weight*.16),.05,3.);
   float cover=1.-pow(max(0.,1.-pen.a),absorb);
   vec3 pigment=exp(log(max(pen.rgb,vec3(.0001)))*absorb);
   base=mix(base,pigment*(.94+.06*base),cover);
   alpha=mix(alpha,1.,cover);
 }
 base*=1.+intensity*weight*3.95*pulp;
 normal=normalize(normal+vec3(transpose(rotation)*(fine.gb-.5),0.)*intensity*weight*4.);
 vec3 L=normalize(vec3(-light,1.)),V=vec3(0.,0.,1.),H=normalize(L+V);
 float nl=dot(normal,L),nv=max(.01,normal.z),nh=max(.01,dot(normal,H));
 float rough=clamp(roughness*(back?1.08:1.)*(material==5?.48:1.),.25,1.);
 float r2=rough*rough;
 // Rough diffuse with an Oren–Nayar retro-reflection term.
 float A=1.-.5*r2/(r2+.33),B=.45*r2/(r2+.09);
 float retro=max(0.,L.z-nl*nv)/max(.25,max(nl,nv));
 float radius=.46*penumbra;
 float diffuse=disk(nl,radius)*(A+B*retro)/max(.28,disk(L.z,radius)*A);
 float grazing=pow(1.-nv,4.);
 float denom=nh*nh*(r2*r2-1.)+1.;
 float spec=min(.24,(.008+.032*grazing)*r2*r2/(denom*denom))*max(0.,nl);
 float vis=1.;
 if(shadow){
   vec2 projected=(world.xy+light*(z+thickness)+padding)/(size+2.*padding);
   vec4 block=textureLod(blocker,vec2(projected.x,1.-projected.y),1.);
   float above=900.*pow(block.r/max(.01,block.a),2.)-z;
   vis-=.72*smoothstep(2.+.05*z,6.+.08*z,above)*block.a;
 }
 vec3 sky=mix(vec3(.91,.85,.74),vec3(1.),.5+.5*normal.z);
 float ao=mix(1.,visibility,occlusion);
 vec3 through=trans*disk(-nl,radius)*(1.-ambient);
 // Soft board bounce at grazing angles on the visible reverse.
 if(back)sky+=vec3(.3,.26,.21)*(1.-normal.z)*exp(-z*.006);
 vec3 lit=base*(sky*ambient*ao+(1.-ambient)*diffuse*vis)+through+
          vec3(spec*vis)*smoothstep(0.,.26,dot(base,vec3(.24,.65,.11)));
 alpha*=coverage;
 outColor=vec4(clamp(encode(lit*exposure),0.,1.)*alpha,alpha);
}`
