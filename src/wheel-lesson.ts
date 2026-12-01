import {isGateLevel,type GateLevel} from './gate-model.ts';
import type {Language,Lesson} from './lessons.ts';
import {wheelNames,wheelTargets,type WheelLevel} from './wheel-model.ts';

function program(level:WheelLevel,lang:Language,solved:boolean) {
  const corner=level==='wheel-corner', java=lang==='java';
  const comment=java?'//':'#', call=java?'Robot.':'await ',end=java?';':'';
  const lines=corner?[
    comment+' Drive to the bend.',call+'drive(2)'+end,
    comment+' '+call+(java?'turnLeft()':'turn_left()')+end,
    comment+' Drive the last two tiles.',call+'drive(2)'+end,
  ]:[comment+' Roll this many tiles toward the crew.',call+'drive('+(solved?3:1)+')'+end];
  if(corner&&solved)lines[2]=lines[2].slice(comment.length+1);
  return java?'public class Main {\n    public static void main(String[] args) throws Exception {\n'+lines.map(l=>'        '+l).join('\n')+'\n    }\n}':
    'from robot import drive'+(corner?', turn_left':'')+'\n\n'+lines.join('\n');
}
export function gatePrograms(left:number,right:number){
  const speeds=left+', '+right;
  return {python:'from robot import steer\n\n# Left wheels, right wheels (%). Drive for 3 seconds.\nawait steer('+speeds+')',
    java:'public class Main {\n    public static void main(String[] args) throws Exception {\n        // Left wheels, right wheels (%). Drive for 3 seconds.\n        Robot.steer('+speeds+');\n    }\n}'};
}
function gateLesson(id:GateLevel):Lesson {
  const mirror=id==='wheel-gate-right';
  const starters=mirror?gatePrograms(40,75):gatePrograms(60,60);
  const reference=mirror?gatePrograms(75,40):gatePrograms(40,75);
  return {id,version:1,title:wheelNames[id],job:mirror?'The cones have moved to the other side. Get the whole rover through the new gate.':'Steer the supply rover between the two orange cones. Get all four wheels across.',
    beneficiary:'Loading yard crew',consequence:'The supply rover clears the gate.',application:'Warehouse rovers steer by varying the speeds on their two sides.',
    source:'https://docs.wpilib.org/en/stable/docs/software/kinematics-and-odometry/differential-drive-kinematics.html',otherApplications:'Steering a floor-cleaning robot.',
    prerequisites:[],conceptId:id,concept:mirror?'Reverse the direction of a curve':'Steer with two wheel speeds',
    recap:'A new trial starts with the rover facing the white arrow.',units:'Each side takes −100 to 100 percent. Positive rolls forward, zero stops, and negative rolls backward. Each steer call lasts 3 seconds unless the rover hits a cone or the yard edge.',
    comments:'The first number drives the left side. The second drives the right.',hints:['Trace the path from START toward the gate.','Try changing just one side and compare the curve.','The side on the outside of a forward curve travels farther.'],
    transfer:'What happens to the path if you swap the two speeds?',scenarios:wheelTargets[id],next:mirror?null:'wheel-gate-right',transferTarget:id,starters,wrong:starters,reference,transferReference:reference};
}
export const wheelLessons:Lesson[]=(Object.keys(wheelTargets) as WheelLevel[]).map(id=>{
  if(isGateLevel(id))return gateLesson(id);
  const corner=id==='wheel-corner',pair=(fixed:boolean)=>({python:program(id,'python',fixed),java:program(id,'java',fixed)});
  return {id,version:1,title:wheelNames[id],job:corner?'The bridge bends at tile 2. Get the crate around the corner to the crew on tile 4.':'Bring the orange supply crate to the crew on tile 3.',
    beneficiary:'Bridge repair crew',consequence:'The crew receives its crate.',application:'A wheeled delivery cart follows a route between stops.',source:'https://docs.wpilib.org/en/stable/docs/software/kinematics-and-odometry/differential-drive-kinematics.html',otherApplications:'Moving supplies between workstations.',
    prerequisites:[],conceptId:id,concept:corner?'Turn before driving the next stretch':'Choose a distance in tiles',recap:corner?'Drive moves forward in the direction the rover faces.':'Each number on the bridge marks one more tile.',
    units:'Drive takes 1 to 8 whole tiles. A left turn rotates the rover 90 degrees in place.',comments:'Each drive ends at a tile center.',
    hints:corner?['Look for the bend at tile 2.','The front lamps show which way the next drive will go.','Remove the comment marks from the turn line between the two drives.']:['Follow the numbers on the bridge.','Count from the starting dock to the green tile.','Try 3 inside drive, then run your code again.'],
    transfer:corner?'What would happen if you moved the turn above the first drive?':'Where would the rover stop if you used 2?',
    scenarios:wheelTargets[id],next:'wheel-gate-left',transferTarget:id,starters:pair(false),wrong:pair(false),reference:pair(true),transferReference:pair(true)};
});
