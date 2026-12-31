/** The front all six residences share: triple portal, steps, two striped towers. */
export const residenceDoor = ({ box, two, label, NAVY }, d, g, b) => {
 const h = b.h;
const k=b.p.length<9&&0||1; // triple portal, steps, two striped towers
  for(const e of[-1,1]){const x=e*9.4;box(6.4,18,5,'#e6dfd0',x,8,-1.2,g);for(let i=0;i<6;i++)box(6.7,1.35,5.3,NAVY,x,2.6+i*2.75,-1.2,g);box(6.7,1.7,5.3,NAVY,x,17.2,-1.2,g);for(let i=0;i<5;i++)for(const q of[-1.6,1.6])box(.7,.75,.1,'#1d2430',x+q,4.1+i*2.75,1.42,g,0)}
  for(const x of[-6,-2.3,2.3,6])box(x==6||x==-6?1.4:1.1,7.4,2.6,NAVY,x,3.5,.2,g);box(13.4,1.9,2.9,NAVY,0,7.9,.2,g);box(13.8,.3,3.2,'#6b738c',0,8.95,.2,g);for(let i=0;i<11;i++)box(.42,.42,.1,'#d8a22e',-5.6+i*1.12,8,1.68,g,0);
  for(const x of[-4.1,0,4.1]){box(x?2.5:3.6,6.4,.2,'#e9e0c8',x,3.7,-1,g,0);box(x?.7:.9,6.4,.12,'#c98f2a',x,3.7,-.86,g,0);for(let i=0;i<3;i++)for(const q of[-.8,.8])box(.55,.9,.1,'#27313f',x+q*(x?1:1.4),2+i*2,-.84,g,0)}
  for(let i=0;i<6;i++)box(4,.2,.42,i%2?'#d9b49a':'#cda58a',0,.95-i*.18,1.7+i*.42,g);for(const e of[-1,1])box(.5,1.5,2.9,NAVY,e*2.3,.45,2.9,g);
  const l=label('معالمة '+d.n.slice(8)+' · '+d.n,'#565e78',7,1.1);l.position.set(0,6.4,1.6);g.add(l);return 5.6
};
