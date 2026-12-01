# Play the circuit workbench

[Open the local homepage](http://127.0.0.1:4393/). Blue and Red work with a pointer, a touchscreen, or the **B** and **R** keys. One player can use both. Two players can take a key or a button each.

## Try it with a kid

1. On the homepage, press Blue, then Red. Ask who should have the point. Open **buzzer code** and run the replay. Select **Blue released**, then step to **Red pressed**. Compare the input levels, winner and lit lamp at those two moments.
2. Choose **A · One light**. Hold Blue and ask what D8 will do when the button opens. Let go. Run the recording and select each event to see the rule’s reading and the lamp together. Tap the chip and the power sockets to see their jobs.
3. Choose **B · Move a wire**. Press Blue once, switch its signal to D3, and run the same presses. Ask the learner to point to the pin that went HIGH and the pin the rule read. Have them repair the rule and run the identical recording. Ask *why did moving a wire break the game?*
4. Return to **C · Buzzer**. Edit the rule so a player who already won keeps the point. Replay and reverse the players. Try a new round and press both together. Ask *why should letting go of a button keep the winner?* Open the free hint if the learner can describe the rule but needs help writing it.

The physical switch level is temporary. The winner is stored between samples. A useful learner explanation can predict what happens after a release or a swapped wire before running the code. Record which prediction, first edit and repair the learner makes independently, and which hint they use.

## What the simulator does

- The teal outline is the board. The dark ATmega328P is the microcontroller on the reference Uno R3. Follow D8 through the 330 Ω resistor and Blue LED to the labeled GND socket. In Buzzer, D9 has a separate resistor and Red LED. The two LEDs share a ground return. **Trace the wiring** also lists the button supply and pull-down connections. The lab executes ordinary Python or Java in RoboLab’s isolated runtimes. [Arduino Uno R3 reference](https://docs.arduino.cc/hardware/uno-rev3/)
- Pressing a switch connects its input to 5 V. A dedicated 10 kΩ pull-down from each input to GND keeps a disconnected or released input LOW. Moving Blue changes its jumper between D2 and D3. Red uses D4. D8 and D9 each drive an LED through a simulated 330 Ω resistor to GND. The model uses ideal digital levels and omits switch bounce and analog transients.
- Replay starts from released inputs, both lamps off and an empty winner. A sample records both switch levels. A rising edge identifies a new press. Repeated held levels do not create a new press. Two new presses sampled together are a tie. The starter leaves memory alone on a tie or a release. New round clears the stored winner.
- The editable rule returns an output for each input. The host owns the recording, pin readings, winner memory and lamp state. The live starter preview responds immediately. **Run replay** executes the current source in the chosen runtime against a snapshot of the recorded inputs. After a successful edited run, new inputs trigger another replay. The trace identifies its source.
- Each profile has its own device-local circuit drafts, wire choices and recordings per experiment and language. Guests share the guest slot on that device. **Continue** opens the last lab for the current profile. The existing course still uses its normal cloud drafts and checked progression. Circuit experiments award no family points.
- **Stop** ends the current runtime. **Reset** empties the recording and keeps the code. **Restore starter** keeps a return copy. The board parts have accessible names and keyboard controls. Keyboard and Chromium touch emulation were exercised for local review. Assistive technology and physical-device observation remain open.

## Local run

Sign in from the header on the homepage, in Circuit Lab or in Robot Missions. Parent email and student codes use the same account on each screen. Closing the account dialog returns to the current activity. For this local preview, use **parent@example.test** and read the verification code in **work/preview-inbox/signin.txt** in the review folder. Local families last until the preview process stops. The hosted site uses its normal email service.

Keep the local Docker-compatible engine available for Java. Run these commands from the review worktree.

```sh
export APP_ORIGIN=http://127.0.0.1:4393
export VITE_RUNTIME_ORIGIN=http://127.0.0.1:4394
export DOCKER_HOST="unix://$HOME/.colima/robolab/docker.sock"
VITE_HOSTED=1 VITE_LOCAL_FAMILY_PREVIEW=1 npm run build
npm run preview -- --local-family
```

The [homepage](http://127.0.0.1:4393/), [one-light exercise](http://127.0.0.1:4393/?lab=circuit&exercise=light), [moved-wire exercise](http://127.0.0.1:4393/?lab=circuit&exercise=wire) and [buzzer](http://127.0.0.1:4393/?lab=circuit&exercise=buzzer) all accept guest practice. Walking Lab’s image previews its separate review branch. This review candidate starts from accepted main.

Review images show the [desktop homepage](images/playable/homepage.png), [desktop workbench](images/playable/circuit.png), [narrow homepage](images/playable/homepage-narrow.png) and [narrow workbench](images/playable/circuit-narrow.png).
