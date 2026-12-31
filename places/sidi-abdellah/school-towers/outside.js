/** The three office towers on the promenade: ochre frame around ribbon windows, dark slab beside it. One model for all, from photos. */
export default ({ T, H, sc, addSolid, box, bake, curtain, CREAM }) => {
const OCH='#cf9140',SLATE='#64636d',towerG=new T.PlaneGeometry(5,1.35),towerM=curtain(1,1,7,1,'#151d28');
for(const[x,z,a]of[[-184,-36,.62],[-64,20,.24],[59,18,-.13]]){const X=x/2,Z=z/2,y=H(X,Z),g=new T.Group();g.position.set(X,y,Z);g.rotation.y=-a;sc.add(g);box(6.6,26,7.6,OCH,-1.2,12,0,g);box(4.6,23.5,7.2,SLATE,3.6,10.8,-.2,g);box(.3,22.5,3.4,CREAM,5.9,10.6,-.2,g,0);
 for(const e of[-1,1]){box(5,22.6,.12,CREAM,-1.2,12.2,e*3.82,g,0);for(let i=0;i<8;i++){const q=new T.Mesh(towerG,towerM);q.position.set(-1.2,2.6+i*2.75,e*3.92);if(e<0)q.rotation.y=Math.PI;g.add(q)}for(let i=0;i<7;i++)box(.7,.8,.1,'#1f252e',3.7,3.2+i*2.9,e*3.6-.2,g,0)}for(let i=0;i<8;i++)box(.1,1.2,3,'#33485e',6.06,2.6+i*2.6,-.2,g,0);bake(g);const w=5,p=[[-w,-4],[w+1,-4],[w+1,4],[-w,4]].map(([u,v])=>[X+u*Math.cos(-a)+v*Math.sin(-a),Z-u*Math.sin(-a)+v*Math.cos(-a)]),xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);addSolid({p,h:25,y,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)})}
};
