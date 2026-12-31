/** The front all five schools share: glass hall, grey frame, navy sign with gold letters. g: local group, +z points outside. Returns where you stand in front of it. */
export const schoolDoor = ({ T, mat, box, sph, curtain, sign, flagM, TAN, CREAM, GREY }, d, g, b) => {
 const h = b.h;
 // glass hall, grey frame, navy sign with gold letters
  for(const e of[-1,1]){box(1,h+.4,1.3,CREAM,e*6.6,h/2,.5,g);box(.25,h+.2,.3,'#f1eee8',e*5.95,h/2,1.05,g,0)}box(14.2,1.9,1.5,TAN,0,h+.2,.5,g);
  const c=new T.Mesh(new T.PlaneGeometry(11.8,h-1.2),curtain(1,1,9,6));c.position.set(0,(h-1.2)/2,.75);g.add(c);
  for(const e of[-1,1])box(1.5,h*.66,.7,GREY,e*4.1,h*.33,1,g);box(9.7,1.5,.7,GREY,0,h*.66,1,g);
  const i=new T.Mesh(new T.PlaneGeometry(6.8,h*.6),curtain(1,1,6,4));i.position.set(0,h*.3,.95);g.add(i);box(2.6,2.5,.25,'#1a2230',0,1.25,1.05,g);for(const e of[-.62,.62])box(1.1,2.2,.1,'#5b7f9e',e,1.2,1.2,g,0);
  const n=sign(...d.sign,10.6,1.75);n.position.set(0,h+.2,1.32);g.add(n);box(11,2.05,.3,'#151b33',0,h+.2,1.12,g,0);for(const e of[-1,1]){const o=new T.Mesh(sph(.2),mat('#fbfaf4'));o.position.set(e*4.1,2.7,1.6);g.add(o)}box(13,.3,3,'#cfc6b6',0,-.02,2,g);if(d.flag){box(.12,5.4,.12,'#dfe2e6',0,h+3.6,-.2,g);const f=new T.Mesh(new T.PlaneGeometry(2.7,1.8,10,2),flagM);f.position.set(1.4,h+5.3,-.2);g.add(f)}return 3.6
};
