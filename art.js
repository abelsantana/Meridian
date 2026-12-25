// The painted galaxies behind the music. The graphics chip paints each one once, pixel by
// pixel, and the picture is then reused, so showing it costs almost nothing.
import { seeded } from './core.js';

// A phone shows a galaxy too small to tell 1200 pixels from 1800, which take twice the memory.
const phone = Math.min(screen.width, screen.height) < 600;
const tau = 2 * Math.PI,
  SIZE = 1000,
  FINE = !phone && devicePixelRatio > 1.5 ? 1800 : 1200;
// Core, then arm colors from the left side of the sky to the right.
const skies = {
  all: {
    core: ['#fff3d6', '#f0b07a'],
    arms: ['#c04bdc', '#e27bc0', '#d9b59a', '#7fa6e8', '#35b7c9'],
  },
  0: {
    core: ['#fff1cf', '#f2a654'],
    arms: ['#8a5a9e', '#c98a6a', '#e8c08a', '#8fa9e0', '#5a86d8'],
  },
  1: {
    core: ['#ffe3fb', '#d873d8'],
    arms: ['#8a3fd0', '#c757e0', '#f08ad0', '#b18af0', '#6a7df0'],
  },
  2: {
    core: ['#e4fffb', '#4fc3c9'],
    arms: ['#2d8f9c', '#3fd0c4', '#9fe8d8', '#5fb4ee', '#4a78e0'],
  },
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function blend(list, t) {
  const at = Math.min(0.999, Math.max(0, t)) * (list.length - 1),
    i = Math.floor(at),
    a = rgb(list[i]),
    b = rgb(list[i + 1]);
  return a.map((v, k) => Math.round(v + (b[k] - v) * (at - i))).join();
}
function paintSimple(kind) {
  const { core, arms } = skies[kind],
    k = document.createElement('canvas'),
    g = k.getContext('2d'),
    mid = SIZE / 2;
  k.width = k.height = SIZE;
  const rnd = seeded(kind === 'all' ? 71 : 97 + kind * 31),
    bell = () => rnd() + rnd() + rnd() - 1.5;
  const puff = (x, y, r, color, alpha) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, 'rgba(' + color + ',' + alpha + ')');
    f.addColorStop(1, 'rgba(' + color + ',0)');
    g.fillStyle = f;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  // A point on a spiral arm: t is 0 at the core and 1 at the rim. Two arms are bright, two faint.
  const arm = (t, spread, lag = 0, faint = false) => {
    const r = (0.04 + 0.45 * t ** 0.9) * SIZE,
      a =
        (rnd() < 0.5 ? 0 : Math.PI) + (faint ? 1.45 : 0) + Math.log(r / (0.04 * SIZE)) * 1.75 - lag,
      s = spread * (0.2 + t * 1.1) * SIZE;
    return [mid + r * Math.cos(a) + bell() * s, mid + r * Math.sin(a) + bell() * s];
  };
  const hue = x => blend(arms, (x - mid * 0.14) / (SIZE * 0.86)),
    star = (x, y, color, alpha, s) => {
      g.fillStyle = 'rgba(' + color + ',' + alpha + ')';
      g.fillRect(x, y, s, s);
    };
  g.globalCompositeOperation = 'lighter';
  puff(mid, mid, SIZE * 0.48, blend(arms, 0.5), 0.1);
  puff(mid, mid, SIZE * 0.24, rgb(core[1]).join(), 0.34);
  // Soft gas, then knots that break the arms into clouds.
  for (let i = 0; i < 900; i++) {
    const t = rnd(),
      [x, y] = arm(t, 0.085, 0, i % 3 === 0);
    puff(x, y, (0.03 + rnd() * 0.06) * SIZE, hue(x), i % 3 ? 0.02 : 0.011);
  }
  for (let i = 0; i < 650; i++) {
    const t = rnd() ** 0.8,
      [x, y] = arm(t, 0.05, 0, i % 5 === 0);
    puff(x, y, (0.006 + rnd() * 0.02) * SIZE, hue(x), 0.03 + rnd() * 0.07);
  }
  // Dust lanes along the inner edge of each arm.
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1100; i++) {
    const [x, y] = arm(0.05 + rnd() * 0.85, 0.03, 0.26);
    puff(x, y, (0.005 + rnd() * 0.018) * SIZE, '0,0,0', 0.13);
  }
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 11000; i++) {
    const t = rnd(),
      [x, y] = arm(t, 0.13, 0, i % 4 === 0);
    star(
      x,
      y,
      rnd() < 0.3 ? '255,248,240' : hue(x),
      0.08 + rnd() ** 2 * 0.7,
      0.7 + rnd() ** 6 * 2.6,
    );
  }
  for (let i = 0; i < 1600; i++) {
    const r = rnd() ** 2 * 0.2 * SIZE,
      a = rnd() * tau;
    star(
      mid + r * Math.cos(a),
      mid + r * Math.sin(a),
      rgb(core[0]).join(),
      0.1 + rnd() * 0.4,
      0.8 + rnd(),
    );
  }
  for (let i = 0; i < 170; i++) {
    const [x, y] = arm(0.3 + rnd() * 0.7, 0.06);
    puff(x, y, 2 + rnd() * 8, rnd() < 0.55 ? hue(x) : '255,120,200', 0.42);
  }
  puff(mid, mid, SIZE * 0.13, rgb(core[0]).join(), 0.5);
  puff(mid, mid, SIZE * 0.05, rgb(core[0]).join(), 0.75);
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createRadialGradient(mid, mid, SIZE * 0.3, mid, mid, mid);
  edge.addColorStop(0, '#000');
  edge.addColorStop(1, '#0000');
  g.fillStyle = edge;
  g.fillRect(0, 0, SIZE, SIZE);
  return k;
}

