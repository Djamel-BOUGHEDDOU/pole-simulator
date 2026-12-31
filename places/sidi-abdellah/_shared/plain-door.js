/** A plain door with a name, for buildings without a photo. */
export const plainDoor = ({ T, box, label, curtain }, d, g, b) => {
 const h = b.h;
 const c=d.colour;box(4.8,3.3,.5,'#e6dfd0',0,1.6,.15,g);const w=new T.Mesh(new T.PlaneGeometry(3.6,2.6),curtain(1,1,4,2));w.position.set(0,1.3,.45);g.add(w);box(5.6,.28,1.5,c,0,3.4,.7,g);const l=label(d.n,c,5.4,1);l.position.set(0,4.3,.42);g.add(l);return 2.2
};
