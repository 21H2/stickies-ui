// Render the lifted surface from the light, storing coverage and square-root
// blocker height. Mip levels integrate the footprint of an extended source.
export const quad=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`
export const resolve=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D blocker;
uniform float softness,ratio,opacity;
out vec4 outColor;
void main(){
 float footprint=log2(max(1.,ratio*9.));
 vec4 coarse=textureLod(blocker,uv,footprint)+.55*textureLod(blocker,uv,footprint+1.)+
             .28*textureLod(blocker,uv,footprint+2.);
 vec4 near=textureLod(blocker,uv,1.);
 vec4 sampleZ=near+.28*coarse;
 float z=900.*pow(sampleZ.r/max(.001,sampleZ.a),2.);
 float lod=log2(max(1.,ratio*(.86+softness*min(z,84.))));
 vec2 offset=vec2(exp2(lod)*.36)/vec2(textureSize(blocker,0));
 float a=textureLod(blocker,uv,lod).a*.4;
 a+=.15*(textureLod(blocker,uv+offset,lod).a+textureLod(blocker,uv-offset,lod).a+
   textureLod(blocker,uv+vec2(-offset.x,offset.y),lod).a+textureLod(blocker,uv+vec2(offset.x,-offset.y),lod).a);
 vec2 margin=min(uv,1.-uv)*vec2(textureSize(blocker,0));
 float fade=smoothstep(0.,max(2.,ratio*softness*min(75.,z)),min(margin.x,margin.y));
 a=opacity*(a*.33/(1.+z*.014)+near.a*.12*exp(-z*.34))*smoothstep(.0,.045,sampleZ.a)*fade;
 outColor=vec4(vec3(.105,.072,.046)*a,a);
}`
