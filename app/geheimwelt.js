// Kleine Geheimnisse – orthografische Bühne. Maße in Metern, y zeigt nach oben.
// Die Wände auf der Kameraseite klappen aus dem Bild.
(() => {
  const tau = Math.PI*2, sin=Math.sin, cos=Math.cos;
  const gold='#e6ac58', wood='#965338', dark='#482738', cream='#ffe3ac', green='#31867a';
  function tint(hex,k) {
    return '#'+hex.slice(1).match(/../g).map(s=>Math.min(255,Math.round(parseInt(s,16)*k)).toString(16).padStart(2,'0')).join('');
  }
  window.kgScene = (canvas,room,angle,zoom,focus,n,tilt) => {
    const ctx=canvas.getContext('2d'), W=canvas.width,H=canvas.height;
    const c=cos(angle),s=sin(angle),rise=sin(tilt),up=cos(tilt);
    const scale=Math.min(W/13.6,H/(13.6*rise+4.8*up))*zoom;
    const depth=(x,z)=>s*x+c*z;
    let X=W/2,Y=H*.5+scale*1.52*up;
    function p(x,z,y=0) { return [X+scale*(c*x-s*z),Y+scale*(depth(x,z)*rise-y*up)]; }
    const items=[],lights=[],hits=[];
    // Die unsichtbare Farbkarte folgt der tatsächlichen Silhouette und Verdeckung.
    const mask=canvas.kgMask||(canvas.kgMask=document.createElement('canvas'));
    mask.width=W;mask.height=H;
    const pick=mask.getContext('2d',{willReadFrequently:true});
    let picking=false;
    function item(id,x,z,y,w,d,paint) {
      items.push({id,x,z,y,w,d,paint});
    }
    function poly(points,color,edge=false) {
      ctx.beginPath();
      points.forEach(([u,v])=>ctx.lineTo(u,v));
      ctx.closePath();
      if(picking){
        pick.beginPath();points.forEach(([u,v])=>pick.lineTo(u,v));pick.closePath();pick.fill();pick.stroke();
      }
      ctx.fillStyle=color;ctx.fill();
      if(edge){ctx.strokeStyle='#30183455';ctx.lineWidth=Math.max(.65,scale*.014);ctx.stroke();}
    }
    function grad(a,b,col,k=.63){
      const g=ctx.createLinearGradient(...a,...b);
      g.addColorStop(0,col);g.addColorStop(1,tint(col,k));return g;
    }
    function box(x,z,y,w,d,h,col) {
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
      const ring=t=>corners.map(([i,j])=>p(x+i*w/2,z+j*d/2,t));
      const a=ring(y),b=ring(y+h);
      if(h)for(const i of [s>0?1:3,c>0?2:0]){
        const j=(i+1)%4;
        poly([b[i],b[j],a[j],a[i]],grad(b[i],a[i],tint(col,i%2?.74:.93)),true);
      }
      poly(b,grad(b[0],b[2],tint(col,1.22),.78),!!h);
    }
    function oval(x,z,y,w,d,col) {
      poly(Array.from({length:36},(_,i)=>p(x+w*cos(i*tau/36)/2,z+d*sin(i*tau/36)/2,y)),col);
    }
    function lathe(x,z,y,col,...rings) {
      let last;
      for(const [h,r] of rings){
        const pts=Array.from({length:21},(_,i)=>p(x+r*cos(i*tau/20),z+r*sin(i*tau/20),y+h));
        if(last)for(let i=0;i<20;i++){
          const a=(i+.5)*tau/20;
          if(depth(cos(a),sin(a))>=0) poly([last[i],last[i+1],pts[i+1],pts[i]],tint(col,.81-.31*cos(a+angle)),true);
        }
        last=pts;
      }
      poly(last,tint(col,1.13));
    }
    function line(a,b,r,col) {
      if(picking){
        pick.beginPath();pick.moveTo(...p(...a));pick.lineTo(...p(...b));pick.lineWidth=Math.max(6,r*scale);pick.stroke();pick.lineWidth=2;
      }
      ctx.beginPath();ctx.moveTo(...p(...a));ctx.lineTo(...p(...b));ctx.lineWidth=r*scale;ctx.lineCap='round';ctx.strokeStyle=col;ctx.stroke();
    }
    function glow(u,v,r,col) {
      const g=ctx.createRadialGradient(u,v,0,u,v,r);
      g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
      ctx.fillStyle=g;ctx.fillRect(u-r,v-r,2*r,2*r);
    }
    function lamp(x,z,y) {
      lathe(x,z,y,gold,[0,.27],[.09,.24],[.14,.055],[.84,.045]);
      lathe(x,z,y,'#ffb456',[.64,.42],[.69,.43],[1.18,.24]);
      lights.push(p(x,z,y+.8));
    }
    function plant(x,z,y,k=1) {
      lathe(x,z,y,'#c46547',[0,.24*k],[.54*k,.34*k],[.6*k,.38*k]);
      oval(x,z,y+.61*k,.64*k,.64*k,dark);
      for(let i=0;i<19;i++){
        const a=i*2.4,r=k*(.36+i%5*.1),h=k*(1.9-i%5*.21);
        const leaf=(f,t,b)=>p(x+cos(a)*r*f+sin(a)*t*k,z+sin(a)*r*f-cos(a)*t*k,y+b*k+f*(h-.55*k));
        poly([leaf(0,0,.54),leaf(.55,.14,.82),leaf(1,0,.55),leaf(.6,-.13,.61)],i%2?'#468c6c':'#185962',true);
        poly([leaf(0,0,.54),leaf(.55,.14,.82),leaf(1,0,.55)],i%3?'#7fa859':'#58ae87');
      }
    }
    // Rosmarin mit verholzten Trieben und paarigen Nadeln
    function rosemary(x,z){
      lathe(x,z,0,'#a64936',[0,.47],[.74,.65],[.78,.7],[.93,.7]);
      lathe(x,z,.6,gold,[0,.64],[.045,.65]);
      oval(x,z,.95,1.31,1.31,dark);
      for(let j=0;j<21;j++){
        const a=j*2.39,r=.89*Math.sqrt(j/21);
        const point=t=>[x+cos(a)*r*t,z+sin(a)*r*t,.91+t*(1.71-r*.94+.12*sin(j))];
        line(point(0),point(1),.027,wood);
        for(let i=1;i<=9;i++){
          const base=point(i/10);
          for(const k of [-1,1]){
            const [u,v,h]=base;
            const b=a+k*1.22;
            line(base,[u+.19*cos(b),v+.19*sin(b),h+.17],.047,['#357567','#739765','#acc675'][(i+j)%3]);
          }
        }
      }
      if(n===5)for(let i=0;i<20;i++){
        const pt=t=>[x+.29*cos(t),z+.68,1.14+.29*sin(t)];
        line(pt(i*tau/20),pt((i+1)*tau/20),.065,gold);
        if(i%5===0)line([x,z+.68,1.14],pt(i*tau/20),.05,gold);
      }
    }
    function table(x,z,w,d,h) {
      for(const i of [-1,1])for(const j of [-1,1]) {
        const a=x+i*(w/2-.16),b=z+j*(d/2-.16);
        lathe(a,b,0,wood,[0,.09],[.12,.13],[.23,.08],[h,.14]);
      }
      box(x,z,h-.31,w-.15,d-.16,.21,dark);
      box(x,z,h-.13,w,d,.13,wood);
    }
    function books(x,z,y,count) {
      for(let i=0;i<count;i++){
        const a=x+i*.2,h=.44+.16*sin(i*7.7);
        box(a,z,y,.186,.39,h,[green,'#b84c43',gold,'#546394',cream][i%5]);
        box(a,z,y+h*.75,.19,.405,.035,gold);
      }
    }
    function chest(x,z,w,h,col,rows) {
      box(x,z,.1,w,1,h-.1,col);
      for(let i=0;i<rows;i++){
        const t=(h-.16)/rows;
        box(x,z+.52,.14+t*i,w-.15,.08,t-.07,tint(col,1.3));
        for(const j of [-1,1])box(x+j*w*.29,z+.6,.1+t*(i+.5),.17,.09,.09,gold);
      }
      box(x,z,h,w+.14,1.11,.1,wood);
    }
    const spots=room===0?['book','desk','piano','score','door']:room===1?['pot','fountain','flowers']:['safe','scope','stars','map'];
    if(room===0){
      item('book',-3.45,-3.22,2.4,2.6,1,(x,z)=>{
        box(x,z-.32,0,2.7,.12,3.35,dark);
        for(let i=0;i<5;i++){
          box(x,z,i*.81,2.7,.8,.1,wood);
          if(i<4)books(x-1.09,z+.12,i*.81+.1,12-i%3);
        }
        for(const j of [-1,1])box(x+j*1.31,z,0,.13,.8,3.36,wood);
        plant(x-.72,z,3.35,.48);
      });
      item('desk',.2,-2.61,1.45,3.3,1.6,(x,z)=>{
        table(x,z,3.4,1.55,1.25);
        lamp(x-1.12,z-.16,1.25);
        box(x+.16,z,1.26,.94,.71,.04,cream);
        for(let j=0;j<5;j++)box(x+.12,z-.21+j*.09,1.31,.54,.014,0,wood);
        box(x+1.12,z,1.25,.78,.62,.44,dark);
        box(x+1.12,z,1.58,.81,.65,.06,gold);
        box(x+1.12,z+.33,1.45,.14,.04,.18,gold);
        if(n>=2){
          box(x+1.12,z-.3,1.69,.81,.1,.56,wood);
          box(x+1.12,z,1.7,.67,.53,.025,'#772644');
        }
      });
      item('piano',-3.15,1.62,1.72,3.1,1.5,(x,z)=>{
        box(x,z-.28,0,3.1,.81,2.14,dark);
        box(x,z-.28,2.12,3.26,.95,.12,wood);
        table(x,z+.45,3.08,.83,1.18);
        if(n<3)box(x,z+.44,1.17,3.04,.78,.15,wood);
        else for(let i=0;i<21;i++)box(x-1.4+i*.14,z+.45,1.18,.132,.62,.07,cream);
        if(n>=3)for(let i=0;i<20;i++)if(![2,6].includes(i%7))box(x-1.33+i*.14,z+.34,1.25,.076,.4,.06,dark);
        for(const j of [-1,1])box(x+j*.35,z+.16,1.29,.67,.085,.58,cream);
        plant(x-1,z,2.24,.55);
      });
      item('score',.9,1.67,1,1.9,1.5,(x,z)=>{
        table(x,z,2,1.35,.77);
        for(let i=0;i<2;i++)box(x-.19+i*.55,z,.78,.54,.86,.06,cream);
        for(let j=0;j<5;j++)for(const a of [-.19,.36])line([x+a-.19,z-.16+j*.07,.85],[x+a+.19,z-.16+j*.07,.85],.013,dark);
        for(let i=0;i<8;i++)oval(x-.4+i*.13,z+.09*cos(i*4),.87,.063,.078,dark);
        lathe(x-.7,z-.26,.78,green,[0,.13],[.29,.16]);
      });
      item('door',3.43,-3.43,2,2,.6,(x,z)=>{
        box(x,z,0,2,.36,3.56,wood);
        box(x,z+.19,0,1.68,.1,3.39,green);
        for(let i=0;i<2;i++)box(x,z+.26,.25+i*1.54,1.31,.07,1.28,'#24565a');
        box(x+.57,z+.38,1.54,.18,.18,.2,gold);
      });
    }
    if(room===1){
      item('pot',-3.52,1.56,1.5,2,2,rosemary);
      item('fountain',.16,-.55,2,3,3,(x,z)=>{
        lathe(x,z,0,'#86a194',[0,1.52],[.26,1.4],[.59,1.62],[.69,1.65]);
        oval(x,z,.71,2.95,2.95,'#48bdc2');
        for(let i=0;i<8;i++)oval(x+cos(i*4),z+sin(i*4),.72,.38,.32,green);
        lathe(x,z,.72,gold,[0,.47],[.23,.3],[.85,.13],[1.14,.86],[1.22,.84]);
        oval(x,z,1.96,1.55,1.55,'#8de6da');
        if(n>=7)for(let i=0;i<8;i++){
          const a=i*tau/8;
          for(let j=0;j<7;j++){
            const pt=t=>[cos(a)*(.79+t*.42),sin(a)*(.79+t*.42),1.96-1.22*t*t+.06*t];
            line(pt(j/7),pt((j+1)/7),.033,'#bcfffa');
          }
        }
        lathe(x,z,1.96,gold,[0,.08],[.25,.25],[.52,.04]);
      });
      item('flowers',3.65,1.12,1.76,1.45,3,(x,z)=>{
        table(x,z,1.52,3.54,.91);
        for(let j=0;j<3;j++){
          const b=z-1.14+j*1.14;
          plant(x,b,.91,.53);
          for(let i=0;i<[5,2,7][j];i++){
            const a=x+.43*cos(i*2.39),d=b+.41*sin(i*2.39),h=1.94+i%3*.16;
            line([x,b,1.2],[a,d,h],.034,green);
            lathe(a,d,h,['#ed5764',cream,'#aa71dd'][j],[0,.06],[.09,.157],[.2,.12]);
            oval(a,d,h+.21,.13,.13,gold);
          }
        }
      });
      for(let i=-1;i<=1;i++)item('',3*i,-3.15,1,1,1,(x,z)=>{
        if(i===0&&n>=7){
          for(let j=0;j<5;j++)box(x,z+.69-j*.34,0,2,.36,.19+j*.19,wood);
          return;
        }
        plant(x,z,0,1.34+.23*i);
        for(let j=0;j<7;j++){
          const u=x+.64*cos(j*2.4),v=z+.54*sin(j*2.4),h=1.84+i*.29+.49*sin(j*5);
          line([x,z,.85],[u,v,h],.023,green);
          for(let k=0;k<6;k++)oval(u+.109*cos(k*tau/6),v+.109*sin(k*tau/6),h,.18,.18,i===1?'#ffc093':'#ff8292');
          oval(u,v,h+.04,.14,.14,gold);
        }
      });
    }
    if(room===2){
      item('safe',-3.28,-2.62,1.41,2,1.6,(x,z)=>{
        chest(x,z,2.2,1.93,'#37405c',1);
        for(let j=0;j<12;j++)box(x+.49*cos(j*tau/12),z+.61,1+.49*sin(j*tau/12),.11,.1,.11,gold);
        box(x,z+.69,.94,.46,.17,.13,gold);
        books(x-.81,z,2.03,5);
      });
      item('scope',.13,-.41,2.92,2.8,2.8,(x,z)=>{
        for(let i=0;i<3;i++)line([x+1.18*cos(i*tau/3),z+1.18*sin(i*tau/3),.05],[x,z,2.35],.15,wood);
        lathe(x,z,2.1,gold,[0,.36],[.24,.34],[.54,.16]);
        const pt=t=>[x+t,z-t*.34,2.69+t*.47];
        function tube(t,u,r,col){
          const a=p(...pt(t)),b=p(...pt(u)),phi=Math.atan2(b[1]-a[1],b[0]-a[0]);
          const ring=(q,i)=>[q[0]+r*scale*(.29*cos(i)*cos(phi)-sin(i)*sin(phi)),q[1]+r*scale*(.29*cos(i)*sin(phi)+sin(i)*cos(phi))];
          const near=depth(1,-.34)>0?b:a;
          for(let i=0;i<24;i++){
            const l=-tau/4+i*tau/48,h=l+tau/48;
            poly([ring(a,l),ring(a,h),ring(b,h),ring(b,l)],tint(col,.92-.39*sin(l)+.19*cos(5*l)),true);
          }
          poly(Array.from({length:36},(_,i)=>ring(near,i*tau/36)),tint(col,.62),true);
        }
        tube(-1.63,-.8,.16,gold);
        tube(-.92,1.44,.3,'#256177');
        for(const t of [-1.6,-.87,.66,1.42])tube(t,t+.09,t< -1?.21:.36,gold);
        if(depth(1,-.34)>0)tube(1.51,1.54,.28,n>=9?'#8cdceb':'#322235');
        if(n>=9)lights.push(p(...pt(1.56)));
      });
      item('stars',3.37,1.9,1.52,2,2,(x,z)=>{
        lathe(x,z,0,wood,[0,.92],[.12,.93],[.25,.65],[1,.54],[1.23,1.02],[1.33,1.03]);
        oval(x,z,1.34,1.9,1.9,'#29224e');
        for(let i=0;i<12;i++)oval(x+.78*cos(i*tau/12),z+.78*sin(i*tau/12),1.36,.1,.1,gold);
        for(let i=0;i<4;i++)lathe(x+.45*cos(i*tau/4),z+.45*sin(i*tau/4),1.35,cream,[0,.14],[.17,.13]);
      });
      item('map',-3,2,1.18,2.4,1.5,(x,z)=>{
        table(x,z,2.45,1.54,1.06);
        box(x,z,1.06,1.86,1.21,.04,cream);
        oval(x,z,1.11,1,1,'#445789');
        for(let i=0;i<14;i++)oval(x+.4*cos(i*7),z+.4*sin(i*7),1.12,.047,.047,cream);
        lamp(x-.91,z-.29,1.1);
      });
    }
    if(room!==1)item('',4.07,-.63,1,1.4,1.4,(x,z)=>plant(x,z,0,1.35));
    if(room!==0)item('',3.96,-2.86,1,1,1,(x,z)=>lamp(x,z,0));
    if(room===0){
      item('',3.54,2.4,1,1.94,1.65,(x,z)=>{
        for(const j of [-1,1])for(const i of [-1,1])box(x+j*.73,z+i*.61,0,.13,.13,.35,wood);
        box(x,z,.29,1.88,1.59,.48,green);
        box(x,z,.75,1.62,1.43,.25,'#529484');
        box(x,z+.69,.63,1.84,.32,1.17,green);
        for(const j of [-1,1])box(x+j*.86,z,.64,.27,1.54,.62,'#398078');
        box(x+.21,z+.34,1,.71,.29,.62,'#eda44b');
      });
    }
    if(room===2){
      item('',3.24,-2.61,1,1.7,1.7,(x,z)=>{
        table(x,z,2,1.66,1);
        for(let i=0;i<3;i++){
          const a=i*1.04;
          const ring=t=>[x+.89*cos(t)*cos(a)-.63*sin(t)*sin(a),z+.89*cos(t)*sin(a)+.63*sin(t)*cos(a),2.1+.63*sin(t)];
          for(let j=0;j<40;j++)line(ring(j*tau/40),ring((j+1)*tau/40),.046,gold);
          const [u,v,h]=ring(i*2);
          lathe(u,v,h-.14,cream,[0,.04],[.13,.14],[.28,.04]);
        }
        lathe(x,z,1,gold,[0,.45],[.16,.06],[.72,.05],[.91,.32],[1.12,.39],[1.34,.29],[1.5,.04]);
        lights.push(p(x,z,2.14));
      });
    }
    const selected=items.find(a=>a.id&&a.id===focus);
    if(selected){
      const [u,v]=p(selected.x,selected.z,selected.y*.74);
      X+=W/2-u;Y+=H*.42-v;
    }
    ctx.clearRect(0,0,W,H);
    box(0,0,-.52,10.36,8.36,.51,dark);
    box(0,0,-.23,10.39,8.39,.047,gold);
    box(0,0,-.18,10.36,8.36,.18,wood);
    for(let i=0;i<16;i++)for(let j=-1;j<5;j++){
      const l=Math.max(-5,j*2.5-5+i%3*.83),r=Math.min(5,j*2.5-2.5+i%3*.83);
      if(r<=l)continue;
      box((l+r)/2,-3.75+i*.5,0,r-l-.016,.482,0,tint(['#b8754e','#809d95','#725065'][room],.88+.11*sin(i*33+j*74)));
    }
    for(let i=0;i<320;i++){
      const x=4.47*sin(i*123),z=3.97*cos(i*41);
      line([x-.38,z,0],[x+.38,z,0],.012,room===1?'#dae6c124':'#4d1f312b');
    }
    if(room!==1){
      for(const [r,col] of [[6,dark],[5.87,gold],[5.78,room?'#35416b':'#9e3547'],[5.31,gold],[5.23,room?'#293254':'#8c3049']])oval(0,.39,.01,r,r*.79,col);
      for(let i=0;i<32;i++){
        const a=i*tau/32,x=2.28*cos(a),z=.39+1.77*sin(a);
        poly([p(x-.1,z),p(x,z-.15),p(x+.1,z),p(x,z+.15)],gold);
      }
    }
    function wall(side,b){
      const len=side?8:10, col=['#346369','#44766c','#333861'][room];
      function slab(a,t,h,w,d,k,color){
        const q=b-Math.sign(b)*t;
        if(side)box(q,a,h,d,w,k,color);else box(a,q,h,w,d,k,color);
      }
      slab(0,0,0,len,.18,4,col);
      for(let i=0;i<len;i++){
        const a=i-len/2+.5;
        slab(a,.12,.17,.95,.08,.92,tint(col,.73));
        if(room===1||Math.abs(a)<1.9){
          slab(a,.13,1.34,.93,.055,2.36,room===2?'#464d92':room?'#84c7b5':'#eaa06e');
          slab(a,.18,2.55,.97,.08,.07,dark);
          for(let j=0;j<7;j++)slab(a+.38*sin(i*73+j*14),.17,1.48+j*.31,.039,.02,.046,cream);
        }else for(let j=0;j<4;j++)slab(a,.114,1.48+j*.58,.07,.03,.13,gold);
      }
      for(const h of [.05,1.09,3.86])slab(0,.13,h,len,.22,.14,wood);
      if(room===0){
        for(const j of [-1,1])for(let i=0;i<6;i++)slab(j*(1.55+i*.136),.24+.09*(i%2),1.25+.045*cos(i),.15,.12,2.59,tint('#aa3d49',.74+.28*(i%2)));
      }else if(room===1){
        for(let i=0;i<30;i++){
          const a=len*(i/30-.5);
          for(let j=0;j<4+4*sin(i*1.41);j++)slab(a+.09*sin(j*4),.27,3.8-.132*j,.19,.085,.17,j%2?'#46895a':'#28655a');
        }
      }else{
        for(let i=0;i<45;i++){
          const a=1.09*sin(i*7.2),h=2.62+.97*cos(i*3.1);
          slab(a,.21,h,.036,.035,.071,cream);
        }
      }
      slab(0,.15,1.22,len,.23,.036,gold);
      slab(0,.06,4,len+.13,.34,.075,dark);
    }
    if(Math.abs(s)>.035)wall(true,s>0?-5:5);
    if(Math.abs(c)>.035)wall(false,c>0?-4:4);
    items.sort((a,b)=>depth(a.x-b.x,a.z-b.z));
    for(const a of items){
      ctx.save();ctx.translate(...p(a.x,a.z));ctx.scale(1,rise);
      glow(0,0,scale*Math.max(a.w,a.d)*.83,'#200c23bb');ctx.restore();
    }
    for(const a of items){
      picking=!focus;
      pick.fillStyle=pick.strokeStyle='rgb('+((spots.indexOf(a.id)+1)*40)+',0,0)';
      a.paint(a.x,a.z);
      picking=false;
      if(a.id&&spots.includes(a.id))hits.push([a.id,...p(a.x,a.z,a.y)]);
    }
    ctx.globalCompositeOperation='screen';
    for(const l of lights)glow(...l,scale*2.15,'#ff912dbb');
    glow(...p(0,-3,3),scale*5,room===2?'#848ff966':'#ffce754f');
    ctx.globalCompositeOperation='source-over';
    // Feine Lichtpunkte im Staub der Lampen
    for(const [u,v] of lights)for(let i=1;i<=16;i++){
      ctx.fillStyle=i%2?'#ffde8799':'#ffe6c277';
      ctx.beginPath();ctx.arc(u+scale*sin(i*8)*1.24,v-scale*(.5+cos(i*13)),scale*(.009+.009*(i%2)),0,tau);ctx.fill();
    }
    canvas.kgTarget=(x,y)=>{
      const rect=canvas.getBoundingClientRect();
      const pixel=pick.getImageData((x-rect.left)*W/rect.width,(y-rect.top)*H/rect.height,1,1).data;
      return pixel[3]?spots[Math.round(pixel[0]/40)-1]:null;
    };
    return hits;
  };
})();
