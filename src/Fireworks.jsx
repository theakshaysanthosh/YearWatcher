import { useEffect, useRef } from 'react';

export default function Fireworks() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas=canvasRef.current, ctx=canvas.getContext('2d');
    if(!ctx) return;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const colors=['#ffd36d','#ff729e','#74eaff','#bc9aff','#a3ffbe'];
    let width=0, height=0, raf=0, last=0, next=0;
    const sparks=[], rockets=[];
    function resize() {
      width=canvas.clientWidth; height=canvas.clientHeight;
      const dpr=Math.min(devicePixelRatio || 1,2);
      canvas.width=width*dpr; canvas.height=height*dpr;
      ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    function burst(x,y,color) {
      const count=90;
      for(let i=0;i<count;i++) {
        const angle=i/count*Math.PI*2, speed=1.5+Math.random()*3.8;
        sparks.push({x,y,px:x,py:y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
          life:1.3+Math.random()*1.5,age:0,color,size:1+Math.random()*1.5});
      }
    }
    function launch() {
      const x=width*(.12+Math.random()*.76);
      rockets.push({x,y:height+10,target:height*(.12+Math.random()*.4),
        vx:(Math.random()-.5)*1.1,color:colors[Math.floor(Math.random()*colors.length)]});
    }
    resize();
    burst(width*.18,height*.30,colors[0]);
    burst(width*.82,height*.22,colors[2]);
    burst(width*.68,height*.48,colors[1]);
    function frame(ms) {
      const dt=last ? Math.min((ms-last)/1000,.04) : 1/60;
      last=ms;
      ctx.clearRect(0,0,width,height);
      ctx.globalCompositeOperation='lighter';
      if(!reduced.matches && ms>=next) { launch(); next=ms+350+Math.random()*650; }
      for(let i=rockets.length-1;i>=0;i--) {
        const r=rockets[i], oldY=r.y;
        r.y-=height*.75*dt; r.x+=r.vx*dt*60;
        ctx.strokeStyle=r.color; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(r.x,oldY+12); ctx.lineTo(r.x,r.y); ctx.stroke();
        if(r.y<=r.target) { burst(r.x,r.y,r.color); rockets.splice(i,1); }
      }
      for(let i=sparks.length-1;i>=0;i--) {
        const p=sparks[i]; p.age+=dt;
        if(p.age>=p.life && !reduced.matches) { sparks.splice(i,1); continue; }
        if(!reduced.matches) {
          p.px=p.x; p.py=p.y;
          p.x+=p.vx*dt*60; p.y+=p.vy*dt*60;
          p.vx*=Math.pow(.975,dt*60); p.vy=p.vy*Math.pow(.975,dt*60)+.045*dt*60;
        } else if(p.age===dt) {
          p.x+=p.vx*22; p.y+=p.vy*22; p.px=p.x-p.vx*3; p.py=p.y-p.vy*3;
        }
        ctx.globalAlpha=reduced.matches ? .8 : Math.max(0,1-p.age/p.life);
        ctx.strokeStyle=p.color; ctx.shadowColor=p.color; ctx.shadowBlur=8;
        ctx.lineWidth=p.size; ctx.beginPath(); ctx.moveTo(p.px,p.py); ctx.lineTo(p.x,p.y); ctx.stroke();
      }
      ctx.globalAlpha=1; ctx.shadowBlur=0; ctx.globalCompositeOperation='source-over';
      if(!reduced.matches) raf=requestAnimationFrame(frame);
    }
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);
    raf=requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); };
  }, []);
  return <canvas className="fireworks" ref={canvasRef} aria-hidden="true" />;
}
