function sounds() {
  const ctx = new AudioContext(),
    master = ctx.createGain(),
    motor = ctx.createOscillator(),
    gain = ctx.createGain()
  master.gain.value = 0.18
  master.connect(ctx.destination)
  motor.type = 'triangle'
  motor.connect(gain)
  gain.connect(master)
  gain.gain.value = 0
  motor.start()
  function note(freq, duration, level) {
    const osc = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime
    osc.frequency.value = freq
    osc.connect(g)
    g.connect(master)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.start()
    osc.stop(t + duration + 0.01)
  }
  const brake = ctx.createOscillator(),
    squeal = ctx.createGain()
  brake.type = 'sine'
  brake.connect(squeal)
  squeal.connect(master)
  squeal.gain.value = 0
  brake.start()
  let joint = -1,
    leg = -1,
    speed = 0
  function bell() {
    note(891, 1.52, 0.62)
    note(1341, 0.91, 0.26)
    note(2130, 0.46, 0.13)
  }
  ctx.resume()
  bell()
  return {
    pause: (on) => (on ? ctx.suspend() : ctx.resume()),
    close() {
      ctx.close()
    },
    play(o) {
      const t = ctx.currentTime
      brake.frequency.setTargetAtTime(615 + o.speed * 41 + Math.sin(t * 13) * 11, t, 0.026)
      squeal.gain.setTargetAtTime(speed > o.speed && o.speed > 0.1 ? 0.07 : 0, t, 0.08)
      speed = o.speed
      motor.frequency.setTargetAtTime(54 + o.speed * 14, t, 0.09)
      gain.gain.setTargetAtTime(o.speed * 0.054, t, 0.075)
      if (leg !== o.leg) {
        if (leg !== -1) bell()
        leg = o.leg
      }
      if (o.speed > 0 && joint !== Math.floor(o.distance / 5.6)) {
        joint = Math.floor(o.distance / 5.6)
        note(137, 0.138, 0.37)
        note(350, 0.061, 0.14)
      }
    },
  }
}
export function ride(train, events) {
  let time = 0,
    inside = false,
    audio,
    paused = false,
    look = 0,
    pitch = 0,
    active = false,
    last
  function status(o) {
    const name = o.done
      ? 'Конец поездки'
      : paused
        ? 'Пауза'
        : o.wait
          ? ['Лесгафта · отправление', 'Айвазовского · остановка', 'Тупик · смена хода'][o.leg]
          : ['К Айвазовского', 'Задний ход', 'Обратно к Лесгафта'][o.leg]
    if (last !== name) {
      last = name
      events({ name, inside, sound: !!audio, paused, done: o.done })
    }
  }
  function advance(dt, view) {
    if (!active) return
    if (!paused) time = Math.min(train.line.duration, time + dt)
    const o = train.line.sample(time)
    train.move(o)
    if (o.done && audio) {
      audio.close()
      audio = null
    }
    if (!paused) audio?.play(o)
    status(o)
    const a = inside ? 2.16 : 11.2,
      b = inside ? 0.065 : 4.22
    const [x, y, z] = o.p
    view.target = [x + o.u * a + o.v * b, y + (inside ? 2.35 : 3.26) + a * o.slope, z + o.v * a - o.u * b]
    view.yaw =
      ((inside ? Math.atan2(o.u, -o.v) : Math.atan2(x - view.target[0], view.target[2] - z)) * 180) /
        Math.PI +
      look
    view.pitch = (inside ? 0 : -7) + pitch + ((Math.atan(o.slope) * 180) / Math.PI) * (inside ? 1 : -1)
    view.fov = inside ? 83 : 58
  }
  function finish() {
    if (!active) return
    active = false
    audio?.close()
    audio = null
    events(null)
  }
  return {
    get active() {
      return active
    },
    start() {
      active = true
      inside = false
      time = look = pitch = 0
      last = null
      paused = false
    },
    finish,
    advance,
    look(dx, dy) {
      look -= dx * 0.23
      pitch = Math.max(-48, Math.min(48, pitch + dy * 0.2))
    },
    action(key) {
      if (!active) return
      last = null
      if (key === 'interior') {
        inside = !inside
        look = pitch = 0
      }
      if (key === 'pauseRide') {
        if (time >= train.line.duration) {
          time = 0
          paused = false
        } else paused = !paused
        audio?.pause(paused)
      }
      if (key === 'soundRide') {
        if (audio) {
          audio.close()
          audio = null
        } else if (!paused && time < train.line.duration) audio = sounds()
      }
    },
    exit(view) {
      const o = train.line.sample(time)
      finish()
      view.target = [o.p[0] + o.v * 3.48, o.p[1] + 1.6, o.p[2] - o.u * 3.48]
      view.yaw = (Math.atan2(-o.v, -o.u) * 180) / Math.PI
      view.pitch = 0
      view.fov = 74
    },
  }
}
