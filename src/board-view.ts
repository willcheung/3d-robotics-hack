import type {Wire} from './circuit-model.ts';
export const parts = {
  board:['Uno R3 board','The teal board holds the chip and connects it to the sockets around its edges. RoboLab runs your Python or Java rule against this simulated board.'],
  chip:['ATmega328P','This is the microcontroller on a real Uno R3. A microcontroller reads inputs, follows a program and changes outputs. Here the simulator does those jobs.'],
  pins:['Digital pins','The black sockets connect wires to numbered pins. The program reads a button through its input pin and drives each lamp through an output pin.'],
  power:['5V and GND','Pressing a button connects its signal to 5 volts (HIGH or 1). Each input has its own 10 kΩ pull-down to ground (GND, 0 volts), so a released or disconnected input reads LOW or 0.'],
  blueLed:['Blue LED on D8','When D8 is HIGH, current flows from D8 through the 330 Ω resistor into the Blue LED’s positive leg (anode). The other leg (cathode) connects back to GND to complete the circuit.'],
  redLed:['Red LED on D9','When D9 is HIGH, current flows from D9 through its own 330 Ω resistor into the Red LED’s positive leg (anode). The other leg (cathode) connects back to GND to complete the circuit.'],
  ledGround:['LED ground return','Follow the pale wire from the LED’s negative leg to the Uno socket marked GND. An open return would break the circuit and the LED would stay dark.']
} as const;
const socket = (x:number,y:number) => `<rect x="${x}" y="${y}" width="6" height="6" rx="1" fill="#939a9c"/><rect x="${x+1}" y="${y+1}" width="4" height="4" fill="#161d20"/>`;
const sockets = (x:number,y:number,n:number) => Array.from({length:n},(_,i)=>socket(x+i*10,y)).join('');
const part = (name:keyof typeof parts,inside:string) => `<g data-part="${name}" tabindex="0" role="button" aria-label="${parts[name][0]}">${inside}</g>`;
const groundColor = '#dae1c7';
const groundRailX = 42;
// The top header on the Uno R3 places GND between AREF and D13.
const groundPinX = 133;

function wirePath(d:string,color:string,name='') {
  return `<path d="${d}" stroke="#101a20" stroke-width="6" fill="none" stroke-linejoin="round"/>
    <path class="${name}" d="${d}" stroke="${color}" stroke-width="3" fill="none" stroke-linejoin="round"/>`;
}

function lampBranch(output:8|9,y:number) {
  const blue = output === 8;
  const name = blue ? 'Blue' : 'Red';
  const color = blue ? '#8bd9f4' : '#ffad92';
  const pinX = blue ? 193 : 183;
  return part(blue ? 'blueLed' : 'redLed', `<g class="external-led ${blue?'blue':'red'}">
    ${wirePath(`M${pinX} 106V${y}H159`,color,'output-wire')}
    ${wirePath(`M131 ${y}H92`,color,'anode-wire')}
    ${wirePath(`M80 ${y}H${groundRailX}`,groundColor,'cathode-wire')}
    <g transform="translate(0 ${y})">
      <path class="cathode" d="M80 -11V0" stroke="#c9d2bc" stroke-width="3"/>
      <path class="anode" d="M92 -11V0" stroke="#c9d2bc" stroke-width="3"/>
      <path class="lens" d="M76 -13v-7a10 10 0 0 1 20 0v7Z"/>
      <rect x="74" y="-13" width="24" height="4" rx="2" fill="#adc6bd"/>
      <rect class="resistor" x="131" y="-4" width="28" height="8" rx="3" fill="#e7cc94" stroke="#f5dfb0"/>
      <path d="M136 -4v8m5 -8v8" stroke="#ce651d" stroke-width="2.5"/>
      <path d="M146 -4v8" stroke="#654427" stroke-width="2.5"/><path d="M154 -4v8" stroke="#aa874c" stroke-width="2"/>
      <text x="69" y="-16" text-anchor="end">${name}</text>
      <text x="145" y="-8" text-anchor="middle">330 Ω</text>
      <text x="200" y="3">D${output}</text>
    </g>
    <circle cx="${pinX}" cy="106" r="2.5" fill="${color}"/>
  </g>`);
}

