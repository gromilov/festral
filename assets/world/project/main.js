import {eligible,streetData} from './street.js'
import {planner} from './planner.js'
import layout from './layout.html'
import css from './style.css'
import {project,projection} from './model.js'
import {viewer} from './viewer.js'

export function mount(el,host){
  const root=el.shadowRoot||el.attachShadow({mode:'open'})
  root.innerHTML='<style>'+css+'</style>'+layout
  const $=id=>root.getElementById(id)
  let canvas=root.querySelector('canvas');const list=$('objects')
  const ctrl=new AbortController()
  let session,model,selected,mode='all',v,edited,original,placing,timer,seq=0,saving=false
  let street=false, extras=false,disposePlan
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
        if(value.plan?.lampOnly&&!model.evening)throw Error('Для сохранения освещения перезапустите Фестрал.')
        if(value.plan?.furniture&&!model.furnished)throw Error('Для сохранения мебели перезапустите Фестрал.')
        if(value.plan?.finish==='classic'&&!model.classic)throw Error('Для записи фигурных наличников перезагрузите Фестрал.')
        if(value.plan?.finish==='merchant'&&!model.mixed)throw Error('Для записи смешанного фасада перезагрузите Фестрал.')
        if((value.plan?.stair||value.plan?.lighting!=null)&&!model.interiors)throw Error('Перезагрузите Фестрал для записи интерьера.')
        if(value.plan?.finish==='heritage'&&!model.heritage){const fresh=await host.load();if(fresh.heritageVersion!==1)throw Error('Для сохранения резного фасада перезапустите DeepSeek Harness.');model.heritage=true}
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
    if(street){
      const sketches=model.sites.filter(a=>a.approx).length
      $('meta').textContent=mode==='all'
        ? (model.sites.length-sketches)+' адресных объектов · '+model.sites.filter(a=>a.historical).length+' по фото'+(sketches?' · '+sketches+' условных':'')
        : m.approx?'Условная застройка':m.model.plan?'Модель проекта':m.historical?'По фото · положение примерное':m.view&&m.title==='Волкова 68'?'Контур OSM · место уточняется':'Контур OSM · фасад приблизительный'
      if(m.view && mode!=='all'){
        const link=document.createElement('a')
        link.href='https://pastvu.com/p/'+m.view
        link.target='_blank'
        link.rel='noopener noreferrer'
        link.style.color='inherit'
        link.textContent='Снимок PastVu ↗'
        $('meta').append(' · ',link)
      }
    }
    $('photos').textContent='Фото · '+(m.photos||0)
    $('hint').textContent=mode==='walk'?'WASD или стрелки · Потяните для обзора':mode==='house'?
      'Потяните для поворота · Колесо для масштаба':
      'Выберите объект · Shift + мышь для поворота'+(model.land&&!model.custom?' · © OpenStreetMap · DEM Terrarium':'')
  }
  function change(next,m){
    selected=m;mode=next
    $('photos').hidden=!!m.virtual
    $('plan').hidden=street&&!m.model.plan
    $('edit').hidden=street||!!m.model.plan;list.value=m.folder
    for(const id of ['all','house','walk'])$(id).setAttribute('aria-pressed',String(id===mode))
    $('pins').hidden=mode!=='all'
    $('motion').hidden=mode!=='walk'
    $('auto').hidden=street||!!m.model.plan||!m.home||m.model.kind!=='house'
    meta()
    if(!m.virtual)host.presence?.(m.folder)
  }
  function labels(points,focus,width,height){
    const used=[]
    for(const {m,x,y} of points.sort((a,b)=>Number(b.m===focus)-Number(a.m===focus)||Number(!!a.m.approx)-Number(!!b.m.approx))){
      const pin=m.pin
      pin.hidden=x<0||x>width||y<0||y>height
      if(m.leader)m.leader.hidden=true
      if(pin.hidden)continue
      if(street && !m.approx){
        const label=m.title.replace(/^Волкова /,'').replace(', флигель','ф')
        const w=label.length*7+14, dir=m.model.yaw>0?-1:1
        let box
        for(const dy of [0,-22,22,-44,44]){
          for(const dx of [32,68,104,-32,-68]){
            const u=x+dir*dx,v=y+dy
            if(u<w/2||u>width-w/2||v<12||v>height-12)continue
            if(!used.some(b=>Math.abs(b.x-u)<(b.w+w)/2+3&&Math.abs(b.y-v)<21)){
              box={x:u,y:v,w};break
            }
          }
          if(box)break
        }
        if(box){
          used.push(box)
          const line=m.leader
          line.hidden=false
          line.style.left=x+'px';line.style.top=y+'px'
          line.style.width=Math.hypot(box.x-x,box.y-y)+'px'
          line.style.transform='rotate('+Math.atan2(box.y-y,box.x-x)+'rad)'
          pin.style.left=box.x+'px';pin.style.top=box.y+'px'
          pin.className='pin number'+(m===focus?' hot':'')
          pin.textContent=label
          continue
        }
      }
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
      const available=eligible(data)
      street=street&&available
      $('malay').hidden=!available
      $('malay').setAttribute('aria-pressed',String(street))
      $('studies').setAttribute('aria-pressed',String(extras))
      $('tram').hidden=$('studies').hidden=$('tour').hidden=!street
      for(const key of ['newPlan','new','locate'])$(key).hidden=street
      model=project(street?streetData(data,extras,projection):data)
      model.street=street
      model.evening=data.eveningVersion===1;model.furnished=data.furnitureVersion===1;model.classic=data.classicVersion===1;model.mixed=data.mixedVersion===1;model.interiors=data.interiorVersion===1;model.heritage=data.heritageVersion===1;model.catalogRoot=data.catalogRoot;model.supportsPlans=String(data.planVersion)==='1'
      model.custom=!!data.terrain
      canvas.hidden=!model.sites.length
      const all=[...model.sites,...model.missing]
      list.replaceChildren();$('pins').replaceChildren()
      for(const m of all){
        list.add(new Option(m.title+(m.id?'':' · без координат'),m.folder))
        if(!m.id)continue
        const pin=m.pin=document.createElement('button')
        if(street&&!m.approx){
          m.leader=document.createElement('span')
          m.leader.className='leader'
          $('pins').append(m.leader)
        }
        pin.dataset.study=String(!!m.approx);pin.title=m.title;pin.setAttribute('aria-label',m.title)
        pin.onclick=()=>go('house',m)
        $('pins').append(pin)
      }
      for(const id of ['all','house','walk','photos','edit','plus','minus','light'])$(id).disabled=!model.sites.length
      $('locate').disabled=!all.length
      if(model.sites.length){
        v=viewer(canvas,model,{riding,change,labels,warn,placing:()=>!!placing,place:setPin,hideAim:()=>{$('aim').hidden=true},day:on=>$('light').textContent=on?'Сумерки':'День',node:host.node,play:on=>{ $('auto').textContent=on?'Остановиться':'Пройти маршрут';$('tour').textContent=on?'Остановиться':'Пройти улицу'}},session.signal)
        const found=byFolder(folder)
        go(found?'house':'all',found||(street&&model.sites.find(m=>m.folder==='Волкова-42'))||model.sites.find(m=>m.home)||model.sites[0])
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
  $('malay').onclick=()=>{if(!saving){street=!street;load()}}
  $('studies').onclick=()=>{extras=!extras;load()}
  function riding(state){
    $('ride').hidden=!state
    $('motion').hidden=!!state||mode!=='walk'
    $('hint').hidden=$('plus').hidden=$('minus').hidden=!!state
    $('tram').setAttribute('aria-pressed',String(!!state))
    if(!state)return
    $('rideName').textContent='№ 2 · '+state.name
    $('interior').textContent=state.inside?'Снаружи':'В салон'
    $('pauseRide').textContent=state.done?'Повторить':state.paused?'Продолжить':'Пауза'
    $('soundRide').disabled=state.done||state.paused
    $('soundRide').setAttribute('aria-pressed',String(state.sound))
    $('soundRide').textContent=state.sound?'Выключить звук':'Звук'
  }
  for(const key of ['tram','interior','pauseRide','soundRide','exitRide'])$(key).onclick=()=>v?.tram(key)
  $('tour').onclick=()=>v?.tour()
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
