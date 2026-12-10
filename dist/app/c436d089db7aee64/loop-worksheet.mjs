export const loopCriteria = [
  {id:'ispis',description:'Program A završava nakon tri retka RADIM.',maxPoints:2},
  {id:'razmak',description:'Između uzastopnih ispisa u A protekne po 200 ms programskog čekanja.',maxPoints:3},
  {id:'prekid',description:'Objasni kako simulator zaustavlja zadanu beskonačnu petlju.',maxPoints:2},
  {id:'restart',description:'Program C u novom interpreteru ispisuje samo NOVI POKUS i završava.',maxPoints:3},
];

export const stopAnswers = {
  worker:'Simulator prekida zasebnu radnu nit u kojoj se izvodi MicroPython.',
  condition:'Tipka mijenja uvjet while True u False.',
  sleep:'Naredba sleep_ms sama završava petlju.',
};

// Keep just enough lines for the two finite experiments. Measure requested program
// delays, independently of browser scheduling, worker startup and device speed.
export function observeLoopOutput(host, onFirstLine = (_text) => {}) {
  const lines = [];
  let text = '', ms = 0, overflow = false;
  const decoder = new TextDecoder();
  host.scheduleSleep = (wake, delay) => {
    ms += delay;
    setTimeout(wake, delay);
  };
  return {
    output(bytes) {
      if (overflow && lines.length >= 4) return;
      for (const c of decoder.decode(bytes, {stream:true})) {
        if (c === '\n') {
          if (lines.length < 4) {
            lines.push({text:text.replace(/\r$/, ''), ms});
            if (lines.length === 1) onFirstLine(lines[0].text);
          } else overflow = true;
          text = '';
        } else if (text.length < 128) text += c;
        else overflow = true;
      }
    },
    finish(completed) {
      return {lines, completed, overflow:overflow || text.length > 0};
    },
  };
}

export function assessLoop(a, answer, c) {
  const rhythm = a?.completed && !a.overflow && a.lines.length === 3 &&
    a.lines.every(line => line.text === 'RADIM');
  const passed = [rhythm, rhythm && a.lines.slice(1).every((line,i) => line.ms-a.lines[i].ms === 200),
    answer === 'worker', c?.completed && !c.overflow && c.lines.length === 1 && c.lines[0].text === 'NOVI POKUS'];
  return loopCriteria.map((rule,i) => ({...rule, passed:Boolean(passed[i]),
    points:passed[i] ? rule.maxPoints : 0, explanation:(passed[i] ? 'Potvrđeno. ' : 'Još nije potvrđeno. ') + rule.description}));
}
