/** White roof behind every restaurant. */
export default ({ CAMPUS, box }) => {
for(let i=0;i<6;i++){const x=(205+[-566,-425,-285,-142,0,146][i])/2,z=(228+[54,41,26,12,0,-16][i])/2,o=CAMPUS.b.filter(b=>b.k=='dir').reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)?b:a),m=box(15.5,2.4,10,'#fbfbf8',x,o.y+9.1,z);m.rotation.y=.1}
};
