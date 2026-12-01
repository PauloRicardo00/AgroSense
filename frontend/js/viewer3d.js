
(function (global) {
  'use strict';

  const C = {
    body: 0x294d3e,
    bodyLight: 0x436b55,
    bodyDark: 0x1f3f32,
    engine: 0x3a4a3a,
    dark: 0x2f3a31,
    tire: 0x23272a,
    rim: 0xc9cfc3,
    light: 0xf3efd8,
    cream: 0xe9e5d3,
    header: 0x789783,
    reel: 0x54615c,
    glass: 0xa9c6c2,
    spot: 0xe03a3a
  };

  const ANCHORS = {
    trator: {
      alertaGeral: [0, 3.5, 0],
      motor: [1.3, 2.28, 0],
      hidraulica: [-1.75, 1.55, 0],
      transmissao: [0.2, 0.95, 0.5]
    },
    colheitadeira: {
      alertaGeral: [0.4, 4.15, 0],
      motor: [-1.9, 2.72, 0],
      hidraulica: [2.2, 1.4, 0.85],
      transmissao: [-0.9, 1.4, 0.98]
    },
    semeadora: {
      alertaGeral: [0, 2.75, 0],
      reservatorio: [-0.38, 2.18, 0],
      discos: [1.06, .34, 1.60]
    },
    plantadeira: {
      alertaGeral: [0, 2.8, 0],
      dosadores: [.48, 1.09, 1.47],
      linhas: [1.16, .32, 1.45]
    }
  };

  // Points on the outer faces of the modeled component, in model coordinates.
  const IMPLEMENT_SPOTS = {
    semeadora: {
      discos: [[1.06,.34,1.722], [1.06,.34,1.558]],
      reservatorio: [[-.38,2.18,0]]
    },
    plantadeira: {
      dosadores: [[.48,1.09,1.487], [.641,1.09,1.395]],
      linhas: [[1.06,.68,1.185]]
    }
  };

  const VIEWS = {
    trator: { target: [0, 1.3, 0], radius: 9.5, theta: 0.75, phi: 1.2, shadow: 9 },
    colheitadeira: { target: [0.4, 1.7, 0], radius: 12.5, theta: 0.75, phi: 1.2, shadow: 12 },
    semeadora: { target: [0, 1, 0], radius: 10, theta: 0.93, phi: 1.10, shadow: 10 },
    plantadeira: { target: [0, 1, 0], radius: 11, theta: 0.93, phi: 1.10, shadow: 11 }
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = (a) => {
    a = (a + Math.PI) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return a - Math.PI;
  };

  function std(color, extra) {
    const material = new THREE.MeshStandardMaterial(Object.assign(
      { color: color, roughness: 0.78, metalness: 0.08, flatShading: true }, extra || {}
    ));
    material.color.convertSRGBToLinear();
    return material;
  }

  function profile(parent, points, depth, x, y, z, color) {
    const shape = new THREE.Shape();
    points.forEach((p,i) => i ? shape.lineTo(p[0],p[1]) : shape.moveTo(p[0],p[1]));
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled:true, bevelThickness:.035, bevelSize:.035, bevelSegments:1, steps:1, curveSegments:1});
    const mesh = new THREE.Mesh(geo, std(color,{roughness:.53,metalness:.22}));
    mesh.position.set(x,y,z-depth/2); parent.add(mesh); return mesh;
  }

  function rod(parent, from, to, radius, color) {
    const a=new THREE.Vector3(...from), b=new THREE.Vector3(...to), delta=b.clone().sub(a);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,delta.length(),8),std(color,{metalness:.55,roughness:.48}));
    mesh.position.copy(a).add(b).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());parent.add(mesh);return mesh;
  }

  function cabin(parent, x, floor, width, depth, height) {
    const g=new THREE.Group();g.name='cabine';g.position.set(x,floor,0);parent.add(g);
    const back=-width/2, front=width/2, topFront=front-.17;
    for(const side of [-1,1]) {
      const z=side*depth/2;
      rod(g,[back,0,z],[back+.1,height,z*.92],.045,C.dark);
      rod(g,[front,0,z],[topFront,height,z*.92],.045,C.dark);
      const window=profile(g,[[back+.07,.12],[front-.06,.12],[topFront-.04,height-.08],[back+.14,height-.08]],.018,0,0,z,C.glass);
      window.material.dispose();window.material=std(C.glass,{transparent:true,opacity:.27,roughness:.18,metalness:.15,depthWrite:false});
      rod(g,[topFront,height*.75,z],[topFront+.15,height*.77,z+side*.3],.025,C.dark);
      box(g,.12,.22,.16,topFront+.15,height*.77,z+side*.32,C.dark);
      rod(g,[front-.1,.45,z+.025*side],[front-.1,.65,z+.025*side],.025,C.rim);
    }
    for(const xx of [back,front]) glass(g,.018,height-.12,depth-.12,xx,height/2,0);
    profile(g,[[back-.12,height],[front+.1,height],[front+.05,height+.13],[back-.06,height+.16]],depth+.15,0,0,0,C.bodyLight);
    box(g,.43,.12,.5,back+.4,.3,0,C.dark);box(g,.12,.48,.5,back+.16,.52,0,C.dark);
    rod(g,[front-.25,.15,0],[front-.32,.6,0],.035,C.dark);
    const steering=new THREE.Mesh(new THREE.TorusGeometry(.17,.025,6,16),std(C.dark));steering.position.set(front-.32,.63,0);steering.rotation.y=Math.PI/2;g.add(steering);
    return g;
  }

  function box(parent, w, h, d, x, y, z, color, extra) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, extra));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function cyl(parent, rt, rb, h, seg, x, y, z, color, rot) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), std(color));
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(m);
    return m;
  }

  function glass(parent, w, h, d, x, y, z) {
    return box(parent, w, h, d, x, y, z, C.glass, {
      transparent: true, opacity: 0.4, roughness: 0.2, flatShading: false, depthWrite: false
    });
  }

  function wheel(parent, r, w, x, z) {
    const g = new THREE.Group();
    g.name='roda-'+x+'-'+z;
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28), std(C.tire)));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.04, 20), std(C.rim)));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, w + 0.1, 12), std(C.dark)));
    const lugs = 20;
    const tread=new THREE.InstancedMesh(new THREE.BoxGeometry(r*.12,w*.6,r*.23),std(C.tire,{roughness:.96}),lugs*2);
    const dummy=new THREE.Object3D();
    for (let i = 0; i < lugs; i++) {
      const a = (i / lugs) * Math.PI * 2;
      for(const side of [-1,1]) {dummy.position.set(Math.cos(a)*r*1.02,side*w*.22,Math.sin(a)*r*1.02);dummy.rotation.set(0,-a,side*.5);dummy.updateMatrix();tread.setMatrixAt(i*2+(side===1?1:0),dummy.matrix);}
    }
    g.add(tread);
    const bolts=new THREE.InstancedMesh(new THREE.CylinderGeometry(r*.045,r*.045,.055,6),std(C.rim,{roughness:.4,metalness:.7}),16);
    for(let i=0;i<8;i++) for(const side of [-1,1]) {const a=i*Math.PI/4;dummy.position.set(Math.cos(a)*r*.32,side*(w/2+.055),Math.sin(a)*r*.32);dummy.rotation.set(0,0,0);dummy.updateMatrix();bolts.setMatrixAt(i*2+(side===1?1:0),dummy.matrix);}g.add(bolts);
    g.rotation.x = Math.PI / 2;
    g.position.set(x, r * 1.1, z);
    parent.add(g);
  }

  function buildTractor() {
    const g = new THREE.Group();
    wheel(g, 0.95, 0.6, -1.0, 1.05);
    wheel(g, 0.95, 0.6, -1.0, -1.05);
    wheel(g, 0.6, 0.42, 1.45, 0.9);
    wheel(g, 0.6, 0.42, 1.45, -0.9);

    box(g, 3.4, 0.5, 0.9, 0, 1.0, 0, C.dark);
    box(g, 0.25, 0.25, 2.1, -1.0, 1.05, 0, C.dark);
    box(g, 0.2, 0.2, 1.8, 1.45, 0.66, 0, C.dark);

    profile(g,[[0,0],[2,0],[2,.57],[1.72,.78],[.25,.94],[0,.78]],1.0,.2,1.25,0,C.body);
    box(g, 0.08, 0.62, 0.8, 2.22, 1.6, 0, C.dark);
    box(g, 0.08, 0.14, 0.2, 2.22, 1.95, 0.32, C.light);
    box(g, 0.08, 0.14, 0.2, 2.22, 1.95, -0.32, C.light);
    box(g, 0.25, 0.5, 0.8, 2.35, 1.0, 0, C.dark);
    cyl(g, 0.06, 0.06, 0.9, 10, 1.75, 2.55, 0.32, C.dark);

    box(g, 1.5, 0.12, 1.4, -0.55, 1.28, 0, C.dark);
    cabin(g,-.55,1.34,1.4,1.3,1.5);
    for(const side of [-1,1]) {
      for(let i=0;i<3;i++) box(g,.42,.07,.3,-.05,.62+i*.22,side*(.93-i*.05),C.dark);
      profile(g,[[-.8,0],[.8,0],[.66,.12],[-.65,.12]],.48,-1,2.1,side*1.05,C.body);
      for(let i=0;i<7;i++) box(g,.035,.32,.025,1.3+i*.1,1.7,side*.52,C.dark);
      rod(g,[-1.72,1.3,side*.25],[-2.2,.86,side*.45],.055,C.rim);
    }
    for(let i=0;i<8;i++) box(g,.03,.035,.75,2.27,1.35+i*.065,0,C.rim);

    box(g, 1.3, 0.08, 0.45, -1.0, 2.2, 1.05, C.body);
    box(g, 1.3, 0.08, 0.45, -1.0, 2.2, -1.05, C.body);
    box(g, 0.35, 0.5, 0.9, -1.7, 1.15, 0, C.bodyDark);
    box(g, 0.9, 0.08, 0.08, -2.0, 0.95, 0.35, C.dark);
    box(g, 0.9, 0.08, 0.08, -2.0, 0.95, -0.35, C.dark);
    inspectionParts(g,'trator');
    return g;
  }

  function buildHarvester() {
    const g = new THREE.Group();
    wheel(g, 0.9, 0.65, 0.8, 1.35);
    wheel(g, 0.9, 0.65, 0.8, -1.35);
    wheel(g, 0.55, 0.4, -2.0, 1.0);
    wheel(g, 0.55, 0.4, -2.0, -1.0);

    box(g, 3.0, 0.35, 1.3, 0, 1.0, 0, C.dark);
    box(g, 0.3, 0.3, 2.7, 0.8, 0.99, 0, C.dark);
    box(g, 0.2, 0.2, 2.0, -2.0, 0.6, 0, C.dark);

    profile(g,[[-1.7,0],[1.7,0],[1.6,1.1],[.8,1.5],[-1.4,1.5],[-1.7,1.2]],1.9,0,1.15,0,C.body);
    profile(g,[[-1,0],[1,0],[1.15,.62],[-1.15,.62]],1.7,-.6,2.7,0,C.bodyLight);
    box(g, 0.9, 1.1, 1.4, -1.9, 2.0, 0, C.engine);
    cyl(g, 0.07, 0.07, 1.0, 10, -2.1, 3.1, 0.45, C.dark);

    cyl(g, 0.1, 0.1, 2.8, 10, -0.2, 3.68, 0.95, C.cream, [0, 0, Math.PI / 2]);
    box(g, 0.3, 0.25, 0.25, 1.3, 3.6, 0.95, C.cream);

    cabin(g,1.25,2.62,1.4,1.5,1.2);
    for(let i=0;i<5;i++) box(g,.4,.06,.42,.3,1+i*.3,1.15,C.dark);
    for(const side of [-1,1]) {for(let i=0;i<10;i++) box(g,.04,.45,.03,-1.6+i*.12,2.15,side*.97,C.dark);box(g,.12,.14,.3,1.97,2.65,side*.55,C.light);}

    box(g, 1.1, 0.9, 1.6, 2.25, 1.45, 0, C.bodyDark);
    box(g, 0.9, 0.5, 4.4, 3.1, 0.9, 0, C.header);
    box(g, 1.0, 0.9, 0.08, 3.0, 1.1, 2.2, C.header);
    box(g, 1.0, 0.9, 0.08, 3.0, 1.1, -2.2, C.header);
    cyl(g,.08,.08,4.3,12,3.25,1.5,0,C.dark,[Math.PI/2,0,0]);
    for(let i=0;i<6;i++) {const a=i*Math.PI/3, x=3.25+Math.cos(a)*.46,y=1.5+Math.sin(a)*.46;
      rod(g,[x,y,-2.1],[x,y,2.1],.035,C.reel);
      for(const z of [-2,0,2]) rod(g,[3.25,1.5,z],[x,y,z],.025,C.reel);
      for(let j=0;j<12;j++) rod(g,[x,y,-2+j*.35],[x+.1,y-.14,-2+j*.35],.012,C.dark);
    }
    inspectionParts(g,'colheitadeira');
    return g;
  }

  function implementHose(parent, points, radius, color) {
    const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(12, points.length - 1), radius, 6, false), std(color)));
  }

  function implementFrame(width, wheelZ) {
    const model = new THREE.Group();
    box(model, .32, .20, width, -.66, .91, 0, C.bodyDark);
    box(model, .30, .20, width, .34, .88, 0, C.bodyDark);
    for (const z of [-1, 1]) {
      box(model, 1.24, .16, .17, -.16, .9, z, C.bodyLight);
      wheel(model, .49, .34, -.15, z * wheelZ);
      rod(model, [-.66, .9, z], [-2.47, .6, 0], .096, C.bodyLight);
      rod(model, [-1.72, .74, z * .42], [-.97, 1.35, z * .57], .061, C.dark);
      rod(model, [-1.4, .99, z * .48], [-.97, 1.35, z * .57], .036, C.rim);
      implementHose(model, [[-2.48,.67,z*.10],[-1.98,.80,z*.29],[-1.57,1.05,z*.50],[-1.20,1.34,z*.58]], .028, C.tire);
      const reinforcement = profile(model, [[-.23,0],[.28,0],[.12,.27]], .09, -.64, .99, z, C.header);
      reinforcement.name = 'reforco-do-chassi';
      cyl(model, .052, .052, .047, 6, -.67, 1.045, z, C.rim);
    }
    const hitch = new THREE.Mesh(new THREE.TorusGeometry(.14, .048, 8, 18), std(C.rim));
    hitch.rotation.x = Math.PI / 2;
    hitch.position.set(-2.50, .60, 0);
    model.add(hitch);
    rod(model, [-1.95,.76,0], [-1.95,.18,0], .052, C.dark);
    box(model, .23, .07, .21, -1.95, .17, 0, C.rim);
    return model;
  }

  function buildSeeder() {
    const model = implementFrame(5.3, 2.55);
    const hopper = new THREE.Group();
    hopper.name = 'reservatorio-semeadora';
    model.add(hopper);
    profile(hopper, [[-.86,1.08],[.02,1.08],[.45,1.91],[-1.17,1.91]], 4.56, 0, 0, 0, C.bodyLight);
    box(hopper, 1.68, .16, 4.7, -.36, 1.98, 0, C.cream);
    for (const z of [-1.6, -.55, .55, 1.6]) {
      box(hopper, 1.14, .066, .035, -.36, 2.08, z, C.bodyDark);
      box(hopper, .18, .076, .18, .03, 2.09, z + .2, C.dark);
    }
    for (const z of [-2.18, 2.18]) {
      profile(hopper, [[-.92,1.12],[-.03,1.12],[.40,1.87],[-1.13,1.87]], .075, 0, 0, z, C.bodyDark);
      box(hopper, .28, .25, .14, -.44, 1.66, z * 1.065, C.dark);
      cyl(hopper, .105, .105, .038, 13, -.44, 1.66, z * 1.11, C.rim, [Math.PI / 2, 0, 0]);
    }
    const platform = new THREE.Group();
    platform.name = 'plataforma-de-abastecimento';
    hopper.add(platform);
    box(platform, .40, .08, 3.85, .60, 1.10, 0, C.dark);
    rod(platform, [.81,1.55,-1.90], [.81,1.55,1.90], .023, C.rim);
    for (const z of [-1.90, 0, 1.90]) rod(platform, [.81,1.10,z], [.81,1.55,z], .022, C.rim);

    const ladder = new THREE.Group();
    ladder.name = 'escada-de-abastecimento';
    platform.add(ladder);
    const ladderZ = 2.72;
    box(platform, .40, .08, 1.02, .60, 1.10, 2.41, C.dark);
    for (const offset of [-.20, .20]) {
      rod(ladder, [.74,1.10,ladderZ+offset], [1.04,.42,ladderZ+offset], .026, C.bodyDark);
    }
    for (let step = 0; step < 3; step++) {
      box(ladder, .20, .052, .40, .80 + step * .10, .94 - step * .23, ladderZ, C.rim);
    }

    const openers = new THREE.Group();
    openers.name = 'discos-semeadora';
    model.add(openers);
    box(openers, .18, .14, 4.8, .57, .75, 0, C.header);
    for (let row = -5; row <= 5; row++) {
      const z = row * .41;
      const x = row % 2 ? .85 : 1.06;
      box(openers, .15, .18, .19, .02, 1.08, z, C.dark);
      implementHose(openers, [[.02,1.06,z],[.24,.90,z],[x-.08,.56,z],[x,.48,z]], .039, C.tire);
      rod(openers, [.62,.70,z], [x,.37,z], .036, C.rim);
      rod(openers, [x,.48,z], [x+.49,.22,z], .031, C.header);
      cyl(openers, .28, .28, .06, 20, x, .34, z, C.dark, [Math.PI / 2, 0, 0]);
      cyl(openers, .095, .095, .08, 12, x, .34, z, C.rim, [Math.PI / 2, 0, 0]);
      cyl(openers, .18, .18, .13, 14, x + .49, .22, z, C.tire, [Math.PI / 2, 0, 0]);
    }
    model.userData.inspection = {reservatorio: hopper, discos: openers};
    return model;
  }

  function buildPlanter() {
    const model = implementFrame(6.4, 2.77);
    const meters = new THREE.Group();
    meters.name = 'dosadores-plantadeira';
    model.add(meters);
    const rows = new THREE.Group();
    rows.name = 'linhas-plantadeira';
    model.add(rows);
    cyl(model, .083, .083, 5.86, 12, .24, 1.01, 0, C.rim, [Math.PI/2,0,0]);
    for (let row = 0; row < 8; row++) {
      const z = (row - 3.5) * .79;
      box(meters, .31, .39, .37, .45, 1.10, z, C.dark);
      profile(meters, [[-.26,0],[.23,0],[.37,.65],[-.34,.65]], .56, .43, 1.28, z, C.bodyLight);
      box(meters, .77, .11, .62, .45, 1.96, z, C.cream);
      box(meters, .135, .048, .115, .52, 2.04, z, C.dark);
      box(meters, .035, .26, .12, .746, 1.58, z, C.glass);
      cyl(meters, .147, .147, .058, 18, .48, 1.09, z+.21, C.rim, [Math.PI/2,0,0]);
      cyl(meters, .061, .061, .083, 8, .48, 1.09, z+.25, C.dark, [Math.PI/2,0,0]);
      implementHose(rows, [[.53,.96,z],[.71,.79,z],[.89,.58,z],[1.08,.42,z]], .032, C.tire);
      rod(rows, [.44,1.02,z-.105], [.96,.64,z-.105], .039, C.dark);
      rod(rows, [.44,.89,z+.105], [1.01,.53,z+.105], .039, C.rim);
      const springPoints = Array.from({length:49}, (_, index) => {
        const angle = index * Math.PI / 4;
        return [.83 + Math.cos(angle) * .033 + index * .001,
          .64 + index * .0034, z + Math.sin(angle) * .033];
      });
      implementHose(rows, springPoints, .006, C.rim);
      rod(rows, [.3, .87, z], [1.22, .42, z], .073, C.header);
      box(rows, .62, .10, .25, 1.06, .62, z, C.bodyDark);
      for (const side of [-1, 1]) {
        cyl(rows, .29, .29, .13, 18, 1.16, .32, z + side * .19, C.tire, [Math.PI / 2, 0, 0]);
        cyl(rows, .18, .18, .075, 16, 1.78, .20, z + side * .10, C.rim, [Math.PI / 2, 0, side * .15]);
      }
    }
    model.userData.inspection = {dosadores: meters, linhas: rows};
    return model;
  }

  const modelBuilders = {
    trator: buildTractor,
    colheitadeira: buildHarvester,
    semeadora: buildSeeder,
    plantadeira: buildPlanter
  };

  function inspectionParts(g,type) {
    const anchors=ANCHORS[type];
    g.userData.inspection={};
    Object.keys(anchors).filter(key => key !== 'alertaGeral').forEach(key=>{
      const a=anchors[key], part=new THREE.Group();part.name=key;part.userData.anchor=key;g.add(part);
      const y=key==='motor'?a[1]-.28:a[1];
      const housing=box(part,.52,.35,.55,a[0],y,a[2],C.engine,{metalness:.55,roughness:.5});
      housing.name=key+'-housing';
      for(let i=0;i<5;i++) box(part,.035,.39,.58,a[0]-.22+i*.11,y,a[2],C.dark);
      rod(part,[a[0]-.25,y,a[2]],[a[0]-.5,y-.3,a[2]],.045,C.rim);
      g.userData.inspection[key]=part;
    });
    let index=0;g.traverse(o=>{if(o.isMesh && !o.name)o.name='surface-'+index++;});
  }

  function shadowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    const grad = x.createRadialGradient(128, 128, 10, 128, 128, 126);
    grad.addColorStop(0, 'rgba(25,45,30,0.38)');
    grad.addColorStop(0.55, 'rgba(25,45,30,0.14)');
    grad.addColorStop(1, 'rgba(25,45,30,0)');
    x.fillStyle = grad;
    x.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  function MachineViewer(el, opts) {
    this.el = el;
    this.onInspect = opts.onInspect;
    this.type = Object.hasOwn(modelBuilders, opts.type) ? opts.type : 'trator';
    this.autoRotate = !!opts.autoRotate;
    this.inspecting = false;
    this.focusedAnchor = null;
    this.focusedPoint = null;
    this.motionQuery = global.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = this.motionQuery.matches;
    this._motionChange = e => { this.reducedMotion = e.matches; };
    this.motionQuery.addEventListener('change', this._motionChange);
    this.alive = true;
    this.failed = false;
    this.dragging = false;
    this.pauseUntil = 0;
    this.goal = null;
    this.spots = [];
    this.sig = null;
    this.last = 0;
    this._loop = this._loop.bind(this);

    if (!global.THREE) {
      this._fail('Não foi possível carregar o 3D. Confira a conexão com a internet.');
      return;
    }
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      this._fail('Este navegador não conseguiu iniciar o 3D.');
      return;
    }

    const view = VIEWS[this.type];
    this.view = view;
    this.anchors = ANCHORS[this.type];
    this.target = new THREE.Vector3(view.target[0], view.target[1], view.target[2]);
    this.theta = view.theta;
    this.phi = view.phi;
    this.radius = view.radius;
    this.minR = view.radius * 0.32;
    this.maxR = view.radius * 1.5;

    const r = this.renderer;
    r.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1;
    r.domElement.tabIndex = 0;
    r.domElement.setAttribute('aria-label', 'Modelo 3D da máquina. Use as setas do teclado para girar.');
    el.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb29a, 0.65));
    const sun = new THREE.DirectionalLight(0xfff5e6, 1.2);
    sun.position.set(6, 10, 5);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xdfeaf5, 0.35);
    fill.position.set(-6, 4, -5);
    this.scene.add(fill);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(view.shadow, view.shadow),
      new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(view.target[0], 0.01, 0);
    this.scene.add(floor);

    this.model = modelBuilders[this.type]();
    this.scene.add(this.model);

    this.spotGroup = new THREE.Group();
    this.scene.add(this.spotGroup);
    this.model.updateMatrixWorld(true);
    this.setIssues(opts.issues || []);
    if (this.spots.length) {
      const angle = this.visibleAngle(this.spots[0], this.target, this.radius, this.theta, this.phi);
      this.theta = angle?.theta ?? this.theta;
      this.phi = angle?.phi ?? this.phi;
    }

    this._bind();
    this._resize();
    this.raf = requestAnimationFrame(this._loop);
  }

  MachineViewer.prototype._fail = function (msg) {
    this.failed = true;
    this.alive = false;
    const p = document.createElement('p');
    p.className = 'stage-msg';
    p.textContent = msg;
    this.el.appendChild(p);
  };

  MachineViewer.prototype._bind = function () {
    const self = this;
    const c = this.renderer.domElement;

    this._down = function (e) {
      self.inspecting = true;
      self.dragging = true;
      self.focusedPoint = null;
      self.goal = null;
      self.lx = e.clientX;
      self.ly = e.clientY;
      try { c.setPointerCapture(e.pointerId); } catch (err) {   }
    };
    this._move = function (e) {
      if (!self.dragging) return;
      self.theta += (e.clientX - self.lx) * 0.008;
      self.phi = clamp(self.phi - (e.clientY - self.ly) * 0.006, 0.25, 1.5);
      self.lx = e.clientX;
      self.ly = e.clientY;
    };
    this._up = function () {
      self.dragging = false;
      self.pauseUntil = performance.now() + 2500;
    };
    this._wheel = function (e) {
      e.preventDefault();
      self.inspecting = true;
      self.goal = null;
      self.radius = clamp(self.radius * (1 + Math.sign(e.deltaY) * 0.08), self.minR, self.maxR);
    };
    this._key = function (e) {
      const step = 0.12;
      if (e.key === 'ArrowLeft') self.theta -= step;
      else if (e.key === 'ArrowRight') self.theta += step;
      else if (e.key === 'ArrowUp') self.phi = clamp(self.phi - step, 0.25, 1.5);
      else if (e.key === 'ArrowDown') self.phi = clamp(self.phi + step, 0.25, 1.5);
      else if (e.key === '+' || e.key === '=') self.radius=clamp(self.radius*.9,self.minR,self.maxR);
      else if (e.key === '-') self.radius=clamp(self.radius*1.1,self.minR,self.maxR);
      else return;
      e.preventDefault();
      if (e.key.startsWith('Arrow')) self.focusedPoint = null;
      self.goal = null;
      self.inspecting = true;
      self.pauseUntil = performance.now() + 2500;
    };

    c.addEventListener('pointerdown', this._down);
    c.addEventListener('pointermove', this._move);
    c.addEventListener('pointerup', this._up);
    c.addEventListener('pointercancel', this._up);
    c.addEventListener('wheel', this._wheel, { passive: false });
    c.addEventListener('keydown', this._key);

    if (global.ResizeObserver) {
      this._ro = new ResizeObserver(function () { self._resize(); });
      this._ro.observe(this.el);
    }
  };

  MachineViewer.prototype._resize = function () {
    const w = this.el.clientWidth || 1;
    const h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? Math.min(65, 38 * h / w) : 38;
    this.camera.updateProjectionMatrix();
  };

  const MARKER_DIAMETER = 16;
  const MARKER_OUTLINE_FRACTION = 2 * (.145 + .035);

  function createAlertMarkerTexture(THREE, {color, size = 128}) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    const hex = new THREE.Color(color).getHex();
    const rgb = [hex >> 16 & 255, hex >> 8 & 255, hex & 255];
    const hot = rgb.map(channel => Math.round(channel + (255 - channel) * .38));
    const center = size / 2;
    const coreRadius = size * .145;
    const outlineRadius = coreRadius + Math.max(2, size * .035);
    const haloRadius = size * .46;
    const radial = (from, to) => context.createRadialGradient(center, center, from, center, center, to);

    function circle(radius, fill) {
      context.beginPath();
      context.arc(center, center, radius, 0, Math.PI * 2);
      context.fillStyle = fill;
      context.fill();
    }

    const halo = radial(outlineRadius * .9, haloRadius);
    for (const [stop, opacity] of [[0,.86],[.28,.48],[.55,.19],[.82,.045],[1,0]]) {
      halo.addColorStop(stop, `rgba(${rgb.join(',')},${opacity})`);
    }
    circle(haloRadius, halo);
    circle(outlineRadius, 'rgba(15,20,24,.88)');

    const core = radial(0, coreRadius);
    core.addColorStop(0, `rgb(${hot.join(',')})`);
    core.addColorStop(.68, `rgb(${rgb.join(',')})`);
    core.addColorStop(1, `rgb(${rgb.join(',')})`);
    circle(coreRadius, core);

    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return texture;
  }

  MachineViewer.prototype.setIssues = function (issues) {
    if (this.failed) return;
    const sig = JSON.stringify(issues.map(({anchor, level, part, description}) => [anchor, level, part, description]));
    if (sig === this.sig) return;
    this.sig = sig;

    this.spots.forEach(function (s) {
      s.marker.material.map.dispose();
      s.marker.material.dispose();
      if (s.label.parentNode) s.label.parentNode.removeChild(s.label);
    });
    this.spotGroup.clear();
    this.spots = [];

    const self = this;
    issues.forEach(function (issue) {
      const a = self.anchors[issue.anchor];
      if (!a || issue.anchor === 'alertaGeral') return;
      const marker = new THREE.Sprite(new THREE.SpriteMaterial({
        map: createAlertMarkerTexture(THREE, {color: issue.level === 2 ? 0xef4444 : 0xf59e0b}),
        transparent: true, toneMapped: false, depthTest: false, depthWrite: false
      }));
      // The visibility ray is authoritative; the billboard must not sink into the mounting surface.
      marker.renderOrder = 10;
      const points = self.inspectionPoints(issue.anchor);
      marker.position.copy(points[0]);
      self.spotGroup.add(marker);

      const label = document.createElement('button');
      label.type='button';
      label.className = 'spot-label ' + (issue.level === 2 ? 'spot-open' : 'spot-acknowledged');
      label.style.pointerEvents='auto';
      label.style.border='1px solid currentColor';
      label.addEventListener('click',()=>self.focus(issue.anchor));
      label.textContent = issue.part;
      const description = issue.description || (issue.level === 2 ? 'Crítico' : 'Atenção');
      label.title = description;
      label.setAttribute('aria-label', issue.part + '. ' + description);
      self.el.appendChild(label);

      self.spots.push({ marker, label, points, anchor: issue.anchor });
    });
  };

  MachineViewer.prototype.inspectionPoints = function (anchorKey) {
    const housing = this.model.userData.inspection?.[anchorKey]?.getObjectByName(anchorKey + '-housing');
    if (housing) {
      return [[0,0,.306],[0,.207,0],[.276,0,.15],[-.276,0,.15],[0,0,-.306]]
        .map(point => housing.localToWorld(new THREE.Vector3(...point)));
    }
    return (IMPLEMENT_SPOTS[this.type]?.[anchorKey] || [this.anchors[anchorKey]])
      .map(point => this.model.localToWorld(new THREE.Vector3(...point)));
  };

  MachineViewer.prototype.focus = function (anchorKey) {
    if (this.failed) return;
    const a = this.anchors[anchorKey];
    if (!a) return;
    if (anchorKey === 'alertaGeral') {
      this.setAutoRotate(false);
      if (this.onInspect) this.onInspect(anchorKey);
      this.resetView();
      return;
    }
    this.inspecting = true;
    this.focusedAnchor = anchorKey;
    this.autoRotate = false;
    if (this.onInspect) this.onInspect(anchorKey);
    Object.entries(this.model.userData.inspection || {}).forEach(([key,group])=>group.traverse(o=>{if(o.material && o.material.emissive) {o.material.emissive.setHex(key===anchorKey?0x789783:0x000000);o.material.emissiveIntensity=key===anchorKey?.12:0;}}));
    const spot = this.spots.find(item => item.anchor === anchorKey);
    const points = spot?.points || this.inspectionPoints(anchorKey);
    const ray = new THREE.Raycaster();
    const direction = new THREE.Vector3();
    const currentPoint = spot?.marker.visible
      ? spot.marker.position.clone()
      : this.visibleSpot({points}, this.camera.position, ray, direction);
    let target = currentPoint || points[0];
    const offset = this.camera.position.clone().sub(target);
    const theta = Math.atan2(offset.z, offset.x);
    const phi = Math.atan2(Math.hypot(offset.x, offset.z), offset.y);
    const radius = Math.max(2.4, this.view.radius * .34);
    let angle = {theta, phi};
    if (!currentPoint) {
      for (const point of points) {
        const exposedAngle = this.visibleAngle({points:[point]}, point, radius, theta, phi);
        if (!exposedAngle) continue;
        target = point;
        angle = exposedAngle;
        break;
      }
    }
    this.focusedPoint = target.clone();
    this.goal = {...angle, radius, target};
    this.pauseUntil = performance.now() + 6000;
  };

  MachineViewer.prototype.resetView = function () {
    if (this.failed) return;
    const v = this.view;
    this.inspecting = false;
    this.focusedAnchor = null;
    this.focusedPoint = null;
    Object.values(this.model.userData.inspection || {}).forEach(group=>group.traverse(o=>{if(o.material?.emissive)o.material.emissive.setHex(0x000000);}));
    const target = new THREE.Vector3(...v.target);
    const angle = this.spots.length && this.visibleAngle(this.spots[0], target, v.radius, v.theta, v.phi);
    this.goal = {theta:angle?.theta ?? v.theta, phi:angle?.phi ?? v.phi, radius:v.radius, target};
  };

  MachineViewer.prototype.setAutoRotate = function (on) {
    this.autoRotate = !!on;
    if (on) {
      this.inspecting = false;
      this.focusedPoint = null;
    }
  };

  MachineViewer.prototype._loop = function (now) {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this._loop);
    const dt = Math.min((now - (this.last || now)) / 1000, 0.1);
    this.last = now;
    if (document.hidden || !this.el.getClientRects().length) return;

    if (this.goal) {
      const g = this.goal;
      const k = this.reducedMotion ? 1 : 1 - Math.pow(0.001, dt);
      this.theta += wrap(g.theta - this.theta) * k;
      this.phi += (g.phi - this.phi) * k;
      this.radius += (g.radius - this.radius) * k;
      this.target.lerp(g.target, k);
      if (Math.abs(wrap(g.theta - this.theta)) < 0.003 &&
          Math.abs(g.phi - this.phi) < 0.003 &&
          Math.abs(g.radius - this.radius) < 0.02) {
        this.theta = g.theta;
        this.phi = g.phi;
        this.radius = g.radius;
        this.target.copy(g.target);
        this.goal = null;
      }
    } else if (this.autoRotate && !this.inspecting && !this.reducedMotion && !this.dragging && now > this.pauseUntil) {
      this.theta += dt * 0.35;
    }

    const sp = Math.sin(this.phi);
    this.camera.position.set(
      this.target.x + this.radius * sp * Math.cos(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * sp * Math.sin(this.theta)
    );
    this.camera.lookAt(this.target);

    this.camera.updateMatrixWorld();
    this._placeLabels();
    this.renderer.render(this.scene, this.camera);
  };

  MachineViewer.prototype.visibleSpot = function (spot, origin, ray, direction) {
    return spot.points.find(point => {
      direction.copy(point).sub(origin);
      ray.far = Math.max(0, direction.length() - .006);
      ray.set(origin, direction.normalize());
      return !ray.intersectObject(this.model, true).length;
    });
  };

  MachineViewer.prototype.visibleAngle = function (spot, target, radius, theta, phi) {
    const ray = new THREE.Raycaster();
    const direction = new THREE.Vector3();
    const origin = new THREE.Vector3();
    for (const offset of [0,.36,-.36,.72,-.72,1.18,-1.18,Math.PI/2,-Math.PI/2,Math.PI]) {
      const heading = theta + offset;
      for (const tilt of [phi,.95,1.35,1.52]) {
        const horizontal = radius * Math.sin(tilt);
        origin.set(horizontal * Math.cos(heading), radius * Math.cos(tilt), horizontal * Math.sin(heading)).add(target);
        if (this.visibleSpot(spot, origin, ray, direction)) return {theta:heading, phi:tilt};
      }
    }
    return null;
  };

  MachineViewer.prototype._placeLabels = function () {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    const v = new THREE.Vector3();
    const camera = this.camera;
    const occupied = [];
    const ray = new THREE.Raycaster();
    const direction = new THREE.Vector3();
    this.spots.forEach(s => {
      const focused = this.focusedPoint && s.anchor === this.focusedAnchor;
      const visiblePoint = this.visibleSpot(focused ? {points:[this.focusedPoint]} : s, camera.position, ray, direction);
      s.marker.visible = false;
      if (!visiblePoint) {
        s.label.style.display = 'none';
        return;
      }
      v.copy(visiblePoint).project(camera);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x)>1 || Math.abs(v.y)>1) {
        s.label.style.display = 'none';
        return;
      }
      const depth = -v.copy(visiblePoint).applyMatrix4(camera.matrixWorldInverse).z;
      const worldUnitsPerPixel = 2 * depth * Math.tan(camera.fov * Math.PI / 360) / (camera.zoom * h);
      s.marker.position.copy(visiblePoint);
      s.marker.scale.setScalar(worldUnitsPerPixel * MARKER_DIAMETER / MARKER_OUTLINE_FRACTION);
      s.marker.visible = true;
      v.copy(visiblePoint).project(camera);
      s.label.style.display = '';
      const width = s.label.offsetWidth;
      const height = s.label.offsetHeight;
      const x = (v.x * .5 + .5) * w;
      const y = (-v.y * .5 + .5) * h;
      const left = clamp(x + 14 + width <= w ? x + 14 : x - width - 14, 4, w - width - 4);
      const minTop = 6;
      const maxTop = Math.max(minTop, h - height - 72);
      let top = clamp(y - height / 2, minTop, maxTop);
      for (const other of occupied) {
        if (left < other.right && left + width > other.left && top < other.bottom && top + height > other.top)
          top = other.bottom + 4;
      }
      if (top > maxTop) {
        s.label.style.display = 'none';
        return;
      }
      occupied.push({left, right:left + width, top, bottom:top + height});
      s.label.style.left = left + 'px';
      s.label.style.top = top + 'px';
    });
  };

  MachineViewer.prototype.destroy = function () {
    this.alive = false;
    this.motionQuery.removeEventListener('change', this._motionChange);
    if (this.failed) {
      this.el.textContent = '';
      return;
    }
    cancelAnimationFrame(this.raf);
    if (this._ro) this._ro.disconnect();
    const c = this.renderer.domElement;
    c.removeEventListener('pointerdown', this._down);
    c.removeEventListener('pointermove', this._move);
    c.removeEventListener('pointerup', this._up);
    c.removeEventListener('pointercancel', this._up);
    c.removeEventListener('wheel', this._wheel);
    c.removeEventListener('keydown', this._key);
    this.scene.traverse(function (o) {
      if (o.geometry && !o.isSprite) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
    this.renderer.dispose();
    if (this.renderer.forceContextLoss) this.renderer.forceContextLoss();
    this.el.textContent = '';
  };

  global.MachineViewer = MachineViewer;
})(window);
