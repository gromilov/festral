import {planner} from './planner.js'
import layout from './layout.html'
import css from './style.css'
import {project} from './model.js'
import {viewer} from './viewer.js'

export function mount(el,host){
  const root=el.shadowRoot||el.attachShadow({mode:'open'})
  root.innerHTML='<style>'+css+'</style>'+layout
  const $=id=>root.getElementById(id)
  let canvas=root.querySelector('canvas');const list=$('objects')
  const ctrl=new AbortController()
  let session,model,selected,mode='all',v,edited,original,placing,timer,seq=0,saving=false
  let disposePlan
  function openPlan(m){
    if(saving||disposePlan||!model)return
    if(mode==='walk')go('house')
    close()
    let folder=m?.folder
    function quit(){disposePlan?.();disposePlan=null;if(selected)list.value=selected.folder}
    disposePlan=planner(root.querySelector('.world'),m,{
      quit,
      compatible:model.supportsPlans,
      draftKey:'festral.plan.v1:'+JSON.stringify([model.catalogRoot||host.sessionId,m?.folder??null]),
      async save(name,value,pin){
        if(!model.supportsPlans){
          const fresh=await host.load()
          if(String(fresh.planVersion)!=='1')throw Error('Сервер не поддерживает планы.')
          if(folder && [...fresh.markers,...fresh.missing].some(x=>x.folder===folder && x.model?.plan))
            throw Error('В проекте есть другой план. Откройте объект заново и сравните с черновиком.')
          model.supportsPlans=true
        }
        if(!folder) folder=(await host.create(name)).folder
        const result=await host.save(folder,value)
        if(!result?.plan)throw Error('Сервер не подтвердил запись плана.')
        if(ctrl.signal.aborted)return
        quit()
        await load(m?.id?folder:undefined)
        if(ctrl.signal.aborted)return
        if(m?.id)warn('План сохранён')
        if(!m?.id&&model){
          const saved=model.missing.find(o=>o.folder===folder)
          if(saved){if(!selected)list.value=folder;if(pin)place(saved);else warn('План сохранён · '+saved.title)}
        }
      }
    })
  }
  $('newPlan').onclick=()=>openPlan()
  const current=()=>model&&(byFolder(list.value)||model.missing.find(a=>a.folder===list.value))
  $('plan').onclick=()=>openPlan(current())
  const byFolder=folder=>model.sites.find(m=>m.folder===folder)
  const warn=(text,permanent=false)=>{
    clearTimeout(timer)
    $('status').textContent=text
    $('status').hidden=!text
    if(!permanent)timer=setTimeout(()=>$('status').hidden=true,4500)
  }
  const names=['kind','paint','levels','w','d','yaw','h']
  function meta(){
    if(!selected)return
    const m=selected
    const height=m.elevation==null?'без данных высоты':m.elevation.toFixed(1)+' м над уровнем моря'
    $('meta').textContent=mode==='all'?
      model.sites.length+' на карте · '+model.missing.length+' без координат · '+(model.land?
        'Рельеф '+model.sites.filter(a=>a.elevation!=null).length+'/'+model.sites.length:'Нет сетки высот'):
      m.lat.toFixed(6)+', '+m.lon.toFixed(6)+' · '+height+(m.model.kind==='point'?' · точка':m.saved?' · модель проекта':' · эскиз')
    $('photos').textContent='Фото · '+(m.photos||0)
    $('hint').textContent=mode==='walk'?'WASD или стрелки · Потяните для обзора':mode==='house'?
      'Потяните для поворота · Колесо для масштаба':
      'Выберите объект · Shift + мышь для поворота'+(model.land&&!model.custom?' · © OpenStreetMap · DEM Terrarium':'')
  }
  function change(next,m){
    selected=m;mode=next
    $('edit').hidden=!!m.model.plan;list.value=m.folder
    for(const id of ['all','house','walk'])$(id).setAttribute('aria-pressed',String(id===mode))
    $('pins').hidden=mode!=='all'
    $('motion').hidden=mode!=='walk'
    $('auto').hidden=!!m.model.plan||!m.home||m.model.kind!=='house'
    meta()
    host.presence?.(m.folder)
  }
  function labels(points,focus,width,height){
    const used=[]
    for(const {m,x,y} of points.sort((a,b)=>Number(b.m===focus)-Number(a.m===focus))){
      const pin=m.pin
      pin.hidden=x<0||x>width||y<0||y>height
      if(pin.hidden)continue
      const w=Math.min(155,m.title.length*7+18),px=Math.max(w/2,Math.min(width-w/2,x))
      const dot=used.some(b=>Math.abs(b.x-px)<(b.w+w)/2+4&&Math.abs(b.y-y)<29)
      if(!dot)used.push({x:px,y,w})
      pin.style.left=(dot?x:px)+'px';pin.style.top=y+'px'
      pin.className='pin'+(dot?' dot':m===focus?' hot':'')
      pin.textContent=dot?'':m.title
    }
  }
  function setPin(ll,x,y){
    if(!placing)return false
    if(ll){
      $('lat').value=ll.lat.toFixed(6)
      $('lon').value=ll.lon.toFixed(6)
      $('aim').style.left=x*100+'%'
      $('aim').style.top=y*100+'%'
      $('aim').hidden=false
    }
    return true
  }
  function close(){
    $('aim').hidden=true
    root.querySelector('.world').classList.remove('placing')
    if(edited){v.edit(edited,original);edited=null;meta()}
    $('editor').hidden=$('place').hidden=true
    placing=null
    if(selected)list.value=selected.folder
  }
  function go(next,m=selected){
    if(saving||!v)return
    close()
    v.goto(next,m)
    canvas.focus({preventScroll:true})
  }
  function place(m){
    if(!m||saving)return
    if(v && mode!=='all') go('all')
    close();placing=m;warn('')
    if(m.folder)list.value=m.folder
    root.querySelector('.world').classList.add('placing')
    $('newName').hidden=!!m.folder
    $('name').required=!m.folder
    $('name').value=''
    $('placeHint').textContent=v?'Нажмите на местность или введите координаты.':'Для первого объекта укажите широту и долготу.'
    $('placeTitle').textContent=m.title
    $('lat').value=m.lat??'';$('lon').value=m.lon??''
    $('place').hidden=false
    if(!m.folder)$('name').focus()
  }
  async function load(folder){
    const ticket=++seq
    warn('Загружаю объекты проекта…',true)
    try{
      const data=await host.load()
      if(ticket!==seq)return
      close()
      if(session){
        session.abort()
        const fresh=canvas.cloneNode(false)
        canvas.replaceWith(fresh)
        canvas=fresh
      }
      session=new AbortController()
      v=null;selected=null
      $('light').textContent='Сумерки'
      model=project(data)
      model.catalogRoot=data.catalogRoot;model.supportsPlans=String(data.planVersion)==='1'
      model.custom=!!data.terrain
      canvas.hidden=!model.sites.length
      const all=[...model.sites,...model.missing]
      list.replaceChildren();$('pins').replaceChildren()
      for(const m of all){
        list.add(new Option(m.title+(m.id?'':' · без координат'),m.folder))
        if(!m.id)continue
        const pin=m.pin=document.createElement('button')
        pin.title=m.title;pin.setAttribute('aria-label',m.title)
        pin.onclick=()=>go('house',m)
        $('pins').append(pin)
      }
      for(const id of ['all','house','walk','photos','edit','plus','minus','light'])$(id).disabled=!model.sites.length
      $('locate').disabled=!all.length
      if(model.sites.length){
        v=viewer(canvas,model,{change,labels,warn,placing:()=>!!placing,place:setPin,hideAim:()=>{$('aim').hidden=true},day:on=>$('light').textContent=on?'Сумерки':'День',node:host.node,play:on=>$('auto').textContent=on?'Остановиться':'Пройти маршрут'},session.signal)
        const found=byFolder(folder)
        go(found?'house':'all',found||model.sites.find(m=>m.home)||model.sites[0])
        warn((data.warnings||[]).join(' · '))
      }else{
        $('meta').textContent='В проекте нет объектов с координатами'
        $('motion').hidden=true;$('hint').textContent=''
        warn(all.length?'Выберите план или укажите координаты':'Начните с плана или создайте объект на карте',true)
      }
      const missing=model.missing.find(m=>m.folder===folder)
      if(missing)missing.model?.plan?openPlan(missing):place(missing)
    }catch(e){if(ticket===seq)warn('Мир · '+e.message,true)}
  }
  list.onchange=()=>{
    const m=byFolder(list.value)
    if(m)go('house',m)
    else if(current()?.model?.plan)openPlan(current());else place(current())
  }
  for(const id of ['all','house','walk'])$(id).onclick=()=>go(id)
  $('back').onclick=host.back;$('map').onclick=host.map
  $('photos').onclick=()=>selected&&host.photos(selected.folder)
  $('reload').onclick=()=>load(selected?.folder)
  $('plus').onclick=()=>v?.zoom(.77);$('minus').onclick=()=>v?.zoom(1.3)
  $('light').onclick=()=>{$('light').textContent=v.light()===1?'Сумерки':'День'}
  $('auto').onclick=()=>v.play()
  for(const [id,n] of [['forward',1],['reverse',-1]]){
    const b=$(id)
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);v.step(n)}
    b.onlostpointercapture=()=>v?.step(0)
  }
  $('new').onclick=()=>place({title:'Новый объект'})
  $('locate').onclick=()=>place(current())
  $('dismiss').onclick=close
  $('place').onsubmit=async e=>{
    e.preventDefault()
    if(saving||!placing)return
    const pending=placing,lat=Number($('lat').value),lon=Number($('lon').value)
    let f=pending.folder
    saving=true
    try{
      if(!f){
        const name=$('name').value.trim()
        if(!name||name.startsWith('.')||/[. ]$/.test(name))throw Error('Введите название объекта')
        f=(await host.create(name)).folder
        pending.folder=f
        $('newName').hidden=true
        $('name').required=false
        $('placeTitle').textContent=f
      }
      await host.coordinates(f,lat,lon)
      saving=false
      if(!ctrl.signal.aborted)await load(f)
    }catch(e){warn(e.message)}finally{saving=false}
  }
  $('edit').onclick=()=>{
    if(current()?.model?.plan)return openPlan(current())
    if(!selected||saving)return
    go('house')
    edited=selected;original={...edited.model}
    $('editTitle').textContent=selected.title
    for(const k of names)$(k).value=original[k]
    $('fields').hidden=original.kind==='point'
    $('editor').hidden=false
  }
  function preview(){
    if(!edited||saving)return
    $('fields').hidden=$('kind').value==='point'
    for(const k of names)if(!$(k).value||!$(k).validity.valid)return
    const params=Object.fromEntries(names.map(k=>[k,['kind','paint'].includes(k)?$(k).value:Number($(k).value)]))
    v.edit(edited,params);meta()
    return params
  }
  for(const k of names)$(k).oninput=preview
  $('cancel').onclick=()=>{if(!saving)close();meta()}
  $('save').onclick=async()=>{
    if(saving)return
    const params=preview()
    if(!params)return warn('Проверьте значения полей модели')
    if(!model.supportsPlans)return warn('Чтобы сохранить модель, полностью перезапустите DeepSeek Harness.',true)
    const m=edited
    saving=true
    try{
      await host.save(m.folder,params)
      m.saved=true;edited=null;$('editor').hidden=true
      meta();warn('Модель сохранена в проекте')
    }catch(e){warn(e.message)}finally{saving=false}
  }
  load(host.initial)
  return ()=>{++seq;disposePlan?.();clearTimeout(timer);ctrl.abort();session?.abort();root.replaceChildren()}
}
