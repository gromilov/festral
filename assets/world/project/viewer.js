import {bounds,area,edges,dist,mix} from './plan.js'
import {createWorld} from '../src/core.js'
import {site,item,rad,clamp,local,free,eyeHeight} from './model.js'
import {landscape} from './landscape.js'
import {sample,end} from '../walk/path.js'

export function viewer(canvas,model,events,signal){
  const {sites,ground}=model
  let selected=sites.find(m=>m.home)||sites[0],mode='all',view,light=1,drag,auto=null,raf=0,prev=0,step=0
  const keys=new Set()
  let land,explicitLight=false
  const engine=createWorld({canvas,builders:{site},shadows:false,environment:ctx=>(land=landscape(ctx,model,()=>({mode,selected})))})
  const run=engine.dispatch
  const size=()=>[Math.max(canvas.clientWidth,1),Math.max(canvas.clientHeight,1)]
  const ratio=()=>size()[0]/size()[1]
  function overview(){
    const xs=sites.map(m=>m.x),ys=sites.map(m=>m.y),zs=sites.map(m=>m.z)
    const mid=a=>(Math.min(...a)+Math.max(...a))/2,extent=a=>Math.max(...a)-Math.min(...a)
    const x=extent(xs)+85,z=extent(zs)+85,y=extent(ys)+24
    const turn=ratio()>1.2 && z>x*1.3
    return {mode:'orbit',target:[mid(xs),mid(ys)+4,mid(zs)],pitch:59,yaw:turn?-90:0,
      span:Math.min(5e7,Math.max(95,(turn?z:x)*1.16/ratio(),((turn?x:z)*.86+y*.52)*1.35))}
  }
  function focus(m){
    const p=m.model
    if(p.plan){
      const {cx,cz}=bounds(p.plan.outline),[x,z]=local(m,cx,cz)
      return {mode:'orbit',target:[x,m.y+p.h*p.levels/2,z],yaw:p.yaw+24,pitch:p.plan.type==='flat'?58:30,span:(Math.hypot(p.w,p.d)+p.h*p.levels+2)/Math.min(1,ratio())}
    }
    return {mode:'orbit',target:[m.x,m.y+p.levels*p.h*.52,m.z],yaw:p.yaw+22,pitch:24,
      span:Math.max(p.levels*p.h*1.65+p.d*.5+7,(p.w+.5*p.d+6)/ratio())}
  }
  function street(m){
    const p=m.model
    const entrance=p.plan?.openings.find(o=>o.kind==='door'&&o.wall<p.plan.outline.length)
    if(entrance){
      const {a,b}=edges(p.plan)[entrance.wall],L=dist(a,b),[u,v]=mix(a,b,entrance.at/L)
      const normal=Math.sign(area(p.plan.outline))/L
      const [tx,tz]=local(m,u,v)
      for(const gap of [4,2,1]){
        const [x,z]=local(m,u+gap*(b[1]-a[1])*normal,v-gap*(b[0]-a[0])*normal)
        if(free(sites,x,z))return {mode:'walk',target:[x,ground(x,z)+1.65,z],yaw:Math.atan2(tx-x,z-tz)/rad,pitch:2,fov:72}
      }
    }
    for(const [a,b] of [[p.w*.78,5.3],[0,11],[0,6],[0,3],[-p.w*.72,5],[0,1.8],[0,18]]){
      const bounds2=p.plan?bounds(p.plan.outline):{cx:0,b:p.d/2}
      const [x,z]=local(m,a+bounds2.cx,b+bounds2.b)
      if(!free(sites,x,z))continue
      return {mode:'walk',target:[x,ground(x,z)+1.65,z],yaw:Math.atan2(-a,b)/rad-p.yaw,pitch:9,fov:ratio()<1?80:65}
    }
    return null
  }
  function labels(){
    if(mode!=='all')return
    events.hideAim()
    const [w,h]=size()
    events.labels(sites.map(m=>{
      const pt=run({op:'project',point:[m.x,m.y+(m.model.kind==='point'?3:m.model.h*m.model.levels+2),m.z]})
      return {m,x:pt.x*w,y:pt.y*h}
    }),selected,w,h)
  }
  function draw(){
    run({op:'camera',view})
    labels()
  }
  function reset(){
    auto=null;step=0;keys.clear();events.play(false)
  }
  function goto(next,m=selected){
    if(!m)return
    const camera=next==='all'?overview():next==='house'?focus(m):street(m)
    if(!camera){events.warn('Перед фасадом нет свободного места. Уточните размеры дома.');return}
    reset()
    if(next==='walk' && mode!=='walk' && !explicitLight){light=.13;run({op:'light',value:light});events.day(false)}
    if(next!=='walk' && mode==='walk' && !explicitLight){light=1;run({op:'light',value:light});events.day(true)}
    selected=m;mode=next;view=camera
    events.change(mode,m)
    draw()
    if(!raf)raf=requestAnimationFrame(tick)
  }
  function tick(now){
    raf=0
    const dt=clamp((now-prev)/1000,0,.09);prev=now
    if(mode!=='walk')return
    if(mode==='walk'){
      const m=selected,p=m.model
      if(auto!==null){
        auto=Math.min(end,auto+dt)
        const s=sample(auto),[x,z]=local(m,s.x,s.z+p.d/2)
        if(free(sites,x,z)){
          view.target=[x,ground(x,z)+1.65,z]
          view.pitch=s.pitch+(p.h-3.25)*6*clamp(Math.min((auto-16)/3,(26-auto)/4),0,1);view.yaw=s.yaw-p.yaw
        }else{reset();events.warn('На пути объект проекта. Продолжайте вручную.')}
        if(auto===end)reset()
      }else{
        const down=k=>keys.has(k)?1:0
        view.yaw+=dt*78*(down('ArrowRight')-down('ArrowLeft'))
        const forward=step+down('KeyW')+down('ArrowUp')-down('KeyS')-down('ArrowDown')
        const right=down('KeyD')-down('KeyA')
        if(forward||right){
          const a=view.yaw*rad,s=dt*(keys.has('ShiftLeft')?6:2.85)/Math.max(1,Math.hypot(forward,right))
          let [x,,z]=view.target
          const nx=x+s*(forward*Math.sin(a)+right*Math.cos(a)),nz=z+s*(right*Math.sin(a)-forward*Math.cos(a))
          if(free(sites,nx,z))x=nx
          if(free(sites,x,nz))z=nz
          view.target=[x,eyeHeight(sites,ground,x,z),z]
        }
      }
    }
    draw()
    raf=requestAnimationFrame(tick)
  }
  function resize(){
    const [width,height]=size()
    run({op:'resize',width,height,pixelRatio:Math.min(1.6,devicePixelRatio||1)})
    if(view){
      if(mode==='all')view=overview()
      else if(mode==='house')view=focus(selected)
      else view.fov=ratio()<1?80:65
      draw()
    }
  }
  const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal})
  listen(canvas,'pointerdown',e=>{
    if(!e.isPrimary)return
    canvas.focus({preventScroll:true})
    reset();canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,v:structuredClone(view),rotate:e.shiftKey||e.button===2}
  })
  listen(canvas,'contextmenu',e=>e.preventDefault())
  listen(canvas,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    const x=e.clientX-drag.x,y=e.clientY-drag.y,v=drag.v
    if(!drag.moved&&Math.hypot(x,y)<4)return
    drag.moved=true
    if(mode==='all'&&!drag.rotate){
      const s=v.span/size()[1],a=v.yaw*rad,u=y/Math.sin(v.pitch*rad)
      view.target=[v.target[0]-s*(x*Math.cos(a)+u*Math.sin(a)),v.target[1],v.target[2]+s*(x*Math.sin(a)-u*Math.cos(a))]
    }else{
      view.yaw=v.yaw-x*.24
      view.pitch=clamp(v.pitch+y*.2,mode==='walk'?-65:5,85)
    }
    draw()
  })
  listen(canvas,'pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return
    const tap=!drag.moved;drag=null
    if(!tap)return
    const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
    if(x<0||y<0||x>1||y>1)return
    if(mode==='all' && events.placing() && events.place(land.point(x,y),x,y))return
    const hit=run({op:'pick',x,y}),m=sites.find(o=>o.id===hit?.id)
    if(!m)return
    if(m.home&&mode!=='all'&&['floor-0-bay-3','floor-1-bay-3'].includes(hit.part)){
      events.node(hit.part==='floor-0-bay-3'?'0Xn8Ly2Xb':'ZTinHGf3v');return
    }
    if(mode==='all'||selected!==m)goto('house',m)
  })
  listen(canvas,'lostpointercapture',()=>drag=null)
  function zoom(factor){
    if(mode==='walk')view.fov=clamp(view.fov*factor,30,95)
    else view.span=clamp(view.span*factor,5,5e7)
    draw()
  }
  listen(canvas,'wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))})
  listen(canvas,'keydown',e=>{
    if(e.code==='Escape'){goto(mode==='walk'?'house':'all');return}
    if(mode==='walk'&&/^(Key[WASD]|Arrow(Left|Right|Up|Down)|ShiftLeft)$/.test(e.code)){
      e.preventDefault();auto=null;events.play(false);keys.add(e.code)
    }
  })
  listen(canvas,'keyup',e=>keys.delete(e.code))
  listen(canvas,'blur',()=>keys.clear())
  listen(window,'blur',reset)
  const observer=new ResizeObserver(resize)
  const dispose=()=>{observer.disconnect();cancelAnimationFrame(raf);engine.dispose()}
  signal.addEventListener('abort',dispose,{once:true})
  resize()
  run({op:'load',world:{version:1,objects:sites.map(item),light}})
  observer.observe(canvas)
  return {
    goto,zoom,
    step:n=>{reset();step=n;canvas.focus({preventScroll:true})},
    light:()=>{explicitLight=true;light=light===1?.13:1;run({op:'light',value:light});return light},
    play:()=>{auto=auto===null?0:null;events.play(auto!==null);canvas.focus({preventScroll:true})},
    edit:(m,params)=>{
      m.model={...m.model,...params}
      run({op:'patch',...item(m)})
      if(mode==='house'){view=focus(m);draw()}else labels()
    }
  }
}