const SHADER = `precision highp float;uniform float N;uniform vec3 L,M,R,C,D;uniform float seed;
float h(vec3 p){p=fract(p*.3183+vec3(.11,.17,.13)+seed*.01);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
float ridge(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*(1.-abs(2.*n(p)-1.));p=p*2.07+3.7;a*=.5;}return s;}
float star(vec2 u,float cell,float rare,float size){vec2 g=floor(u*cell),f=fract(u*cell);float r=h(vec3(g,cell));vec2 at=.2+.6*vec2(h(vec3(g,1.3)),h(vec3(g,2.7)));
 float d=length(f-at)/size;return r>rare?exp(-d*d*4.)*(.35+.65*h(vec3(g,5.1))):0.;}
void main(){
 // Face on, and mirrored so the arms trail when it turns with the planets.
 vec2 u=(gl_FragCoord.xy/N*2.-1.);u.x=-u.x;vec2 q=u;float bulge=length(u);
 vec2 bend=vec2(fbm(vec3(q*2.6,1.)),fbm(vec3(q*2.6,9.)))-.5,curl=vec2(fbm(vec3(q*9.,4.)),fbm(vec3(q*9.,12.)))-.5;
 vec2 p=q+bend*.13+curl*.045;float r=length(p),l=log(r+.03),th=atan(p.y,p.x)+l*2.35;
 vec3 along=vec3(cos(th)*2.,sin(th)*2.,l*2.6);
 float puff=fbm(vec3(p*5.5,2.)),fine=fbm(vec3(p*17.,5.)),dust=fbm(vec3(p*52.,8.)),flow=fbm(along*2.2+4.);
 float cloud=mix(flow,puff,.42),grain=.35+1.3*fine*(.55+.9*dust);
 float wave=.5+.5*cos(2.*th-.4),arm=pow(wave,mix(1.,2.3,smoothstep(.1,.8,r))),spur=pow(.5+.5*cos(4.*th+1.9+puff*4.),2.);
 float body=exp(-r*1.75)*smoothstep(1.06,.5,r+(puff-.5)*.5);
 float gas=(arm*1.2+spur*.4+.1)*smoothstep(.22,.78,cloud)*2.*grain;
 float thread=ridge(vec3(p*6.5,21.)+along*.7),hair=ridge(vec3(p*19.,31.)+along*1.3);
 float lane=smoothstep(.56,.8,thread*.68+hair*.32)*smoothstep(.04,.2,r)*(.3+.7*pow(.5+.5*cos(2.*th-1.5),1.2));
 float side=clamp(.5-u.x*.8+bend.x*.6,0.,1.);
 vec3 rim=mix(mix(L,M,smoothstep(.12,.5,side)),R,smoothstep(.45,.85,side));
 vec3 tint=mix(D,rim,smoothstep(.16,.5,r+(cloud-.5)*.3));
 vec3 col=tint*gas*body*2.2;
 col+=mix(rim,vec3(1.),.45)*pow(max(fine*1.5-.42,0.),2.)*(arm+.25*spur)*body*(.4+dust*1.6)*3.2;
 float knot=smoothstep(.66,.95,n(vec3(p*31.,3.))*.75+fine*.5)*(.3+1.4*dust)*arm*smoothstep(.2,.4,r)*smoothstep(1.02,.7,r);
 col+=mix(L*1.15+vec3(.25,.03,.12),R*1.1,smoothstep(.45,.75,side))*knot*1.1;
 col*=1.-.88*lane*(.45+.75*fine);col+=vec3(.17,.075,.035)*lane*body*.5;
 float glow=1.-.55*lane*smoothstep(.02,.14,bulge);
 col+=mix(D,C,smoothstep(.36,.03,bulge))*(exp(-bulge*bulge*26.)*.4+exp(-bulge*7.5)*.42)*glow*(.72+.55*fine);
 col+=C*exp(-bulge*bulge*190.)*.95+vec3(1.)*exp(-bulge*bulge*900.)*.6;
 float dense=clamp(arm*body*2.6*(.4+cloud)+exp(-r*4.)*.8,0.,1.);vec3 lit=mix(rim,vec3(1.,.97,.92),.62);
 col+=lit*(star(u,310.,1.-.6*dense,.42)*.55+star(u,170.,1.-.42*dense,.34)*.8+star(u,84.,1.-.2*dense,.24)*1.15+star(u,41.,1.-.1*dense,.15)*1.6)*(1.-.6*lane)*smoothstep(1.,.75,r);
 col+=mix(rim,vec3(1.),.35)*star(u,24.,1.-.13*dense,.3)*.3;
 col+=rim*pow(fbm(vec3(u*2.6,14.)),2.)*.16*smoothstep(1.,.3,length(u));
 col=1.-exp(-col*1.25);col=pow(col,vec3(1.08))*smoothstep(1.,.82,length(u));
 gl_FragColor=vec4(col,max(col.r,max(col.g,col.b)));
}`;
export const paints = {
  // left, middle, right, core, inner disc
  all: ['#b83fd6', '#7d6fd0', '#2f8fd8', '#ffe6bd', '#cf8a5a'],
  0: ['#a45a9a', '#b98a7a', '#5a86d8', '#fff0cf', '#e0a25e'],
  1: ['#8a35d8', '#d052d8', '#7a63f0', '#ffe6fb', '#cc6ac0'],
  2: ['#2ba89e', '#3fbfd0', '#4a7ce8', '#e8fffb', '#5fb8b0'],
};
export function paintGalaxy(kind) {
  try {
    const k = document.createElement('canvas');
    k.width = k.height = FINE;
    const gl = k.getContext('webgl', {
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      antialias: false,
    });
    if (!gl) return paintSimple(kind);
    const program = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'],
      [gl.FRAGMENT_SHADER, SHADER],
    ]) {
      const part = gl.createShader(type);
      gl.shaderSource(part, code);
      gl.compileShader(part);
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
      gl.attachShader(program, part);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
    const at = name => gl.getUniformLocation(program, name);
    gl.uniform1f(at('N'), FINE);
    gl.uniform1f(at('seed'), kind === 'all' ? 3 : kind * 5 + 8);
    paints[kind].forEach((c, i) =>
      gl.uniform3fv(
        at('LMRCD'[i]),
        rgb(c).map(v => v / 255),
      ),
    );
    gl.viewport(0, 0, FINE, FINE);
    // In strips, so a slower chip is never held up for long.
    gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < FINE; y += 150) {
      gl.scissor(0, y, FINE, 150);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.flush();
    }
    // Keep a plain picture and give the graphics context back.
    const out = document.createElement('canvas');
    out.width = out.height = FINE;
    out.getContext('2d').drawImage(k, 0, 0);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return out;
  } catch (e) {
    console.warn('Simple galaxy:', e.message);
    return paintSimple(kind);
  }
}

