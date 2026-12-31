/** The door of the Auditorium. */
export default ({ box, sign }, d, g, b) => {
 const h = b.h;
box(5.4,3.6,3,'#c99a72',0,1.7,.4,g);box(4,2.6,.2,'#1f2a38',0,1.3,1.95,g);const n=sign('قاعة المحاضرات','Auditorium',4.8,.8);n.position.set(0,3.05,1.96);g.add(n);return 4
};
