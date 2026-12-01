import type {ExperimentId, Language} from './circuit-model.ts';
import boardJava from '../java/Board.java?raw';

export function starter(experiment: ExperimentId, language: Language) {
  if (experiment !== 'buzzer') return language === 'python'
    ? '# Read a pin. Return 1 to light D8, or 0 to turn it off.\nlevel = await read(2)\nreturn level'
    : '// Read a pin. Return 1 to light D8, or 0 to turn it off.\nint level = read(2);\nreturn level;';
  return language === 'python'
    ? '# A new press can change the winner.\nif pressed == BLUE:\n    return BLUE\nif pressed == RED:\n    return RED\nreturn winner'
    : '// A new press can change the winner.\nif (pressed == BLUE) {\n    return BLUE;\n}\nif (pressed == RED) {\n    return RED;\n}\nreturn winner;';
}
// Only the function body is editable. The host owns all pins, event order,
// memory and lamp state. The harness can request inputs and propose outputs.
export function program(language: Language, source: string, count: number) {
  const body = source.split('\n').map(line => '    ' + line).join('\n');
  const python=language==='python';
  const prefix = python ? `from _robot_rpc import call
NONE, BLUE, RED, TIE = 0, 1, 2, 3
async def read(pin):
    return await call('readPin', pin)
async def rule(pressed, winner):` : `public class Main extends Board {
  static int rule(int pressed, int winner) throws Exception {`;
  const suffix = python ? `for _ in range(${count}):
    result = await rule(await call('pressEdge'), await call('winnerMemory'))
    await call('driveOutput', result)
` : `  }
  public static void main(String[] args) throws Exception {
    for (int event = 0; event < ${count}; event++) {
      output(rule(edge(), memory()));
    }
  }
}
${boardJava}`;
  const offset=prefix.split('\n').length;
  return {
    source:[prefix,body,suffix].join('\n'),
    ruleLine(diagnostic:string){
      const pattern=python?/File "student\.py", line (\d+)/g:/Main\.java:(\d+)/g;
      for(const match of diagnostic.matchAll(pattern)){
        const line=Number(match[1])-offset;
        if(line>=1 && line<=source.split('\n').length)return line;
      }
      return null;
    },
  };
}
