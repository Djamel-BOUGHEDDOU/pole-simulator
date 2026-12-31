/** The door of the Library. */
export default ({ T, box, curtain, sign }, d, g, b) => {
 const h = b.h;
for(const e of[-1,1])box(1.1,4.6,2.2,'#e3d3a0',e*2.7,2.2,1,g);box(6.5,.4,2.3,'#e3d3a0',0,4.7,1,g);const c=new T.Mesh(new T.PlaneGeometry(4.4,3.4),curtain(1,1,4,3));c.position.set(0,1.7,.8);g.add(c);const n=sign('المكتبة الرئيسية','Main Library',5.6,1.05);n.position.set(0,4,1.75);g.add(n);return 4
};
