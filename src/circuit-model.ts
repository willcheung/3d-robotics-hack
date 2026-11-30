export type ExperimentId = 'light' | 'wire' | 'buzzer';
export type Language = 'python' | 'java';
// Each sample is a pair of switch levels. Bit 0 is Blue, bit 1 is Red.
export type Sample = 0 | 1 | 2 | 3 | 'reset';
export type Wire = 2 | 3;
export const MAX_SAMPLES = 48;
export const demoRound: Sample[] = [1, 0, 2, 0];
export const levelName = (level: number) => level ? 'HIGH' : 'LOW';
export const playerName = (winner: number) => ['None', 'Blue', 'Red'][winner];
export function edge(before: number, after: number) { return after & ~before; }
export function describe(before: number, event: Sample) {
  if (event === 'reset') return 'New round';
  if (before === event) return 'Held steady';
  return ['Blue', 'Red'].flatMap((name, i) => ((before ^ event) & 1 << i)
    ? [name + (event & 1 << i ? ' pressed' : ' released')] : []).join(' + ');
}
export type Observation = { event: string; levels: number; winner: number; blueLamp: boolean; redLamp: boolean; reads: string[] };
export type BoardCommand = {op: 'readPin' | 'driveOutput' | 'pressEdge' | 'winnerMemory'; value?: number};
export function isBoardCommand(op: string) { return ['readPin','driveOutput','pressEdge','winnerMemory'].includes(op); }
export function boardCommand(input: Record<string, unknown>): BoardCommand {
  const {op, value} = input;
  if (typeof op !== 'string' || !isBoardCommand(op)) throw Error('Unknown board operation.');
  const argument = op === 'readPin' || op === 'driveOutput';
  if (Object.keys(input).length !== (argument ? 2 : 1) || (argument && (typeof value !== 'number' || !Number.isInteger(value)))) throw Error('Expected a whole-number board argument.');
  if (op === 'readPin' && ![2,3,4].includes(Number(value))) throw Error('Read digital input D2, D3 or D4.');
  if (op === 'driveOutput' && ![0,1,2].includes(Number(value))) throw Error('Return a valid lamp level or player.');
  return input as BoardCommand;
}
export function pinLevel(levels: number, wire: Wire, pin: number) {
  return pin === wire ? levels & 1 : pin === 4 ? (levels >> 1) & 1 : 0;
}
export class CircuitReplay {
  readonly rows: Observation[] = [];
  private levels = 0;
  private winner = 0;
  private reads: string[] = [];
  private readonly tape: Sample[];
  readonly experiment: ExperimentId;
  readonly wire: Wire;
  constructor(experiment: ExperimentId, wire: Wire, samples: readonly Sample[]) {
    this.experiment = experiment;
    this.wire = wire;
    if (samples.length > MAX_SAMPLES) throw Error('Recording is full. Reset to record again.');
    this.tape = [...samples];
  }
  get complete() { return this.rows.length === this.tape.length; }
  command(command: BoardCommand): number | null {
    if (this.complete) throw Error('The recording has ended.');
    const event = this.tape[this.rows.length], next = event === 'reset' ? 0 : event;
    const pressed = edge(this.levels, next);
    switch (command.op) {
      case 'readPin': {
        const value = pinLevel(next, this.wire, command.value!);
        this.reads.push('D' + command.value + ' ' + levelName(value));
        return value;
      }
      case 'pressEdge': return pressed;
      case 'winnerMemory': return event === 'reset' ? 0 : this.winner;
      case 'driveOutput': {
        const value = event === 'reset' ? 0 : command.value!;
        if (this.experiment !== 'buzzer' && value > 1) throw Error('D8 takes 0 (off) or 1 (on).');
        this.winner = this.experiment === 'buzzer' ? value : 0;
        this.rows.push({event:describe(this.levels,event), levels:next, winner:this.winner,
          blueLamp:value === 1, redLamp:value === 2, reads:this.reads});
        this.levels = next;
        this.reads = [];
        return null;
      }
    }
  }
}
export function explainReplay(rows:readonly Observation[],experiment:ExperimentId,wire:Wire) {
  if(experiment!=='buzzer') {
    const press=rows.find(row=>row.levels===1);
    if(!press)return '';
    if(wire===3&&press.reads.includes('D2 LOW')&&!press.blueLamp) return 'D3 went HIGH. The rule read D2 LOW, so D8 stayed off.';
    return 'Blue was pressed and D8 was '+(press.blueLamp?'ON.':'OFF.');
  }
  for(let i=1;i<rows.length;i++){
    const before=rows[i-1],after=rows[i];
    if(!before.winner||!after.event.includes('pressed'))continue;
    const challenger=before.winner===1?'Red':'Blue';
    if(!after.event.includes(challenger+' pressed'))continue;
    if(after.winner===before.winner)return playerName(before.winner)+' kept the point when '+challenger+' pressed.';
    if(playerName(after.winner)===challenger)return challenger+' took the point from '+playerName(before.winner)+'.';
  }
  return '';
}
export function starterPreview(experiment: ExperimentId, wire: Wire, tape: readonly Sample[]) {
  const board = new CircuitReplay(experiment, wire, tape);
  for (const _ of tape) {
    const pressed = board.command({op:'pressEdge'});
    const result = experiment !== 'buzzer' ? board.command({op:'readPin',value:2})
      : pressed === 1 || pressed === 2 ? pressed : board.command({op:'winnerMemory'});
    board.command({op:'driveOutput',value:result!});
  }
  return board.rows;
}

