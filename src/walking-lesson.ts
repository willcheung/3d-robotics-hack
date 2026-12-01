import type {Lesson,Language} from './lessons.ts';
import {walkingLevels,walkingTargets,levelNames,type WalkingLevel} from './walking-levels.ts';

function beginnerProgram(language:Language,steps:number,exitSteps?:number){
  const turning=exitSteps!==undefined;
  if(language==='java')return `public class Main {
    public static void main(String[] args) throws Exception {
        // The number tells Relay how many steps to walk.
        Robot.walkForward(${steps});${turning?`
        Robot.turnLeft();
        // Walk to the green square, then park.
        Robot.walkForward(${exitSteps});
        Robot.stop();`:''}
    }
}`;
  return `from robot import walk_forward${turning?', turn_left, stop':''}

# The number tells Relay how many steps to walk.
await walk_forward(${steps})${turning?`
await turn_left()
# Walk to the green square, then park.
await walk_forward(${exitSteps})
await stop()`:''}`;
}
export const beginnerTurnExample=(language:Language)=>beginnerProgram(language,4,1);
const footKey='FL = orange front left, FR = blue front right, RL = purple rear left, RR = gold rear right.';
function controller(level:WalkingLevel,lang:Language,fixed:boolean,rightLoad=false){
  const advanced=level==='walk-adapt', java=lang==='java';
  if(level==='walk-route')return beginnerProgram(lang,fixed?4:2,3);
  const foot=rightLoad?'FR':'FL',cm=rightLoad?2:-2;
  const lift=java?`Robot.liftFoot(Robot.${foot});`:`await lift_foot(${foot})`;
  const shift=java?`Robot.shiftWeight(${cm});`:`await shift_weight(${cm})`;
  const sequence=fixed?[[`Move the body 2 cm ${rightLoad?'left':'right'} before lifting the loaded foot.`,shift],[rightLoad?'Raise the blue front-right foot.':'Raise the orange front-left foot.',lift]]:[['Watch what supports the left-loaded tray when this foot leaves.',lift],['Shift the body right. Test whether this happens in time.',shift]];
  if(java)return `// ${advanced?footKey:'Help Relay keep its balance when it turns.'}
public class Main {
    // The route below calls this method whenever it needs a quarter turn.
    static void turnLeft() throws Exception {
${advanced?`        // Sample signed weight offset in cm (+ is left). Choose a lead foot.
        double offset = Robot.balance();
        // Begin with the blue front-right foot.
        int lead = Robot.FR;
        // For a right load, choose the foot to lift. Test both loads.
        if (offset < 0) {
            lead = Robot.${fixed?'FL':'FR'};
        }
        // A reading of 1 means this foot is planted at the last sample.
        if (Robot.footContact(lead) == 1) {
            Robot.liftFoot(lead);
        }
        // Move the other feet through the turn. The lead finishes raised.
        Robot.pivotLeft();
        // Land the lead foot before walking again.
        Robot.plantFoot(lead);`:sequence.map(([comment,line])=>'        // '+comment+'\n        '+line).join('\n')+`
        // Pivot 90 degrees left. The lead finishes raised.
        Robot.pivotLeft();
        // Plant the lead foot to finish the turn.
        Robot.plantFoot(Robot.${foot});`}
    }

    // Route: walk east to the corner, use our turn, walk north and park.
    public static void main(String[] args) throws Exception {
        // Each call takes 1–8 whole steps of 4 cm. Four reach the corner.
        Robot.walkForward(4);
        // Call the editable method above.
        turnLeft();
${advanced?'        // Read the completed heading in degrees, east = 0 and north = 90.\n        System.out.println(Robot.heading());\n':''}        // The crew waits three steps north of the corner.
        Robot.walkForward(3);
        // Stop in the marked delivery zone.
        Robot.stop();
    }
}`;
  return `# ${advanced?footKey:'Help Relay keep its balance when it turns.'}
from robot import walk_forward, shift_weight, lift_foot, pivot_left, plant_foot, stop
from robot import ${advanced?'FL, FR, balance, foot_contact, heading':foot}

# The route below calls this helper whenever it needs a quarter turn.
async def turn_left():
${advanced?`    # Sample signed weight offset in cm (+ is left). Choose a lead foot.
    offset = await balance()
    # Begin with the blue front-right foot.
    lead = FR
    # For a right load, choose the foot to lift. Test both loads.
    if offset < 0:
        lead = ${fixed?'FL':'FR'}
    # A reading of 1 means this foot is planted at the last sample.
    if await foot_contact(lead) == 1:
        await lift_foot(lead)
    # Move the other feet through the turn. The lead finishes raised.
    await pivot_left()
    # Land the lead foot before walking again.
    await plant_foot(lead)`:sequence.map(([comment,line])=>'    # '+comment+'\n    '+line).join('\n')+`
    # Pivot 90 degrees left. The lead finishes raised.
    await pivot_left()
    # Plant the lead foot to finish the turn.
    await plant_foot(${foot})`}

# Route: each call takes 1–8 whole steps of 4 cm. Four reach the corner.
await walk_forward(4)
# Call the editable helper above.
await turn_left()
${advanced?'# Read the completed heading in degrees, east = 0 and north = 90.\nprint(await heading())\n':''}# The crew waits three steps north of the corner.
await walk_forward(3)
# Stop in the marked delivery zone.
await stop()`;
}
export const walkGuide={
 'walk-route':{objective:'Walk to the crew',edit:'Find the number inside the walk command.',predict:'Where will Relay stop?',reflect:'Which number changed how far Relay walked?',hints:['Run the example and watch one step.','The yellow stripe is four steps from the dock. Change the number inside the walk command.','At the stripe, open the turning example. The green square is three steps after the turn.'] },
 'walk-turn':{objective:'Balance before lifting a foot',edit:'Look at the first two actions inside the turn.',predict:'Does Relay shift its weight or lift its foot first?',reflect:'Which contact disappeared first? How did shifting before the lift change the support triangle?',hints:['Compare the first failure with the previous sample. Find the lifted leg.','The weight dot must stay inside the triangle made by the other three feet.','Move the rightward weight shift ahead of the front-left lift. Keep the pivot and plant in order.']},
 'walk-adapt':{objective:'Choose a foot for each load',edit:'Choose which foot lifts when the crate is on the right.',predict:'Which foot will this code lift first?',reflect:'Explain why the same source handled or missed each load. Where would the projected weight sit after the opposite lift?',hints:['Sample the signed balance before the first lift. A negative reading means right.','Try lifting a foot on the lighter side. Compare the two remaining triangles.','For negative balance choose front left. Otherwise try front right. Run the same controller on both loads.']},
} as const;
export const walkingLessons:Lesson[]=walkingLevels.map(id=>{
 const g=walkGuide[id],scenarios=walkingTargets[id];
 const pair=(fixed:boolean,right=false)=>({python:controller(id,'python',fixed,right),java:controller(id,'java',fixed,right)});
 return {id,version:1,title:levelNames[id]+' · '+g.objective,job:'Deliver the supply crate across the L-shaped bridge and park beside the stranded crew.',beneficiary:'Stranded bridge crew',consequence:'The crew receives its supplies.',application:'Compact quadrupeds move individual feet while the other legs support their body.',source:'https://github.com/dorianborian/sesame-robot',otherApplications:'Carrying instruments over uneven terrain.',prerequisites:[],conceptId:id,concept:g.objective,recap:g.edit,units:'4 cm per step. Signed weight shifts from −2 to +2 cm.',comments:footKey,hints:[...g.hints],transfer:g.reflect,scenarios,next:null,transferTarget:scenarios[1],starters:id==='walk-route'?{python:beginnerProgram('python',1),java:beginnerProgram('java',1)}:pair(false),wrong:pair(false),reference:pair(true),transferReference:pair(true,id==='walk-turn')};
});