export function boardView(two:boolean,wire:Wire) {
  const selectedX = wire === 2 ? 258 : 248;
  const blueY = two ? 39 : 58;
  const redY = 79;
  return `<svg class="uno" viewBox="0 0 400 264" role="group" aria-label="Simulated Uno R3 board with wired LEDs and button signals">
  ${part('board',`<path d="M55 95h231l12 13v116l-17 17H55q-10 0-10-10V105q0-10 10-10Z" fill="#137c79" stroke="#55af9d" stroke-width="2"/>${[[57,107],[282,117],[57,229],[282,226]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#182b31" stroke="#c8cfab" stroke-width="2"/>`).join('')}
  <path d="M68 162h63l14 14h80m-140-33h45l16 16h60m-68 46h104l19-19h21" fill="none" stroke="#54b4a0" opacity=".5"/><text x="171" y="147" class="silk">UNO R3</text><text x="170" y="158" class="silk-small">DIGITAL WORKBENCH</text>`)}
  <path d="M31 115h50v34H31Z" fill="#aab5b9" stroke="#e4e7df"/><path d="M31 120h8v25h-8Z" fill="#50606a"/><rect x="38" y="187" width="45" height="28" rx="4" fill="#15232b"/><rect x="38" y="189" width="6" height="24" fill="#393e43"/>
  <g fill="#a2b3b3" stroke="#193438"><circle cx="103" cy="196" r="7"/><circle cx="119" cy="196" r="7"/></g>
  ${part('chip',`<rect x="143" y="171" width="105" height="31" rx="4" fill="#182329" stroke="#a6b8ab"/>${Array.from({length:14},(_,i)=>`<path d="M${148+i*7.2} 169v4m0 27v4" stroke="#d0d3bb" stroke-width="3"/>`).join('')}<text x="196" y="190" text-anchor="middle" class="chip-title">ATmega328P</text>`)}
  ${part('pins',`<rect x="97" y="99" width="103" height="14" rx="2" fill="#151e22"/><rect x="205" y="99" width="81" height="14" rx="2" fill="#151e22"/>${sockets(100,103,10)}${sockets(205,103,8)}<text x="205" y="125" class="silk-small">DIGITAL I/O</text>`)}
  ${part('power',`<rect x="136" y="217" width="79" height="14" rx="2" fill="#152128"/>${sockets(139,221,8)}<text x="147" y="212" class="silk-small">5V · GND</text>`)}
  <rect x="224" y="217" width="60" height="14" rx="2" fill="#152128"/>${sockets(227,221,6)}
  ${wirePath(`M${selectedX} 106V78Q${selectedX} 70 ${selectedX+8} 70H330V92`,'#72aefb')}
  ${two?wirePath('M238 106V84Q238 77 246 77H368V155','#ff8d7c'):''}
  ${part('ledGround',`${wirePath(`M${groundRailX} ${blueY}V90H${groundPinX}V106`,groundColor,'ground-wire')}
    <text x="${groundPinX}" y="123" text-anchor="middle">GND</text><circle cx="${groundPinX}" cy="106" r="2.5" fill="${groundColor}"/>`)}
  ${lampBranch(8,blueY)}${two ? lampBranch(9,redY) : ''}
  ${two ? `<circle cx="${groundRailX}" cy="${redY}" r="3" fill="${groundColor}" pointer-events="none"/>` : ''}
  <g class="board-button blue" data-switch="1" tabindex="0" role="button" aria-label="Blue board switch"><rect x="308" y="92" width="45" height="42" rx="5" fill="#24313a" stroke="#8db6c4"/><circle cx="330" cy="111" r="13" fill="#477ba7"/><text x="330" y="153" text-anchor="middle">D${wire}</text></g>
  ${two?'<g class="board-button red" data-switch="2" tabindex="0" role="button" aria-label="Red board switch"><rect x="346" y="155" width="42" height="40" rx="5" fill="#24313a" stroke="#d9a19b"/><circle cx="367" cy="174" r="12" fill="#b45b50"/><text x="367" y="213" text-anchor="middle">D4</text></g>':''}
  </svg>`;
}
