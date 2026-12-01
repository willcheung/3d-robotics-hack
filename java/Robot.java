import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/** Ordered commands only. The simulator, sensors and result live outside Java. */
public final class Robot {
    private static final BufferedReader replies = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    private static int sequence = 0;
    private Robot() {}
    private static double call(String op, Double value) throws Exception { return call(op, value, null); }
    private static synchronized double call(String op, Double value, Double right) throws Exception {
        String argument = value == null ? "" : ",\"value\":" + value;
        if (right != null) argument += ",\"right\":" + right;
        System.out.println("@robot {\"type\":\"command\",\"id\":" + (++sequence) + ",\"command\":{\"op\":\"" + op + "\"" + argument + "}}");
        System.out.flush();
        String reply = replies.readLine();
        if (reply == null) throw new IllegalStateException("Robot connection closed. Run again.");
        if (reply.startsWith("ERROR ")) throw new IllegalArgumentException(reply.substring(6));
        return reply.equals("null") ? 0 : Double.parseDouble(reply);
    }
    public static void motor(double power) throws Exception { call("motor", power); }
    public static void servo(double degrees) throws Exception { call("servo", degrees); }
    public static void waitTicks(int ticks) throws Exception { call("wait", (double) ticks); }
    public static double angle() throws Exception { return call("angle", null); }
    public static double scanner() throws Exception { return call("scanner", null); }
    public static void shoulder(double degrees) throws Exception { call("shoulder", degrees); }
    public static void elbow(double degrees) throws Exception { call("elbow", degrees); }
    public static void grip(double mm) throws Exception { call("grip", mm); }
    public static double shoulderAngle() throws Exception { return call("shoulderAngle", null); }
    public static double elbowAngle() throws Exception { return call("elbowAngle", null); }
    public static double aperture() throws Exception { return call("aperture", null); }
    public static double holding() throws Exception { return call("holding", null); }
    public static double clock() throws Exception { return call("clock", null); }
    public static final int FL = 0, FR = 1, RL = 2, RR = 3;
    public static void steer(double left, double right) throws Exception { call("steer", left, right); }
    public static void drive(int tiles) throws Exception { call("drive", (double) tiles); }
    public static void walkForward(int steps) throws Exception { call("walkForward", (double) steps); }
    public static void turnLeft() throws Exception { call("turnLeft", null); }
    public static void shiftWeight(double cm) throws Exception { call("shiftWeight", cm); }
    public static void liftFoot(int foot) throws Exception { call("liftFoot", (double) foot); }
    public static void plantFoot(int foot) throws Exception { call("plantFoot", (double) foot); }
    public static void pivotLeft() throws Exception { call("pivotLeft", null); }
    public static void stop() throws Exception { call("park", null); }
    public static double heading() throws Exception { return call("heading", null); }
    public static double balance() throws Exception { return call("balance", null); }
    public static double footContact(int foot) throws Exception { return call("footContact", (double) foot); }
}
