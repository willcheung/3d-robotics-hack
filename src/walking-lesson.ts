import type {Lesson,Language} from './lessons.ts';
import {walkingLevels,walkingTargets,levelNames,type WalkingLevel} from './walking-levels.ts';

const routePython=`# Bring the supply crate to the crew. Each walking call finishes its motion.
from robot import walk_forward, turn_left, stop

# First edit: approach steps (1–8 whole steps per call, 4 cm each).
approach = 2

# Walk east from the dock to your chosen turn point.
await walk_forward(approach)

# The automatic turn can lead with FR (blue front right) or FL (orange front left).
# Face north with a slow, supported quarter turn.
await turn_left()

# Walk three 4 cm steps toward the crew.
await walk_forward(3)

# Park with all four feet planted.
await stop()`;
const routeJava=`// Bring the supply crate to the crew.
public class Main {
    // Java starts here. Robot calls finish their motion before returning.
    public static void main(String[] args) throws Exception {
        // First edit: approach steps (1–8 whole steps per call, 4 cm each).
        int approach = 2;

        // Walk east to your chosen turn point.
        Robot.walkForward(approach);

        // Automatic turns can lead with FR (blue front right) or FL (orange front left).
        // Face north with a slow, supported quarter turn.
        Robot.turnLeft();

        // Walk three 4 cm steps toward the crew.
        Robot.walkForward(3);

        // Park with all four feet planted.
        Robot.stop();
    }
}`;
const footKey='FL = orange front left, FR = blue front right, RL = purple rear left, RR = gold rear right.';
function controller(level:WalkingLevel,lang:Language,fixed:boolean,rightLoad=false){
  const advanced=level==='walk-adapt', java=lang==='java';
  if(level==='walk-route')return (java?routeJava:routePython).replace('approach = 2','approach = '+(fixed?4:2));
  const foot=rightLoad?'FR':'FL',cm=rightLoad?2:-2;
  const lift=java?`Robot.liftFoot(Robot.${foot});`:`await lift_foot(${foot})`;
  const shift=java?`Robot.shiftWeight(${cm});`:`await shift_weight(${cm})`;
  const sequence=fixed?[[`Move the body 2 cm ${rightLoad?'left':'right'} before lifting the loaded foot.`,shift],[rightLoad?'Raise the blue front-right foot.':'Raise the orange front-left foot.',lift]]:[['Watch what supports the left-loaded tray when this foot leaves.',lift],['Shift the body right. Test whether this happens in time.',shift]];
  if(java)return `// ${footKey}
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
  return `# ${footKey}
from robot import walk_forward, shift_weight, lift_foot, pivot_left, plant_foot, stop
from robot import FL, FR, RL, RR, balance, foot_contact, heading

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
 'walk-route':{objective:'Plan the route',edit:'Change the approach count.',predict:'At which eastward distance will your robot turn?',reflect:'Where did the turn actually start? Would moving the crate change the corner?',hints:['Look for the elbow in the deck, 16 cm east of the dock.','Multiply your approach count by 4 cm. Compare that distance with the corner.','Walk four steps east, turn left, then walk three steps north and stop.']},
 'walk-turn':{objective:'Rewrite the turn',edit:'Reorder the first two actions in the turn helper.',predict:'Which three feet will support the crate at the first lift?',reflect:'Which contact disappeared first? How did shifting before the lift change the support triangle?',hints:['Compare the first failure with the previous sample. Find the lifted leg.','The weight dot must stay inside the triangle made by the other three feet.','Move the rightward weight shift ahead of the front-left lift. Keep the pivot and plant in order.']},
 'walk-adapt':{objective:'Make the controller adapt',edit:'Change the lead foot chosen for a right-loaded crate.',predict:'Predict a safe first lift for each load. Which sign will the balance sensor return?',reflect:'Explain why the same source handled or missed each load. Where would the projected weight sit after the opposite lift?',hints:['Sample the signed balance before the first lift. A negative reading means right.','Try lifting a foot on the lighter side. Compare the two remaining triangles.','For negative balance choose front left. Otherwise try front right. Run the same controller on both loads.']},
} as const;
export const walkingLessons:Lesson[]=walkingLevels.map(id=>{
 const g=walkGuide[id],scenarios=walkingTargets[id];
 const pair=(fixed:boolean,right=false)=>({python:controller(id,'python',fixed,right),java:controller(id,'java',fixed,right)});
 return {id,version:1,title:levelNames[id]+' · '+g.objective,job:'Deliver the supply crate across the L-shaped bridge and park beside the stranded crew.',beneficiary:'Stranded bridge crew',consequence:'The crew receives its supplies.',application:'Compact quadrupeds move individual feet while the other legs support their body.',source:'https://github.com/dorianborian/sesame-robot',otherApplications:'Carrying instruments over uneven terrain.',prerequisites:[],conceptId:id,concept:g.objective,recap:g.edit,units:'4 cm per step. Signed weight shifts from −2 to +2 cm.',comments:footKey,hints:[...g.hints],transfer:g.reflect,scenarios,next:null,transferTarget:scenarios[1],starters:pair(false),wrong:pair(false),reference:pair(true),transferReference:pair(true,id==='walk-turn')};
});