// Six planets, one for each orbit. Every galaxy shares their shapes and sizes, and gives
// them colors that suit its sun. BODY is the canvas width in planet radii.
export const BODY = 5;
export const planetSizes = [0.034, 0.05, 0.043, 0.058, 0.074, 0.052];
const tone = (h, by) =>
  'rgb(' +
  rgb(h)
    .map(v => Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by)))
    .join() +
  ')';
export function paintPlanet(j, color, r = 34) {
  const k = document.createElement('canvas'),
    g = k.getContext('2d'),
    m = (BODY * r) / 2;
  k.width = k.height = BODY * r;
  const rnd = seeded(11 + j * 7);
  const spot = (x, y, w, h, fill, turn = 0) => {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x * r, y * r, w * r, h * r, turn, 0, tau);
    g.fill();
  };
  const band = (y, h, fill, wave = 0) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(-r, (y - h) * r);
    g.bezierCurveTo(-r * 0.4, (y - h + wave) * r, r * 0.4, (y - h - wave) * r, r, (y - h) * r);
    g.lineTo(r, (y + h) * r);
    g.bezierCurveTo(r * 0.4, (y + h - wave) * r, -r * 0.4, (y + h + wave) * r, -r, (y + h) * r);
    g.fill();
  };
  const ring = (front, wide, flat, parts) => {
    for (const [at, line, fill] of parts) {
      g.strokeStyle = fill;
      g.lineWidth = line * r;
      g.beginPath();
      g.ellipse(0, 0, at * wide * r, at * flat * r, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
      g.stroke();
    }
  };
  const giant = [
      [1.55, 0.16, tone(color, 0.35)],
      [1.78, 0.13, tone(color, -0.15)],
      [2, 0.07, tone(color, 0.5)],
    ],
    thin = [
      [1.6, 0.05, tone(color, 0.6)],
      [1.75, 0.025, tone(color, 0.3)],
    ];
  g.translate(m, m);
  g.save();
  g.rotate(j === 3 ? -0.36 : 1.15);
  if (j === 3) ring(false, 1, 0.27, giant);
  if (j === 5) ring(false, 1, 0.3, thin);
  g.restore();
  g.save();
  g.beginPath();
  g.arc(0, 0, r, 0, tau);
  g.clip();
  g.fillStyle = color;
  g.fillRect(-r, -r, 2 * r, 2 * r);
  if (j === 0) {
    // Cratered rock
    spot(-0.3, 0.35, 0.7, 0.45, tone(color, -0.18), 0.5);
    for (let i = 0; i < 13; i++) {
      const x = rnd() * 1.8 - 0.9,
        y = rnd() * 1.8 - 0.9,
        s = 0.07 + rnd() * 0.17;
      spot(x, y, s, s, tone(color, -0.38));
      spot(x + 0.03, y + 0.03, s * 0.75, s * 0.75, tone(color, -0.12));
    }
  } else if (j === 1) {
    // Ocean world with land and cloud
    spot(-0.35, -0.25, 0.5, 0.32, tone(color, -0.42), 0.5);
    spot(0.42, 0.2, 0.38, 0.5, tone(color, -0.42), 0.3);
    spot(-0.2, 0.62, 0.4, 0.2, tone(color, -0.35));
    g.globalAlpha = 0.85;
    for (const [x, y, w, t] of [
      [-0.1, -0.6, 0.7, 0.1],
      [0.3, -0.1, 0.55, -0.25],
      [-0.45, 0.25, 0.5, 0.15],
      [0.2, 0.62, 0.6, -0.1],
    ])
      spot(x, y, w, 0.085, '#fff', t);
    g.globalAlpha = 1;
  } else if (j === 2) {
    // Desert with canyons and a polar cap
    spot(0.25, 0.25, 0.62, 0.3, tone(color, -0.25), -0.3);
    spot(-0.45, -0.05, 0.35, 0.2, tone(color, -0.3), 0.4);
    g.strokeStyle = tone(color, -0.5);
    g.lineWidth = 0.07 * r;
    g.beginPath();
    g.moveTo(-0.75 * r, 0.2 * r);
    g.quadraticCurveTo(-0.1 * r, -0.12 * r, 0.7 * r, 0.08 * r);
    g.stroke();
    spot(0, -0.98, 0.55, 0.24, '#fff8f2');
    spot(0.05, 1, 0.32, 0.12, '#fff8f2');
  } else if (j === 3) {
    // Ringed giant
    g.rotate(-0.36);
    for (const [y, h, b] of [
      [-0.62, 0.12, 0.3],
      [-0.25, 0.1, -0.16],
      [0.08, 0.13, 0.28],
      [0.42, 0.1, -0.2],
      [0.75, 0.14, 0.2],
    ])
      band(y, h, tone(color, b));
  } else if (j === 4) {
    // Storm giant
    g.rotate(0.14);
    for (const [y, h, b] of [
      [-0.78, 0.13, -0.25],
      [-0.45, 0.12, 0.45],
      [-0.17, 0.1, -0.32],
      [0.12, 0.13, 0.35],
      [0.42, 0.12, -0.28],
      [0.74, 0.14, 0.3],
    ])
      band(y, h, tone(color, b), 0.07);
    spot(0.3, 0.26, 0.3, 0.17, tone(color, -0.5));
    spot(0.3, 0.26, 0.22, 0.115, '#ffd9c2');
  } else {
    // Ice giant
    spot(0, -0.7, 1, 0.45, tone(color, 0.4));
    spot(0, 0.75, 1, 0.4, tone(color, -0.28));
    g.globalAlpha = 0.5;
    spot(-0.1, -0.1, 0.75, 0.07, '#fff', -0.1);
    spot(0.25, 0.18, 0.45, 0.05, '#fff', -0.1);
    g.globalAlpha = 1;
  }
  g.restore();
  g.save();
  g.rotate(j === 3 ? -0.36 : 1.15);
  if (j === 3) ring(true, 1, 0.27, giant);
  if (j === 5) ring(true, 1, 0.3, thin);
  g.restore();
  return k;
}
// Sunlight from the left and shadow on the right, turned to face each sun.
export function paintShade(r = 64) {
  const k = document.createElement('canvas'),
    g = k.getContext('2d');
  k.width = k.height = 2 * r;
  const f = g.createRadialGradient(r * 0.42, r, 0, r * 0.62, r, r * 1.42);
  f.addColorStop(0, 'rgba(255,250,235,.5)');
  f.addColorStop(0.3, 'rgba(255,250,235,0)');
  f.addColorStop(0.52, 'rgba(8,6,30,.12)');
  f.addColorStop(1, 'rgba(8,6,30,.88)');
  g.fillStyle = f;
  g.beginPath();
  g.arc(r, r, r, 0, tau);
  g.fill();
  return k;
}
