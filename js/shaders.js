// КВАЗАР. Программы для видеокарты: [где рисовать, каким цветом]

const quadShader = (scale) => `
  attribute vec4 a;
  uniform vec2 res, mid;
  uniform mediump float rad;
  varying vec2 p;
  void main() {
    p = a.xy * ${scale};
    vec2 s = mid + a.xy * rad * ${scale};
    gl_Position = vec4(s.x / res.x * 2. - 1., 1. - s.y / res.y * 2., 0., 1.);
  }`

const SHADERS = {
  // пылинки диска и звёзды
  dust: [
    `attribute vec4 a;attribute float dice;
    uniform vec2 res,mid;uniform vec4 rot,box;uniform float cam,foc,dpr,tick,hole,pass,dust,clock,still,wave;uniform vec3 hot,cool;
    varying float o;varying vec3 c;
    vec3 turn(vec3 v){v=vec3(v.x*rot.x+v.z*rot.y,v.y,-v.x*rot.y+v.z*rot.x);return vec3(v.x,v.y*rot.z-v.z*rot.w,v.y*rot.w+v.z*rot.z);}
    void main(){
      vec3 v=turn(a.xyz);float z=cam-v.z,far=-v.z;bool sky=a.w>2.;
      bool show=pass>1.5?far<=0.:far>0.;
      if(pass>.5&&pass<1.5&&sky)show=false;
      vec2 s;float ring=1.;
      if(far>0.){                                   // позади дыры: гравитационная линза
        vec2 p=v.xy*cam/z;float b=max(length(p),.0001),e=2.*hole/2.6*far*cam/(cam+far),r=sqrt(b*b+4.*e);
        if(pass<.5)s=p/b*(b+r)*.5;
        else{float w=fract(dice*97.31)*6.2832+rot.y;s=vec2(cos(w),sin(w))*hole*(1.02+.1*dice*dice*dice);ring=1.+.6*cos(w);}   // свет, обогнувший дыру: тонкое кольцо вокруг тени
        s*=foc/cam;
      }else s=v.xy*foc/max(z,.02);
      s=mid+vec2(s.x,-s.y);
      gl_Position=!show||z<.06?vec4(9.,9.,9.,1.):vec4(s.x/res.x*2.-1.,1.-s.y/res.y*2.,0.,1.);
      float size=sky?.8+dice*1.3+tick*dice:(a.w<0.?1.5:1.)*(.0062+.0085*dice*dice*dice)*foc/z/dpr;
      gl_PointSize=clamp(size,1.1,9.)*dpr;
      vec3 t=turn(vec3(-a.z,0.,a.x));               // сторона, что летит на нас, ярче: эффект Доплера
      float beam=sky||a.w<0.?1.:1.+.62*t.z/max(length(a.xz),.01);
      o=sky?.25+.5*dice+tick*.3:(.42+.58*dice)*beam*dust*smoothstep(.06,.5,z);
      if(!sky&&a.w>=0.){float d=length(a.xz);float ph=2.*atan(a.z,a.x)+7.*log(d+.05)-clock,u=fract(ph/6.2832);float arm=wave<.5?.5+.5*cos(ph):wave<1.5?abs(2.*u-1.):wave<2.5?smoothstep(.2,.26,u)-smoothstep(.7,.76,u):u;o*=.28+1.05*arm*arm;}   // рукава спирали повторяют форму волны Голоса
      if(pass>.5&&pass<1.5)o=(.2+.5*dice)*ring*dust;
      float k=clamp(a.w,0.,1.);c=sky?mix(cool,hot,.6):mix(hot,cool,k);
      vec2 g=abs(s*2.-box.xy-box.zw)/(box.zw-box.xy);
      o*=mix(1.,mix(sky?.45:.1,1.,still),smoothstep(.78,1.08,pow(g.x*g.x*g.x+g.y*g.y*g.y,.333)));
      o=min(o*(sky?.4:.62),1.);   // меньше, потому что следы складываются
    }`,
    `
    precision mediump float;
    varying float o;
    varying vec3 c;
    void main() {
      float m = o * smoothstep(.5, .25, length(gl_PointCoord - .5));
      gl_FragColor = vec4(c * m, m);
    }`
  ],

  // медленное затухание прошлого кадра
  fade: [
    `
    attribute vec4 a;
    void main() { gl_Position = vec4(a.xy, 0., 1.); }`,
    `
    precision mediump float;
    uniform vec4 c;
    void main() { gl_FragColor = c; }`
  ],

  // тень чёрной дыры и сияние по её краю
  shadow: [
    quadShader('1.5'),
    `
    precision mediump float;
    varying vec2 p;
    uniform float rad, glow;
    uniform vec3 hot;
    void main() {
      float d = length(p), m = 1. - smoothstep(1. - 1.5 / rad, 1., d);
      float g = (1. - m) * glow * exp(-(d - 1.) * 9.) * step(d, 1.5) * (1. - smoothstep(1.2, 1.5, d));
      gl_FragColor = vec4(hot * g, max(m, g));
    }`
  ],

  // сияющее ядро (core = 1) и кольцо ударной волны (core = 0)
  glow: [
    quadShader('1.4'),
    `
    precision mediump float;
    varying vec2 p;
    uniform float power, core;
    uniform vec3 hot;
    void main() {
      float d = length(p);
      float k = core > .5
        ? exp(-d * d * 5.) * (1. - smoothstep(1., 1.4, d))
        : exp(-pow((d - 1.) * 26., 2.)) + .35 * exp(-max(1. - d, 0.) * 7.) * step(d, 1.);
      k *= power;
      gl_FragColor = vec4(hot * k, k * .85);
    }`
  ]
}
