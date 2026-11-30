import type {Wire} from './circuit-model.ts';
export const parts = {
  board:['Uno R3 board','The teal board holds the chip and connects it to the sockets around its edges. RoboLab runs your Python or Java rule against this simulated board.'],
  chip:['ATmega328P','This is the microcontroller on a real Uno R3. A microcontroller reads inputs, follows a program and changes outputs. Here the simulator does those jobs.'],
  pins:['Digital pins','The black sockets connect wires to numbered pins. The program reads a button through its input pin and drives each lamp through an output pin.'],
  power:['5V and GND','Pressing a button connects its signal to 5 volts (HIGH or 1). Each input has its own 10 kΩ pull-down to ground (GND, 0 volts), so a released or disconnected input reads LOW or 0.'],
  lamp:['Lamp output','D8 drives the Blue LED through a current-limiting resistor to GND. In the buzzer game, D9 drives a separate Red LED the same way. HIGH lights an LED.']
} as const;
const socket = (x:number,y:number) => `<rect x="${x}" y="${y}" width="6" height="6" rx="1" fill="#939a9c"/><rect x="${x+1}" y="${y+1}" width="4" height="4" fill="#161d20"/>`;
const sockets = (x:number,y:number,n:number) => Array.from({length:n},(_,i)=>socket(x+i*10,y)).join('');
const part = (name:keyof typeof parts,inside:string) => `<g data-part="${name}" tabindex="0" role="button" aria-label="${parts[name][0]}">${inside}</g>`;
// A component view, with signal paths highlighted. Full return paths and
// resistors are explained at their terminals to keep the connections legible.
export function boardView(two:boolean,wire:Wire) {
  const selectedX = wire === 2 ? 258 : 248;
  const wirePath=(d:string,color:string)=>`<path d="${d}" stroke="#101a20" stroke-width="7" fill="none"/><path d="${d}" stroke="${color}" stroke-width="3.5" fill="none" stroke-linejoin="round"/>`;
  const led=(x:number,label:string,side:string)=>`<g class="external-led ${side}"><path d="M${x-6} 62v17m12-17v17" stroke="#b9c5ab" stroke-width="3"/><path class="lens" d="M${x-10} 63v-10a10 10 0 0 1 20 0v10Z"/><rect x="${x-12}" y="62" width="24" height="4" rx="2" fill="#adc6bd"/><text x="${x}" y="33" text-anchor="middle">${label}</text></g>`;
  return `<svg class="uno" viewBox="0 0 400 264" role="group" aria-label="Interactive simulated Uno R3 board and signal wires">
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
  ${wirePath('M190 106V84Q190 77 182 77H121','#8bd9f4')}
  ${two?wirePath('M180 106V91H83V76','#ffad92'):''}
  ${part('lamp',led(115,'D8','blue')+(two?led(77,'D9','red'):''))}
  <g class="board-button blue" data-switch="1" tabindex="0" role="button" aria-label="Blue board switch"><rect x="308" y="92" width="45" height="42" rx="5" fill="#24313a" stroke="#8db6c4"/><circle cx="330" cy="111" r="13" fill="#477ba7"/><text x="330" y="153" text-anchor="middle">D${wire}</text></g>
  ${two?'<g class="board-button red" data-switch="2" tabindex="0" role="button" aria-label="Red board switch"><rect x="346" y="155" width="42" height="40" rx="5" fill="#24313a" stroke="#d9a19b"/><circle cx="367" cy="174" r="12" fill="#b45b50"/><text x="367" y="213" text-anchor="middle">D4</text></g>':''}
  </svg>`;
}

